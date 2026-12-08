import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import session from 'express-session';
import request from 'supertest';
import argon2 from 'argon2';
import type { UserFilters, NewUser, UserRepository, UserRole, UserView } from '../src/modules/users/user.types';
import { UserService } from '../src/modules/users/user.service';
import { createUserRouter } from '../src/modules/users/user.routes';
import type { AuthRepository, UserCredential } from '../src/modules/auth/auth.types';
import { AuthService } from '../src/modules/auth/auth.service';
import { HttpError } from '../src/utils/http-error';
import { MysqlUserRepository } from '../src/modules/users/user.repository';
import type { Pool } from 'mysql2/promise';

const roles: UserRole[] = [
  { id: 1, name: 'Admin', description: null },
  { id: 2, name: 'CX Employee', description: null },
  { id: 3, name: 'CX Manager', description: null },
  { id: 4, name: 'Management', description: null }
];

class MemoryUsers implements UserRepository {
  rows = new Map<number, UserView>();
  hashes = new Map<number, string>();
  nextId = 1;
  roles = roles;

  async list(filters: UserFilters) {
    let users = [...this.rows.values()];
    if (filters.search) users = users.filter(row => row.fullName.toLowerCase().includes(filters.search!.toLowerCase()) || row.email.includes(filters.search!.toLowerCase()));
    if (filters.roleId) users = users.filter(row => row.roleId === filters.roleId);
    if (filters.status) users = users.filter(row => row.isActive === (filters.status === 'active'));
    const total = users.length;
    const start = (filters.page - 1) * filters.pageSize;
    return { users: users.slice(start, start + filters.pageSize), total };
  }
  async findById(id: number) { return this.rows.get(id) ?? null; }
  async listRoles() { return this.roles; }
  async roleExists(roleId: number) { return this.roles.some(role => role.id === roleId); }
  async emailExists(email: string, exceptId?: number) { return [...this.rows.values()].some(row => row.email === email && row.id !== exceptId); }
  async create(input: NewUser) {
    if (await this.emailExists(input.email)) throw Object.assign(new Error('duplicate'), { code: 'ER_DUP_ENTRY' });
    const role = this.roles.find(item => item.id === input.roleId)!;
    const id = this.nextId++;
    this.hashes.set(id, input.passwordHash);
    const now = new Date().toISOString();
    const view: UserView = { id, email: input.email, fullName: input.fullName, roleId: role.id, role: role.name, isActive: true, createdAt: now, updatedAt: now };
    this.rows.set(id, view); return view;
  }
  async update(id: number, input: { email: string; fullName: string; roleId: number }) {
    const current = this.rows.get(id); if (!current) return null;
    const role = this.roles.find(item => item.id === input.roleId)!;
    const updated = { ...current, ...input, role: role.name, updatedAt: new Date().toISOString() };
    this.rows.set(id, updated); return updated;
  }
  async setActive(id: number, isActive: boolean) {
    const current = this.rows.get(id); if (!current) return null;
    if (!isActive && current.isActive && current.role === 'Admin' && [...this.rows.values()].filter(row => row.isActive && row.role === 'Admin').length <= 1) {
      throw new HttpError(409, 'The last active Admin cannot be deactivated or demoted');
    }
    const updated = { ...current, isActive, updatedAt: new Date().toISOString() };
    this.rows.set(id, updated); return updated;
  }
  async resetPassword(id: number, passwordHash: string) { if (!this.rows.has(id)) return false; this.hashes.set(id, passwordHash); return true; }
  seed(input: { email: string; fullName: string; roleId: number; active?: boolean }) {
    const role = this.roles.find(item => item.id === input.roleId)!;
    const id = this.nextId++;
    const now = new Date().toISOString();
    const row: UserView = { id, email: input.email, fullName: input.fullName, roleId: role.id, role: role.name, isActive: input.active ?? true, createdAt: now, updatedAt: now };
    this.rows.set(id, row); return row;
  }
}

function makeApp(repo: MemoryUsers) {
  const service = new UserService(repo, { hash: password => argon2.hash(password, { type: argon2.argon2id }) });
  const app = express();
  app.use(express.json());
  app.use(session({ secret: 'test-session-secret-long-enough-123456', resave: false, saveUninitialized: true }));
  app.use((req, _res, next) => {
    const role = req.header('x-test-role');
    if (role) req.session.user = { id: 900, email: 'actor@example.com', fullName: 'Test Actor', role: role as 'Admin' };
    next();
  });
  app.use('/api/users', createUserRouter(service));
  app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
    return res.status(500).json({ error: 'Internal server error' });
  });
  return { app, service };
}

test('Admin can create users with Argon2id hashes and responses never expose the hash', async () => {
  const repo = new MemoryUsers();
  const { app } = makeApp(repo);
  const response = await request(app).post('/api/users').set('x-test-role', 'Admin').send({
    email: '  New.User@Example.com ', fullName: 'New User', roleId: 2, password: 'A-long-temporary-password-42'
  });
  assert.equal(response.status, 201);
  assert.equal(response.body.data.email, 'new.user@example.com');
  assert.equal(response.body.data.role, 'CX Employee');
  assert.equal('passwordHash' in response.body.data, false);
  assert.equal('password_hash' in response.body.data, false);
  assert.equal(await argon2.verify(repo.hashes.get(response.body.data.id)!, 'A-long-temporary-password-42'), true);
});

test('Non-admin and unauthenticated callers cannot create users', async () => {
  const { app } = makeApp(new MemoryUsers());
  const payload = { email: 'employee@example.com', fullName: 'Employee User', roleId: 2, password: 'A-long-temporary-password-42' };
  assert.equal((await request(app).post('/api/users').send(payload)).status, 401);
  assert.equal((await request(app).post('/api/users').set('x-test-role', 'Management').send(payload)).status, 403);
});

