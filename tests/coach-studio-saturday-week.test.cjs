'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const src=read('assets/js/coach-studio-v2.js');
const {test}=require('node:test');
for(const length of [8,9])test(`Coach Studio preserves all ${length} days in authoring, PDF and internal publication`,async()=>{
 const el=new Map,store=new Map,local=new Map;
 class E {constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.classList={add(){},remove(){},toggle(){}};this.value='';this.hidden=false;this.open=false;this.style={};this.isConnected=true;}
 append(...all){for(const x of all){if(this.tag==='select'&&!this.children.length&&x?.tag==='option')this.value=x.value;this.children.push(x)}} replaceChildren(...all){this.children=[];this.append(...all)} prepend(...all){this.children.unshift(...all)} insertBefore(n,ref){this.children.splice(this.children.indexOf(ref),0,n)} setAttribute(k,v){this[k]=v} removeAttribute(k){delete this[k]} addEventListener(){} querySelector(k){if(k==='.dialog-top button')return this.children[0].children[1];if(k.includes('controls'))return this.children.find(n=>n.className==='controls');return null}
 get options(){return this.children} get selectedOptions(){return this.children.filter(n=>n.value===this.value)} get childElementCount(){return this.children.length} get text(){return this.textContent} showModal(){this.open=true} close(){this.open=false} setCustomValidity(){} reportValidity(){return true} focus(){}}
 const doc={documentElement:{lang:'en'},createElement:t=>new E(t),createTextNode:t=>t,getElementById:id=>{if(!el.has(id))el.set(id,new E());return el.get(id)}};
 const storage=m=>({getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)});
 const Option=function(textContent,value){Object.assign(this,{tag:'option',textContent,value,text:textContent})};
 const c={id:'link-1',coach_user_id:'coach-1',athlete_user_id:'athlete-1',athlete_name:'Test Athlete',status:'accepted'};
 const requests=[],pdf=[],settings={failSend:false,alreadyPublished:false};
 const sandbox={document:doc,Option,structuredClone,sessionStorage:storage(store),localStorage:storage(local),navigator:{},crypto:{randomUUID:()=>Math.random().toString()},window:{MZActiveAuth:{token:()=> 'test-token'},MZAExerciseLibrary:{},MZAWorkoutVideo:{valid:()=>false,url:()=>'',idFromUrl:()=>'',appendLink(){}},MZACoachWeekPdf:{makeFile:x=>{pdf.push(x);return x}}},apiCalls:requests,c,settings};
 vm.runInNewContext(read('assets/js/coach-studio-metrics.js'),sandbox);const bootIndex=src.indexOf("$('classic').onclick");vm.runInNewContext(src.slice(0,bootIndex)+
 "\nowner='coach-1';session='test-token';connections=[c];week='2026-12-21';planDays=7; api=async(p,m,b)=>{apiCalls.push([p,m,b]);if(p==='/api/connections')return {connections};if(p==='/api/dashboard/programs')return {id:'p-1'};if(p.endsWith('/send')){if(settings.failSend)throw Error('uncertain transport');return {sent:true}}return {programs:settings.alreadyPublished?[{id:'p-1',athlete_user_id:'athlete-1',sent_at:'2026-12-19'}]:[]}};globalThis.st={renderCalendar,setPlanLength,draft,drafts,openWeekPdf,getWeek:()=>week,setWeek:v=>week=v,templateDate,calendarWeek,published,publishDialog,athlete,selectAthlete,repeatDraftWeek,setPrograms:v=>programs=v};})();",sandbox);
 const h=sandbox.st; const w=(id,date)=>({id,date,title:id,sport:'run',minutes:'19',km:'',notes:'Exact coach text',exercises:[]});
 const end=length===8?'2026-12-26':'2026-12-27';
 const expectedDays=Array.from({length},(_,i)=>'2026-12-'+(19+i));
 const expectedLabels=['Saturday 19 December','Friday 25 December','Saturday 26 December',...(length===9?['Sunday 27 December']:[])];
 const dialog=doc.getElementById('dialog');
 h.draft().sessions.push(w('monday-draft','2026-12-21'));
 h.renderCalendar();const host=doc.getElementById('screen');
 const flatten=e=>[e,...(e?.children||[]).flatMap(flatten)];const select=flatten(host).find(e=>e.id==='calendarPlanLength');
 A.equal(select.value,'7');select.value=String(length);select.onchange();
 A.equal(local.get('mza-studio-week-start:coach-1'),String(length));
 h.setWeek('2026-12-19');h.renderCalendar();
 A.equal(h.calendarWeek('2026-12-25'),'2026-12-19');A.equal(h.calendarWeek('2026-12-26'),'2026-12-26');
 A.equal(h.templateDate(0),'2026-12-21');A.equal(h.templateDate(5),'2026-12-19');A.equal(h.templateDate(6),'2026-12-20');
 const grid=()=>flatten(host).filter(e=>e.id==='calendarGrid').at(-1);
 A.deepEqual(Array.from(grid().children,e=>e.dataset.date),expectedDays);
 A.equal(grid().dataset.planDays,String(length));
 A.equal(h.drafts['|2026-12-21'].sessions[0].id,'monday-draft'); A.equal(h.draft().sessions.length,0);
 async function author(date,notes){
  grid().children.find(e=>e.dataset.date===date).children.find(e=>e.textContent==='+ Workout').onclick();
  const form=dialog.children.at(-1);
  A.deepEqual(Array.from(form.children[0].children[1].options,o=>o.value),expectedDays);
  A.equal(form.children[0].children[1].value,date);
  flatten(form).find(e=>e.tag==='textarea').value=notes;
  flatten(form).find(e=>e.tag==='input'&&e.max==='10080').value='19';
  await form.onsubmit({preventDefault(){}});
  A.equal(dialog.open,false);
 }
 await author('2026-12-19','First Saturday\nCoach instructions: exactly as entered.');
 await author('2026-12-25','Full rest');
 await author('2026-12-26','Second Saturday\nCoach instructions: do not change.');
 if(length===9)await author('2026-12-27','Following Sunday\nCoach instructions: unchanged.');
 A.equal(h.draft().sessions.at(-1).date,end);
 h.openWeekPdf(); A.equal(pdf[0].filename,'MZA-Training-Week-2026-12-19-to-'+end+'.pdf');
 A.match(pdf[0].meta[2],new RegExp('2026-12-19 → '+end)); A.deepEqual(Array.from(pdf[0].sections,x=>x.heading),expectedLabels);
 A.match(pdf[0].sections[0].details.join('\n'),/19 min/);
 A.match(pdf[0].sections[1].details.join('\n'),/Full rest/);
 A.match(pdf[0].sections[2].details.join('\n'),/Coach instructions: do not change\./);
 dialog.close();
 const authorDraft=h.draft().sessions;
 h.setPlanLength(length===8?9:8);A.equal(h.draft().sessions.length,0);
 h.setPlanLength(length);A.equal(h.draft().sessions,authorDraft);
 h.repeatDraftWeek(); const f=dialog.children.at(-1); f.onsubmit({preventDefault(){}}); A.equal(h.getWeek(),'2026-12-26');
 A.deepEqual(Array.from(h.draft().sessions,s=>s.date),['2026-12-26','2027-01-01','2027-01-02',...(length===9?['2027-01-03']:[])]);
 h.setPrograms([{athlete_user_id:'athlete-1',week_start:'2026-12-14',sessions:[{day_key:'sunday'},{day_key:'monday',session_date:'2026-12-19'}]}]);
 h.selectAthlete('link-1'); A.deepEqual(Array.from(h.published(),s=>s.date),['2026-12-20','2026-12-19']);
 h.setWeek('2026-12-19');h.draft().sessions.push(...structuredClone(authorDraft).reverse());
 h.publishDialog();
 const staleForm=dialog.children.at(-1);
 h.setWeek('2026-12-26');await staleForm.onsubmit({preventDefault(){}});A.equal(requests.length,0);
 h.setWeek('2026-12-19');dialog.close();h.publishDialog();
 settings.failSend=true;await dialog.children.at(-1).onsubmit({preventDefault(){}});
 A.equal(h.draft().pending,'p-1');
 settings.alreadyPublished=true;dialog.close();h.publishDialog();await dialog.children.at(-1).onsubmit({preventDefault(){}});
 A.equal(requests.filter(([p])=>p==='/api/dashboard/programs').length,1);
 A.equal(requests.filter(([p])=>p.endsWith('/send')).length,1);A.equal(h.draft().pending,'');
 const payload=requests.find(([p])=>p==='/api/dashboard/programs')[2];
 A.equal(payload.start_date,'2026-12-19');A.equal(payload.week_start,'2026-12-19'); A.equal(payload.duration_unit,'days');A.equal(payload.duration_value,length);
 A.deepEqual(Array.from(payload.weeks[0].sessions,s=>[s.day_key,s.session_date]),[['saturday','2026-12-19'],['friday','2026-12-25'],['saturday','2026-12-26'],...(length===9?[['sunday','2026-12-27']]:[])]);
 A.match(payload.weeks[0].sessions[2].details,/Coach instructions: do not change\./);
 A.equal(requests.find(([p])=>p.endsWith('/send'))[2].athlete_user_id,'athlete-1');
});

