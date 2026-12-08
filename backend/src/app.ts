import express, { type ErrorRequestHandler } from 'express';
import session, { type Store } from 'express-session';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import type { Pool } from 'mysql2/promise';
import type { AppConfig } from './config/env';
import { createAuthRouter } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import { MysqlAuthRepository } from './modules/auth/auth.repository';
import { HttpError } from './utils/http-error';

export interface AppOptions {
  config: AppConfig;
  pool: Pool;
  sessionStore: Store;
}

export function createApp({ config, pool, sessionStore }: AppOptions) {
  const app = express();
  app.disable('x-powered-by');
  if (config.NODE_ENV === 'production') app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: config.FRONTEND_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '32kb' }));
  app.use(session({
    name: config.SESSION_NAME,
    secret: config.SESSION_SECRET,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: config.SESSION_COOKIE_SECURE,
      sameSite: config.SESSION_COOKIE_SAME_SITE,
      maxAge: 8 * 60 * 60 * 1000,
      path: '/'
    }
  }));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  const loginLimiter = rateLimit({
    windowMs: config.LOGIN_RATE_LIMIT_WINDOW_MS,
    limit: config.LOGIN_RATE_LIMIT_MAX,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Please try again later.' }
  });
  const auth = new AuthService(new MysqlAuthRepository(pool), {
    verify: (hash, password) => import('argon2').then((module) => module.verify(hash, password))
  });
  app.use('/api/auth', (req, res, next) => req.path === '/login' && req.method === 'POST' ? loginLimiter(req, res, next) : next(), createAuthRouter(auth, { name: config.SESSION_NAME, secure: config.SESSION_COOKIE_SECURE, sameSite: config.SESSION_COOKIE_SAME_SITE }));

  const notFound: express.RequestHandler = (_req, _res, next) => next(new HttpError(404, 'Route not found'));
  app.use(notFound);
  const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
    if (error instanceof SyntaxError) return res.status(400).json({ error: 'Malformed JSON request' });
    console.error(error);
    return res.status(500).json({ error: 'Internal server error' });
  };
  app.use(errorHandler);
  return app;
}
