import test from 'node:test';
import assert from 'node:assert/strict';
import type { Response } from 'express';
import { requireRoles } from '../src/middleware/authenticate';
import type { AuthUser, RoleName } from '../src/modules/auth/auth.types';

function invoke(user:AuthUser|undefined,roles:readonly RoleName[]):number|undefined{
  let status:number|undefined;
  const request={session:{user}};
  const response={} as Response;
  requireRoles(...roles)(request as never,response,((error?:{status?:number})=>{status=error?.status}) as never);
  return status;
}
const user=(role:AuthUser['role']):AuthUser=>({id:1,email:'staff@example.com',fullName:'Staff',role});

test('CX employees and managers can use customer and category management permissions',()=>{
  const roles=['Admin','CX Employee','CX Manager'] as const;
  assert.equal(invoke(user('CX Employee'),roles),undefined);
  assert.equal(invoke(user('CX Manager'),roles),undefined);
  assert.equal(invoke(user('Management'),roles),403);
});

test('Projects are readable to CX employees but project writes remain Admin-only',()=>{
  const read=['Admin','CX Employee','CX Manager'] as const;
  const write=['Admin'] as const;
  assert.equal(invoke(user('CX Employee'),read),undefined);
  assert.equal(invoke(user('CX Employee'),write),403);
  assert.equal(invoke(user('Admin'),write),undefined);
});

test('Management can read issues but cannot use issue mutation permissions',()=>{
  const read=['Admin','CX Employee','CX Manager','Management'] as const;
  const write=['Admin','CX Employee','CX Manager'] as const;
  assert.equal(invoke(user('Management'),read),undefined);
  assert.equal(invoke(user('Management'),write),403);
  assert.equal(invoke(undefined,read),401);
});
