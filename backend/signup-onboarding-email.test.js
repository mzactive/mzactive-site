import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import worker, { retrySignupOnboardingEmails } from './worker.js';

const ROLE_PREFIX = 'momo-signup-profile/';
const password = 'fake-only-onboarding-password';
const configuredSender = 'MZActive <no-reply@example.test>';
const fixtures = { display_name: 'Unverified fixture name', consent: true, password };

async function withFixture(run) {
  const db = new DatabaseSync(':memory:');
  const migrations = new URL('./migrations/', import.meta.url);
  for (const f of readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort((a,b)=>parseInt(a)-parseInt(b))) {
    db.exec(readFileSync(new URL(f,migrations), 'utf8'));
  }
  db.prepare('UPDATE ai_brain_settings SET notifications_enabled=0 WHERE id=1').run();
  const env = {
    DATA_COLLECTION_ENABLED:'true', SIGNUP_ONBOARDING_EMAILS:'true',
    EMAIL_FROM:configuredSender, RESEND_API_KEY:'offline-only',
    DB: {
      prepare(sql) {
        const stmt=db.prepare(sql);let bind=[];
        return {bind(...values){bind=values;return this},first(){return stmt.get(...bind)},all(){return {results:stmt.all(...bind)}},run(){return {meta:stmt.run(...bind)}}};
      },
      batch(list) {
        db.exec('BEGIN');
        try {const rows=list.map(stmt=>stmt.run());db.exec('COMMIT');return rows}
        catch(error){db.exec('ROLLBACK');throw error}
      }
    }
  };
  const outbox=()=>db.prepare("SELECT * FROM coach_notification_outbox WHERE event_key LIKE ? ORDER BY event_key").all(ROLE_PREFIX+'%');
  const transport={fail:false,attempts:[],accepted:new Map(),unexpected:[]};
  const original=globalThis.fetch;
  // Captures every call. Neither Resend nor any other service can be reached.
  globalThis.fetch=async (url,init)=>{
    const key=new Headers(init?.headers).get('Idempotency-Key');
    if(String(url)!=='https://api.resend.com/emails'||!key?.startsWith(ROLE_PREFIX)){
      transport.unexpected.push([String(url),key]);return new Response('',{status:500});
    }
    const body=JSON.parse(init.body), persisted=outbox().find(row=>row.event_key===key);
    transport.attempts.push({key,body,persisted});
    if(transport.fail)return new Response('',{status:503});
    if(!transport.accepted.has(key)) transport.accepted.set(key,'offline-id-'+transport.accepted.size);
    return Response.json({id:transport.accepted.get(key)});
  };
  try {await run({db,env,transport,outbox});assert.deepEqual(transport.unexpected,[])}
  finally {globalThis.fetch=original;db.close()}
}

async function post(env,path,body,expected,token=null,ctx=null){
  const r=await worker.fetch(new Request('https://fixture.example.test/api/'+path,{
    method:'POST',headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})},body:JSON.stringify(body)
  }),env,ctx);
  const d=await r.json();assert.equal(r.status,expected,JSON.stringify(d));return d;
}

test('committed new registrations queue and send a generic Arabic role receipt once',async()=>withFixture(async({env,outbox,transport})=>{
  const waits=[],ctx={waitUntil(pending){waits.push(pending);}};
  await post(env,'auth/register',{...fixtures,email:'Athlete@example.test',account_type:'member',provider_type:'pacer',from:'spoof@example.test',to:'alternate@example.test'},201,null,ctx);
  await post(env,'auth/register',{...fixtures,email:'coach@example.test',provider_type:'coach'},201,null,ctx);
  await post(env,'pacer/register',{...fixtures,email:'pacer@example.test'},201,null,ctx);
  await post(env,'auth/register',{...fixtures,email:'coach@example.test',provider_type:'coach'},409);
  await post(env,'pacer/register',{...fixtures,email:'pacer@example.test'},409);
  await Promise.all(waits);
  assert.equal(outbox().length,3);
  assert.equal(transport.accepted.size,3);
  for(const [role,email,subject] of [
    ['athlete','athlete@example.test','كرياضي'],['coach','coach@example.test','كمدرب'],['pacer','pacer@example.test','كمرافق جري'],
  ]){
    const attempt=transport.attempts.find(a=>a.key.startsWith(ROLE_PREFIX+role+'/'));
    assert.equal(attempt.persisted.recipient,email);
    assert.equal(attempt.persisted.status,'pending');
    assert.deepEqual(attempt.body.to,[email]);
    assert.equal(attempt.body.from,configuredSender);
    assert.ok(attempt.body.subject.includes(subject));
    assert.match(attempt.body.text,/فريق MZActive$/);
    assert.doesNotMatch(attempt.body.text,/Unverified fixture name|fake-only-onboarding-password|spoof@example\.test/);
    if(role!=='athlete')assert.match(attempt.body.text,/لا تُفيد هذه الرسالة باعتماد/);
    assert.equal(outbox().find(row=>row.event_key===attempt.key).status,'sent');
  }
}));

