import test from 'node:test';
import assert from 'node:assert/strict';
import argon2 from 'argon2';
import { createHash } from 'node:crypto';
import type { AuthRepository, UserCredential } from '../src/modules/auth/auth.types';
import type { AccountRepository } from '../src/modules/account/account.repository';
import { AccountService } from '../src/modules/account/account.service';
import type { SmtpMailer } from '../src/modules/account/smtp-mailer';

const password='Current-CX-password-2026';
const fixture=async():Promise<UserCredential>=>({id:7,email:'agent@example.com',fullName:'CX Agent',role:'CX Employee',isActive:true,passwordHash:await argon2.hash(password,{type:argon2.argon2id})});

test('change password verifies current password and stores a new Argon2id hash',async()=>{
  const user=await fixture();let stored='';let sessionsCleared=false;
  const users:AuthRepository={findByEmail:async()=>user,findById:async(id)=>id===user.id?user:null};
  const repository={changePassword:async(_id:number,hash:string)=>{stored=hash;sessionsCleared=true}} as unknown as AccountRepository;
  const service=new AccountService(users,repository,{verify:argon2.verify},{hash:(value)=>argon2.hash(value,{type:argon2.argon2id})},{} as SmtpMailer,{smtpConfigured:false,ttlMinutes:30,frontendOrigin:'http://localhost:5173'});
  const changed=await service.changePassword(user.id,password,'New-CX-password-2026');
  assert.equal(await argon2.verify(stored,'New-CX-password-2026'),true);
  assert.equal(sessionsCleared,true);
  assert.equal('passwordHash' in changed,false);
});

test('change password rejects an invalid current password',async()=>{
  const user=await fixture();let writes=0;
  const users:AuthRepository={findByEmail:async()=>user,findById:async()=>user};
  const repository={changePassword:async()=>{writes++}} as unknown as AccountRepository;
  const service=new AccountService(users,repository,{verify:argon2.verify},{hash:(value)=>argon2.hash(value,{type:argon2.argon2id})},{} as SmtpMailer,{smtpConfigured:false,ttlMinutes:30,frontendOrigin:'http://localhost:5173'});
  await assert.rejects(service.changePassword(user.id,'wrong-password','New-CX-password-2026'),{status:400});
  assert.equal(writes,0);
});

test('invalid, expired, and already-used reset tokens are rejected generically',async()=>{
  const users:AuthRepository={findByEmail:async()=>null};let checkedHash='';
  const repository={resetPassword:async(hash:string)=>{checkedHash=hash;return false}} as unknown as AccountRepository;
  const service=new AccountService(users,repository,{verify:async()=>false},{hash:async(value)=>`hash:${value}`},{} as SmtpMailer,{smtpConfigured:false,ttlMinutes:30,frontendOrigin:'http://localhost:5173'});
  await assert.rejects(service.resetPassword('a'.repeat(64),'New-CX-password-2026'),{status:400});
  assert.match(checkedHash,/^[a-f0-9]{64}$/);
});

test('forgot password returns quietly for an unknown account and does not send mail',async()=>{
  let writes=0;const users:AuthRepository={findByEmail:async()=>null};
  const repository={createResetToken:async()=>{writes++}} as unknown as AccountRepository;
  const mailer={sendPasswordReset:async()=>{throw new Error('should not be called')}} as unknown as SmtpMailer;
  const service=new AccountService(users,repository,{verify:async()=>false},{hash:async(value)=>value},mailer,{smtpConfigured:true,ttlMinutes:30,frontendOrigin:'http://localhost:5173'});
  await service.requestReset('unknown@example.com');assert.equal(writes,0);
});

test('reset email receives a random token while only its SHA-256 hash is persisted',async()=>{
  const user=await fixture();let storedHash='';let sentLink='';
  const users:AuthRepository={findByEmail:async()=>user};
  const repository={createResetToken:async(_id:number,hash:string)=>{storedHash=hash}} as unknown as AccountRepository;
  const mailer={sendPasswordReset:async(_to:string,link:string)=>{sentLink=link}} as unknown as SmtpMailer;
  const service=new AccountService(users,repository,{verify:async()=>false},{hash:async(value)=>value},mailer,{smtpConfigured:true,ttlMinutes:30,frontendOrigin:'http://localhost:5173'});
  await service.requestReset(user.email);
  const token=new URL(sentLink.replace('/#reset-token=','/?token=' )).searchParams.get('token');
  assert.ok(token);assert.match(token,/^[a-f0-9]{64}$/);
  assert.equal(storedHash,createHash('sha256').update(token).digest('hex'));
  assert.notEqual(storedHash,token);
});
