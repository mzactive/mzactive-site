const test=require("node:test"), assert=require("node:assert/strict"), fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8");
const source=read("assets/js/admin-office-nora-voice.js");
const done={preset:"isak.operations_review.v1",status:"completed",finished_at:"2026-12-19T12:00:00.000Z",result:{open_booking_requests:4,pending_administrator_reviews:0,unsafe:"do not read"}};
const tick=()=>new Promise(r=>setImmediate(r));
function harness({state=done, language="en", voices=[{lang:"en-US",localService:true}], defer=false}={}){
 const calls=[],speech=[],events=[],stops=[];
 class Element{constructor(){this.children=[];this.textContent="";}append(...args){this.children.push(...args);}setAttribute(k,v){this[k]=v;}dispatchEvent(event){events.push(event);}}
 const scope={AbortController,setTimeout,clearTimeout,CustomEvent:class{constructor(type,{detail}){this.type=type;this.detail=detail;}},
  document:{createElement:()=>new Element()},
  window:{matchMedia:()=>({matches:true}),SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
   speechSynthesis:{getVoices:()=>voices,speak:u=>speech.push(u),cancel:()=>stops.push("stop")}}};
 vm.runInNewContext(source,scope);
 const root=new Element();let resolve;
 const stop=scope.window.MZAOfficeNoraVoice.mount(root,async(route,options)=>{
   calls.push({route,...options});
   return defer?new Promise(r=>resolve=()=>r({task:state})):{task:state};
 },language);
 const [button,silence,replay,text,status]=root.children[0].children;
 return {calls,speech,events,stops,button,silence,replay,text,status,stop,resolve:()=>resolve()};
}
test("audio is user initiated, current and local-only; events are native and never invent visemes",async()=>{
 const f=harness({voices:[{lang:"en-GB",localService:false},{lang:"en-US",localService:true}]});
 assert.equal(f.calls.length,0);assert.equal(f.speech.length,0);
 f.button.onclick();f.button.onclick();
 await tick();
 assert.equal(f.calls.length,1);
 assert.equal(f.calls[0].route,"admin/office-desk");assert.equal(f.calls[0].method,undefined);
 assert.equal(f.speech.length,1);const u=f.speech[0];
 assert.equal(u.voice.lang,"en-US");assert.equal(u.voice.localService,true);
 assert.match(u.text,/Open booking requests: 4.*admin review: 0/);assert.doesNotMatch(u.text,/do not read/);
 assert.equal(f.text.textContent,u.text);assert.equal(f.events.length,0);
 u.onstart({elapsedTime:0});u.onboundary({name:"word",charIndex:4,charLength:2,elapsedTime:.2});
 assert.deepEqual(f.events.map(x=>x.detail.phase),["start","boundary"]);
 assert.equal(f.events[1].detail.charIndex,4);assert.equal(f.events[1].detail.viseme,null);assert.equal(f.events[1].detail.reducedMotion,true);
 f.stop();
 assert.deepEqual(f.stops,["stop"]);assert.equal(f.events[2].detail.phase,"cancel-request");
 u.onend({elapsedTime:2});assert.equal(f.events.length,3);
});
test("Arabic is Modern Standard Arabic text; a remote, unknown or wrong-language voice never speaks",async()=>{
 const f=harness({language:"ar",voices:[{lang:"ar-QA",localService:false},{lang:"ar-SA"},{lang:"en-GB",localService:true}]});
 f.button.onclick();await tick();
 assert.match(f.text.textContent,/اكتملت مراجعة العمليات/);
 assert.equal(f.speech.length,0);assert.match(f.status.textContent,/لا يتوفر صوت محلي/);
 f.stop();
 const local=harness({language:"ar",voices:[{lang:"ar-SA",localService:true}]});
 local.button.onclick();await tick();
 assert.equal(local.speech.length,1);assert.equal(local.speech[0].lang,"ar-SA");
 local.stop();
});
test("pending, blocked, unknown data and closure never start speech",async()=>{
 for(const [state,words] of [[{...done,status:"queued"},/not complete/],[{...done,status:"blocked"},/blocked/],[{...done,result:null},/unavailable/],[null,/No completed/]]){
   const f=harness({state});f.button.onclick();await tick();
   assert.match(f.text.textContent,words);assert.equal(f.speech.length,0);f.stop();
 }
 const late=harness({defer:true});
 late.button.onclick();late.stop();
 assert.equal(late.calls[0].signal.aborted,true);
 late.resolve();await tick();assert.deepEqual(late.speech,[]);assert.deepEqual(late.events,[]);
});
test("browser refusal keeps readable result and a gesture replay; integration only opts in for Nora",async()=>{
 const f=harness();f.button.onclick();await tick();
 f.speech[0].onerror();assert.equal(f.replay.hidden,false);assert.match(f.text.textContent,/Open booking requests: 4/);
 f.replay.onclick();assert.equal(f.speech.length,2);
 f.speech[1].onstart();f.speech[1].onend();
 assert.deepEqual(f.events.map(x=>x.detail.phase),["error","start","end"]);
 f.stop();
 assert.match(read("assets/js/admin-office-room.js"),/if\(id==="nora"\)\{cancelDesk=officeSummary\.mountDesk\(content,api,language,\{voice:true\}\)/);
 assert.match(read("assets/js/admin-ai-office.js"),/return \(\)=>\{stopVoice\?\.\(\);stop\(\);\}/);
});
