import type { Request, Response, NextFunction, RequestHandler } from 'express';
import type { UserService } from './user.service';

type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;
const asyncHandler = (handler: AsyncHandler): RequestHandler => (req, res, next) => {
  void handler(req, res, next).catch(next);
};

export function userControllers(users: UserService) {
  return {
    list: asyncHandler(async (req, res) => {
      const result = await users.list(req.query as unknown as Parameters<UserService['list']>[0]);
      res.json({ data: result.users, pagination: { page: Number(req.query.page), pageSize: Number(req.query.pageSize), total: result.total } });
    }),
    roles: asyncHandler(async (_req, res) => res.json({ data: await users.listRoles() })),
    get: asyncHandler(async (req, res) => res.json({ data: await users.get(Number(req.params.id)) })),
    create: asyncHandler(async (req, res) => res.status(201).json({ data: await users.create(req.body) })),
    update: asyncHandler(async (req, res) => res.json({ data: await users.update(Number(req.params.id), req.session.user!.id, req.body) })),
    setStatus: asyncHandler(async (req, res) => res.json({ data: await users.setStatus(Number(req.params.id), req.body.isActive) })),
    resetPassword: asyncHandler(async (req, res) => {
      await users.resetPassword(Number(req.params.id), req.body.password);
      res.status(204).end();
    })
  };
}
