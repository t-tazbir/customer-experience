import session from 'express-session';
import MySQLStoreFactory from 'express-mysql-session';
import { loadConfig } from './config/env';
import { createPool } from './db/pool';
import { MYSQL_SESSION_TABLE, verifySessionTable } from './db/session-store';
import { createApp } from './app';

function safeErrorMessage(error: unknown): string {
  let message = error instanceof Error ? `${error.name}: ${error.message}` : 'Unknown startup error';
  for (const value of [process.env.SESSION_SECRET, process.env.DB_PASSWORD]) {
    if (value) message = message.replaceAll(value, '[REDACTED]');
  }
  return message;
}

async function main() {
  const config = loadConfig();
  const pool = createPool(config);
  const MySQLStore = MySQLStoreFactory(session);
  const sessionStore = new MySQLStore({
    host: config.DB_HOST,
    port: config.DB_PORT,
    user: config.DB_USER,
    password: config.DB_PASSWORD,
    database: config.DB_NAME,
    createDatabaseTable: false,
    schema: { tableName: MYSQL_SESSION_TABLE }
  });
  try {
    await sessionStore.onReady();
    await pool.query('SELECT 1');
    await verifySessionTable(pool, config.DB_NAME);
  } catch (error) {
    await Promise.allSettled([sessionStore.close(), pool.end()]);
    throw error;
  }
  const app = createApp({ config, pool, sessionStore });
  const server = app.listen(config.PORT, () => console.log(`CX Issue API listening on port ${config.PORT}`));
  const shutdown = () => server.close(() => {
    sessionStore.close();
    void pool.end();
  });
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((error: unknown) => {
  console.error(`Unable to start CX Issue API: ${safeErrorMessage(error)}`);
  process.exitCode = 1;
});
