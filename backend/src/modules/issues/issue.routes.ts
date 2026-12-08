import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { requireRoles } from '../../middleware/authenticate';
import { validateBody } from '../../middleware/validate';
import { HttpError } from '../../utils/http-error';
import { issueControllers } from './issue.controller';
import type { IssueService } from './issue.service';

const date = z.string().date();
const issueSchema = z.object({
  projectId:z.number().int().positive(), customerId:z.number().int().positive().nullable().default(null),
  apartmentId:z.number().int().positive().nullable().default(null), categoryId:z.number().int().positive(),
  subcategoryId:z.number().int().positive().nullable().default(null), title:z.string().trim().min(4).max(200),
  description:z.string().trim().min(1).max(12000), priority:z.enum(['Low','Medium','High','Critical']),
  assignedTo:z.number().int().positive().nullable().default(null), issueDate:date,
  nextFollowupDate:date
}).strict();
const issueUpdateSchema = z.object({
  projectId:z.number().int().positive().optional(),customerId:z.number().int().positive().nullable().optional(),
  apartmentId:z.number().int().positive().nullable().optional(),categoryId:z.number().int().positive().optional(),
  subcategoryId:z.number().int().positive().nullable().optional(),title:z.string().trim().min(4).max(200).optional(),
  description:z.string().trim().min(1).max(12000).optional(),priority:z.enum(['Low','Medium','High','Critical']).optional(),
  assignedTo:z.number().int().positive().nullable().optional(),issueDate:date.optional(),nextFollowupDate:date.nullable().optional(),
  status:z.enum(['Open','In Progress','Waiting for Customer','Resolved','Closed']).optional()
}).strict().refine((value)=>Object.keys(value).length>0,'At least one field is required');
const followupSchema=z.object({followupDate:date,remarks:z.string().trim().min(1).max(12000),status:z.enum(['Completed','Waiting for Customer','Pending']),nextFollowupDate:date.nullable()}).strict();
const filtersSchema=z.object({search:z.string().trim().max(120).optional(),projectId:z.coerce.number().int().positive().optional(),categoryId:z.coerce.number().int().positive().optional(),priority:z.enum(['Low','Medium','High','Critical']).optional(),status:z.enum(['Open','In Progress','Waiting for Customer','Resolved','Closed']).optional(),assignedTo:z.coerce.number().int().positive().optional(),page:z.coerce.number().int().positive().default(1),pageSize:z.coerce.number().int().positive().max(100).default(20),sort:z.enum(['created','followup']).default('created'),direction:z.enum(['asc','desc']).default('desc')}).strict();
const idRoute:RequestHandler=(req,_res,next)=>{if(typeof req.params.id!=='string'||!/^[1-9]\d{0,9}$/.test(req.params.id))return next(new HttpError(400,'Invalid issue id'));next()};
const parseFilters:RequestHandler=(req,_res,next)=>{const parsed=filtersSchema.safeParse(req.query);if(!parsed.success)return next(new HttpError(400,'Invalid issue filters'));req.query=parsed.data as unknown as typeof req.query;next()};
const followupQuery:RequestHandler=(req,_res,next)=>{const parsed=z.object({from:date,to:date,mine:z.enum(['true','false']).optional()}).safeParse(req.query);if(!parsed.success)return next(new HttpError(400,'Provide valid follow-up date range'));req.query=parsed.data as unknown as typeof req.query;next()};

export function createIssueRouter(service:IssueService):Router{
  const router=Router();const c=issueControllers(service);
  router.get('/my-assigned',requireRoles('Admin','CX Employee','CX Manager'),parseFilters,c.assigned);
  router.get('/overdue',requireRoles('Admin','CX Employee','CX Manager'),parseFilters,c.overdue);
  router.get('/followups/calendar',requireRoles('Admin','CX Employee','CX Manager'),followupQuery,c.followups);
  router.get('/dashboard',requireRoles('Admin','CX Employee','CX Manager','Management'),c.dashboard);
  router.get('/options',requireRoles('Admin','CX Employee','CX Manager'),c.options);
  router.get('/',requireRoles('Admin','CX Employee','CX Manager','Management'),parseFilters,c.list);
  router.post('/',requireRoles('Admin','CX Employee','CX Manager'),validateBody(issueSchema),c.create);
  router.get('/:id',requireRoles('Admin','CX Employee','CX Manager','Management'),idRoute,c.get);
  router.put('/:id',requireRoles('Admin','CX Employee','CX Manager'),idRoute,validateBody(issueUpdateSchema),c.update);
  router.post('/:id/followups',requireRoles('Admin','CX Employee','CX Manager'),idRoute,validateBody(followupSchema),c.addFollowup);
  return router;
}