test('first signed-in pacer application uses the canonical account address, with opt-out respected',async()=>withFixture(async({env,db,outbox,transport})=>{
  const account=await post(env,'auth/register',{...fixtures,email:'owner@example.test',account_type:'member'},201);
  await post(env,'pacer/register',{...fixtures,email:'unrelated@example.test'},201,account.token);
  await post(env,'pacer/register',{...fixtures,email:'unrelated@example.test'},409,account.token);
  const pacing=transport.attempts.filter(a=>a.key.includes('/pacer/'));
  assert.equal(pacing.length,1);
  assert.deepEqual(pacing[0].body.to,['owner@example.test']);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM users').get().count,1);
  const opted=await post(env,'auth/register',{...fixtures,email:'opted-out@example.test',account_type:'member'},201);
  db.prepare("INSERT INTO user_notification_preferences(user_id,email_enabled,updated_at) VALUES(?,0,?)").run(opted.user.id,new Date().toISOString());
  await post(env,'pacer/register',{...fixtures,email:'opted-out@example.test'},201,opted.token);
  assert.equal(outbox().filter(o=>o.event_key.includes('/pacer/')).length,1);
}));

test('rollout flag off does not queue or send, and invalid registrations never queue',async()=>withFixture(async({env,outbox,transport})=>{
  delete env.SIGNUP_ONBOARDING_EMAILS;
  await post(env,'auth/register',{...fixtures,email:'disabled@example.test',account_type:'member'},201);
  env.SIGNUP_ONBOARDING_EMAILS='true';
  await post(env,'auth/register',{...fixtures,consent:false,email:'declined@example.test',account_type:'member'},400);
  await post(env,'pacer/register',{...fixtures,email:'invalid address'},400);
  assert.equal(outbox().length,0);assert.equal(transport.attempts.length,0);
}));

test('retry reuses the stored idempotency key and stops after the bounded window',async()=>withFixture(async({env,db,outbox,transport})=>{
  transport.fail=true;
  await post(env,'auth/register',{...fixtures,email:'retry@example.test',account_type:'member'},201);
  const [pending]=outbox();assert.equal(pending.status,'pending');
  db.prepare('UPDATE coach_notification_outbox SET created_at=? WHERE id=?').run(new Date(Date.now()-180000).toISOString(),pending.id);
  transport.fail=false;
  await retrySignupOnboardingEmails(env);await retrySignupOnboardingEmails(env);
  assert.equal(transport.attempts.length,2);
  assert.deepEqual(transport.attempts.map(a=>a.key),[pending.event_key,pending.event_key]);
  assert.deepEqual(transport.attempts[0].body,transport.attempts[1].body);
  assert.equal(transport.accepted.size,1);
  transport.fail=true;
  await post(env,'auth/register',{...fixtures,email:'expired@example.test',provider_type:'coach'},201);
  const expired=outbox().find(o=>o.recipient==='expired@example.test');
  db.prepare('UPDATE coach_notification_outbox SET created_at=? WHERE id=?').run(new Date(Date.now()-24*3600000).toISOString(),expired.id);
  const before=transport.attempts.length;
  await retrySignupOnboardingEmails(env);
  assert.equal(transport.attempts.length,before);
  assert.equal(outbox().find(o=>o.id===expired.id).error,'welcome_retry_window_expired');
}));

