import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import Worker from "./worker.js";
const route="https://api.example.invalid/api/admin/owner-coach-decision-shadow";
const owner={id:"owner",role:"admin",is_super_admin:1};
const date=h=>new Date(Date.now()-h*3600000).toISOString();
function fixture(user=owner,flag="true"){
 const d=new DatabaseSync(":memory:");
 d.exec(`CREATE TABLE provider_profiles(id TEXT,user_id TEXT,provider_type TEXT,status TEXT,retains_athlete_workspace INT,submission_state TEXT,
 review_note TEXT,display_name TEXT,profile_photo_bytes BLOB,public_fields_json TEXT,specialties_json TEXT,program_durations_json TEXT,bio TEXT,updated_at TEXT,submitted_at TEXT,created_at TEXT);
 CREATE TABLE users(id TEXT,role TEXT,account_status TEXT,profile_visibility TEXT);
 CREATE TABLE user_notification_preferences(user_id TEXT,momo_auto_publish_enabled INT);
 CREATE TABLE momo_prepared_profiles(id TEXT,profile_id TEXT,profile_version TEXT);
 CREATE TABLE momo_bio_requests(profile_id TEXT,completed_at TEXT,requested_at TEXT);`);
 let queried=0;
 const env={MOMO_AUTO_APPROVE_COACHES:flag,DB:{prepare(sql){
  assert.match(sql,/^\s*(SELECT|WITH)\b/i);
  assert.doesNotMatch(sql,/\b(INSERT|UPDATE|DELETE)\s+(INTO|FROM|provider_profiles)\b/i);
  let args=[];return {bind(...v){args=v;return this;},async first(){return user;},async all(){queried++;return {results:d.prepare(sql).all(...args)};}};
 }},AI:{run(){throw Error("Unexpected provider call");}}};
 function add(id,{decision="pending",member=0,sub="submitted",age=72,privacy="public",bio="Actual bio",opt=1,photo="photo",submitAge=72}={}){
  d.prepare("INSERT INTO users VALUES(?,'provider','active',?)").run(id,privacy);
  d.prepare("INSERT INTO user_notification_preferences VALUES(?,?)").run(id,opt);
  d.prepare("INSERT INTO provider_profiles VALUES(?,?,'coach',?,?,?,'',?,?,'[\"profile_photo\",\"bio\",\"specialties\"]','[\"Running\"]','[1]',?,?,?,?)").run(id,id,decision,member,sub,"Private Name "+id,photo,bio,date(age),date(submitAge),date(72));
 }
 const req=(method="GET",auth=true)=>Worker.fetch(new Request(route,{method,headers:auth?{Authorization:"Bearer synthetic-admin-shadow-000000000001"}:{}}),env,{});
 return {add,req,d,queries:()=>queried};
}
test("owner-only, GET-only and read-only",async()=>{
 for(const user of [{id:"legacy",role:"admin"},{id:"limited",role:"admin",is_super_admin:0},{id:"coach",role:"provider",is_super_admin:1}]){
  const f=fixture(user);assert.equal((await f.req()).status,403);assert.equal(f.queries(),0);
 }
 const f=fixture();
 assert.equal((await f.req("GET",false)).status,401);
 assert.equal((await f.req("POST")).status,405);
 assert.equal(f.queries(),0);
});
test("committed coach decision and exact eligibility shadow exclude drafts and track only recent submissions",async()=>{
 const f=fixture();
 f.add("appro",{decision:"approved"});
 f.add("rej",{decision:"rejected"});
 f.add("converted",{member:1});
 f.add("working",{age:2});
 f.add("eligible");
 f.add("private",{privacy:"private"});
 f.add("optout",{opt:0});
 f.add("no-photo",{photo:null});
 f.add("draft",{sub:"draft"});
 f.add("older",{submitAge:800});
 f.add("bio",{bio:"Profile awaiting completion by the provider."});
 const r=await f.req();
 assert.equal(r.status,200);
 assert.equal(r.headers.get("Cache-Control"),"no-store");
 const payload=await r.json();
 assert.equal(payload.mode,"shadow_read_only");
 assert.deepEqual(payload.counts,{approved:1,rejected:1,manual_review:1,policy_disabled:0,requirements_unmet:3,quiet_period:1,bio_review:1,eligible_next_cycle:1});
 assert.doesNotMatch(JSON.stringify(payload),/Private Name|converted/);
 assert.equal(f.d.prepare("SELECT status FROM provider_profiles WHERE id='eligible'").get().status,"pending");
});
test("policy off remains authoritative and never changes stored decisions",async()=>{
 const f=fixture(owner,"false");f.add("eligible");f.add("converted",{member:1});
 const payload=await (await f.req()).json();
 assert.equal(payload.policy_enabled,false);
 assert.equal(payload.counts.policy_disabled,1);
 assert.equal(payload.counts.manual_review,1);
 assert.equal(payload.counts.eligible_next_cycle,0);
});
