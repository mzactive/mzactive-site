'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const path=require('node:path');
const source=require('node:fs').readFileSync(path.join(__dirname,'../assets/js/coach-studio-v2.js'),'utf8');
const start=source.indexOf("$('classic').onclick");
assert(start>0,'expected Coach Studio boot handler');
function harness({lang='en',writeBlocked=false,fetch}={}){
 const records=new Map(),storage=new Map();
 class Element{
  constructor(tag='div'){this.tag=tag;this.children=[];this.classList={add(){},remove(){},toggle(){}};this.open=false;}
  append(...items){this.children.push(...items)}
  replaceChildren(...items){this.children=items}
  setAttribute(){}
  showModal(){this.open=true}
  close(){this.open=false}
 }
 const document={documentElement:{lang},createElement:tag=>new Element(tag),getElementById(id){if(!records.has(id))records.set(id,new Element());return records.get(id)}};
 const localStorage={getItem:k=>storage.get(k),setItem(k,v){if(writeBlocked)throw Error('quota');storage.set(k,v)}};
 const sandbox={document,localStorage,fetch,window:{MZActiveAuth:{token:()=> 'test-token'}}};
 vm.runInNewContext(source.slice(0,start)+`
  owner='coach-1';session='test-token';week='2026-12-07';selected='link-1';
  const active=[{id:'link-1',athlete_user_id:'athlete-1',athlete_name:'Runner 1'},{id:'link-2',athlete_user_id:'athlete-2',athlete_name:'Runner 2'}];connections=active;
  render=()=>{};
  globalThis.testStudio={loadAccountDeadlines,pendingDeadlines,deadlineState,editDeadline,renderDeadlineQueue,renderCalendarDeadline,dueDateOK,
   current:()=>({week,selected}),athletes:active,drafts,adjustAthletes(value){connections=value},
   setPrograms(value){programs=value},setOwner(value){owner=value},expire(){session='expired'}};
 })();`,sandbox);
 return {...sandbox.testStudio,storage,dialog:document.getElementById('dialog')};
}
const submit=f=>f.onsubmit({preventDefault(){}});
const id='mza-studio-v2-deadlines:coach-1';
const week='2026-12-07';
const row=(fields={})=>({id:'confirmed',athlete_user_id:'athlete-1',start_date:week,end_date:'2026-12-13',sent_at:'2026-12-06T18:00:00Z',sessions:[{session_date:'2026-12-12'}],...fields});
test('lists only active athletes with valid deadlines, earliest due first',()=>{
 const h=harness(),deadlines={'link-1|2026-12-07':'2026-12-06','link-2|2026-12-14':'2026-12-03','closed|2026-12-07':'2026-11-30','link-1|2026-12-08':'2026-12-02','link-2|2026-12-21':'2026-02-30'};
 const got=JSON.parse(JSON.stringify(h.pendingDeadlines(deadlines)));assert.deepEqual(got.map(x=>[x.c.id,x.date]),[['link-2','2026-12-03'],['link-1','2026-12-06']]);
 h.adjustAthletes([h.athletes[0]]);assert.equal(h.pendingDeadlines(deadlines).length,1);
 assert.equal(h.deadlineState('2026-12-06','2026-12-07'),'Overdue');assert.equal(h.deadlineState(week,week),'Due today');assert.equal(h.deadlineState('2026-12-08',week),'Upcoming');
});
test('does not infer completion from a partial, undelivered, wrong athlete, or empty week',()=>{
 const deadlines={'link-1|2026-12-07':'2026-12-06'};
 for(const partial of [row({end_date:'2026-12-12'}),row({start_date:'2026-12-08'}),row({sent_at:null}),row({sent_at:'bad'}),row({athlete_user_id:'athlete-2'}),row({sessions:[]}),row({sessions:[{session_date:'2026-12-14'}]})]){
  const h=harness();h.setPrograms([partial]);assert.equal(h.pendingDeadlines(deadlines).length,1);
 }
});
test('full-week verified assignment resolves the deadline unless a draft or retry remains',()=>{
 const h=harness(),deadlines={'link-1|2026-12-07':'2026-12-06'};
 h.setPrograms([row()]);assert.equal(h.pendingDeadlines(deadlines).length,0);
 assert.equal(h.renderCalendarDeadline(h.athletes[0]).children[0].children[1].textContent,'Full-week program assigned in MZActive.');
 h.drafts['link-1|2026-12-07']={sessions:[{id:'new'}],pending:''};assert.equal(h.pendingDeadlines(deadlines).length,1);
 h.drafts['link-1|2026-12-07']={sessions:[],pending:'unsent'};assert.equal(h.pendingDeadlines(deadlines).length,1);
});
test('stores only the deadline under the coach account; can remove it',()=>{
 const h=harness();h.editDeadline(h.athletes[0],week);let f=h.dialog.children.at(-1);
 assert.equal(f.children[1].children[1].value,week);
 f.children[1].children[1].value='2026-12-04';submit(f);
 assert.deepEqual(JSON.parse(h.storage.get(id)),{'link-1|2026-12-07':'2026-12-04'});
 assert.equal(h.pendingDeadlines().length,1);h.setOwner('coach-2');assert.equal(h.pendingDeadlines().length,0);
 h.setOwner('coach-1');h.editDeadline(h.athletes[0],week);f=h.dialog.children.at(-1);
 f.children[3].children[1].onclick();assert.deepEqual(JSON.parse(h.storage.get(id)),{});
});
test('Arabic labels, queue navigation to the correct training week and browser-only disclosure',()=>{
 const h=harness({lang:'ar'});h.storage.set(id,JSON.stringify({'link-2|2026-12-14':'2026-12-06'}));
 const panel=h.renderDeadlineQueue();assert.equal(panel.children[0].textContent,'البرامج المطلوب إرسالها (1)');
 assert.match(panel.children[1].textContent,/هذا المتصفح/);
 assert.equal(h.deadlineState(week,week),'مستحق اليوم');
 panel.children[2].children[1].onclick();
 assert.equal(h.current().week,'2026-12-14');assert.equal(h.current().selected,'link-2');
});
test('expired session and blocked browser storage do not store a deadline',()=>{
 for(const storageBlocked of [false,true]){
  const h=harness({writeBlocked:storageBlocked});h.editDeadline(h.athletes[0],week);
  if(!storageBlocked)h.expire();
  const form=h.dialog.children.at(-1);submit(form);assert.equal(h.storage.size,0);assert.equal(h.dialog.open,true);
  if(storageBlocked)assert.match(form.children.at(-1).textContent,/could not save your deadline/);
 }
});

