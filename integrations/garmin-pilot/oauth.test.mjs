import test from 'node:test';
import assert from 'node:assert/strict';
import {makeGarminPilot, activitySummary} from './oauth.mjs';
const session = {userId:'synthetic-owner',binding:'synthetic-session'};
function setup(overrides={}) {
  let now=1000;
  const rows=new Map(), calls=[];
  const store={
    async insertPending(key,row){ rows.set(key,row); },
    async consumePending(key,owner,binding,at){
      const r=rows.get(key);
      if (!r || r.ownerId!==owner || r.binding!==binding || r.expiresAt<=at) return null;
      rows.delete(key); return r;
    },
  };
  const api=makeGarminPilot({enabled:true,ownerId:session.userId,clientId:'synthetic-client',clientSecret:'synthetic-secret',
    redirectUri:'https://pilot.example.test/oauth/callback',store,clock:()=>now,
    request:async(url,init)=>{
      calls.push({url,init});
      if(url.includes('/token')) return Response.json({access_token:'synthetic-access'});
      if(url.endsWith('/permissions')) return Response.json(overrides.permissions??['ACTIVITY_EXPORT']);
      return Response.json({userId:'fixture-garmin'});
    },...overrides});
  const start=async()=>new URL(await api.start(session,{acceptedNotice:true}));
  return {api,calls,rows,start,advance:()=>{now+=600001;}};
}
const callbackParams = (url, extra={code:'synthetic-code'})=>new URLSearchParams({state:url.searchParams.get('state'),...extra});
test('pilot off, unauthorized user and missing consent are rejected',async()=>{
  await assert.rejects(setup({enabled:false}).start(),/pilot_disabled/);
  const {api,rows}=setup();
  await assert.rejects(api.start({...session,userId:'other'},{acceptedNotice:true}),/not_allowed/);
  await assert.rejects(api.start(session),/consent_required/);
  assert.equal(rows.size,0);
});
test('PKCE verifier is bound to challenge, secret stays server-side, and replay fails',async()=>{
  const {api,start,calls}=setup(), url=await start(), p=callbackParams(url);
  assert.equal(url.origin,'https://connect.garmin.com');
  assert.ok(!url.href.includes('synthetic-secret'));
  const result=await api.callback(session,p);
  const body=calls[0].init.body;
  const hash=Buffer.from(await crypto.subtle.digest('SHA-256',Buffer.from(body.get('code_verifier')))).toString('base64url');
  assert.equal(hash,url.searchParams.get('code_challenge'));
  assert.equal(body.get('redirect_uri'),url.searchParams.get('redirect_uri'));
  assert.equal(result.garminUserId,'fixture-garmin');
  await assert.rejects(api.callback(session,p),/invalid_state/);
  assert.equal(calls.length,3);
});
test('wrong session or expired state never contacts Garmin',async()=>{
  const {api,start,calls,advance}=setup(), p=callbackParams(await start());
  await assert.rejects(api.callback({...session,binding:'another'},p),/invalid_state/);
  advance(); await assert.rejects(api.callback(session,p),/invalid_state/);
  assert.equal(calls.length,0);
});
test('denial consumes state without contacting Garmin',async()=>{
  const {api,start,calls}=setup(), url=await start();
  await assert.rejects(api.callback(session,callbackParams(url,{error:'access_denied'})),/consent_not_granted/);
  await assert.rejects(api.callback(session,callbackParams(url)),/invalid_state/);
  assert.equal(calls.length,0);
});
test('missing Activity Export stops before retrieving identity',async()=>{
  const {api,start,calls}=setup({permissions:['HEALTH_EXPORT']});
  await assert.rejects(api.callback(session,callbackParams(await start())),/activity_consent_missing/);
  assert.equal(calls.length,2);
});
test('activity mapping only accepts matching athlete and strips GPS and health fields',()=>{
  const row={userId:'a',summaryId:'s',activityType:'RUNNING',startTimeInSeconds:1700000000,durationInSeconds:1500,distanceInMeters:5000,heartRate:160,startingLatitudeInDegree:25};
  assert.equal(activitySummary(row,'b'),null);
  assert.equal(activitySummary({...row,durationInSeconds:-1},'a'),null);
  assert.deepEqual(activitySummary(row,'a'),{id:'s',sport:'RUNNING',startTimeInSeconds:1700000000,durationInSeconds:1500,distanceInMeters:5000,paceSecPerKm:300});
});
