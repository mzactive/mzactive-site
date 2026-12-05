import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { coachProgramScheduleApi } from "./coach-program-schedules.js";

const CONFIRM = "2026-12-04T12:00:00.000Z";
const NOW = Date.parse("2026-12-05T12:00:00Z");
const WHEN = "2026-12-12T12:15:00Z";
const ROOT = "https://fixture.invalid/api/dashboard/program-schedules";
const uid = n => "00000000-0000-4000-8000-" + String(n).padStart(12,"0");
const coach=uid(1), other=uid(2), athlete=uid(3), athlete2=uid(4), program=uid(9), wrongProgram=uid(10);
const approved = {id:coach,role:"provider"};
const requestBody = {program_id:program,athlete_user_id:athlete,channel:"email",scheduled_for:WHEN,reviewed_program_updated_at:CONFIRM,review_confirmed:true};
const schema = readFileSync(new URL("./migrations/0091_coach_program_schedules.sql",import.meta.url),"utf8");

function setup(t,{flag="true",email=true}={}) {
  const sql = new DatabaseSync(":memory:");
  t.after(()=>sql.close());
  sql.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY, role TEXT, email TEXT, account_status TEXT);
    CREATE TABLE provider_profiles(user_id TEXT, status TEXT, provider_type TEXT);
    CREATE TABLE user_notification_preferences(user_id TEXT PRIMARY KEY,email_enabled INTEGER);
    CREATE TABLE coach_connections(coach_user_id TEXT, athlete_user_id TEXT,status TEXT,workspace_status TEXT);
    CREATE TABLE athlete_programs_v2(id TEXT PRIMARY KEY,coach_user_id TEXT,athlete_user_id TEXT,source TEXT,sent_at TEXT,updated_at TEXT,created_at TEXT);
    CREATE TABLE athlete_program_sessions_v2(id TEXT PRIMARY KEY,program_id TEXT);`);
  for (const id of [coach,other,athlete,athlete2]) sql.prepare("INSERT INTO users VALUES(?,'provider',?,'active')").run(id,`${id}@fixture.invalid`);
  for (const id of [coach,other]) sql.prepare("INSERT INTO provider_profiles VALUES(?,'approved','coach')").run(id);
  for (const id of [athlete,athlete2]) {
    sql.prepare("INSERT INTO coach_connections VALUES(?,?,'accepted','active')").run(coach,id);
    sql.prepare("INSERT INTO user_notification_preferences VALUES(?,1)").run(id);
  }
  sql.prepare("INSERT INTO athlete_programs_v2 VALUES(?,?,NULL,'coach',NULL,?,?)").run(program,coach,CONFIRM,CONFIRM);
  sql.prepare("INSERT INTO athlete_programs_v2 VALUES(?,?,NULL,'coach',NULL,?,?)").run(wrongProgram,other,CONFIRM,CONFIRM);
  sql.prepare("INSERT INTO athlete_program_sessions_v2 VALUES(?,?)").run(uid(20),program);
  sql.exec(schema);
  let inject, sequence=100;
  const env={PROGRAM_EMAIL_SCHEDULE_PREVIEW:flag,DB:{prepare(query){
    return {bind(...args){
      return {
        async first(){if(inject&&query.startsWith("INSERT INTO coach_program_schedules")){const fn=inject;inject=null;fn();}return sql.prepare(query).get(...args)||null;},
        async all(){return {results:sql.prepare(query).all(...args)};}
      };
    }};
  }}};
  const deps={reply:(_request,_env,data,status=200)=>({status,data}),readJson:req=>req.json(),emailDeliveryConfigured:()=>email,
    now:()=>NOW,randomId:()=>uid(sequence++),emailValue:s=>typeof s==="string"&&s.includes("@")?s.toLowerCase():""};
  const call=(method="GET",body=requestBody,user=approved,suffix="")=>coachProgramScheduleApi(
    new Request(ROOT+suffix,{method,...(method==="POST"?{body:JSON.stringify(body)}:{})}),env,user,deps);
  return {sql,call,beforeInsert:fn=>{inject=fn;}};
}

test("migration leaves pre-existing plans untouched; schedule preparation is disabled by default or without email transport",async t=>{
  for (const opts of [{flag:"false"},{email:false}]) {
    const {call,sql}=setup(t,opts);
    const get=await call();assert.deepEqual(get.data,{email_dispatch_enabled:false,preparation_enabled:false,schedules:[]});
    assert.equal((await call("POST")).status,503);
    assert.equal(sql.prepare("SELECT COUNT(*) n FROM athlete_programs_v2").get().n,2);
    assert.equal(sql.prepare("SELECT COUNT(*) n FROM coach_program_schedules").get().n,0);
  }
});

test("creates one private non-delivering draft and handles exact replay",async t=>{
  const {call,sql}=setup(t);
  const created=await call("POST");assert.equal(created.status,201);
  const {schedule}=created.data;
  assert.equal(schedule.status,"prepared");
  assert.equal(schedule.scheduled_for,"2026-12-12T12:15:00.000Z");
  assert.equal(schedule.reviewed_program_updated_at,CONFIRM);
  assert.equal(schedule.email,undefined);
  assert.equal(sql.prepare("SELECT sent_at FROM athlete_programs_v2 WHERE id=?").get(program).sent_at,null);
  assert.equal(sql.prepare("SELECT athlete_user_id FROM athlete_programs_v2 WHERE id=?").get(program).athlete_user_id,null);
  assert.deepEqual(await call("POST"),{status:200,data:{schedule}});
  assert.equal((await call("POST",{...requestBody,athlete_user_id:athlete2})).data.error,"program_already_scheduled");
  assert.equal((await call()).data.schedules.length,1);
  assert.deepEqual((await call("GET",undefined,{id:other,role:"provider"})).data.schedules,[]);
});

test("rejects cross-account, non-coach, unreviewed, already sent, and edited programs",async t=>{
  const {call,sql}=setup(t);
  const post=x=>call("POST",{...requestBody,...x});
  assert.equal((await call("POST",requestBody,{id:athlete,role:"provider"})).status,403);
  assert.equal((await post({program_id:wrongProgram})).status,404);
  assert.equal((await post({review_confirmed:false})).status,400);
  assert.equal((await post({reviewed_program_updated_at:"2026-12-03T00:00:00Z"})).data.error,"program_changed_review_again");
  sql.prepare("UPDATE athlete_programs_v2 SET athlete_user_id=?").run(athlete2);
  assert.equal((await call("POST")).data.error,"program_not_eligible_for_schedule");
  sql.prepare("UPDATE athlete_programs_v2 SET athlete_user_id=?,sent_at=?").run(athlete,CONFIRM);
  assert.equal((await call("POST")).data.error,"program_not_eligible_for_schedule");
  sql.exec("UPDATE athlete_programs_v2 SET sent_at=NULL,source='ai_coach_draft'");
  assert.equal((await call("POST")).data.error,"program_not_eligible_for_schedule");
});

test("requires canonical UTC, a date within the horizon, and the email channel without recipient overrides",async t=>{
  const {call}=setup(t);
  for(const scheduled_for of ["2026-12-06T09:00:00+03:00","2026-12-05T12:00:00Z","2027-04-12T12:15:00Z","2027-02-30T12:15:00Z","2026-12-06 09:00"]){
    assert.equal((await call("POST",{...requestBody,scheduled_for})).data.error,"invalid_schedule_time");
  }
  assert.equal((await call("POST",{...requestBody,channel:"whatsapp"})).status,400);
  assert.equal((await call("POST",{...requestBody,recipient_email:"wrong@fixture.invalid"})).status,400);
});

test("honors opted-out, missing preferences, suspended athlete and closed/declined relationships",async t=>{
  const {call,sql}=setup(t);
  const update=sql.prepare("UPDATE user_notification_preferences SET email_enabled=? WHERE user_id=?");
  update.run(0,athlete);assert.equal((await call("POST")).data.error,"athlete_email_not_enabled");
  sql.prepare("DELETE FROM user_notification_preferences WHERE user_id=?").run(athlete);
  assert.equal((await call("POST")).data.error,"athlete_email_not_enabled");
  sql.prepare("INSERT INTO user_notification_preferences VALUES(?,1)").run(athlete);
  sql.prepare("UPDATE users SET account_status='suspended' WHERE id=?").run(athlete);
  assert.equal((await call("POST")).data.error,"athlete_not_active_or_connected");
  sql.prepare("UPDATE users SET account_status='active' WHERE id=?").run(athlete);
  sql.prepare("UPDATE coach_connections SET workspace_status='closed' WHERE athlete_user_id=?").run(athlete);
  assert.equal((await call("POST")).data.error,"athlete_not_active_or_connected");
  sql.prepare("UPDATE coach_connections SET workspace_status='active',status='declined' WHERE athlete_user_id=?").run(athlete);
  assert.equal((await call("POST")).data.error,"athlete_not_active_or_connected");
});

test("rechecks live program revision and opt-out at atomic insert",async t=>{
  const {call,sql,beforeInsert}=setup(t);
  beforeInsert(()=>sql.prepare("UPDATE user_notification_preferences SET email_enabled=0 WHERE user_id=?").run(athlete));
  assert.equal((await call("POST")).data.error,"program_or_recipient_changed_review_again");
  sql.prepare("UPDATE user_notification_preferences SET email_enabled=1 WHERE user_id=?").run(athlete);
  beforeInsert(()=>sql.prepare("UPDATE athlete_programs_v2 SET updated_at=? WHERE id=?").run("2026-12-04T13:00:00.000Z",program));
  assert.equal((await call("POST")).data.error,"program_or_recipient_changed_review_again");
  assert.equal((await call()).data.schedules.length,0);
});

test("only the owning coach cancels; cancel is idempotent and releases unique preparation slot",async t=>{
  const {call}=setup(t);
  const first=(await call("POST")).data.schedule;
  assert.equal((await call("DELETE",undefined,{id:other,role:"provider"},"/"+first.id)).status,404);
  const ended=await call("DELETE",undefined,approved,"/"+first.id);
  assert.equal(ended.data.schedule.status,"cancelled");assert.equal(ended.data.schedule.cancelled_at,new Date(NOW).toISOString());
  assert.deepEqual(await call("DELETE",undefined,approved,"/"+first.id),ended);
  const replacement=await call("POST");
  assert.equal(replacement.status,201);assert.notEqual(replacement.data.schedule.id,first.id);
});
