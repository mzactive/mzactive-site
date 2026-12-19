import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import Worker from './worker.js';
import { runQueuedOfficeDesk, runScheduledOfficeDesk } from './office-desk.js';

const url='https://api.example.invalid/api/admin/office-desk';
const preset='isak.operations_review.v1';
const owner={id:'fake-owner',role:'admin',is_super_admin:1};
const token='synthetic-admin-test-token-only-00000001';
function fixture(user=owner) {
  const sql=new DatabaseSync(':memory:');
  sql.exec(`CREATE TABLE owner_agent_tasks (
    id TEXT PRIMARY KEY, agent_type TEXT, source TEXT, title TEXT,
    status TEXT CHECK(status IN ('queued','running','completed','failed','cancelled')),
    approval_status TEXT,input_json TEXT,output_json TEXT,error_message TEXT,
    created_at TEXT,started_at TEXT,completed_at TEXT);
    CREATE TABLE booking_requests(status TEXT);
    CREATE TABLE provider_profiles(status TEXT);`);
  const pending=[];
  let calls=0;
  const env={AI:{run(){throw Error('Unexpected AI call');}}, DB:{prepare(query){
    let args=[];
    return {
      bind(...values){args=values;return this;},
      async first(){
        if(query.includes('FROM sessions s'))return user;
        if(query.includes('FROM booking_requests'))calls++;
        return sql.prepare(query).get(...args)??null;
      },
      async run(){return {meta:{changes:sql.prepare(query).run(...args).changes}};}
    };
  }}};
  const req=(method='GET',body,authorized=true,immediate=false)=>Worker.fetch(new Request(url,{
    method,headers:authorized?{Authorization:'Bearer '+token,'Content-Type':'application/json'}:{},
    body:body===undefined?undefined:JSON.stringify(body),
  }),env,immediate?{waitUntil(p){pending.push(p);}}:{});
  return {env,sql,req,pending,calls:()=>calls};
}
test('only server-verified super admin; disallow arbitrary input and other methods',async()=>{
  const {req,sql}=fixture();
  assert.equal((await req('GET',undefined,false)).status,401);
  for(const user of [{role:'admin'}, {...owner,is_super_admin:0},{...owner,role:'provider'}]){
    const f=fixture(user);
    assert.equal((await f.req('GET')).status,403);
    assert.equal((await f.req('POST',{preset})).status,403);
  }
  assert.equal((await req('POST',{preset,prompt:'unsafe'})).status,400);
  assert.equal((await req('POST',{preset:'email'})).status,400);
  assert.equal((await req('PATCH')).status,405);
  assert.equal(sql.prepare('SELECT count(*) as n FROM owner_agent_tasks').get().n,0);
});
test('actual HTTP queue, single atomic claim and completion with safe aggregates',async()=>{
  const f=fixture();
  f.sql.exec("INSERT INTO booking_requests VALUES('received'),('reviewing'),('closed'); INSERT INTO provider_profiles VALUES('pending'),('approved');");
  assert.deepEqual(await (await f.req()).json(),{task:null});
  const response=await f.req('POST',{preset});
  assert.equal(response.status,202);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  assert.equal((await f.req('POST',{preset})).status,409);
  assert.equal((await (await f.req()).json()).task.status,'queued');
  const execution=runQueuedOfficeDesk(f.env);
  const competing=runQueuedOfficeDesk(f.env);
  // Job commits running before fetching results; clock isn't used to fake activity.
  await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
  assert.equal(f.sql.prepare('SELECT status FROM owner_agent_tasks').get().status,'running');
  await Promise.all([execution,competing]);
  assert.equal(f.calls(),1);
  const result=(await (await f.req()).json()).task;
  assert.equal(result.status,'completed');
  assert.deepEqual(result.result,{open_booking_requests:2,pending_administrator_reviews:1});
  assert(result.queued_at<=result.started_at && result.started_at<=result.finished_at);
});
test('missing aggregate input blocks, masks errors and never fabricates zero',async()=>{
  const f=fixture();
  await f.req('POST',{preset},true,true);
  f.sql.exec('DROP TABLE provider_profiles');
  await Promise.all(f.pending);
  const got=(await (await f.req()).json()).task;
  assert.equal(got.status,'blocked');
  assert.equal(got.result,null);
  assert.equal(JSON.stringify(got).includes('provider_profiles'),false);
});
test('lease expiry only affects Office tasks and interrupted work is blocked',async()=>{
  const f=fixture();
  await f.req('POST',{preset});
  f.sql.exec("UPDATE owner_agent_tasks SET status='running',started_at='2020-01-01T00:00:00.000Z'");
  f.sql.exec("INSERT INTO owner_agent_tasks(id,agent_type,source,title,input_json,status,started_at) VALUES('other','operations','scheduled','unrelated','{}','running','2020-01-01T00:00:00.000Z')");
  assert.equal(await runQueuedOfficeDesk(f.env),false);
  assert.equal((await (await f.req()).json()).task.status,'blocked');
  assert.equal(f.sql.prepare("SELECT status FROM owner_agent_tasks WHERE id='other'").get().status,'running');
});

test('scheduled Nora review completes under Doha slot without HTTP POST or open Office',async()=>{
  const f=fixture();
  f.env.OFFICE_NORA_DAILY_REVIEW="true";
  const first=Date.parse("2026-12-19T04:00:00.000Z"); // 07:00 Doha
  f.sql.exec("INSERT INTO booking_requests VALUES('received'); INSERT INTO provider_profiles VALUES('pending');");
  const results=await Promise.all([runScheduledOfficeDesk(f.env,first,first),runScheduledOfficeDesk(f.env,first,first)]);
  assert.equal(results.filter(x=>x.enqueued).length,1);
  assert.equal(f.calls(),1);
  const row=f.sql.prepare("SELECT id,source,status,approval_status FROM owner_agent_tasks").get();
  assert.equal(row.id,"office-nora-operations:2026-12-19");
  assert.equal(row.source,"scheduled");assert.equal(row.status,"completed");assert.equal(row.approval_status,"not_required");
  const catchup=first+3600000;
  assert.deepEqual(await runScheduledOfficeDesk(f.env,catchup,catchup),{enqueued:false,processed:false});
  const result=(await (await f.req()).json()).task;
  assert.equal(result.trigger,"automatic");
  assert.equal(result.status,"completed");
  assert.deepEqual(result.result,{open_booking_requests:1,pending_administrator_reviews:1});
});
test('bounded Doha catch-up, disabled default, outside slot and stale cron rejection',async()=>{
  const time=Date.parse("2026-12-20T04:00:00.000Z");
  const f=fixture();
  assert.deepEqual(await runScheduledOfficeDesk(f.env,time,time),{enqueued:false,processed:false});
  f.env.OFFICE_NORA_DAILY_REVIEW="true";
  const outside=time+3*3600000;
  assert.deepEqual(await runScheduledOfficeDesk(f.env,outside,outside),{enqueued:false,processed:false});
  const late=time+2*3600000;
  assert.deepEqual(await runScheduledOfficeDesk(f.env,time-3600000,late),{enqueued:false,processed:false});
  assert.deepEqual(await runScheduledOfficeDesk(f.env,late,late),{enqueued:true,processed:true});
  assert.equal(f.calls(),1);
});
test('schedule disabled still recovers previously queued manual tasks',async()=>{
  const f=fixture();
  const time=Date.now();
  await f.req("POST",{preset});
  const r=await runScheduledOfficeDesk(f.env,time,time);
  assert.deepEqual(r,{enqueued:false,processed:true});
  assert.equal((await (await f.req()).json()).task.trigger,"manual");
});
