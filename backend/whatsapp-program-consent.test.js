import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { athleteWhatsAppProgramConsentApi, coachWhatsAppProgramConsentApi, PURPOSE, VERSION } from "./whatsapp-program-consent.js";

const root="https://fixture.invalid";
const id=n=>"00000000-0000-4000-8000-"+String(n).padStart(12,"0");
const athlete=id(1), activeCoach=id(2), otherCoach=id(3), secondAthlete=id(4), pacer=id(5);
const versionBody={granted:true,consent_version:VERSION,language:"en"};
const migration=readFileSync(new URL("./migrations/0092_whatsapp_program_consent_preview.sql",import.meta.url),"utf8");
const privateRoute="/api/me/whatsapp-program-consent";
const coachRoute="/api/dashboard/whatsapp-program-consent";
const user=id=>({id,role:"provider"});

function setup(t,{flag="true",production=false}={}){
  const sql=new DatabaseSync(":memory:");t.after(()=>sql.close());
  sql.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT,account_status TEXT);
    CREATE TABLE provider_profiles(user_id TEXT,status TEXT,provider_type TEXT);
    CREATE TABLE coach_connections(coach_user_id TEXT,athlete_user_id TEXT,status TEXT,workspace_status TEXT);`);
  for(const existing of [athlete,activeCoach,otherCoach,secondAthlete,pacer])sql.prepare("INSERT INTO users VALUES(?,'provider','active')").run(existing);
  for(const [existing,type] of [[activeCoach,"coach"],[otherCoach,"coach"],[pacer,"pacer"]])sql.prepare("INSERT INTO provider_profiles VALUES(?,'approved',?)").run(existing,type);
  sql.prepare("INSERT INTO coach_connections VALUES(?,?,'accepted','active')").run(activeCoach,athlete);
  sql.prepare("INSERT INTO coach_connections VALUES(?,?,'accepted','active')").run(pacer,athlete);
  sql.exec(migration);
  let instant=Date.parse("2026-12-05T13:00:00Z");
  const env={DATA_COLLECTION_ENABLED:production?"true":"false",WHATSAPP_PROGRAM_CONSENT_PREVIEW:flag,DB:{prepare(query){
    return {bind(...args){return {
      async first(){return sql.prepare(query).get(...args)||null;},
      async run(){return sql.prepare(query).run(...args);},
    };}};
  }}};
  const deps={reply:(_request,_env,body,status=200)=>({status,body}),readJson:req=>req.json(),now:()=>instant};
  const req=(path,method,body)=>new Request(root+path,{method,...(body?{body:JSON.stringify(body)}:{})});
  const self=(method="GET",body,actor=user(athlete),query="")=>athleteWhatsAppProgramConsentApi(req(privateRoute+query,method,body),env,actor,deps);
  const coach=(actor=user(activeCoach),target=athlete,method="GET",query)=>coachWhatsAppProgramConsentApi(req(coachRoute+(query??("?athlete_user_id="+target)),method),env,actor,deps);
  const audit=()=>sql.prepare("SELECT athlete_user_id,purpose,consent_version,decision,language,recorded_at FROM athlete_whatsapp_program_consent_events ORDER BY id ASC").all().map(row=>({...row}));
  return {env,self,coach,audit,sql,advance:()=>{instant+=60_000;}};
}

test("production remains unavailable even with preview flag; preview grant is off by default",async t=>{
  const prod=setup(t,{production:true});
  assert.equal((await prod.self()).status,404);
  assert.equal((await prod.self("PUT",versionBody)).status,404);
  assert.equal((await prod.coach()).status,404);
  const off=setup(t,{flag:"false"});
  const fresh=await off.self();assert.equal(fresh.body.grant_enabled,false);assert.equal(fresh.body.state,"not_granted");
  assert.equal(fresh.body.sendable,false);assert.equal((await off.self("PUT",versionBody)).status,404);
  assert.equal((await off.coach()).status,404);assert.deepEqual(off.audit(),[]);
});

test("athlete explicitly opts in for the current version, never binds a number or enables sending",async t=>{
  const h=setup(t);
  const initial=await h.self();assert.equal(initial.body.state,"not_granted");assert.equal(initial.body.phone_verification_available,false);
  assert.match(initial.body.disclosure.ar,/برامجي التدريبية/);assert.match(initial.body.preview_notice.en,/No WhatsApp messages/);
  for(const bad of [{granted:false,consent_version:VERSION,language:"en"},{...versionBody,consent_version:"stale"},{...versionBody,language:"fr"},{...versionBody,phone:"not-accepted"},{...versionBody,athlete_user_id:secondAthlete}]){
    assert.equal((await h.self("PUT",bad)).status,400);
  }
  assert.equal((await h.self("PUT",versionBody,user(athlete),"?athlete_user_id="+secondAthlete)).status,400);
  const yes=await h.self("PUT",{...versionBody,language:"ar"});
  assert.equal(yes.body.state,"consent_recorded_unlinked");assert.equal(yes.body.sendable,false);
  assert.equal(yes.body.language,"ar");assert.equal(yes.body.recorded_at,"2026-12-05T13:00:00.000Z");
  assert.deepEqual(h.audit(),[{athlete_user_id:athlete,purpose:PURPOSE,consent_version:VERSION,decision:"granted",language:"ar",recorded_at:yes.body.recorded_at}]);
  assert.equal((await h.self("GET",undefined,user(secondAthlete))).body.state,"not_granted");
});

test("grant and revoke are idempotent, and pending preview can be revoked after opt-in is disabled",async t=>{
  const h=setup(t);
  assert.equal((await h.self("DELETE")).body.state,"not_granted");assert.deepEqual(h.audit(),[]);
  const first=await h.self("PUT",versionBody);
  h.advance();
  assert.deepEqual(await h.self("PUT",versionBody),first);
  h.env.WHATSAPP_PROGRAM_CONSENT_PREVIEW="false";
  const revoked=await h.self("DELETE");
  assert.equal(revoked.body.state,"revoked");assert.equal(revoked.body.grant_enabled,false);
  assert.equal(revoked.body.recorded_at,"2026-12-05T13:01:00.000Z");assert.equal(revoked.body.sendable,false);
  h.advance();assert.deepEqual(await h.self("DELETE"),revoked);
  assert.deepEqual(h.audit().map(row=>[row.decision,row.language]),[["granted","en"],["revoked","en"]]);
});

test("coach cannot create or revoke athlete consent, approved coach only reads current scoped state",async t=>{
  const h=setup(t);
  assert.equal((await h.self("PUT",versionBody,user(activeCoach))).status,403);
  assert.equal((await h.self("GET",undefined,null)).status,401);
  assert.equal((await h.coach(user(activeCoach),athlete,"PUT")).status,405);
  assert.equal((await h.coach(user(activeCoach),athlete,"DELETE")).status,405);
  assert.equal((await h.coach(user(otherCoach))).status,403);
  assert.equal((await h.coach(user(pacer))).status,403);
  assert.equal((await h.coach(user(activeCoach),secondAthlete)).status,403);
  assert.equal((await h.coach(user(activeCoach),athlete,"GET","")).status,400);
  assert.deepEqual((await h.coach()).body,{state:"not_granted",sendable:false});
  await h.self("PUT",versionBody);
  assert.deepEqual((await h.coach()).body,{state:"consent_recorded_unlinked",sendable:false});
  await h.self("DELETE");
  assert.deepEqual((await h.coach()).body,{state:"not_granted",sendable:false});
});

test("suspension, expired relationship and unapproved coaches cannot read the consent",async t=>{
  const h=setup(t);await h.self("PUT",versionBody);
  h.sql.prepare("UPDATE coach_connections SET workspace_status='closed' WHERE coach_user_id=?").run(activeCoach);
  assert.equal((await h.coach()).status,403);
  h.sql.prepare("UPDATE coach_connections SET workspace_status='active' WHERE coach_user_id=?").run(activeCoach);
  h.sql.prepare("UPDATE provider_profiles SET status='pending' WHERE user_id=?").run(activeCoach);
  assert.equal((await h.coach()).status,403);
  h.sql.prepare("UPDATE provider_profiles SET status='approved' WHERE user_id=?").run(activeCoach);
  h.sql.prepare("UPDATE users SET account_status='suspended' WHERE id=?").run(athlete);
  assert.equal((await h.coach()).status,403);
  assert.equal((await h.self()).status,403);
});