test('duplicate emails and invalid roles are rejected', async () => {
  const repo = new MemoryUsers();
  repo.seed({ email: 'taken@example.com', fullName: 'Existing Admin', roleId: 1 });
  const { app } = makeApp(repo);
  const base = { fullName: 'Another User', password: 'A-long-temporary-password-42' };
  assert.equal((await request(app).post('/api/users').set('x-test-role', 'Admin').send({ ...base, email: 'TAKEN@example.com', roleId: 2 })).status, 409);
  assert.equal((await request(app).post('/api/users').set('x-test-role', 'Admin').send({ ...base, email: 'new@example.com', roleId: 999 })).status, 400);
});

test('activation/deactivation works and the last active Admin cannot be deactivated', async () => {
  const repo = new MemoryUsers();
  const admin = repo.seed({ email: 'admin@example.com', fullName: 'Admin User', roleId: 1 });
  const employee = repo.seed({ email: 'employee@example.com', fullName: 'Employee User', roleId: 2 });
  const { app } = makeApp(repo);
  assert.equal((await request(app).patch(`/api/users/${employee.id}/status`).set('x-test-role', 'Admin').send({ isActive: false })).body.data.isActive, false);
  assert.equal((await request(app).patch(`/api/users/${employee.id}/status`).set('x-test-role', 'Admin').send({ isActive: true })).body.data.isActive, true);
  const lastAdmin = await request(app).patch(`/api/users/${admin.id}/status`).set('x-test-role', 'Admin').send({ isActive: false });
  assert.equal(lastAdmin.status, 409);
});

test('MySQL repository locks Admin role and refuses last-Admin deactivation in its transaction', async () => {
  const calls: string[] = [];
  const connection = {
    beginTransaction: async () => { calls.push('begin'); },
    execute: async (sql: string) => {
      calls.push(sql);
      if (sql.includes("SELECT id FROM roles WHERE name = 'Admin'")) return [[{ id: 1 }], []];
      if (sql.includes('WHERE u.id = ? FOR UPDATE')) return [[{
        id: 1, email: 'admin@example.com', full_name: 'Admin User', role_id: 1, role_name: 'Admin',
        is_active: 1, created_at: new Date(), updated_at: new Date()
      }], []];
      if (sql.includes('SELECT name FROM roles WHERE id = ?')) return [[{ name: 'Admin' }], []];
      if (sql.includes("WHERE r.name = 'Admin' AND u.status = 'Active' FOR UPDATE")) return [[{ id: 1 }], []];
      throw new Error(`Unexpected SQL: ${sql}`);
    },
    rollback: async () => { calls.push('rollback'); },
    commit: async () => { calls.push('commit'); },
    release: () => { calls.push('release'); }
  };
  const pool = { getConnection: async () => connection } as unknown as Pool;
  const repository = new MysqlUserRepository(pool);
  await assert.rejects(repository.setActive(1, false), { status: 409 });
  assert.equal(calls[0], 'begin');
  assert.ok(calls.some(sql => typeof sql === 'string' && sql.includes("SELECT id FROM roles WHERE name = 'Admin' FOR UPDATE")));
  assert.ok(calls.includes('rollback'));
  assert.ok(calls.includes('release'));
  assert.equal(calls.includes('commit'), false);
});

test('MySQL repository revokes stored sessions in the password-reset transaction', async () => {
  const statements: string[] = [];
  const connection = {
    beginTransaction: async () => undefined,
    execute: async (sql: string) => {
      statements.push(sql);
      if (sql.startsWith('UPDATE users SET password')) return [{ affectedRows: 1 }, []];
      if (sql.startsWith('DELETE FROM sessions')) return [{ affectedRows: 1 }, []];
      throw new Error(`Unexpected SQL: ${sql}`);
    },
    rollback: async () => undefined,
    commit: async () => undefined,
    release: () => undefined
  };
  const pool = { getConnection: async () => connection } as unknown as Pool;
  const repository = new MysqlUserRepository(pool);
  assert.equal(await repository.resetPassword(3, 'argon2id-hash'), true);
  assert.ok(statements.some(sql => sql.includes("JSON_EXTRACT(data, '$.user.id')")));
});

test('users cannot modify their own role through profile updates', async () => {
  const repo = new MemoryUsers();
  const actor = repo.seed({ email: 'actor@example.com', fullName: 'Test Actor', roleId: 1 });
  const { service } = makeApp(repo);
  await assert.rejects(service.update(actor.id, actor.id, { email: actor.email, fullName: actor.fullName, roleId: 2 }), { status: 403 });
});

test('Admin password reset hashes the new password and returns no credential data', async () => {
  const repo = new MemoryUsers();
  const created = await repo.create({ email: 'reset@example.com', fullName: 'Reset User', roleId: 2, passwordHash: 'old-hash' });
  const { app } = makeApp(repo);
  const response = await request(app).post(`/api/users/${created.id}/reset-password`).set('x-test-role', 'Admin').send({ password: 'A-new-temporary-password-42' });
  assert.equal(response.status, 204);
  assert.equal(await argon2.verify(repo.hashes.get(created.id)!, 'A-new-temporary-password-42'), true);
});

test('inactive accounts are rejected at authentication', async () => {
  const inactive: UserCredential = { id: 1, email: 'inactive@example.com', fullName: 'Inactive User', role: 'CX Employee', passwordHash: 'hash', isActive: false };
  const users: AuthRepository = { findByEmail: async () => inactive };
  const auth = new AuthService(users, { verify: async () => true });
  await assert.rejects(auth.authenticate(inactive.email, 'valid-password'), { status: 401 });
});
