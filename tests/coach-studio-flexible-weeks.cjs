'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const path=require('node:path');
const source=require('node:fs').readFileSync(path.join(__dirname,'../assets/js/coach-studio-v2.js'),'utf8');
const start=source.indexOf("$('classic').onclick");
assert(start>0,'expected Coach Studio boot handler');

function harness({lang='en',storageBlocked=false,athlete=false}={}){
 let id=0;const records=new Map(),saved=new Map();
 class Element{
  constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.classList={add(){},remove(){},toggle(){}};this.value='';this.open=false;this.style={};}
  append(...items){this.children.push(...items)}
  insertBefore(item,reference){this.children.splice(this.children.indexOf(reference),0,item)}
  replaceChildren(...items){this.children=items}
  setAttribute(){}
  addEventListener(){}
  querySelector(key){if(key==='.dialog-top button')return this.children[0].children[1];return null}
  setCustomValidity(){}
  reportValidity(){return true}
  showModal(){this.open=true}
  close(){this.open=false}
 }
 const document={documentElement:{lang},createElement:tag=>new Element(tag),createTextNode:s=>s,getElementById(id){if(!records.has(id))records.set(id,new Element());return records.get(id)}};
 const storage={setItem(k,v){if(storageBlocked)throw Error('quota');saved.set(k,v)}};
 const Option=function(label,value){this.textContent=label;this.value=value};
 const sandbox={document,Option,structuredClone,crypto:{randomUUID:()=>('new-'+(++id))},sessionStorage:storage,
  window:{MZActiveAuth:{token:()=> 'test-token'},MZAExerciseLibrary:{},MZAWorkoutVideo:{valid:()=>false,url:()=>'',idFromUrl:()=>'',appendLink(){}}}};
 vm.runInNewContext(source.slice(0,start)+`
  owner='coach-1';session='test-token';week='2026-12-07';const context=${athlete?"'link-1'":"''"};
  selected=context;connections=[{id:'link-1',athlete_user_id:'athlete-1'},{id:'link-2',athlete_user_id:'athlete-2'}];
  render=()=>{};
  globalThis.testStudio={repeatDraftWeek,editWorkout,openDraftDayAction,draft,drafts,week:()=>week,
   setSelected(id){selected=id},setPrograms(p){programs=p}};
 })();`,sandbox);
 const s=sandbox.testStudio;const entry={id:'source-1',date:'2026-12-09',title:'Tempo',sport:'run',km:10,minutes:42,notes:'Warm up first',exercises:[{id:'nested',reps:3}]};
 s.draft().sessions.push(structuredClone(entry));
 return {...s,sourceEntry:entry,saved,document,dialog:document.getElementById('dialog')};
}
const press=form=>form.onsubmit({preventDefault(){}});
const repeatForm=h=>{h.repeatDraftWeek();return h.dialog.children.at(-1)};
test('repeats a full week as independent drafts on the same athlete calendar',()=>{
 const h=harness({athlete:true});h.draft().sessions.push({...h.sourceEntry,id:'source-2',date:'2026-12-13'});
 const form=repeatForm(h);const date=form.children[0].children[1];assert.equal(date.value,'2026-12-14');
 date.value='2027-01-01';date.oninput();press(form);
 assert.equal(h.week(),'2026-12-28');assert.equal(h.dialog.open,false);
 const stored=JSON.parse(h.saved.get('mza-studio-v2-draft:coach-1'));
 const target=stored['link-1|2026-12-28'].sessions;assert.deepEqual(target.map(w=>w.date),['2026-12-30','2027-01-03']);
 assert.deepEqual(target.map(w=>w.id),['new-1','new-2']);assert.equal(stored['link-1|2026-12-07'].sessions[0].id,'source-1');
 assert.equal(stored['link-1|2026-12-28'].pending,'');
 h.draft().sessions[0].exercises[0].reps=8;
 assert.equal(h.drafts['link-1|2026-12-07'].sessions[0].exercises[0].reps,3);
 assert.equal(Object.keys(stored).length,2);
});
test('refuses current week, a destination with drafts, a pending publish, or published workouts',()=>{
 for(const conflict of ['same','draft','pending','published']){
  const h=harness({athlete:true});
  if(conflict==='draft')h.drafts['link-1|2026-12-14']={sessions:[h.sourceEntry],pending:''};
  if(conflict==='pending')h.drafts['link-1|2026-12-14']={sessions:[],pending:'server-id'};
  if(conflict==='published')h.setPrograms([{athlete_user_id:'athlete-1',sessions:[{session_date:'2026-12-20'}]}]);
  const form=repeatForm(h);if(conflict==='same')form.children[0].children[1].value='2026-12-10';
  press(form);assert.match(form.children.at(-1).textContent,/Choose a different week/);
  assert.equal(h.week(),'2026-12-07');assert.equal(h.saved.size,0);assert.equal(h.dialog.open,true);
 }
});
test('a changed athlete context cannot write the copy',()=>{
 const h=harness({athlete:true});const form=repeatForm(h);h.setSelected('link-2');press(form);
 assert.equal(h.saved.size,0);assert.equal(h.drafts['link-2|2026-12-14'],undefined);
});
test('Arabic error and rollback when the browser cannot save the copy',()=>{
 const h=harness({lang:'ar',storageBlocked:true});const form=repeatForm(h);
 assert.equal(h.dialog.children[0].children[0].textContent,'تكرار مسودة الأسبوع');
 press(form);assert.equal(h.week(),'2026-12-07');assert.equal(h.drafts['|2026-12-14'],undefined);
 assert.equal(form.children.at(-1).textContent,'تعذّر حفظ المسودة الجديدة في هذا المتصفح.');
});
test('moves an existing draft within its week without recreating it',async()=>{
 const h=harness();
 h.editWorkout(h.sourceEntry.date,{...h.sourceEntry,exercises:[]});
 const form=h.dialog.children.at(-1);const day=form.children[0].children[1];assert.equal(day.children.length,7);assert.equal(day.value,'2026-12-09');
 day.value='2026-12-12';await press(form);
 const stored=JSON.parse(h.saved.get('mza-studio-v2-draft:coach-1'));assert.equal(stored['|2026-12-07'].sessions.length,1);
 assert.equal(stored['|2026-12-07'].sessions[0].date,'2026-12-12');assert.equal(stored['|2026-12-07'].sessions[0].id,'source-1');
});

