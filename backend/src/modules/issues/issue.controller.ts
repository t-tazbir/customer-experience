import type { RequestHandler } from 'express';
import type { IssueService } from './issue.service';

export function issueControllers(service: IssueService) {
  const run = (status:number, operation:(req:Parameters<RequestHandler>[0])=>Promise<unknown>):RequestHandler =>
    (req,res,next)=>{void operation(req).then((data)=>res.status(status).json({data})).catch(next)};
  return {
    list:run(200,(req)=>service.list(req.query as never,req.session.user!.id)),
    assigned:run(200,(req)=>service.list(req.query as never,req.session.user!.id,true)),
    get:run(200,(req)=>service.get(Number(req.params.id))),
    create:run(201,(req)=>service.create(req.body,req.session.user!.id)),
    update:run(200,(req)=>service.update(Number(req.params.id),req.body,req.session.user!.id)),
    addFollowup:run(201,(req)=>service.addFollowup(Number(req.params.id),req.body,req.session.user!.id)),
    followups:run(200,(req)=>service.followups(String(req.query.from),String(req.query.to),req.session.user!.id,req.query.mine==='true')),
    dashboard:run(200,()=>service.dashboard()),
    overdue:run(200,(req)=>service.overdue(req.query as never)),
    options:run(200,()=>service.options())
  };
}