test('a saved deadline follows the coach across devices and stale browser dates never overwrite it',async()=>{
 let row=null;const calls=[];
 const network=async(path,init)=>{
  calls.push(init.method);
  if(init.method==='GET')return {ok:true,json:async()=>({deadlines_version:1,deadlines:row?[row]:[]})};
  const b=JSON.parse(init.body);
  if((row?.revision||0)!==b.expected_revision)return {ok:false,status:409,json:async()=>({error:'deadline_conflict'})};
  row={connection_id:'link-1',week_start:week,due_date:b.due_date,revision:(row?.revision||0)+1};
  return {ok:true,json:async()=>row};
 };
 const a=harness({fetch:network}),b=harness({fetch:network,lang:'ar'});
 a.storage.set(id,JSON.stringify({'link-1|2026-12-07':'2026-12-04'}));
 await a.loadAccountDeadlines();
 assert.deepEqual(calls,['GET']); // Never upload old browser data without a save.
 assert.equal(a.pendingDeadlines()[0].date,'2026-12-04');
 a.editDeadline(a.athletes[0],week);
 let f=a.dialog.children.at(-1);
 assert.match(f.children[2].textContent,/On this browser only/);
 await submit(f);
 assert.equal(row.revision,1);
 await b.loadAccountDeadlines();
 assert.equal(b.pendingDeadlines()[0].date,'2026-12-04');
 b.editDeadline(b.athletes[0],week);f=b.dialog.children.at(-1);
 assert.match(f.children[2].textContent,/خاصة بحسابك/);
 f.children[1].children[1].value='2026-12-05';await submit(f);
 a.editDeadline(a.athletes[0],week);f=a.dialog.children.at(-1);
 f.children[1].children[1].value='2026-12-03';await submit(f);
 assert.match(f.children[4].textContent,/changed elsewhere/);
 assert.equal(a.pendingDeadlines()[0].date,'2026-12-05');
 assert.equal(row.due_date,'2026-12-05');
});
