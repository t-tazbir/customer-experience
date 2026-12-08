import test from 'node:test';
import assert from 'node:assert/strict';
import type { IssueRepository } from '../src/modules/issues/issue.repository';
import { IssueService, dhakaDate } from '../src/modules/issues/issue.service';
import { IssueRepository } from '../src/modules/issues/issue.repository';
import type { Pool } from 'mysql2/promise';

const input={projectId:1,customerId:null,apartmentId:null,categoryId:1,subcategoryId:null,title:'Test issue',description:'Details',priority:'Medium' as const,assignedTo:null,issueDate:'2026-01-02',nextFollowupDate:'2026-01-05'};

test('business date uses Asia/Dhaka across UTC day boundary',()=>{
  assert.equal(dhakaDate(new Date('2026-01-01T18:30:00.000Z')),'2026-01-02');
});

test('issue creation requires a next follow-up date before repository writes',async()=>{
  let writes=0;
  const repository={create:async()=>{writes++;return{id:1,issueNumber:'CX-2026-00001'}}} as unknown as IssueRepository;
  const service=new IssueService(repository);
  await assert.rejects(service.create({...input,nextFollowupDate:''},8),{status:400});
  assert.equal(writes,0);
});

test('issue creation supplies business year for concurrency-safe repository numbering',async()=>{
  let savedYear=0;
  const repository={create:async(_input:unknown,_actor:number,year:number)=>{savedYear=year;return{id:1,issueNumber:`CX-${year}-00001`}}} as unknown as IssueRepository;
  const service=new IssueService(repository);
  const created=await service.create(input,4);
  assert.equal(savedYear,Number(dhakaDate().slice(0,4)));
  assert.match(created.issueNumber,/^CX-\d{4}-\d{5}$/);
});

test('concurrent issue creation allocates different yearly sequence numbers',async()=>{
  let counter=0;let inserted=0;
  const pool={getConnection:async()=>{
    let lastId=0;
    return{
      beginTransaction:async()=>undefined,commit:async()=>undefined,rollback:async()=>undefined,release:()=>undefined,
      execute:async(sql:string)=>{
        if(sql.includes('issue_number_counters')){counter+=1;lastId=counter;return[{affectedRows:1},[]]}
        if(sql.includes('INSERT INTO issues')){inserted+=1;return[{insertId:inserted,affectedRows:1},[]]}
        if(sql.includes('INSERT INTO issue_activity_logs'))return[{insertId:1,affectedRows:1},[]];
        return[[{id:1}],[]];
      },
      query:async()=>[[{nextNumber:lastId}],[]]
    };
  }} as unknown as Pool;
  const repository=new IssueRepository(pool);const year=2026;
  const [first,second]=await Promise.all([repository.create(input,1,year),repository.create(input,2,year)]);
  assert.notEqual(first.issueNumber,second.issueNumber);
  assert.deepEqual([first.issueNumber,second.issueNumber].sort(),['CX-2026-00001','CX-2026-00002']);
});

test('follow-up insert, issue date update, and activity log share one committed transaction',async()=>{
  const statements:string[]=[];let committed=false;
  const pool={getConnection:async()=>({
    beginTransaction:async()=>{statements.push('BEGIN')},commit:async()=>{committed=true},rollback:async()=>{statements.push('ROLLBACK')},release:()=>undefined,
    execute:async(sql:string)=>{statements.push(sql);if(sql.includes('SELECT id,status,next_followup_date'))return[[{id:2,status:'Open',next_followup_date:'2026-01-05'}],[]];if(sql.includes('INSERT INTO issue_followups'))return[{insertId:9,affectedRows:1},[]];return[{affectedRows:1},[]]}
  })} as unknown as Pool;
  const repository=new IssueRepository(pool);
  const ok=await repository.addFollowup(2,{followupDate:'2026-01-06',remarks:'Customer called',status:'Completed',nextFollowupDate:'2026-01-10'},3);
  assert.equal(ok,true);assert.equal(committed,true);
  assert.ok(statements.some(sql=>sql.includes('INSERT INTO issue_followups')));
  assert.ok(statements.some(sql=>sql.includes('UPDATE issues SET next_followup_date')));
  assert.ok(statements.some(sql=>sql.includes('INSERT INTO issue_activity_logs')));
});

test('dashboard and overdue list use the same business-date overdue predicate',async()=>{
  const sql:string[]=[];
  const pool={execute:async(statement:string)=>{sql.push(statement);if(statement.startsWith('SELECT COUNT(*) total FROM issues'))return[[{total:0}],[]];return[[],[]]}} as unknown as Pool;
  const repository=new IssueRepository(pool);
  await repository.dashboard('2026-02-10','2026-02-01');
  await repository.overdue('2026-02-10',{page:1,pageSize:20});
  const aggregate=sql.find(statement=>statement.includes('overdueCount'))||'';
  const overdue=sql.find(statement=>statement.includes('DATEDIFF'))||'';
  assert.match(aggregate,/status NOT IN \('Resolved','Closed'\) AND next_followup_date < \?/);
  assert.match(overdue,/i\.next_followup_date < \?/);
  assert.match(overdue,/i\.status NOT IN \('Resolved','Closed'\)/);
});
