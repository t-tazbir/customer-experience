import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { requireRoles } from '../../middleware/authenticate';
import { validateBody } from '../../middleware/validate';
import { HttpError } from '../../utils/http-error';
import type { CustomerInput } from './customer.repository';
import { customerControllers } from './customer.controller';
import type { CustomerService } from './customer.service';

const customerSchema = z.object({
  name: z.string().trim().min(2).max(160),
  mobile: z.string().trim().regex(/^\+?[0-9 ()-]{8,20}$/).transform((value) => value.replace(/[ ()-]/g, ''))
    .refine((value) => /^\+?\d{8,15}$/.test(value), 'Invalid mobile number'),
  email: z.union([z.string().trim().email().max(254), z.literal(''), z.null()]).optional()
    .transform((value) => value || null),
  address: z.union([z.string().trim().max(500), z.literal(''), z.null()]).optional()
    .transform((value) => value || null),
  apartmentIds: z.array(z.number().int().positive()).max(100).default([])
}).strict() as z.ZodType<CustomerInput>;
const idRoute: RequestHandler = (req, _res, next) => {
  if (typeof req.params.id !== 'string' || !/^[1-9]\d{0,9}$/.test(req.params.id)) return next(new HttpError(400, 'Invalid customer id'));
  next();
};
const searchQuery=z.object({search:z.string().trim().max(100).optional()}).strict();
const validateSearch:RequestHandler=(req,_res,next)=>{const parsed=searchQuery.safeParse(req.query);if(!parsed.success)return next(new HttpError(400,'Invalid customer search'));req.query=parsed.data as unknown as typeof req.query;next()};

export function createCustomerRouter(service: CustomerService): Router {
  const router = Router();
  const controller = customerControllers(service);
  router.use(requireRoles('Admin', 'CX Employee', 'CX Manager'));
  router.get('/', validateSearch, controller.list);
  router.get('/:id', idRoute, controller.get);
  router.post('/', validateBody(customerSchema), controller.create);
  router.put('/:id', idRoute, validateBody(customerSchema), controller.update);
  return router;
}
