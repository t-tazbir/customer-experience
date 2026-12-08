import type { RequestHandler } from 'express';
import type { ProjectService } from './project.service';

export function projectControllers(service: ProjectService) {
  const run = (operation: (req: Parameters<RequestHandler>[0]) => Promise<unknown>): RequestHandler =>
    (req, res, next) => { void operation(req).then((data) => res.json({ data })).catch(next); };
  return {
    list: run((req) => service.list(typeof req.query.search === 'string' ? req.query.search : undefined)),
    get: run((req) => service.get(Number(req.params.id))),
    create: ((req, res, next) => { void service.create(req.body).then((data) => res.status(201).json({ data })).catch(next); }) as RequestHandler,
    update: run((req) => service.update(Number(req.params.id), req.body)),
    setActive: run((req) => service.setActive(Number(req.params.id), req.body.isActive))
  };
}
