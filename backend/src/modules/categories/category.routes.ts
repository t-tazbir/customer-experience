import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { requireRoles } from '../../middleware/authenticate';
import { validateBody } from '../../middleware/validate';
import { HttpError } from '../../utils/http-error';
import { categoryControllers } from './category.controller';
import type { CategoryService } from './category.service';

const categorySchema = z.object({ name: z.string().trim().min(2).max(120), description: z.string().trim().max(255).nullable().optional().transform((value) => value ?? null) }).strict();
const subcategorySchema = categorySchema.extend({ categoryId: z.number().int().positive() }).strict();
const statusSchema = z.object({ isActive: z.boolean() }).strict();
const validId: RequestHandler = (req, _res, next) => {
  if (typeof req.params.id !== 'string' || !/^[1-9]\d{0,9}$/.test(req.params.id)) return next(new HttpError(400, 'Invalid category id'));
  next();
};

export function createCategoryRouter(service: CategoryService): Router {
  const router = Router();
  const c = categoryControllers(service);
  router.use(requireRoles('Admin', 'CX Employee', 'CX Manager'));
  router.get('/', c.list);
  router.post('/', validateBody(categorySchema), c.createCategory);
  router.put('/:id', validId, validateBody(categorySchema), c.updateCategory);
  router.patch('/:id/status', validId, validateBody(statusSchema), c.setCategoryActive);
  router.post('/subcategories', validateBody(subcategorySchema), c.createSubcategory);
  router.put('/subcategories/:id', validId, validateBody(subcategorySchema), c.updateSubcategory);
  router.patch('/subcategories/:id/status', validId, validateBody(statusSchema), c.setSubcategoryActive);
  return router;
}
