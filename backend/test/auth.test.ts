import test from 'node:test';
import assert from 'node:assert/strict';
import express, { type Request, type Response, type NextFunction } from 'express';
import session from 'express-session';
import request from 'supertest';
import argon2 from 'argon2';
import type { Pool } from 'mysql2/promise';
import { loadConfig } from '../src/config/env';
import { createApp } from '../src/app';
import { requireRoles } from '../src/middleware/authenticate';

const config = loadConfig({
  NODE_ENV: 'test', SESSION_SECRET: 'test-session-secret-long-enough-123456', DB_USER: 'test', DB_PASSWORD: 'test',
  FRONTEND_ORIGIN: 'http://localhost:5173', SESSION_NAME: 'cx.test', SESSION_COOKIE_SECURE: 'false',
  SESSION_COOKIE_SAME_SITE: 'lax', DB_HOST: 'localhost', DB_PORT: '3306', DB_NAME: 'cx_issue_tracking', DB_CONNECTION_LIMIT: '2',
  LOGIN_RATE_LIMIT_WINDOW_MS: '60000', LOGIN_RATE_LIMIT_MAX: '20'
});

async function setup() {
  const passwordHash = await argon2.hash('Valid-password-123', { type: argon2.argon2id });
  const fakePool = {
    execute: async (_sql: string, values: unknown[]) => [values[0] === 'sarah@example.com' ? [{
      id: 7, email: 'sarah@example.com', full_name: 'Sarah Ahmed', password_hash: passwordHash, is_active: 1, role_name: 'CX Manager'
    }] : []]
  } as unknown as Pool;
  const store = new session.MemoryStore();
  return { app: createApp({ config, pool: fakePool, sessionStore: store }), store };
}

test('unauthenticated current-user request is rejected', async () => {
  const { app } = await setup();
  const response = await request(app).get('/api/auth/me');
  assert.equal(response.status, 401);
});

test('malformed and invalid login attempts do not authenticate', async () => {
  const { app } = await setup();
  assert.equal((await request(app).post('/api/auth/login').send({ email: 'bad', password: '' })).status, 400);
  const invalid = await request(app).post('/api/auth/login').send({ email: 'sarah@example.com', password: 'wrong' });
  assert.equal(invalid.status, 401);
  assert.deepEqual(invalid.body, { error: 'Invalid email or password' });
});

test('login regenerates a session, omits credentials, supports current-user and logout', async () => {
  const { app } = await setup();
  const agent = request.agent(app);
  const login = await agent.post('/api/auth/login').send({ email: 'SARAH@example.com', password: 'Valid-password-123' });
  assert.equal(login.status, 200);
  assert.deepEqual(login.body.user, { id: 7, email: 'sarah@example.com', fullName: 'Sarah Ahmed', role: 'CX Manager' });
  assert.equal(JSON.stringify(login.body).includes('password'), false);
  const cookie = login.headers['set-cookie']?.[0];
  assert.ok(cookie?.includes('HttpOnly'));
  assert.ok(cookie?.includes('SameSite=Lax'));
  assert.equal((await agent.get('/api/auth/me')).body.user.id, 7);
  assert.equal((await agent.post('/api/auth/logout')).status, 204);
  assert.equal((await agent.get('/api/auth/me')).status, 401);
});

test('role authorization rejects unauthorized roles and allows configured roles', () => {
  const app = express();
  app.use(session({ secret: 'test-session-secret-long-enough-123456', resave: false, saveUninitialized: true }));
  app.get('/manager', (req: Request, _res: Response, next: NextFunction) => {
    req.session.user = { id: 1, email: 'reader@example.com', fullName: 'Read Only', role: 'Management' };
    next();
  }, requireRoles('CX Manager'), (_req, res) => res.sendStatus(204));
  app.get('/cx', (req: Request, _res: Response, next: NextFunction) => {
    req.session.user = { id: 2, email: 'employee@example.com', fullName: 'Employee', role: 'CX Employee' };
    next();
  }, requireRoles('CX Employee', 'CX Manager'), (_req, res) => res.sendStatus(204));
  return Promise.all([
    request(app).get('/manager').expect(403),
    request(app).get('/cx').expect(204)
  ]).then(() => undefined);
});
