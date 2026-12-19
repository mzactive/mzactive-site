'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');

const route='https://api.example.test/api/admin/office-summary';
const token='synthetic-admin-test-token-only-00000001';
const when='2026-12-18T15:00:00.000Z';
const privateValue='PRIVATE.TEST@example.invalid';
const admin={id:'test-admin', role:'admin', is_super_admin:1, email:privateValue};
const worker=import('../backend/worker.js').then(m=>m.default);

function envFor(user=admin,{productUnavailable=false, noIsakRecords=false}={}){
  const queries=[];
  const env={
    AI:{run(){throw Error('must never invoke any AI');}},
    EMAIL_FROM:'synthetic',RESEND_API_KEY:'synthetic-only',
    DB:{prepare(sql){
      assert.match(sql.trim(),/^SELECT\b/i,'the endpoint, including auth, is SELECT-only');
      queries.push(sql);
      const stmt={
        bind(...values){assert(values.every(x=>typeof x==='string'||Number.isInteger(x)));return stmt;},
        async first(){
          const extra={query_payload:privateValue,output_json:privateValue,message:privateValue};
          if(sql.includes('FROM sessions s'))return user;
          if(sql.includes('FROM booking_requests'))return {open_requests:0,requests_30d:3,...extra};
          if(sql.includes('FROM provider_profiles WHERE status'))return {submitted_profiles_pending:2,admin_emails_pending:0,admin_emails_failed:1,...extra};
          if(sql.includes('FROM run_iq_events')){if(productUnavailable)throw Error(privateValue);return {starts_30d:9,completed_30d:7,...extra};}
          if(sql.includes('FROM owner_agent_tasks'))return noIsakRecords?{created_at:null,waiting_approval:0}:{agent_type:'operations',status:'completed',created_at:when,waiting_approval:4,...extra};
          if(sql.includes('FROM ai_brain_reports'))return noIsakRecords?null:{report_date:'2026-12-18',created_at:when,email_status:'sent',...extra};
          throw Error('unexpected SELECT');
        },
        run(){throw Error('must not write database state');},
      };
      return stmt;
    }},
  };
  return {env,queries};
}
const fetchSummary=async (env,options={})=>(await worker).fetch(new Request(route,options),env,{waitUntil(){throw Error('must not schedule anything');}});
const headers={Authorization:'Bearer '+token};