for(const length of [8,9])test(`Worker accepts the actual final day of an inclusive ${length}-day program`,()=>{
 const worker=read('backend/worker.js');
 const marker=worker.indexOf('function prepareProgram');
 const prep=worker.slice(worker.indexOf('const PROGRAM_ATHLETE_TYPES'),worker.indexOf('\n\n  if (path === "/api/dashboard/programs" && request.method === "POST")',marker));
 const end=length===8?'2026-12-26':'2026-12-27';
 const session=(day_key,session_date)=>({day_key,session_date,sport_type:'run',details:'Coach-authored session'});
 const sessions=[session('saturday','2026-12-19'),session('friday','2026-12-25'),session('saturday','2026-12-26')];
 if(length===9)sessions.push(session('sunday','2026-12-27'));
 const data={athlete_type:'general',duration_unit:'days',duration_value:length,start_date:'2026-12-19',week_start:'2026-12-19',weeks:[{week_start:'2026-12-19',sessions}]};
 const run=()=>vm.runInNewContext(prep+'\nprepareProgram(data)',{data,text:(v,n)=>String(v??'').slice(0,n)});
 const result=run();A.equal(result.endDate,end);
 A.deepEqual(Array.from(result.sessions,x=>x.session_date),sessions.map(x=>x.session_date));
 sessions.push(session('monday','2026-12-28'));A.equal(run(),null);
});
