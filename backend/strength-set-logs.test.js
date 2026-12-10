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
 const env={DATA_COLLECTION_ENABLED:'true',PUBLIC_ORIGINS:'https://mzactive.com',DB:{prepare(sql){const stmt=db.prepare(sql);let args=[];return{bind(...v){args=v;return this},first(){return stmt.get(...args)},all(){return{results:stmt.all(...args)}},run(){return{meta:stmt.run(...args)}}}},batch(statements){db.exec('BEGIN');try{const results=statements.map(s=>s.run());db.exec('COMMIT');return results}catch(error){db.exec('ROLLBACK');throw error}}}};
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
  const response=await worker.fetch(new Request('https://api.example.test/api/dashboard/'+path,{method,headers:{...(token?{authorization:'Bearer '+token}:{}),...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined}),env);
  const raw=await response.text();assert.equal(response.status,expected,method+' '+path+' '+raw);return JSON.parse(raw);
 }
 return {db,user,call};
}

test('only the athlete can save sets; the assigning coach can read while connected', async () => {
 const {db,user,call}=setup();
 const coach=await user('strength-coach','bodybuilding_coach'),other=await user('other-coach','coach');
 const athlete=await user('athlete',null),unrelated=await user('unrelated',null);
 const connection=crypto.randomUUID();
 db.prepare("INSERT INTO coach_connections(id,coach_user_id,athlete_user_id,status,workspace_status,created_at,updated_at) VALUES(?,?,?,'accepted','active',?,?)")
   .run(connection,'strength-coach','athlete',now,now);
 const seed=(sport,sent)=>{
  const pid=crypto.randomUUID(),sid=crypto.randomUUID(),day='2026-12-07';
  db.prepare("INSERT INTO athlete_programs_v2(id,coach_user_id,athlete_user_id,athlete_name,athlete_phone,athlete_type,week_start,created_at,sent_at,target_connection_id) VALUES (?,?,?,?,?,'general',?,?,?,?)")
    .run(pid,'strength-coach','athlete','Synthetic athlete','',day,now,sent,connection);
  const exercise='قرفصاء — مجموعات: ٣ · تكرارات: 8 · الوزن: 40 kg';
  db.prepare("INSERT INTO athlete_program_sessions_v2(id,program_id,session_code,day_key,sport_type,details,sort_order) VALUES (?,?,'fixture','monday',?,?,0)")
    .run(sid,pid,sport,'Training\n[MZ:'+JSON.stringify({exerciseLength:exercise.length})+']\n'+exercise+'\nCoach note');
  return 'program-sessions/'+sid+'/strength-log';
 };
 const path=seed('strength',now),unpublished=seed('strength',null),running=seed('run',now);
 const get=(token,expected=200,p=path)=>call(p,'GET',undefined,token,expected);
 const put=(token,entries,rev,expected=200)=>call(path,'PUT',{entries,expected_revision:rev},token,expected);
 await get(undefined,401);for(const u of [other,unrelated])await get(u,404);
 await get(athlete,404,unpublished);await get(athlete,404,running);
 assert.deepEqual((await get(athlete)).plan,[{index:0,name:'قرفصاء',sets:3,reps:'8',weight:'40 kg'}]);
 const valid=[{exercise:0,set:1,reps:8,kg:40},{exercise:0,set:2,reps:0,kg:40},{exercise:0,set:3,reps:6,kg:null}];
 await put(coach,valid,0,404);await put(athlete,[...valid,valid[0]],0,400);
 await put(athlete,[{...valid[0],set:4}],0,400);await put(athlete,[{...valid[0],kg:40.001}],0,400);
 assert.equal((await put(athlete,valid,0)).revision,1);
 assert.deepEqual((await get(coach)).entries,valid);
 const idFrom=p=>p.split('/')[1];
 const programOf=p=>db.prepare('SELECT program_id FROM athlete_program_sessions_v2 WHERE id=?').get(idFrom(p)).program_id;
 const patch={athlete_type:'general',week_start:'2026-12-07',coach_note:'Changed',
  sessions:[{day_key:'monday',sport_type:'run',details:'Synthetic replacement'}]};
 const lockedId=programOf(path),draftId=programOf(unpublished);
 const rejected=await call('programs/'+lockedId,'PATCH',patch,coach,409);
 assert.equal(rejected.error,'program_has_strength_logs');
 assert.equal(db.prepare('SELECT COUNT(*) AS n FROM athlete_program_sessions_v2 WHERE program_id=?').get(lockedId).n,1);
 assert.notEqual(db.prepare('SELECT coach_note FROM athlete_programs_v2 WHERE id=?').get(lockedId).coach_note,'Changed');
 assert.deepEqual((await get(athlete)).entries,valid);
 assert.equal((await call('programs/'+draftId,'PATCH',patch,coach)).status,'updated');
 const replaced=db.prepare('SELECT id,details FROM athlete_program_sessions_v2 WHERE program_id=?').get(draftId);
 assert.notEqual(replaced.id,idFrom(unpublished));assert.equal(replaced.details,'Synthetic replacement');
 await put(athlete,[],0,409);
 assert.equal((await put(athlete,valid.slice(0,1),1)).revision,2);
 db.prepare("UPDATE coach_connections SET workspace_status='closed' WHERE id=?").run(connection);
 await get(coach,404);assert.deepEqual((await get(athlete)).entries,valid.slice(0,1));
 assert.equal(db.prepare('SELECT count(*) AS n FROM coach_notification_outbox').get().n,0);
 assert.equal(db.prepare('SELECT count(*) AS n FROM athlete_program_completions_v2').get().n,0);
});
