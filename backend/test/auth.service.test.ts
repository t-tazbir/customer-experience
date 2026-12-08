import test from 'node:test';
import assert from 'node:assert/strict';
import argon2 from 'argon2';
import type { AuthRepository, UserCredential } from '../src/modules/auth/auth.types';
import { AuthService } from '../src/modules/auth/auth.service';

const password = 'CX-valid-password-2026';

async function createAuthFor(record: UserCredential): Promise<AuthService> {
  const users: AuthRepository = { findByEmail: async (email) => email === record.email ? record : null };
  return new AuthService(users, { verify: (hash, candidate) => argon2.verify(hash, candidate) });
}

test('active Admin, CX Employee, and Management accounts authenticate with Argon2id hashes', async () => {
  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  for (const [id, role] of [[1, 'Admin'], [2, 'CX Employee'], [3, 'Management']] as const) {
    const record: UserCredential = {
      id,
      email: `${role.toLowerCase().replaceAll(' ', '.')}@example.com`,
      fullName: `${role} User`,
      passwordHash,
      role,
      isActive: true
    };
    const authenticated = await (await createAuthFor(record)).authenticate(record.email, password);
    assert.equal(authenticated.role, role);
    assert.equal('passwordHash' in authenticated, false);
  }
});

test('inactive accounts cannot authenticate even with the correct password', async () => {
  const record: UserCredential = {
    id: 4,
    email: 'inactive@example.com',
    fullName: 'Inactive User',
    passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
    role: 'CX Employee',
    isActive: false
  };
  const auth = await createAuthFor(record);
  await assert.rejects(auth.authenticate(record.email, password), { status: 401 });
});

test('invalid passwords are rejected for an active account', async () => {
  const record: UserCredential = {
    id: 5,
    email: 'management@example.com',
    fullName: 'Management User',
    passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
    role: 'Management',
    isActive: true
  };
  const auth = await createAuthFor(record);
  await assert.rejects(auth.authenticate(record.email, 'incorrect-password'), { status: 401 });
});
