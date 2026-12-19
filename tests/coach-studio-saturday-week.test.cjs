'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict');
const read=file=>fs.readFileSync(path.resolve(__dirname,'..',file),'utf8');
const src=read('assets/js/coach-studio-v2.js');
const {test}=require('node:test');
test('actual Coach Studio entry source, Saturday grid, PDF section dates and publish payload',async()=>{
 const el=new Map,store=new Map,local=new Map;
 class E {constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.classList={add(){},remove(){},toggle(){}};this.value='';this.hidden=false;this.open=false;this.style={};this.isConnected=true;}
 append(...all){for(const x of all){if(this.tag==='select'&&!this.children.length&&x?.tag==='option')this.value=x.value;this.children.push(x)}} replaceChildren(...all){this.children=[];this.append(...all)} prepend(...all){this.children.unshift(...all)} setAttribute(k,v){this[k]=v} removeAttribute(k){delete this[k]} addEventListener(){} querySelector(k){if(k.includes('controls'))return this.children.find(n=>n.className==='controls');return null}
 get options(){return this.children} get selectedOptions(){return this.children.filter(n=>n.value===this.value)} get childElementCount(){return this.children.length} get text(){return this.textContent} showModal(){this.open=true} close(){this.open=false} setCustomValidity(){} reportValidity(){return true} focus(){}}
 const doc={documentElement:{lang:'en'},createElement:t=>new E(t),createTextNode:t=>t,getElementById:id=>{if(!el.has(id))el.set(id,new E());return el.get(id)}};
 const storage=m=>({getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)});
 const Option=function(textContent,value){Object.assign(this,{tag:'option',textContent,value,text:textContent})};
 const c={id:'link-1',coach_user_id:'coach-1',athlete_user_id:'athlete-1',athlete_name:'Test Athlete',status:'accepted'};
 const requests=[],pdf=[],settings={failSend:false,alreadyPublished:false};
 const sandbox={document:doc,Option,structuredClone,sessionStorage:storage(store),localStorage:storage(local),navigator:{},crypto:{randomUUID:()=>Math.random().toString()},window:{MZActiveAuth:{token:()=> 'test-token'},MZAExerciseLibrary:{},MZAWorkoutVideo:{valid:()=>false,url:()=>'',idFromUrl:()=>'',appendLink(){}},MZACoachWeekPdf:{makeFile:x=>{pdf.push(x);return x}}},apiCalls:requests,c,settings};
 vm.runInNewContext(read('assets/js/coach-studio-metrics.js'),sandbox);const end=src.indexOf("$('classic').onclick");vm.runInNewContext(src.slice(0,end)+
 "\nowner='coach-1';session='test-token';connections=[c];week='2026-12-21';initialClock(); function initialClock(){weekStartsSaturday=false;} api=async(p,m,b)=>{apiCalls.push([p,m,b]);if(p==='/api/connections')return {connections};if(p==='/api/dashboard/programs')return {id:'p-1'};if(p.endsWith('/send')){if(settings.failSend)throw Error('uncertain transport');return {sent:true}}return {programs:settings.alreadyPublished?[{id:'p-1',athlete_user_id:'athlete-1',sent_at:'2026-12-19'}]:[]}};globalThis.st={renderCalendar,setCalendarWeekStart,draft,drafts,openWeekPdf,getWeek:()=>week,setWeek:v=>week=v,templateDate,calendarWeek,published,publishDialog,athlete,selectAthlete,repeatDraftWeek,setPrograms:v=>programs=v};})();",sandbox);
 const h=sandbox.st; const w=(id,date)=>({id,date,title:id,sport:'run',minutes:'20',km:'',notes:'Easy',exercises:[]});
 h.draft().sessions.push(w('monday-draft','2026-12-21'));
 h.renderCalendar();const host=doc.getElementById('screen');
 const flatten=e=>[e,...(e?.children||[]).flatMap(flatten)];const select=flatten(host).find(e=>e.id==='calendarWeekStart');
 A.equal(select.value,'monday');select.value='saturday';select.onchange();
 A.equal(local.get('mza-studio-week-start:coach-1'),'saturday');
 h.setWeek('2026-12-19');h.renderCalendar();
 A.equal(h.calendarWeek('2026-12-25'),'2026-12-19');A.equal(h.calendarWeek('2026-12-26'),'2026-12-26');
 A.equal(h.templateDate(0),'2026-12-21');A.equal(h.templateDate(5),'2026-12-19');A.equal(h.templateDate(6),'2026-12-20');
 A.deepEqual(Array.from(flatten(host).filter(e=>e.id==='calendarGrid').at(-1).children,e=>e.dataset.date),['2026-12-19','2026-12-20','2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-25']);
 A.equal(h.drafts['|2026-12-21'].sessions[0].id,'monday-draft'); A.equal(h.draft().sessions.length,0);
 h.draft().sessions.push(w('Friday workout','2026-12-25'),w('Saturday workout','2026-12-19'));
 h.openWeekPdf(); A.equal(pdf[0].filename,'MZA-Training-Week-2026-12-19.pdf');
 A.match(pdf[0].meta[2],/2026-12-19 → 2026-12-25/); A.deepEqual(Array.from(pdf[0].sections,x=>x.heading),['Saturday 19 December','Friday 25 December']);
 const dialog=doc.getElementById('dialog');dialog.close();
 h.repeatDraftWeek(); const f=dialog.children.at(-1); f.onsubmit({preventDefault(){}}); A.equal(h.getWeek(),'2026-12-26');A.deepEqual(Array.from(h.draft().sessions,s=>s.date),['2027-01-01','2026-12-26']);
 h.setPrograms([{athlete_user_id:'athlete-1',week_start:'2026-12-14',sessions:[{day_key:'sunday'},{day_key:'monday',session_date:'2026-12-19'}]}]);
 h.selectAthlete('link-1'); A.deepEqual(Array.from(h.published(),s=>s.date),['2026-12-20','2026-12-19']);
 h.setWeek('2026-12-19');h.draft().sessions.push(w('Saturday workout','2026-12-19'),w('Friday workout','2026-12-25'));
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
 A.equal(payload.start_date,'2026-12-19');A.equal(payload.week_start,'2026-12-19');A.deepEqual(Array.from(payload.weeks[0].sessions,s=>[s.day_key,s.session_date]),[['saturday','2026-12-19'],['friday','2026-12-25']]);
 A.equal(requests.find(([p])=>p.endsWith('/send'))[2].athlete_user_id,'athlete-1');
});

test('published Saturday plan validates in current Worker prepareProgram',()=>{const worker=read('backend/worker.js');const prep=worker.slice(worker.indexOf('const PROGRAM_ATHLETE_TYPES'),worker.indexOf('\n\n  if (path === "/api/dashboard/programs" && request.method === "POST")',worker.indexOf('function prepareProgram')));const data={athlete_type:'general',duration_unit:'weeks',duration_value:1,start_date:'2026-12-19',week_start:'2026-12-19',weeks:[{week_start:'2026-12-19',sessions:[{day_key:'saturday',sport_type:'run',details:'Easy',session_date:'2026-12-19'},{day_key:'friday',sport_type:'recovery',details:'Rest',session_date:'2026-12-25'}]}]};const run=()=>vm.runInNewContext(prep+'\nprepareProgram(data)',{data,text:(v,n)=>String(v??'').slice(0,n)});const result=run();A.equal(result.endDate,'2026-12-25');A.deepEqual(Array.from(result.sessions,x=>x.session_date),['2026-12-19','2026-12-25']);data.weeks[0].sessions[1].session_date='2026-12-26';A.equal(run(),null);});