import type { RequestHandler } from 'express';
import type { CategoryService } from './category.service';

export function categoryControllers(service: CategoryService) {
  const run = (status: number, operation: (req: Parameters<RequestHandler>[0]) => Promise<unknown>): RequestHandler =>
    (req, res, next) => { void operation(req).then((data) => res.status(status).json(data === undefined ? {} : { data })).catch(next); };
  return {
    list: run(200, () => service.list()),
    createCategory: run(201, (req) => service.saveCategory(null, req.body)),
    updateCategory: run(200, (req) => service.saveCategory(Number(req.params.id), req.body)),
    setCategoryActive: run(200, (req) => service.setCategoryActive(Number(req.params.id), req.body.isActive)),
    createSubcategory: run(201, (req) => service.saveSubcategory(null, req.body)),
    updateSubcategory: run(200, (req) => service.saveSubcategory(Number(req.params.id), req.body)),
    setSubcategoryActive: run(200, (req) => service.setSubcategoryActive(Number(req.params.id), req.body.isActive))
  };
}
