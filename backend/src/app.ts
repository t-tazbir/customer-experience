import express from 'express';
import session, { type Store } from 'express-session';
import cors from 'cors';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import type { Pool } from 'mysql2/promise';
import type { AppConfig } from './config/env';
import { createAuthRouter } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import { MysqlAuthRepository } from './modules/auth/auth.repository';
import { createUserRouter } from './modules/users/user.routes';
import { MysqlUserRepository } from './modules/users/user.repository';
import { UserService } from './modules/users/user.service';
import { createProjectRouter } from './modules/projects/project.routes';
import { ProjectRepository } from './modules/projects/project.repository';
import { ProjectService } from './modules/projects/project.service';
import { createCustomerRouter } from './modules/customers/customer.routes';
import { CustomerRepository } from './modules/customers/customer.repository';
import { CustomerService } from './modules/customers/customer.service';
import { createCategoryRouter } from './modules/categories/category.routes';
import { CategoryRepository } from './modules/categories/category.repository';
import { CategoryService } from './modules/categories/category.service';
import { createIssueRouter } from './modules/issues/issue.routes';
import { IssueRepository } from './modules/issues/issue.repository';
import { IssueService } from './modules/issues/issue.service';
import { AccountRepository } from './modules/account/account.repository';
import { AccountService } from './modules/account/account.service';
import { SmtpMailer } from './modules/account/smtp-mailer';
import { createAccountRouter } from './modules/account/account.routes';
import { createErrorHandler } from './middleware/error-handler';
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
  const authRepository = new MysqlAuthRepository(pool);
  const auth = new AuthService(authRepository, {
    verify: (hash, password) => import('argon2').then((module) => module.verify(hash, password))
  });
  const userService = new UserService(new MysqlUserRepository(pool), {
    hash: (password) => import('argon2').then((module) => module.hash(password, { type: module.argon2id }))
  });
  app.use('/api/auth', (req, res, next) => req.path === '/login' && req.method === 'POST' ? loginLimiter(req, res, next) : next(), createAuthRouter(auth, { name: config.SESSION_NAME, secure: config.SESSION_COOKIE_SECURE, sameSite: config.SESSION_COOKIE_SAME_SITE }));
  const accountService = new AccountService(authRepository,new AccountRepository(pool),
    { verify:(hash,password)=>import('argon2').then((module)=>module.verify(hash,password)) },
    { hash:(password)=>import('argon2').then((module)=>module.hash(password,{type:module.argon2id})) },
    new SmtpMailer({host:config.SMTP_HOST,port:config.SMTP_PORT,secure:config.SMTP_SECURE,user:config.SMTP_USER,password:config.SMTP_PASSWORD,from:config.SMTP_FROM}),
    {smtpConfigured:Boolean(config.SMTP_HOST),ttlMinutes:config.PASSWORD_RESET_TTL_MINUTES,frontendOrigin:config.FRONTEND_ORIGIN});
  app.use('/api/auth',createAccountRouter(accountService,{rateLimitWindowMs:config.PASSWORD_RESET_RATE_LIMIT_WINDOW_MS,rateLimitMax:config.PASSWORD_RESET_RATE_LIMIT_MAX}));
  app.use('/api/users', createUserRouter(userService));
  app.use('/api/projects', createProjectRouter(new ProjectService(new ProjectRepository(pool))));
  app.use('/api/customers', createCustomerRouter(new CustomerService(new CustomerRepository(pool))));
  app.use('/api/categories', createCategoryRouter(new CategoryService(new CategoryRepository(pool))));
  app.use('/api/issues', createIssueRouter(new IssueService(new IssueRepository(pool))));

  const notFound: express.RequestHandler = (_req, _res, next) => next(new HttpError(404, 'Route not found'));
  app.use(notFound);
  app.use(createErrorHandler(config));
  return app;
}
