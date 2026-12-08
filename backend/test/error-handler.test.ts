import test from 'node:test';
import assert from 'node:assert/strict';
import type { Request, Response } from 'express';
import { loadConfig } from '../src/config/env';
import { createErrorHandler } from '../src/middleware/error-handler';
import { HttpError } from '../src/utils/http-error';

const config=loadConfig({
  NODE_ENV:'test',SESSION_SECRET:'unit-test-session-secret-0123456789',DB_USER:'unit-test-db-user',DB_PASSWORD:'unit-test-db-password'
});

function call(error:unknown){
  let status=0;let body:unknown;
  const response={status(code:number){status=code;return this},json(value:unknown){body=value;return this}} as unknown as Response;
  createErrorHandler(config)(error,{} as Request,response,()=>undefined);
  return {status,body};
}

test('request errors include a stable code and preserve appropriate HTTP status',()=>{
  assert.deepEqual(call(new HttpError(403,'Insufficient permissions')),{status:403,body:{error:'Insufficient permissions',code:'FORBIDDEN'}});
  assert.deepEqual(call(new HttpError(400,'title: Required','VALIDATION_ERROR')),{status:400,body:{error:'title: Required',code:'VALIDATION_ERROR'}});
  const malformedJson=Object.assign(new SyntaxError('invalid json'),{type:'entity.parse.failed'});
  assert.deepEqual(call(malformedJson),{status:400,body:{error:'Malformed JSON request',code:'VALIDATION_ERROR'}});
});

test('missing workspace table or column returns a safe schema readiness response',()=>{
  for (const code of ['ER_NO_SUCH_TABLE','ER_BAD_FIELD_ERROR']) {
    const databaseError=Object.assign(new Error("Table 'cx_issue_tracking.sessions' doesn't exist"),{code,sql:'SELECT secret FROM sessions'});
    const result=call(databaseError);
    assert.equal(result.status,503);
    assert.deepEqual(result.body,{error:'The application database is missing required tables or columns. Compare database/schema.sql and the applicable migrations with the installed schema.',code:'DATABASE_SCHEMA_UNAVAILABLE'});
    assert.equal(JSON.stringify(result.body).includes('SELECT'),false);
  }
});

test('duplicate and foreign-key failures are reported as conflict and validation errors',()=>{
  assert.deepEqual(call(Object.assign(new Error('duplicate'),{code:'ER_DUP_ENTRY'})),{status:409,body:{error:'A record with the same unique value already exists',code:'CONFLICT'}});
  assert.deepEqual(call(Object.assign(new Error('invalid reference'),{code:'ER_NO_REFERENCED_ROW_2'})),{status:400,body:{error:'A related record is invalid or unavailable',code:'VALIDATION_ERROR'}});
});

test('internal errors redact secrets from development logs and response',()=>{
  const previous=console.error;let log='';console.error=(...parts:unknown[])=>{log=JSON.stringify(parts)};
  try{
    const result=call(new Error(`failure ${config.SESSION_SECRET} ${config.DB_PASSWORD}`));
    assert.equal(result.status,500);
    assert.deepEqual(result.body,{error:'Internal server error',code:'INTERNAL_SERVER_ERROR'});
    assert.equal(log.includes(config.SESSION_SECRET),false);
    assert.equal(log.includes(config.DB_PASSWORD),false);
    assert.equal(log.includes('[REDACTED]'),true);
    assert.equal(log.includes('sql'),false);
  }finally{console.error=previous}
});
