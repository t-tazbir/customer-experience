import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { HttpError } from '../utils/http-error';

export function validateBody(schema: ZodType): RequestHandler {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.slice(0, 5)
        .map((issue) => `${issue.path.length ? issue.path.join('.') : 'body'}: ${issue.message}`)
        .join('; ');
      return next(new HttpError(400, details || 'Invalid request body', 'VALIDATION_ERROR'));
    }
    req.body = parsed.data;
    next();
  };
}