test('HTTP route denies anonymous, limited/legacy admin and delegated member sessions',async ()=>{
  let r=envFor(null);
  assert.equal((await fetchSummary(r.env)).status,401);
  assert.equal(r.queries.length,0);
  for(const user of [null,{...admin,is_super_admin:0},{...admin,is_super_admin:undefined},{...admin,role:'provider'}]){
    r=envFor(user);
    const got=await fetchSummary(r.env,{headers});
    assert.equal(got.status,user?403:401);
    assert.equal(r.queries.length,1,'only check session; do not query office tables');
  }
});
test('HTTP route blocks mutations even for super-admin and returns aggregates only on GET',async ()=>{
  const r=envFor();
  for(const method of ['POST','PATCH','PUT','DELETE'])assert.equal((await fetchSummary(r.env,{method,headers})).status,405);
  assert.equal(r.queries.length,4,'only check session for denied mutation requests');
  const got=await fetchSummary(r.env,{headers});
  assert.equal(got.status,200);
  assert.match(got.headers.get('cache-control'),/no-store/);
  const body=await got.json();
  assert.deepEqual(body.sales,{open_requests:0,requests_30d:3});
  assert.deepEqual(body.operations,{submitted_profiles_pending:2,admin_emails_pending:0,admin_emails_failed:1});
  assert.deepEqual(body.product,{starts_30d:9,completed_30d:7});
  assert.deepEqual(body.isak,{analysis:{latest:{desk:'operations',at:when,status:'completed'},waiting_approval:4},report:{latest:{date:'2026-12-18',at:when,email_status:'sent'}},email_configured:true});
  assert.equal(JSON.stringify(body).includes(privateValue),false);
  assert.equal(JSON.stringify(body).includes('email_from'),false);
  assert.equal(r.queries.length,10,'five summary SELECTs per authorized GET only');
});
test('one unavailable source is not zero; missing Isak records are distinguished from source failure',async ()=>{
  const r=envFor(admin,{productUnavailable:true,noIsakRecords:true});
  const got=await fetchSummary(r.env,{headers});
  const body=await got.json();
  assert.equal(body.product,null);
  assert.equal(body.sales.open_requests,0);
  assert.deepEqual(body.isak.analysis,{latest:null,waiting_approval:0});
  assert.deepEqual(body.isak.report,{latest:null});
  assert.equal(JSON.stringify(body).includes(privateValue),false);
});
test('bilingual summary keeps desk personas in collapsed details and has no mutation controls',()=>{
  const where=(file)=>readFileSync(join(__dirname,'..',file),'utf8');
  const html=where('admin.html'),js=where('assets/js/admin.js');
  assert.match(html,/admin-ai-office\.js[^>]+><\/script><script defer src="assets\/js\/admin\.js/);
  assert.match(js,/office:'super_admin'/);
  assert.match(js,/TAB_PERMISSIONS\[id\]!=='super_admin'/);
  assert.match(js,/if\(tab==='office'\)\{\s*if\(!managementIsAdmin\)return;\s*window\.MZAOfficeSummary\.render\(root,await api\('admin\/office-summary'\),lang\.get\(\)\);/);
  class Element {
    constructor(tag){this.tag=tag;this.children=[];}
    append(...children){this.children.push(...children);}
  }
  const scope={window:{},document:{createElement:tag=>new Element(tag)}};
  vm.runInNewContext(where('assets/js/admin-ai-office.js'),scope);
  const collect=n=>[n,...n.children.flatMap(collect)];
  const dest=new Element('main');
  scope.window.MZAOfficeSummary.render(dest,{sales:{open_requests:0,requests_30d:3},product:null,isak:{analysis:{latest:null}}},'en');
  let nodes=collect(dest);
  assert.deepEqual(nodes.filter(n=>n.tag==='h3').map(n=>n.textContent),['Isak · management overview','Sales','Operations','Product','Coach Success']);
  assert.equal(nodes.some(n=>['button','form','input'].includes(n.tag)),false);
  assert.ok(nodes.some(n=>n.tag==='dd'&&n.textContent==='0'));
  assert.ok(nodes.some(n=>n.tag==='dd'&&n.textContent==='Unavailable'));
  assert.ok(nodes.some(n=>n.tag==='dd'&&n.textContent==='No record yet'));
  assert.ok(nodes.some(n=>n.textContent?.includes('not sales or revenue')));
  const details=nodes.filter(n=>n.tag==='details');
  assert.equal(details.length,4);
  assert.deepEqual(details.map(n=>n.children[1].textContent),['Sara · Display name only','Nora · Display name only','Mika · Display name only','Ghanem · Display name only']);
  const rtl=new Element('main');
  scope.window.MZAOfficeSummary.render(rtl,{product:null},'ar');
  nodes=collect(rtl);
  assert.deepEqual(nodes.filter(n=>n.tag==='h3').map(n=>n.textContent),['إيساك · نظرة إدارية','المبيعات','العمليات','المنتج','مسؤول المدربين']);
  assert.ok(nodes.some(n=>n.tag==='dd'&&n.textContent==='غير متاح'));
});

const tick=()=>new Promise(r=>setImmediate(r));
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function setupDesk(){
  class Element {
    constructor(tag){this.tag=tag;this.children=[];this.textContent="";}
    append(...children){this.children.push(...children);}
    prepend(...children){this.children.unshift(...children);}
    setAttribute(key,value){this[key]=value;}
  }
  const scope={window:{},document:{createElement:tag=>new Element(tag)},setTimeout,clearTimeout,AbortController};
  const js=readFileSync(join(__dirname,'../assets/js/admin-ai-office.js'),'utf8');
  vm.runInNewContext(js,scope);
  const root=new Element("main");
  return {root,mount:scope.window.MZAOfficeSummary.mountDesk};
}
test('Isak operations button enqueues once and shows only confirmed lifecycle and aggregate results',async()=>{
  const {root,mount}=setupDesk();
  const preset="isak.operations_review.v1";
  let posts=0, confirmed=null, replyPost;
  const api=async(path,options)=>{
    assert.equal(path,"admin/office-desk");
    assert.ok(options.signal);
    if(options.method==="POST"){ posts++;assert.equal(options.body.preset,preset);return new Promise(r=>replyPost=r); }
    return {task:confirmed};
  };
  const stop=mount(root,api,"en",{interval:5,maxWait:300});
  await tick();
  const [,,run,,state,result]=root.children[0].children;
  assert.equal(state.textContent,"No recorded task yet.");
  run.onclick();run.onclick();
  assert.equal(posts,1);
  assert.equal(state.textContent,"Submitting request…");
  confirmed={preset,status:"queued"};
  replyPost({accepted:true});
  try {
    await tick();
    assert.equal(state.textContent,"Queued");
    confirmed={preset,status:"running"};
    await delay(12);
    assert.equal(state.textContent,"Running");
    confirmed={preset,status:"completed",result:{open_booking_requests:0,pending_administrator_reviews:4,private_email:"must not display"}};
    await delay(12);
    assert.equal(state.textContent,"Completed");
    assert.equal(result.textContent,"Open bookings: 0 · Pending profile reviews: 4");
    assert.equal(posts,1);
  } finally {stop();}
});
test('timed-out submit does not auto-resend; check is GET; cancellation ignores late API results',async()=>{
  const {root,mount}=setupDesk();
  let posts=0, gets=0, pending, postSignal, getSignal;
  const api=async(path,options)=>{
    if(options.method==="POST"){posts++;postSignal=options.signal;return new Promise(()=>{});}
    gets++;getSignal=options.signal;
    if(gets===1)return {task:null};
    return new Promise(r=>pending=r);
  };
  const stop=mount(root,api,"en",{maxWait:15});
  await tick();
  const [,,run,check,state,result]=root.children[0].children;
  run.onclick();
  await delay(30);
  assert.ok(postSignal.aborted);
  assert.equal(run.disabled,true);
  assert.equal(check.disabled,false);
  assert.match(state.textContent,/not confirmed/);
  check.onclick();
  assert.equal(posts,1);
  assert.equal(gets,2);
  stop();
  assert.ok(getSignal.aborted);
  pending({task:{preset:"isak.operations_review.v1",status:"completed",result:{open_booking_requests:12,pending_administrator_reviews:3}}});
  await tick();
  assert.equal(result.textContent,"");
  assert.equal(run.disabled,true);
});
test('lost authorization disables the desk and clears results',async()=>{
  const {root,mount}=setupDesk();
  const stop=mount(root,async()=>{throw Error("forbidden");},"en");
  await tick();
  try {
    const [,,run,check,state,result]=root.children[0].children;
    assert.equal(run.disabled,true);
    assert.equal(check.disabled,true);
    assert.equal(state.textContent,"Office access ended.");
    assert.equal(result.textContent,"");
  }finally{stop();}
});
