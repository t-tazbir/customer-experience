import { Router } from 'express';
import argon2 from 'argon2';
import { z } from 'zod';
import type { AuthService } from './auth.service';
import { validateBody } from '../../middleware/validate';
import { requireAuth } from '../../middleware/authenticate';

const loginSchema = z.object({
  email: z.string().email().max(254).transform((value) => value.trim().toLowerCase()),
  password: z.string().min(1).max(256)
}).strict();

export function createAuthRouter(auth: AuthService, cookie: { name: string; secure: boolean; sameSite: 'strict' | 'lax' | 'none' }): Router {
  const router = Router();
  router.post('/login', validateBody(loginSchema), async (req, res, next) => {
    try {
      const user = await auth.authenticate(req.body.email as string, req.body.password as string);
      await new Promise<void>((resolve, reject) => req.session.regenerate((error) => error ? reject(error) : resolve()));
      req.session.user = user;
      res.status(200).json({ user });
    } catch (error) {
      next(error);
    }
  });
  router.post('/logout', (req, res, next) => {
    if (!req.session) return res.status(204).end();
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie(cookie.name, { path: '/', httpOnly: true, secure: cookie.secure, sameSite: cookie.sameSite });
      res.status(204).end();
    });
  });
  router.get('/me', requireAuth, (req, res) => res.json({ user: req.session.user }));
  return router;
}