const quickRows=h=>{h.openDraftDayAction('source-1');return h.dialog.children[3].children};
test('moves a draft to a named day in two actions without changing its ID or payload',()=>{
 const h=harness({athlete:true}),rows=quickRows(h);
 assert.equal(rows.length,7);
 assert.equal(rows[2].children[1].disabled,true);
 assert.equal(rows[4].dataset.targetDay,'2026-12-11');
 rows[4].children[1].onclick();
 assert.equal(h.dialog.open,false);
 assert.deepEqual(JSON.parse(JSON.stringify(h.draft().sessions)),[{...h.sourceEntry,date:'2026-12-11'}]);
 assert.equal(JSON.parse(h.saved.get('mza-studio-v2-draft:coach-1'))['link-1|2026-12-07'].sessions.length,1);
});
test('copies independently to the named day, keeping the original and showing Arabic actions',()=>{
 const h=harness({lang:'ar'}),rows=quickRows(h);
 assert.match(h.dialog.children[0].children[0].textContent,/نقل الحصة أو نسخها/);
 assert.equal(rows[1].children[2].textContent,'نسخ');
 rows[1].children[2].onclick();
 const [original,copy]=h.draft().sessions;
 assert.equal(original.date,'2026-12-09');assert.equal(original.id,'source-1');
 assert.equal(copy.date,'2026-12-08');assert.equal(copy.id,'new-1');
 copy.exercises[0].reps=99;assert.equal(original.exercises[0].reps,3);
});
test('does not alter wrong, pending, full, or blocked draft contexts',()=>{
 const h=harness({athlete:true}),swap=quickRows(h);
 h.setSelected('link-2');swap[4].children[1].onclick();assert.equal(h.saved.size,0);
 h.setSelected('link-1');
 const locked=quickRows(h);h.draft().pending='unpublished';locked[4].children[2].onclick();
 assert.equal(h.saved.size,0);h.draft().pending='';
 while(h.draft().sessions.length<35)h.draft().sessions.push({...h.sourceEntry,id:'fixture-'+h.draft().sessions.length});
 const full=quickRows(h);assert.equal(full[3].children[2].disabled,true);
 full[3].children[2].onclick();assert.equal(h.draft().sessions.length,35);
 full[3].children[1].onclick();assert.equal(h.draft().sessions[0].date,'2026-12-10');
 const blocked=harness({storageBlocked:true}),rows=quickRows(blocked);
 rows[4].children[1].onclick();assert.equal(blocked.draft().sessions[0].date,'2026-12-09');
 assert.match(blocked.dialog.children[4].textContent,/draft is unchanged/);
});
