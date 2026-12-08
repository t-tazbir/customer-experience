import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { requireRoles } from '../../middleware/authenticate';
import { validateBody } from '../../middleware/validate';
import { HttpError } from '../../utils/http-error';
import { projectControllers } from './project.controller';
import type { ProjectService } from './project.service';

const projectSchema = z.object({
  name: z.string().trim().min(2).max(160),
  code: z.string().trim().min(2).max(40).regex(/^[a-zA-Z0-9_-]+$/),
  description: z.string().trim().max(4000).nullable().optional()
}).strict().transform((value) => ({ ...value, description: value.description ?? null }));
const statusSchema = z.object({ isActive: z.boolean() }).strict();
const searchQuery=z.object({search:z.string().trim().max(100).optional()}).strict();
const validateSearch:RequestHandler=(req,_res,next)=>{const result=searchQuery.safeParse(req.query);if(!result.success)return next(new HttpError(400,'Invalid project search'));req.query=result.data as unknown as typeof req.query;next()};
const idRoute: RequestHandler = (req, _res, next) => {
  const id = req.params.id;
  if (typeof id !== 'string' || !/^[1-9]\d{0,9}$/.test(id)) return next(new HttpError(400, 'Invalid project id'));
  next();
};

export function createProjectRouter(service: ProjectService): Router {
  const router = Router();
  const controller = projectControllers(service);
  router.use(requireRoles('Admin', 'CX Employee', 'CX Manager'));
  router.get('/', validateSearch, controller.list);
  router.get('/:id', idRoute, controller.get);
  router.post('/', requireRoles('Admin'), validateBody(projectSchema), controller.create);
  router.put('/:id', requireRoles('Admin'), idRoute, validateBody(projectSchema), controller.update);
  router.patch('/:id/status', requireRoles('Admin'), idRoute, validateBody(statusSchema), controller.setActive);
  return router;
}
