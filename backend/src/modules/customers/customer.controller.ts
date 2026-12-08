import type { RequestHandler } from 'express';
import type { CustomerService } from './customer.service';

export function customerControllers(service: CustomerService) {
  const run = (status: number, operation: (req: Parameters<RequestHandler>[0]) => Promise<unknown>): RequestHandler =>
    (req, res, next) => { void operation(req).then((data) => res.status(status).json({ data })).catch(next); };
  return {
    list: run(200, (req) => service.list(typeof req.query.search === 'string' ? req.query.search : undefined)),
    get: run(200, (req) => service.get(Number(req.params.id))),
    create: run(201, (req) => service.create(req.body)),
    update: run(200, (req) => service.update(Number(req.params.id), req.body))
  };
}
