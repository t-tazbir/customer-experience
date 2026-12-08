import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { requireRoles } from '../../middleware/authenticate';
import { validateBody } from '../../middleware/validate';
import { HttpError } from '../../utils/http-error';
import type { UserService } from './user.service';
import { userControllers } from './user.controller';

const idSchema = z.string().regex(/^[1-9]\d{0,9}$/).transform(Number);
const createSchema = z.object({
  email: z.string().trim().email().max(254),
  fullName: z.string().trim().min(2).max(160),
  roleId: z.number().int().positive(),
  password: z.string().min(12).max(128)
}).strict();
const updateSchema = z.object({
  email: z.string().trim().email().max(254),
  fullName: z.string().trim().min(2).max(160),
  roleId: z.number().int().positive()
}).strict();
const statusSchema = z.object({ isActive: z.boolean() }).strict();
const passwordSchema = z.object({ password: z.string().min(12).max(128) }).strict();
const querySchema = z.object({
  search: z.string().trim().max(100).optional(),
  roleId: z.string().regex(/^[1-9]\d{0,9}$/).transform(Number).optional(),
  status: z.enum(['active', 'inactive']).optional(),
  page: z.preprocess((value) => value === undefined ? '1' : value, z.string().regex(/^\d{1,6}$/).transform(Number)),
  pageSize: z.preprocess((value) => value === undefined ? '20' : value, z.string().regex(/^\d{1,3}$/).transform(Number))
}).strict().refine((query) => query.page > 0 && query.pageSize > 0 && query.pageSize <= 100, 'Invalid pagination values');

function parseId(value: string): number {
  const parsed = idSchema.safeParse(value);
  if (!parsed.success) throw new HttpError(400, 'Invalid user id');
  return parsed.data;
}

function validateIdParam(parameterName: string): RequestHandler {
  return (req, _res, next) => {
    const value = req.params[parameterName];
    if (typeof value !== 'string') return next(new HttpError(400, 'Invalid user id'));
    try {
      parseId(value);
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export function createUserRouter(service: UserService): Router {
  const router = Router();
  const controller = userControllers(service);
  router.use(requireRoles('Admin'));
  router.get('/roles', controller.roles);
  router.get('/', (req, res, next) => {
    const parsed = querySchema.safeParse(req.query);
    if (!parsed.success) return next(new HttpError(400, 'Invalid user filters'));
    req.query = parsed.data as unknown as typeof req.query;
    return controller.list(req, res, next);
  });
  const validateUserId = validateIdParam('id');
  router.get('/:id', validateUserId, controller.get);
  router.post('/', validateBody(createSchema), controller.create);
  router.put('/:id', validateUserId, validateBody(updateSchema), controller.update);
  router.patch('/:id/status', validateUserId, validateBody(statusSchema), controller.setStatus);
  router.post('/:id/reset-password', validateUserId, validateBody(passwordSchema), controller.resetPassword);
  return router;
}
