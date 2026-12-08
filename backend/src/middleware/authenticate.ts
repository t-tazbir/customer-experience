import type { RequestHandler } from 'express';
import type { RoleName } from '../modules/auth/auth.types';
import { HttpError } from '../utils/http-error';

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.session.user) return next(new HttpError(401, 'Authentication required'));
  next();
};

export function requireRoles(...roles: RoleName[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.session.user) return next(new HttpError(401, 'Authentication required'));
    if (!roles.includes(req.session.user.role)) return next(new HttpError(403, 'Insufficient permissions'));
    next();
  };
}
