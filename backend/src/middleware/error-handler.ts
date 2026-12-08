import type { ErrorRequestHandler } from 'express';
import type { AppConfig } from '../config/env';
import { HttpError } from '../utils/http-error';

function errorProperty(error: unknown, property: string): unknown {
  return typeof error === 'object' && error !== null && property in error
    ? Reflect.get(error, property)
    : undefined;
}

function redact(value: string, config: AppConfig): string {
  let result = value;
  for (const secret of [config.SESSION_SECRET, config.DB_USER, config.DB_PASSWORD, config.SMTP_USER, config.SMTP_PASSWORD]) {
    if (secret) result = result.replaceAll(secret, '[REDACTED]');
  }
  return result;
}

function logServerError(error: unknown, config: AppConfig, code: string): void {
  const name = error instanceof Error ? error.name : 'UnknownError';
  if (config.NODE_ENV === 'development' || config.NODE_ENV === 'test') {
    const message = error instanceof Error ? redact(error.message, config) : 'Unknown server error';
    const stack = error instanceof Error && error.stack ? redact(error.stack, config) : undefined;
    // Do not log driver .sql fields or request bodies; mysql2 can attach expanded query data.
    console.error('API request failed', { name, code, message, stack });
    return;
  }
  console.error('API request failed', { name, code });
}

export function createErrorHandler(config: AppConfig): ErrorRequestHandler {
  return (error: unknown, _req, res, _next) => {
    if (error instanceof HttpError) {
      return res.status(error.status).json({ error: error.message, code: error.code });
    }
    if (error instanceof SyntaxError && errorProperty(error, 'type') === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Malformed JSON request', code: 'VALIDATION_ERROR' });
    }

    const mysqlCode = errorProperty(error, 'code');
    if (mysqlCode === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'A record with the same unique value already exists', code: 'CONFLICT' });
    }
    if (mysqlCode === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(400).json({ error: 'A related record is invalid or unavailable', code: 'VALIDATION_ERROR' });
    }
    if (mysqlCode === 'ER_ROW_IS_REFERENCED_2') {
      return res.status(409).json({ error: 'This record is referenced and cannot be removed', code: 'CONFLICT' });
    }

    const schemaErrorCodes = new Set(['ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR', 'ER_BAD_DB_ERROR']);
    if (typeof mysqlCode === 'string' && schemaErrorCodes.has(mysqlCode)) {
      logServerError(error, config, mysqlCode);
      return res.status(503).json({
        error: 'The application database is missing required tables or columns. Compare database/schema.sql and the applicable migrations with the installed schema.',
        code: 'DATABASE_SCHEMA_UNAVAILABLE'
      });
    }
    const databaseUnavailableCodes = new Set([
      'ECONNREFUSED', 'ETIMEDOUT', 'PROTOCOL_CONNECTION_LOST', 'ER_ACCESS_DENIED_ERROR', 'ER_TABLEACCESS_DENIED_ERROR'
    ]);
    if (typeof mysqlCode === 'string' && databaseUnavailableCodes.has(mysqlCode)) {
      logServerError(error, config, mysqlCode);
      return res.status(503).json({ error: 'The database is unavailable or the application user lacks required access.', code: 'DATABASE_UNAVAILABLE' });
    }

    logServerError(error, config, typeof mysqlCode === 'string' ? mysqlCode : 'INTERNAL_SERVER_ERROR');
    return res.status(500).json({ error: 'Internal server error', code: 'INTERNAL_SERVER_ERROR' });
  };
}
