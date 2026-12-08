import test from 'node:test';
import assert from 'node:assert/strict';
import type { Pool } from 'mysql2/promise';
import { MysqlAuthRepository } from '../src/modules/auth/auth.repository';

test('auth repository maps approved user columns and active status to application fields', async () => {
  let executedSql = '';
  const pool = {
    execute: async (sql: string) => {
      executedSql = sql;
      return [[{
        id: 12,
        email: 'admin@example.com',
        full_name: 'Admin User',
        password_hash: '$argon2id$stored-hash',
        is_active: 1,
        role_name: 'Admin'
      }], []];
    }
  } as unknown as Pool;

  const result = await new MysqlAuthRepository(pool).findByEmail('admin@example.com');
  assert.ok(result);
  assert.equal(result.fullName, 'Admin User');
  assert.equal(result.passwordHash, '$argon2id$stored-hash');
  assert.equal(result.isActive, true);
  assert.equal(result.role, 'Admin');
  assert.match(executedSql, /u\.name AS full_name/);
  assert.match(executedSql, /u\.password AS password_hash/);
  assert.match(executedSql, /\(u\.status = 'Active'\) AS is_active/);
  assert.match(executedSql, /r\.name AS role_name/);
  assert.doesNotMatch(executedSql, /u\.(full_name|password_hash|is_active)\b/);
});

test('auth repository marks non-Active database statuses as inactive', async () => {
  const pool = {
    execute: async () => [[{
      id: 13,
      email: 'inactive@example.com',
      full_name: 'Inactive User',
      password_hash: '$argon2id$stored-hash',
      is_active: 0,
      role_name: 'CX Employee'
    }], []]
  } as unknown as Pool;

  const result = await new MysqlAuthRepository(pool).findByEmail('inactive@example.com');
  assert.equal(result?.isActive, false);
});
