import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import worker from './worker.js';
const now = new Date().toISOString();
function setup(){
 const db=new DatabaseSync(':memory:');
 const dir=new URL('./migrations/',import.meta.url);
 for(const file of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort((a,b)=>parseInt(a)-parseInt(b)))db.exec(readFileSync(new URL(file,dir),'utf8'));
 const env={DATA_COLLECTION_ENABLED:'true',PUBLIC_ORIGINS:'https://mzactive.com',DB:{prepare(sql){const stmt=db.prepare(sql);let args=[];return{bind(...v){args=v;return this},first(){return stmt.get(...args)},all(){return{results:stmt.all(...args)}},run(){return{meta:stmt.run(...args)}}}}}};
 async function user(id,type,status='approved'){
  db.prepare('INSERT INTO users(id,email,password_hash,role,created_at) VALUES(?,?,?,?,?)').run(id,id+'@example.test','test','provider',now);
  if(type)db.prepare('INSERT INTO provider_profiles(id,user_id,provider_type,display_name,city,bio,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').run(id+'-profile',id,type,id,'Doha','bio',status,now,now);
  const token=id+'-test-token-12345678901234567890';
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));
  const hash=btoa(String.fromCharCode(...new Uint8Array(digest))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)').run(hash,id,Math.floor(Date.now()/1000)+600,now);
  return token;
 }
 async function call(path,method='GET',body,token,expected=200){
  const response=await worker.fetch(new Request('https://api.example.test/api/dashboard/coach-deadlines'+path,{method,headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined}),env);
  const raw=await response.text();assert.equal(response.status,expected,method+' '+path+' '+raw);return JSON.parse(raw);
 }
 return {db,user,call};
}

test('deadlines sync by coach, reject stale revisions, and never generate a delivery', async () => {
  const {db,user,call}=setup();
  const first=await user('coach-a','coach'),other=await user('coach-b','coach');
  const athlete=await user('runner',null),pendingCoach=await user('pending','coach','pending');
  const seed=(coach,member,status,workspace)=>{
    const id=crypto.randomUUID();
    db.prepare('INSERT INTO coach_connections(id,coach_user_id,athlete_user_id,status,workspace_status,created_at,updated_at) VALUES(?,?,?,?,?,?,?)')
      .run(id,coach,member,status,workspace,now,now);
    return id;
  };
  const connected=seed('coach-a','runner','accepted','active');
  await user('runner-two',null);
  const pending=seed('coach-a','runner-two','pending','pending');
  const activePath='/'+connected+'/2026-12-07';
  const read=token=>call('','GET',undefined,token);
  const put=(path,due_date,expected_revision,token=first,status=200)=>call(path,'PUT',{due_date,expected_revision},token,status);
  await call('','GET',undefined,undefined,401);
  for(const t of [athlete,pendingCoach])await call('','GET',undefined,t,403);
  assert.deepEqual((await read(first)).deadlines,[]);
  await put('/'+pending+'/2026-12-07','2026-12-06',0,first,403);
  await put(activePath,'2026-12-06',0,other,403);
  await put(activePath,'2026-02-30',0,first,400);
  await put('/'+connected+'/2026-12-08','2026-12-06',0,first,400);
  const saved=await put(activePath,'2026-12-06',0);
  assert.equal(saved.revision,1);
  assert.deepEqual((await read(first)).deadlines,[saved]);
  assert.deepEqual((await read(other)).deadlines,[]);
  const changed=await put(activePath,'2026-12-05',1);
  assert.equal(changed.revision,2);
  await put(activePath,'2026-12-04',1,first,409);
  const tombstone=await put(activePath,null,2);
  assert.equal(tombstone.revision,3);
  await put(activePath,'2026-12-04',0,first,409);
  await put(activePath,'2026-12-04',2,first,409);
  assert.deepEqual((await read(first)).deadlines,[tombstone]);
  db.prepare("UPDATE coach_connections SET workspace_status='closed' WHERE id=?").run(connected);
  assert.deepEqual((await read(first)).deadlines,[]);
  await put(activePath,'2026-12-04',3,first,403);
  assert.equal(db.prepare("SELECT count(*) AS n FROM coach_notification_outbox").get().n,0);
  assert.equal(db.prepare("SELECT count(*) AS n FROM athlete_programs_v2").get().n,0);
});