test('signed-in athlete-to-coach queues one private-draft receipt on the same identity',async()=>withFixture(async({env,db,outbox,transport})=>{
  delete env.SIGNUP_ONBOARDING_EMAILS;
  const athlete=await post(env,'auth/register',{...fixtures,email:'existing@example.test',account_type:'member'},201);
  env.SIGNUP_ONBOARDING_EMAILS='true';
  const application={display_name:'Unverified submitted name',consent:true,email:'wrong@example.test',from:'spoof@example.test'};
  await post(env,'me/coach-application',application,401);
  await post(env,'me/coach-application',{...application,consent:false},400,athlete.token);
  const result=await post(env,'me/coach-application',application,201,athlete.token);
  assert.deepEqual(result,{status:'pending',submission_state:'draft'});
  await post(env,'me/coach-application',application,409,athlete.token);
  assert.equal(outbox().length,1);
  assert.equal(outbox()[0].event_key,ROLE_PREFIX+'coach/'+athlete.user.id);
  assert.equal(outbox()[0].recipient,'existing@example.test');
  assert.equal(outbox()[0].status,'sent');
  assert.equal(transport.accepted.size,1);
  assert.deepEqual(transport.attempts[0].body.to,['existing@example.test']);
  assert.doesNotMatch(transport.attempts[0].body.text,/Unverified submitted name|wrong@example\.test/);
  assert.match(transport.attempts[0].body.subject,/كمدرب/);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM users').get().count,1);
  assert.equal(db.prepare("SELECT retains_athlete_workspace FROM provider_profiles WHERE user_id=?").get(athlete.user.id).retains_athlete_workspace,1);
}));

test('staff-created draft does not enqueue a coach welcome or retroactively enroll existing users',async()=>withFixture(async({env,db,outbox,transport})=>{
  delete env.SIGNUP_ONBOARDING_EMAILS;
  const athlete=await post(env,'auth/register',{...fixtures,email:'manual-conversion@example.test',account_type:'member'},201);
  const manager=await post(env,'auth/register',{...fixtures,email:'staff@example.test',account_type:'member'},201);
  db.prepare("UPDATE users SET role='admin',is_super_admin=1 WHERE id=?").run(manager.user.id);
  env.SIGNUP_ONBOARDING_EMAILS='true';
  await post(env,'admin/accounts/'+athlete.user.id+'/coach-application',{display_name:'Staff-created draft'},200,manager.token);
  await retrySignupOnboardingEmails(env);
  assert.equal(outbox().length,0);
  assert.equal(transport.attempts.length,0);
}));

test('owner-address canary keeps other registrations working without queueing mail and is fail-closed',async()=>withFixture(async({env,outbox,transport})=>{
  env.SIGNUP_ONBOARDING_TEST_EMAIL=' Owner+Smoke@Example.Test ';
  await post(env,'auth/register',{...fixtures,email:'outside@example.test',account_type:'member'},201);
  await post(env,'auth/register',{...fixtures,email:'owner+smoke@example.test',provider_type:'coach'},201);
  assert.equal(outbox().length,1);
  assert.deepEqual(transport.attempts[0].body.to,['owner+smoke@example.test']);
  env.SIGNUP_ONBOARDING_TEST_EMAIL='invalid address';
  await post(env,'pacer/register',{...fixtures,email:'pacer@example.test'},201);
  assert.equal(outbox().length,1);
  assert.equal(transport.attempts.length,1);
}));

test('canary also holds deliveries already queued for anyone else until unrestricted rollout',async()=>withFixture(async({env,db,outbox,transport})=>{
  transport.fail=true;
  await post(env,'auth/register',{...fixtures,email:'prior@example.test',account_type:'member'},201);
  const [row]=outbox();
  db.prepare('UPDATE coach_notification_outbox SET created_at=? WHERE id=?').run(new Date(Date.now()-180000).toISOString(),row.id);
  transport.fail=false;
  env.SIGNUP_ONBOARDING_TEST_EMAIL='owner@example.test';
  await retrySignupOnboardingEmails(env);
  assert.equal(transport.attempts.length,1);
  assert.equal(outbox()[0].status,'pending');
  delete env.SIGNUP_ONBOARDING_TEST_EMAIL;
  await retrySignupOnboardingEmails(env);
  assert.equal(transport.attempts.length,2);
  assert.equal(outbox()[0].status,'sent');
}));
