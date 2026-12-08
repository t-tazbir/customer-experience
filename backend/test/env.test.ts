import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../src/config/env';

const validEnvironment: NodeJS.ProcessEnv = {
  NODE_ENV: 'test',
  SESSION_SECRET: 'f987b8d1208a6b8c48dcd8aa9e344ffd770c912a630bc1e3c43bf69da9510ef1',
  DB_USER: 'local_user',
  DB_PASSWORD: '',
  SESSION_COOKIE_SECURE: 'false'
};

test('environment configuration requires SESSION_SECRET', () => {
  const source = { ...validEnvironment, SESSION_SECRET: undefined };
  assert.throws(() => loadConfig(source), /SESSION_SECRET/);
});

test('environment configuration requires DB_USER', () => {
  const source = { ...validEnvironment, DB_USER: undefined };
  assert.throws(() => loadConfig(source), /DB_USER/);
});

test('an explicitly empty DB_PASSWORD is accepted for local MySQL', () => {
  const config = loadConfig({ ...validEnvironment, DB_PASSWORD: '' });
  assert.equal(config.DB_PASSWORD, '');
});

test('default and placeholder session secrets are rejected', () => {
  assert.throws(
    () => loadConfig({ ...validEnvironment, SESSION_SECRET: 'replace-with-at-least-32-random-characters' }),
    /SESSION_SECRET/
  );
  assert.throws(
    () => loadConfig({ ...validEnvironment, SESSION_SECRET: 'x'.repeat(64) }),
    /SESSION_SECRET/
  );
});
