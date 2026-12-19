import {test} from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import Worker from "./worker.js";
const route="https://api.example.invalid/api/admin/owner-registration-notices";
const token="synthetic-admin-test-token-00000001";
const owner={id:"owner",role:"admin",is_super_admin:1};
const iso=offset=>new Date(Date.now()+offset).toISOString();
function dbFixture(user=owner){
 const db=new DatabaseSync(":memory:");
 db.exec(`CREATE TABLE users(id TEXT PRIMARY KEY,role TEXT,created_at TEXT,email TEXT);
 CREATE TABLE provider_profiles(id TEXT PRIMARY KEY,user_id TEXT,provider_type TEXT,retains_athlete_workspace INTEGER,submitted_at TEXT,submission_state TEXT,display_name TEXT);
 CREATE TABLE ai_brain_outbox(id TEXT PRIMARY KEY,event_key TEXT UNIQUE,kind TEXT,status TEXT,subject TEXT,recipient TEXT,body TEXT);
 CREATE TABLE management_notification_reads(user_id TEXT,category TEXT,entity_id TEXT,read_at TEXT,PRIMARY KEY(user_id,category,entity_id));`);
 const env={DB:{prepare(sql){
   let args=[];return {bind(...values){args=values;return this;},async first(){if(sql.includes("FROM sessions s"))return user;return db.prepare(sql).get(...args);},async all(){return {results:db.prepare(sql).all(...args)};},async run(){return {meta:{changes:db.prepare(sql).run(...args).changes}};}};
 }}};
 const req=(method="GET",body,auth=true)=>Worker.fetch(new Request(route,{method,headers:auth?{Authorization:"Bearer "+token,"Content-Type":"application/json"}:{},body:body===undefined?undefined:JSON.stringify(body)}),env,{});
 return {req,db,env};
}
test("server rejects anonymous, coach, delegated and legacy admin sessions",async()=>{
 assert.equal((await dbFixture().req("GET",undefined,false)).status,401);
 for(const user of [{role:"provider",is_super_admin:1},{role:"admin",is_super_admin:0},{role:"admin"}]){
   assert.equal((await dbFixture(user).req()).status,403);
   assert.equal((await dbFixture(user).req("PATCH",{through:iso(0)})).status,403);
 }
});
test("direct and existing account notices use committed lifecycle, ignore drafts, and expose no PII",async()=>{
 const f=dbFixture(),a=iso(-60_000),b=iso(-30_000);
 const u=f.db.prepare("INSERT INTO users VALUES(?,?,?,?)");
 u.run("regular","provider",a,"private@example.invalid");u.run("member","provider",a,"private@example.invalid");
 u.run("old","provider",iso(-40*86400000),"private@example.invalid");u.run("admin","admin",a,"private@example.invalid");
 const ins=f.db.prepare("INSERT INTO provider_profiles VALUES(?,?,?,?,?,?,?)");
 ins.run("profile","regular","coach",0,a,"submitted","PRIVATE-NAME");ins.run("draft","member","coach",1,null,"draft","PRIVATE-NAME");
 f.db.prepare("INSERT INTO ai_brain_outbox VALUES(?,?,?,?,?,?,?)").run("o","registration:regular","registration","sent","MZ AI Brain: new Sports Coach registration","private@example.invalid","secret body");
 let body=await (await f.req()).json();
 assert.equal(body.unread,2);
 assert.deepEqual(body.notices.map(n=>[n.kind,n.email_status]).sort(),[["coach_registration","accepted"],["registration","not_recorded"]]);
 f.db.prepare("UPDATE provider_profiles SET submitted_at=?,submission_state='submitted' WHERE id='draft'").run(b);
 body=await (await f.req()).json();
 assert.equal(body.unread,3);
 assert.equal(body.notices[0].kind,"coach_application");
 assert.equal(body.notices[0].email_status,"not_recorded");
 f.db.exec("UPDATE provider_profiles SET display_name='PRIVATE EDIT' WHERE id='draft'");
 const response=await f.req();
 assert.match(response.headers.get("Cache-Control"),/no-store/);
 const raw=await response.text();
 assert.equal(JSON.parse(raw).unread,3);
 assert.doesNotMatch(raw,/private|PRIVATE|regular|member|o@example|secret body/);
 assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM ai_brain_outbox").get().n,1);
});
test("mark through a snapshot is idempotent, per owner, and does not mark newer records",async()=>{
 const f=dbFixture();
 f.db.prepare("INSERT INTO users VALUES('a','provider',?,NULL)").run(iso(-60_000));
 const through=(await (await f.req()).json()).through;
 assert.equal((await f.req("PATCH",{through:iso(60_000)})).status,400);
 f.db.prepare("INSERT INTO users VALUES('b','provider',?,NULL)").run(new Date(Date.parse(through)+1).toISOString());
 assert.equal((await (await f.req("PATCH",{through})).json()).marked,1);
 assert.equal((await (await f.req("PATCH",{through})).json()).marked,0);
 await new Promise(r=>setTimeout(r,4));
 const after=await (await f.req()).json();
 assert.equal(after.unread,1);
 assert.equal(after.notices[0].seen,false);assert.equal(after.notices[1].seen,true);
 assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM users").get().n,2);
 assert.equal(f.db.prepare("SELECT COUNT(*) AS n FROM ai_brain_outbox").get().n,0);
});
