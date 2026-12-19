import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import Worker from "./worker.js";
const migration=readFileSync(fileURLToPath(new URL("./migrations/0104_ghanem_coach_intake.sql",import.meta.url)),"utf8");
const owner={id:"owner",role:"admin",is_super_admin:1};
const at="2026-12-19T10:00:00.000Z", after="2026-12-19T10:30:00.000Z";
function fixture(user=owner, install=true){
 const d=new DatabaseSync(":memory:");
 d.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,account_status TEXT,email TEXT);
 CREATE TABLE provider_profiles(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),provider_type TEXT,
  display_name TEXT,status TEXT,submission_state TEXT NOT NULL DEFAULT 'submitted',submitted_at TEXT,created_at TEXT);`);
 const insert=(id,type="coach",submission="submitted")=>{
  d.prepare("INSERT INTO users VALUES(?,'active','private@example.invalid')").run(id);
  d.prepare("INSERT INTO provider_profiles VALUES(?,?,?,'Private coach','pending',?,NULL,?)").run("profile-"+id,id,type,submission,at);
 };
 const submit=(id)=>d.prepare("UPDATE provider_profiles SET submission_state='submitted',submitted_at=? WHERE user_id=?").run(after,id);
 const env={DB:{prepare(sql){
  let args=[];return {bind(...v){args=v;return this;},async first(){if(!sql.includes('FROM sessions s'))throw Error("Unexpected read");return user;},async all(){return {results:d.prepare(sql).all(...args)};}};
 }}};
 const req=(method="GET",auth=true)=>Worker.fetch(new Request("https://example.invalid/api/admin/coach-intake-assignments",{
  method,headers:auth?{Authorization:"Bearer synthetic-owner-coach-intake-test-01"}:{}
 }),env,{});
 if(install)d.exec(migration);
 return {d,req,insert,submit};
}
test("migration atomically persists direct coach assignment, ignores drafts, no duplicate on edit or later submit",async()=>{
 const f=fixture();f.insert("new");f.insert("new2","bodybuilding_coach");
 f.insert("draft","coach","draft");f.insert("pacer","pacer");
 assert.deepEqual(f.d.prepare("SELECT desk,assignee,source,status FROM coach_intake_assignments WHERE user_id='new'").get(),
  Object.assign(Object.create(null),{desk:"coaches",assignee:"ghanem",source:"coach_signup",status:"queued"}));
 assert.equal(f.d.prepare("SELECT count(*) AS n FROM coach_intake_assignments").get().n,2);
 f.submit("draft");f.submit("draft");f.submit("new");
 f.d.exec("UPDATE provider_profiles SET display_name='Changed' WHERE user_id='new'");
 assert.equal(f.d.prepare("SELECT count(*) AS n FROM coach_intake_assignments").get().n,3);
 assert.equal(f.d.prepare("SELECT source FROM coach_intake_assignments WHERE user_id='draft'").get().source,"coach_application");
 f.d.exec("BEGIN");
 f.insert("rollback");f.d.exec("ROLLBACK");
 assert.equal(f.d.prepare("SELECT source FROM coach_intake_assignments WHERE user_id='rollback'").get(),undefined);
});
test("migration replay is idempotent, has no backfill, and an old draft submits once",async()=>{
 const f=fixture(owner,false);
 f.insert("old");f.insert("unfinished","coach","draft");
 f.d.exec(migration);
 assert.equal(f.d.prepare("SELECT count(*) AS n FROM coach_intake_assignments").get().n,0);
 f.submit("unfinished");
 f.d.exec(migration);f.submit("unfinished");
 assert.equal(f.d.prepare("SELECT count(*) AS n FROM coach_intake_assignments").get().n,1);
 assert.equal(f.d.prepare("SELECT count(*) AS n FROM sqlite_schema WHERE type=\'trigger\' AND name LIKE \'coach_intake_after_%\'").get().n,2);
});
test("actual Worker owner-only GET; no names or identifiers, confirms stored state only",async()=>{
 for(const u of [{role:"provider",is_super_admin:1},{role:"admin"},{role:"admin",is_super_admin:0}])assert.equal((await fixture(u).req()).status,403);
 const f=fixture();assert.equal((await f.req("GET",false)).status,401);
 assert.equal((await f.req("POST")).status,405);
 f.insert("private-user");f.insert("draft","coach","draft");f.submit("draft");
 f.d.exec("UPDATE provider_profiles SET status='approved' WHERE user_id='draft'");
 const r=await f.req();assert.equal(r.status,200);assert.equal(r.headers.get("Cache-Control"),"no-store");
 const raw=await r.text(),body=JSON.parse(raw);
 assert.equal(body.assignee,"ghanem");assert.equal(body.total,2);
 assert.deepEqual(body.assignments[0],{source:"coach_application",status:"queued",assigned_at:after,profile_decision:"approved"});
 assert.doesNotMatch(raw,/private-user|private@example|Private coach|profile-draft|user_id|profile_id/);
 f.d.exec("UPDATE users SET account_status='deleted' WHERE id='draft'");
 assert.equal((await (await f.req()).json()).total,1);
});

test("actual new coach registration commits a profile defaulted to submitted and one assignment",async()=>{
 const f=fixture();
 f.d.exec(`
 ALTER TABLE users ADD password_hash TEXT;
 ALTER TABLE users ADD role TEXT;
 ALTER TABLE users ADD is_super_admin INTEGER;
 ALTER TABLE users ADD created_at TEXT;
 ALTER TABLE provider_profiles ADD retains_athlete_workspace INTEGER DEFAULT 0;
 ALTER TABLE provider_profiles ADD country TEXT;
 ALTER TABLE provider_profiles ADD city TEXT;
 ALTER TABLE provider_profiles ADD specialties_json TEXT;
 ALTER TABLE provider_profiles ADD languages_json TEXT;
 ALTER TABLE provider_profiles ADD bio TEXT;
 ALTER TABLE provider_profiles ADD experience_years INTEGER;
 ALTER TABLE provider_profiles ADD indicative_rate_qar INTEGER;
 ALTER TABLE provider_profiles ADD whatsapp_number TEXT;
 ALTER TABLE provider_profiles ADD whatsapp_public INTEGER;
 ALTER TABLE provider_profiles ADD social_links_json TEXT;
 ALTER TABLE provider_profiles ADD updated_at TEXT;
 CREATE TABLE ai_brain_settings(id INTEGER,notifications_enabled INTEGER);
 INSERT INTO ai_brain_settings VALUES(1,0);
 CREATE TABLE rate_limit_buckets(bucket TEXT PRIMARY KEY,window_start INT,request_count INT);
 CREATE TABLE sessions(token_hash TEXT,user_id TEXT,expires_at INT,created_at TEXT);
 CREATE TABLE user_management_permissions(user_id TEXT,permission_code TEXT);
 CREATE TABLE pacer_profiles(user_id TEXT,status TEXT);`);
 const db={prepare(sql){
   let args=[];return {bind(...values){args=values;return this;},
    async first(){return f.d.prepare(sql).get(...args);},
    async run(){return {meta:{changes:f.d.prepare(sql).run(...args).changes}};},
    actual(){return {meta:{changes:f.d.prepare(sql).run(...args).changes}};}
   };
  },async batch(statements){
   f.d.exec("BEGIN");
   try{const rs=statements.map(s=>s.actual());f.d.exec("COMMIT");return rs;}
   catch(e){f.d.exec("ROLLBACK");throw e;}
  }
 };
 const req=new Request("https://example.invalid/api/auth/register",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({
   email:"synthetic-intake@example.invalid",password:"!SyntheticOnly_A9-40",consent:true,
   provider_type:"coach",display_name:"Synthetic Coach",
 })});
 const got=await Worker.fetch(req,{DB:db,DATA_COLLECTION_ENABLED:"true"},{});
 assert.equal(got.status,201,JSON.stringify(await got.clone().json()));
 const profile=f.d.prepare("SELECT submission_state,submitted_at,created_at FROM provider_profiles").get();
 assert.equal(profile.submission_state,"submitted");assert.equal(profile.submitted_at,null);assert.ok(profile.created_at);
 const assignment=f.d.prepare("SELECT source,assignee,assigned_at FROM coach_intake_assignments").get();
 assert.equal(assignment.source,"coach_signup");assert.equal(assignment.assignee,"ghanem");assert.equal(assignment.assigned_at,profile.created_at);
 f.d.prepare("UPDATE provider_profiles SET submission_state='submitted',submitted_at=?").run(new Date().toISOString());
 assert.equal(f.d.prepare("SELECT count(*) AS n FROM coach_intake_assignments").get().n,1);
});

test("actual existing-account profile save routes only first completed application, not draft saves or repeats",async()=>{
 const athlete={id:"existing-athlete",role:"provider",is_super_admin:0,account_status:"active"};
 const f=fixture(athlete);f.insert(athlete.id,"coach","draft");
 for(const col of ["review_note","program_durations_json","qualifications","services_json","profile_photo_bytes","certificate_name","certificate_issuer","certificate_number","license_number","license_issuer","license_country","license_expires_on","license_status","pacer_details_json","updated_at","country","city","specialties_json","languages_json","bio","experience_years","indicative_rate_qar","whatsapp_number","whatsapp_public","social_links_json","public_fields_json","coaching_mode","license_review_note"]) f.d.exec("ALTER TABLE provider_profiles ADD "+col+" TEXT");
 f.d.exec("ALTER TABLE provider_profiles ADD retains_athlete_workspace INTEGER DEFAULT 1");
 const env={MOMO_AUTO_APPROVE_COACHES:"true",DATA_COLLECTION_ENABLED:"true",DB:{prepare(sql){
  let args=[];return {bind(...v){args=v;return this;},async first(){return sql.includes("FROM sessions s")?athlete:f.d.prepare(sql).get(...args);},
   async run(){return {meta:{changes:f.d.prepare(sql).run(...args).changes}};}};
 }}};
 const save=(action)=>Worker.fetch(new Request("https://example.invalid/api/me/profile",{
  method:"PUT",headers:{Authorization:"Bearer synthetic-athlete-coach-intake-0001","Content-Type":"application/json"},
  body:JSON.stringify({provider_type:"coach",display_name:"Synthetic Coach",program_durations:[1],action}),
 }),env,{});
 let response=await save("draft");
 assert.equal(response.status,200,JSON.stringify(await response.clone().json()));
 assert.equal(f.d.prepare("SELECT count(*) AS n FROM coach_intake_assignments").get().n,0);
 response=await save("submit");
 assert.equal(response.status,200,JSON.stringify(await response.clone().json()));
 assert.equal((await response.json()).status,"pending_review");
 assert.equal(f.d.prepare("SELECT source FROM coach_intake_assignments").get().source,"coach_application");
 await save("submit");
 assert.equal(f.d.prepare("SELECT count(*) AS n FROM coach_intake_assignments").get().n,1);
});
