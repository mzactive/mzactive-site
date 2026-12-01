import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import worker from './worker.js';

function makeEnv() {
  const db = new DatabaseSync(':memory:');
  const migrations = new URL('./migrations/', import.meta.url);
  for (const file of readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort((a, b) => parseInt(a) - parseInt(b))) {
    db.exec(readFileSync(new URL(file, migrations), 'utf8'));
  }
  const env = {
    DATA_COLLECTION_ENABLED: 'true',
    ADMIN_EMAILS: 'admin@example.test',
    ADMIN_SETUP_KEY: 'local-setup-key',
    PUBLIC_ORIGINS: 'https://mzactive.com',
    DB: {
      prepare(sql) {
        const stmt = db.prepare(sql);
        let params = [];
        return {
          bind(...values) { params = values; return this; },
          first() { return stmt.get(...params); },
          all() { return { results: stmt.all(...params) }; },
          run() { return { meta: stmt.run(...params) }; },
        };
      },
      batch(statements) {
        db.exec('BEGIN');
        try { const results = statements.map((statement) => statement.run()); db.exec('COMMIT'); return results; }
        catch (error) { db.exec('ROLLBACK'); throw error; }
      },
    },
  };
  return { db, env };
}

async function call(env, path, method = 'GET', body, token, expected = 200) {
  const headers = body?.email === env.ADMIN_EMAILS && method === 'POST' && path === 'auth/register'
    ? { 'x-admin-setup-key': env.ADMIN_SETUP_KEY } : {};
  if (token) headers.authorization = 'Bearer ' + token;
  const response = await worker.fetch(new Request('https://api.example.test/api/' + path, {
    method, headers, body: body ? JSON.stringify(body) : undefined,
  }), env);
  const text = await response.text();
  assert.equal(response.status, expected, method + ' ' + path + ' → ' + text);
  return text ? JSON.parse(text) : {};
}

test('featured coaches are ordered, administrator controlled, and independent of the directory', async()=>{
 const {db,env}=makeEnv();
 try {
   const register=async(email,type)=>call(env,'auth/register','POST',{email,password:'feature-selection-test-password',consent:true,...(type?{provider_type:type}:{})},null,201);
   const admin=await register(env.ADMIN_EMAILS);
   const coachA=await register('alpha@example.test','coach');
   const coachB=await register('beta@example.test','coach');
   const coachC=await register('gamma@example.test','coach');
   const ids=[];
   for(const [email,label] of [['alpha@example.test','Alpha'],['beta@example.test','Beta'],['gamma@example.test','Gamma']]){
     const user=db.prepare('SELECT id FROM users WHERE email=?').get(email);
     db.prepare("UPDATE users SET account_status='active',profile_visibility='public' WHERE id=?").run(user.id);
     db.prepare("UPDATE provider_profiles SET status='approved',verified=1,display_name=? WHERE user_id=?").run(label,user.id);
     ids.push(db.prepare('SELECT id FROM provider_profiles WHERE user_id=?').get(user.id).id);
   }
   const [a,b,c]=ids;
   const list=async(path='providers?featured=1')=>(await call(env,path)).providers.map(p=>p.id);
   assert.deepEqual(await list(),ids);
   db.prepare('UPDATE provider_profiles SET verified=0 WHERE id=?').run(b);
   assert.deepEqual(await list(),[a,c]);
   assert.deepEqual(await list('providers'),ids);
   await call(env,'admin/featured-coaches','PUT',{coach_ids:[b]},admin.token,400);
   db.prepare('UPDATE provider_profiles SET verified=1 WHERE id=?').run(b);
   assert.deepEqual((await call(env,'admin/featured-coaches','GET',undefined,admin.token)).coach_ids,ids);
   await call(env,'admin/featured-coaches','GET',undefined,null,401);
   await call(env,'admin/featured-coaches','PUT',{coach_ids:[c,a]},coachA.token,403);
   await call(env,'admin/featured-coaches','PUT',{coach_ids:[a,a]},admin.token,400);
   await call(env,'admin/featured-coaches','PUT',{coach_ids:['unknown']},admin.token,400);
   await call(env,'admin/featured-coaches','PUT',{coach_ids:[c,a]},admin.token);
   assert.deepEqual(await list(),[c,a]);
   assert.deepEqual(await list('providers'),ids);
   assert.deepEqual((await call(env,'admin/featured-coaches','GET',undefined,admin.token)).coach_ids,[c,a]);
   db.prepare("UPDATE provider_profiles SET status='pending' WHERE id=?").run(c);
   assert.deepEqual(await list(),[a]);
   await call(env,'admin/featured-coaches','PUT',{coach_ids:[c]},admin.token,400);
   await call(env,'admin/featured-coaches','PUT',{coach_ids:[]},admin.token);
   assert.deepEqual(await list(),[]);
   assert.deepEqual(await list('providers'),[a,b]);
   assert.equal(db.prepare("SELECT COUNT(*) AS n FROM account_events WHERE action='homepage_featured_coaches_changed'").get().n,2);
 } finally{db.close()}
});

test('card portrait derivatives preserve original photos and respect source version and privacy', async()=>{
 const {db,env}=makeEnv();
 try {
   await call(env,'auth/register','POST',{email:'portrait@example.test',password:'feature-selection-test-password',consent:true,provider_type:'coach'},null,201);
   const user=db.prepare('SELECT id FROM users WHERE email=?').get('portrait@example.test');
   const id=db.prepare('SELECT id FROM provider_profiles WHERE user_id=?').get(user.id).id;
   const original=Buffer.from([255,216,255,1,255,217]), card=Buffer.from([255,216,255,2,255,217]);
   db.prepare("UPDATE users SET account_status='active',profile_visibility='public' WHERE id=?").run(user.id);
   db.prepare("UPDATE provider_profiles SET status='approved',profile_photo_bytes=?,profile_photo_content_type='image/jpeg',profile_photo_updated_at='v1',public_fields_json=? WHERE id=?").run(original,JSON.stringify(['profile_photo']),id);
   db.prepare("INSERT INTO provider_card_photos(provider_id,source_updated_at,bytes,created_at) VALUES(?,?,?,?)").run(id,'v1',card,new Date().toISOString());
   const get=async suffix=>worker.fetch(new Request('https://api.example.test/api/providers/'+id+'/'+suffix),env);
   assert.deepEqual(Buffer.from(await (await get('card-photo')).arrayBuffer()),card);
   assert.deepEqual(Buffer.from(await (await get('photo')).arrayBuffer()),original);
   db.prepare("UPDATE provider_profiles SET profile_photo_updated_at='v2' WHERE id=?").run(id);
   assert.deepEqual(Buffer.from(await (await get('card-photo')).arrayBuffer()),original);
   db.prepare("UPDATE provider_profiles SET public_fields_json='[]' WHERE id=?").run(id);
   assert.equal((await get('card-photo')).status,404);
   db.prepare("UPDATE provider_profiles SET public_fields_json=? WHERE id=?").run(JSON.stringify(['profile_photo']),id);
   db.prepare("UPDATE users SET profile_visibility='private' WHERE id=?").run(user.id);
   assert.equal((await get('card-photo')).status,404);
 } finally {db.close()}
});
