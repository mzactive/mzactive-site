/* Standalone calendar-first coach workspace. Existing authenticated APIs are the source of truth. */
(()=>{'use strict';
const $=id=>document.getElementById(id),lib=window.MZAExerciseLibrary,video=window.MZAWorkoutVideo;
const node=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const T=(en,ar)=>document.documentElement.lang==='ar'?ar:en;
const btn=(label,fn,cls)=>{const b=node('button',label,cls);b.type='button';b.onclick=fn;return b};
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'));
const shift=(d,n)=>{const x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const weekday=d=>new Date(d+'T00:00:00Z').getUTCDay();
const mon=d=>shift(d,-((weekday(d)+6)%7));
let planDays=7;
const calendarWeek=d=>shift(d,-((weekday(d)+(planDays>7?1:6))%7));
const planEnd=start=>shift(start,planDays-1);
const inPlan=(date,start)=>dateOK(date)&&date>=start&&date<=planEnd(start);
const planOffset=(date,start)=>Math.round((Date.parse(date+'T00:00:00Z')-Date.parse(start+'T00:00:00Z'))/86400000);
const templateDate=offset=>shift(week,(Number(offset)+(planDays>7?2:0))%7);
const draftKey=(athleteId,start)=>athleteId+'|'+start+(planDays===7?'':'|'+planDays);
const calendarPreferenceKey=()=> 'mza-studio-week-start:'+owner;
function setPlanLength(length){
 if(!valid()||busy||libraryBusy||![7,8,9].includes(length)||length===planDays)return;
 const anchor=shift(week,3);
 planDays=length;
 week=calendarWeek(anchor);
 try{localStorage.setItem(calendarPreferenceKey(),String(length))}catch{}
 clipboard=null;notice();render();
}
const today=()=>{const x=new Date();return [x.getFullYear(),String(x.getMonth()+1).padStart(2,'0'),String(x.getDate()).padStart(2,'0')].join('-')};
const fmt=(d,opts)=>new Intl.DateTimeFormat(T('en-GB','ar-QA'),{timeZone:'UTC',...opts}).format(new Date(d+'T00:00:00Z'));
const days=['monday','tuesday','wednesday','thursday','friday','saturday','sunday'];
const sports={run:['Running','الجري'],bike:['Cycling','الدراجات'],swim:['Swimming','السباحة'],strength:['Strength','القوة'],recovery:['Recovery','الاستشفاء'],other:['Other','أخرى']};
let owner='',session='',connections=[],programs=[],teams=[],selected='',week=mon(today()),screen='calendar',drafts={},templates=[],savedWorkouts=[],customExercises=[],busy=false,clipboard=null;
const valid=()=>owner&&session===window.MZActiveAuth.token();
const athlete=()=>connections.find(c=>c.id===selected);
let requests=[],myProfile=null;
function loadConnections(data){const own=(data.connections||[]).filter(c=>c.coach_user_id===owner&&c.athlete_user_id);connections=own.filter(c=>c.status==='accepted'&&c.workspace_status!=='closed');requests=own.filter(c=>c.status==='pending');if(selected&&!connections.some(c=>c.id===selected))selected='';}
const storageKey=()=>owner?'mza-studio-v2-draft:'+owner:'';
const templateKey=()=>owner?'mza-studio-v2-templates:'+owner:'';
const workoutKey=()=>owner?'mza-studio-v2-workouts:'+owner:'';
const customKey=()=>owner?'mza-studio-v2-exercises:'+owner:'';
const allExercises=()=>[...lib.catalog,...customExercises];function exerciseTechnique(e){return lib.technique?.(e,document.documentElement.lang==='ar')||''}
let libraryMode='local',libraryBusy=false,libraryRevisions=new Map(),libraryVideos=false;
const collections={exercise:()=>customExercises,workout:()=>savedWorkouts,program:()=>templates};
const localKeys={exercise:customKey,workout:workoutKey,program:templateKey};
const setCollection=(kind,items)=>{if(kind==='exercise')customExercises=items;else if(kind==='workout')savedWorkouts=items;else templates=items};
const revKey=(kind,id)=>kind+':'+id;
function libraryMessage(){return libraryMode==='server'?T('Saved to your MZA account.','يتم الحفظ في حساب MZA الخاص بك.'):libraryMode==='unavailable'?T('Account library unavailable. Editing is paused; reload to reconnect.','مكتبة الحساب غير متاحة. توقف التعديل مؤقتاً؛ أعد التحميل.'):T('Saved in this browser only. Account synchronization is not available yet.','الحفظ في هذا المتصفح فقط. مزامنة الحساب غير متاحة بعد.')}
function libraryError(message){notice(message,true);const d=$('dialog');if(d.open){let p=d.querySelector('.library-error');if(!p){p=node('p',undefined,'library-error info');p.setAttribute('role','alert');d.append(p)}p.textContent=message}}
async function loadAccountLibrary(){
 try{
  const r=await api('/api/dashboard/coach-library');
  if(r.library_version!==1||!Array.isArray(r.items))throw Error('library_unavailable');
  if(!valid())return;
  libraryMode='server';libraryVideos=r.video_links===true;libraryRevisions.clear();
  for(const kind of Object.keys(collections))setCollection(kind,[]);
  for(const row of r.items)if(collections[row.kind]&&row.item?.id===row.id&&Number.isInteger(row.revision)){collections[row.kind]().push(row.item);libraryRevisions.set(revKey(row.kind,row.id),row.revision)}
  try{localStorage.setItem('mza-studio-account-library:'+owner,'1')}catch{}
 }catch{
  if(read(localStorage,'mza-studio-account-library:'+owner,0)===1){libraryMode='unavailable';for(const kind of Object.keys(collections))setCollection(kind,[])}
 }
}
function collectVideoIds(item){return JSON.stringify([item.videoId||'',...(item.exercises||[]).map(e=>e.videoId||''),...(item.sessions||[]).flatMap(w=>[w.videoId||'',...(w.exercises||[]).map(e=>e.videoId||'')])])}
async function saveLibraryItem(kind,item,replace=false){
 if(!valid()||libraryBusy)return false;
 if(libraryMode==='unavailable'){libraryError(libraryMessage());return false}
 if(libraryMode==='server'&&!libraryVideos&&JSON.parse(collectVideoIds(item)).some(Boolean)){libraryError(T('Video storage requires the updated account library. Save your draft and try after the server update.','يتطلب حفظ الفيديو تحديث مكتبة الحساب. احفظ مسودتك وأعد المحاولة بعد تحديث الخادم.'));return false}
 const rows=collections[kind](),found=rows.find(x=>x.id===item.id);
 if((replace&&!found)||(!replace&&found)){libraryError(T('Library item already changed. Reload and retry.','تم تغيير العنصر. أعد التحميل والمحاولة.'));return false}
 const next=replace?rows.map(x=>x.id===item.id?item:x):[...rows,item];
 if(next.length>(kind==='program'?40:150)){libraryError(T('Library item limit reached.','تم بلوغ الحد الأقصى لعناصر المكتبة.'));return false}
 if(libraryMode==='local'){if(!write(localStorage,localKeys[kind](),next))return false;setCollection(kind,next);return true}
 libraryBusy=true;
 try{
  const r=await api('/api/dashboard/coach-library/'+kind+'/'+encodeURIComponent(item.id),'PUT',{revision:replace?libraryRevisions.get(revKey(kind,item.id)):0,item});
  if(!valid()||r.item?.id!==item.id||!Number.isInteger(r.revision))throw Error('save_not_confirmed');
  if(collectVideoIds(item)!==collectVideoIds(r.item))throw Error('video_sync_unsupported');
  libraryRevisions.set(revKey(kind,item.id),r.revision);setCollection(kind,next.map(x=>x.id===item.id?r.item:x));return true;
 }catch{libraryError(T('Account save not confirmed. Reload and retry; your unsaved entry is still open.','لم يتم تأكيد الحفظ في الحساب. أعد التحميل والمحاولة؛ الإدخال غير المحفوظ لا يزال مفتوحاً.'));return false}finally{libraryBusy=false}
}
async function deleteLibraryItem(kind,item){
 if(!valid()||libraryBusy)return false;
 if(libraryMode==='unavailable'){libraryError(libraryMessage());return false}
 const next=collections[kind]().filter(x=>x.id!==item.id);
 if(libraryMode==='local'){if(!write(localStorage,localKeys[kind](),next))return false;setCollection(kind,next);return true}
 libraryBusy=true;
 try{const r=await api('/api/dashboard/coach-library/'+kind+'/'+encodeURIComponent(item.id),'DELETE',{revision:libraryRevisions.get(revKey(kind,item.id))});if(!valid()||r.deleted!==true)throw Error('delete_not_confirmed');libraryRevisions.delete(revKey(kind,item.id));setCollection(kind,next);return true}
 catch{libraryError(T('Delete not confirmed. Reload before trying again.','لم يتم تأكيد الحذف. أعد التحميل قبل المحاولة.'));return false}finally{libraryBusy=false}
}
function browserLibraryItems(kind){const items=read(localStorage,localKeys[kind](),[]);return Array.isArray(items)?items:[]}
function renderLibraryStorage(){
 const bar=node('div',undefined,'library-storage');bar.append(node('span',libraryMessage(),'info'));
 if(libraryMode==='server'&&Object.keys(collections).some(k=>browserLibraryItems(k).length)){
  bar.append(btn(T('Import browser library','استيراد مكتبة المتصفح'),async()=>{
   if(!confirm(T('Import reusable items from this browser? Existing account items will not be overwritten.','استيراد عناصر هذا المتصفح؟ لن يتم استبدال عناصر الحساب الحالية.')))return;
   if(libraryBusy)return;
   let failed=0,imported=0;
   for(const kind of Object.keys(collections)){
    const remaining=[];
    for(const item of browserLibraryItems(kind)){
     if(collections[kind]().some(x=>x.id===item.id)){remaining.push(item);continue}
     if(await saveLibraryItem(kind,item)){imported++}else{remaining.push(item);failed++}
    }
    write(localStorage,localKeys[kind](),remaining);
   }
   if(valid()){render();notice(T('Imported: ','تم الاستيراد: ')+imported+T(' · Unconfirmed: ',' · غير المؤكد: ')+failed,failed>0)}
  }));
 }
 return bar;
}
function notice(msg='',error=false){$('notice').textContent=msg;$('notice').classList.toggle('error',error)}
async function api(path,method='GET',payload){const tok=window.MZActiveAuth.token();if(!tok)throw Error('sign_in_required');const headers={authorization:'Bearer '+tok};if(payload!==undefined)headers['content-type']='application/json';const r=await fetch(window.MZACTIVE_API_BASE+path,{method,headers,cache:'no-store',...(payload===undefined?{}:{body:JSON.stringify(payload)})});let data={};try{data=await r.json()}catch{}if(tok!==window.MZActiveAuth.token())throw Error('session_changed');if(!r.ok){const error=Error(data.error||'request_failed');error.status=r.status;throw error}return data}
function field(label,input){const l=node('label',undefined,'field');l.append(node('span',label),input);return l}
function input(type='text',value=''){const x=node('input');x.type=type;x.value=value;return x}
function read(store,key,fallback){try{return JSON.parse(store.getItem(key)||'null')||fallback}catch{return fallback}}
function write(store,key,value){try{store.setItem(key,JSON.stringify(value));return true}catch{notice(T('Browser storage unavailable. Keep this page open.','تعذر الحفظ في المتصفح. أبق الصفحة مفتوحة.'),true);return false}}
function persist(){if(valid())write(sessionStorage,storageKey(),drafts)}
function key(){return draftKey(selected,week)}
function draft(){const k=key();if(!drafts[k])drafts[k]={sessions:[],pending:''};return drafts[k]}
function ownDraft(){return draft().sessions}
function parse(s){const lines=String(s.details||'').split('\n');let m={};if(lines[1]?.startsWith('[MZ:')){try{m=JSON.parse(lines[1].slice(4,-1))}catch{}return{title:lines[0],km:m.km||'',minutes:m.minutes||'',exerciseLength:m.exerciseLength,videoId:m.workoutVideoId,notes:lines.slice(2).join('\n')}}return{title:lines[0],notes:lines.slice(1).join('\n'),km:'',minutes:''}}
function published(a=athlete()){if(!a)return[];return programs.filter(p=>p.athlete_user_id===a.athlete_user_id).flatMap(p=>(p.sessions||[]).map(s=>({...s,date:dateOK(s.session_date)?s.session_date:dateOK(p.week_start)&&days.includes(s.day_key)?shift(mon(p.week_start),days.indexOf(s.day_key)):'',programId:p.id}))).filter(s=>dateOK(s.date))}
function heading(title,sub){const r=node('div',undefined,'heading'),l=node('div');l.append(node('h1',title),node('p',sub));r.append(l);return r}
function titleDialog(title){const d=$('dialog');d.classList.remove('library-drawer');d.replaceChildren();const top=node('div',undefined,'dialog-top'),h=node('h2',title);h.id='dialogTitle';top.append(h,btn(T('Close','إغلاق'),()=>{if(!busy&&!libraryBusy)d.close()}));d.append(top);return d}
function openDialog(d){if(!d.open)d.showModal()}
function selectAthlete(id){if(!valid()||busy||libraryBusy)return;if(id&&!connections.some(c=>c.id===id))return;selected=id;clipboard=null;screen='calendar';notice();render()}
function changeScreen(name){if(busy||libraryBusy)return;screen=name;notice();render()}
function renderNav(){const items=[['today','◉',T('Today’s work','مهام اليوم')],['calendar','▦',T('Calendar','التقويم')],['athletes','◎',T('Athletes & teams','الرياضيون والفرق')],['exercises','▤',T('Exercises','التمارين')],['sessions','▧',T('Workout library','مكتبة الحصص')],['templates','▧',T('Programs & templates','البرامج والقوالب')],['progress','↗',T('Progress','الأداء')],['profile','◎',T('My profile','ملفي الشخصي')]];$('nav').replaceChildren();for(const [id,icon,label] of items){const b=btn(icon+'  '+label,()=>changeScreen(id));b.dataset.screen=id;b.setAttribute('aria-current',screen===id?'page':'false');$('nav').append(b)}}
function render(){if(!valid())return;renderNav();$('screen').replaceChildren();if(['exercises','sessions','templates'].includes(screen))$('screen').append(renderLibraryStorage());({today:renderCoachToday,calendar:renderCalendar,athletes:renderAthletes,exercises:renderExercises,sessions:renderSavedWorkouts,templates:renderTemplates,progress:renderProgress,profile:renderProfile}[screen])()}
function weeklySummary(rows,draftsForWeek,start,privatePlanning=false){
 const m=window.MZAStudioMetrics.summarize(rows,draftsForWeek,start,planEnd(start),parse);
 const out=node('section',undefined,'weekly-summary');out.setAttribute('aria-label',T('Weekly training summary','ملخص التدريب الأسبوعي'));
 const numbers = new Intl.NumberFormat(T('en-GB','ar-QA'), { maximumFractionDigits: 1 });
 const measure = (label, metric, unit, sessions) => [
  label,
  metric.total === null ? '—' : numbers.format(metric.total) + ' ' + unit,
  sessions ? T(`${numbers.format(metric.count)} of ${numbers.format(sessions)} workouts`, `${numbers.format(metric.count)} من ${numbers.format(sessions)} حصص`) : '',
 ];
 const km = T('km','كم'), min = T('min','د');
 const tiles = privatePlanning ? [
  [T('Draft workouts','الحصص في المسودة'), numbers.format(m.drafts)],
  measure(T('Draft distance','مسافة المسودة'), m.draftKm, km, m.drafts),
  measure(T('Draft duration','مدة المسودة'), m.draftMinutes, min, m.drafts),
 ] : [
  [T('Completed / assigned','المكتملة / المعيّنة'), numbers.format(m.completed) + ' / ' + numbers.format(m.assigned)],
  measure(T('Planned distance','المسافة المخططة'), m.plannedKm, km, m.assigned),
  measure(T('Logged distance','المسافة المسجلة'), m.actualKm, km, m.completed),
  measure(T('Planned duration','المدة المخططة'), m.plannedMinutes, min, m.assigned),
  measure(T('Logged duration','المدة المسجلة'), m.actualMinutes, min, m.completed),
  [T('Unpublished drafts','المسودات غير المنشورة'), numbers.format(m.drafts)],
 ];
 for (const [label,value,coverage] of tiles) {
  const tile = node('div',undefined,'weekly-tile');
  tile.append(node('span',label), node('strong',value));
  if (coverage) tile.append(node('small',coverage,'muted'));
  out.append(tile);
 }
 out.append(node('p', T('— means no positive measurement was recorded.', 'تشير — إلى عدم تسجيل قياس موجب.'), 'weekly-note'));
 return out;
}
function repeatDraftWeek(){
 if(!valid()||busy||libraryBusy||!ownDraft().length||draft().pending)return;
 const sourceWeek=week,sourceKey=key(),context=selected,source=draft();
 const d=titleDialog(T('Repeat draft week','تكرار مسودة الأسبوع')),form=node('form',undefined,'form-grid');
 const date=input('date',shift(week,7));date.required=true;
 const targetLabel=node('p',undefined,'muted'),status=node('p',undefined,'info');status.setAttribute('role','status');
 const weekLabel=()=>{targetLabel.textContent=dateOK(date.value)?T('Target week starts ','بداية الأسبوع المستهدف: ')+fmt(calendarWeek(date.value),{weekday:'short',day:'numeric',month:'short',year:'numeric'}):'';status.textContent=''};
 date.oninput=weekLabel;weekLabel();
 const copy=node('button',T('Create draft copy','إنشاء نسخة كمسودة'),'primary');copy.type='submit';
 form.append(field(T('Choose a date in the target week','اختر تاريخاً ضمن الأسبوع المستهدف'),date),targetLabel,
 node('p',T('Workouts keep their order and dates relative to the start. Nothing is sent or replaced.','تبقى الحصص في ترتيبها نفسه ابتداءً من تاريخ البداية. لن يُرسل شيء ولن تُستبدل الحصص الحالية.'),'info'),copy,status);
 form.onsubmit=e=>{
  e.preventDefault();
  if(!valid()||busy||libraryBusy||key()!==sourceKey||draft()!==source||source.pending||!dateOK(date.value))return;
  const targetWeek=calendarWeek(date.value),targetKey=draftKey(context,targetWeek),existing=drafts[targetKey];
  if(targetWeek===sourceWeek||existing?.pending||existing?.sessions?.length||published().some(w=>inPlan(w.date,targetWeek))){
   status.textContent=T('Choose a different week with no draft or published workouts.','اختر أسبوعاً مختلفاً بلا مسودات أو حصص منشورة.');return;
  }
  if(!source.sessions.length||source.sessions.length>35||source.sessions.some(w=>!inPlan(w.date,sourceWeek)))return;
  const sessions=source.sessions.map(w=>({...structuredClone(w),id:crypto.randomUUID(),date:shift(targetWeek,planOffset(w.date,sourceWeek))}));
  drafts[targetKey]={sessions,pending:''};
  if(!write(sessionStorage,storageKey(),drafts)){
   if(existing)drafts[targetKey]=existing;else delete drafts[targetKey];
   status.textContent=T('Could not save the new draft in this browser.','تعذّر حفظ المسودة الجديدة في هذا المتصفح.');return;
  }
  week=targetWeek;d.close();notice(T('Week copied as a draft. Nothing was sent.','تم نسخ الأسبوع كمسودة. لم يُرسل شيء.'));render();
 };
 d.append(form);openDialog(d);
}
function workoutMeasure(km,minutes){return [Number(km)>0?km+' '+T('km','كم'):'',Number(minutes)>0?minutes+' '+T('min','د'):''].filter(Boolean).join(' · ')}
function dueDateOK(value){
 return dateOK(value)&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
}
const deadlineStoreKey=()=>owner?'mza-studio-v2-deadlines:'+owner:'';
const deadlineKey=(c,trainingWeek)=>c.id+'|'+trainingWeek;
const deadlineApi='/api/dashboard/coach-deadlines';
let deadlineMode='local',serverDeadlines=new Map(),deadlineBusy=false;
const deadlineAccountKey=()=>owner?'mza-studio-account-deadlines:'+owner:'';
function readBrowserDeadlines(){
 const deadlines=valid()?read(localStorage,deadlineStoreKey(),{}):{};
 return deadlines&&typeof deadlines==='object'&&!Array.isArray(deadlines)?deadlines:{};
}
function readDeadlines(){
 const deadlines=readBrowserDeadlines();
 if(valid()&&deadlineMode!=='local')for(const [key,record] of serverDeadlines) {
  if(record.due_date)deadlines[key]=record.due_date;else delete deadlines[key];
 }
 return deadlines;
}
function localDeadline(key){
 return deadlineMode==='account'&&!serverDeadlines.has(key)&&dueDateOK(readBrowserDeadlines()[key]);
}
async function loadAccountDeadlines(){
 try{
  const data=await api(deadlineApi);
  if(!valid())return;
  if(data.deadlines_version!==1||!Array.isArray(data.deadlines))throw Error('deadlines_unavailable');
  const rows=new Map();
  for(const row of data.deadlines){
   if(connections.some(c=>c.id===row.connection_id)&&dueDateOK(row.week_start)&&mon(row.week_start)===row.week_start&&
      (row.due_date===null||dueDateOK(row.due_date))&&Number.isSafeInteger(row.revision)&&row.revision>0)
    rows.set(row.connection_id+'|'+row.week_start,row);
  }
  serverDeadlines=rows;deadlineMode='account';
  try{localStorage.setItem(deadlineAccountKey(),'1')}catch{}
 }catch(error){
  if(!valid())return;
  deadlineMode=error.status===404&&['loading','local'].includes(deadlineMode)&&read(localStorage,deadlineAccountKey(),0)!==1?'local':'unavailable';
 }
}
function weekAssigned(c,trainingWeek){
 const localDraft=drafts[deadlineKey(c,trainingWeek)];
 if(localDraft?.pending||localDraft?.sessions?.length)return false;
 const end=shift(trainingWeek,6);
 const inWeek=new Set(published(c).filter(w=>w.date>=trainingWeek&&w.date<=end).map(w=>w.programId));
 return programs.some(p=>p.athlete_user_id===c.athlete_user_id&&inWeek.has(p.id)&&
  dueDateOK(p.start_date)&&dueDateOK(p.end_date)&&p.start_date<=trainingWeek&&p.end_date>=end&&
  typeof p.sent_at==='string'&&Number.isFinite(Date.parse(p.sent_at)));
}
function deadlineState(date,reference=today()){
 return date<reference?T('Overdue','متأخر'):date===reference?T('Due today','مستحق اليوم'):T('Upcoming','قريباً');
}
function pendingDeadlines(deadlines=readDeadlines()){
 const rows=[];
 for(const [key,date] of Object.entries(deadlines)){
  const split=key.lastIndexOf('|');
  if(split<1||!dueDateOK(date))continue;
  const c=connections.find(c=>c.id===key.slice(0,split)),trainingWeek=key.slice(split+1);
  if(!c||!dueDateOK(trainingWeek)||mon(trainingWeek)!==trainingWeek||weekAssigned(c,trainingWeek))continue;
  rows.push({c,trainingWeek,date});
 }
 return rows.sort((a,b)=>a.date.localeCompare(b.date)||a.trainingWeek.localeCompare(b.trainingWeek));
}
function deadlineHelp(localOnly=false){
 if(deadlineMode==='account')return node('small',localOnly
  ?T('On this browser only. Edit and save to sync it to your account.','محفوظ في هذا المتصفح فقط. عدّل الموعد واحفظه لمزامنته مع حسابك.')
  :T('Private to your coach account. No reminders are sent.','المواعيد خاصة بحسابك التدريبي. لا تُرسل تذكيرات.'),'muted');
 if(deadlineMode==='loading')return node('small',T('Checking account deadlines…','جارٍ التحقق من مواعيد الحساب…'),'muted');
 if(deadlineMode==='unavailable')return node('small',T('Account deadlines unavailable. Refresh to check and edit.','مواعيد الحساب غير متاحة. حدّث الصفحة للتحقق منها وتعديلها.'),'muted');
 return node('small',T('Private to this browser on this device. No reminders are sent.','المواعيد خاصة بهذا المتصفح على هذا الجهاز. لا تُرسل تذكيرات.'),'muted');
}
function editDeadline(c,trainingWeek){
 if(!valid()||busy||libraryBusy||deadlineBusy||!['local','account'].includes(deadlineMode)||!connections.some(x=>x.id===c.id))return;
 const id=deadlineKey(c,trainingWeek),current=readDeadlines()[id],expected=serverDeadlines.get(id)?.revision||0;
 const d=titleDialog(T('Program deadline','موعد إرسال البرنامج')),form=node('form',undefined,'form-grid'),date=input('date',dueDateOK(current)?current:trainingWeek);
 date.required=true;
 const status=node('p',undefined,'info');status.setAttribute('role','status');
 const actions=node('div',undefined,'controls'),save=node('button',T('Save deadline','حفظ الموعد'),'primary');save.type='submit';actions.append(save);
 let remove;
 function finish(value,account){
  d.close();render();notice(value?(account?T('Deadline saved to your account.','تم حفظ الموعد في حسابك.'):T('Deadline saved in this browser.','تم حفظ الموعد في هذا المتصفح.')):T('Deadline removed.','تم حذف الموعد.'));
 }
 async function setDeadline(value){
  if(!valid()||busy||libraryBusy||deadlineBusy||!['local','account'].includes(deadlineMode)||!connections.some(x=>x.id===c.id))return;
  if(deadlineMode==='local'){
   const deadlines=readBrowserDeadlines();
   if(value)deadlines[id]=value;else delete deadlines[id];
   if(!write(localStorage,deadlineStoreKey(),deadlines)){
    status.textContent=T('This browser could not save your deadline.','تعذّر حفظ الموعد في هذا المتصفح.');return;
   }
   finish(value,false);return;
  }
  deadlineBusy=true;save.disabled=true;if(remove)remove.disabled=true;
  try{
   const record=await api(deadlineApi+'/'+encodeURIComponent(c.id)+'/'+trainingWeek,'PUT',{due_date:value||null,expected_revision:expected});
   if(!valid())return;
   if(record.connection_id!==c.id||record.week_start!==trainingWeek||record.due_date!==(value||null)||record.revision!==expected+1)
    throw Error('deadline_not_confirmed');
   serverDeadlines.set(id,record);
   const legacy=readBrowserDeadlines();
   if(Object.hasOwn(legacy,id)){delete legacy[id];try{localStorage.setItem(deadlineStoreKey(),JSON.stringify(legacy))}catch{}}
   finish(value,true);
  }catch(error){
   if(!valid())return;
   await loadAccountDeadlines();
   if(!valid())return;
   status.textContent=error.status===409
    ?T('This deadline changed elsewhere. Close and reopen it to review the latest date.','تغيّر الموعد على جهاز آخر. أغلق النافذة وأعد فتحها لمراجعة أحدث تاريخ.')
    :T('Save not confirmed. Close and reopen the deadline before trying again.','لم يُؤكّد الحفظ. أغلق الموعد وأعد فتحه قبل المحاولة.');
  }finally{deadlineBusy=false;}
 }
 form.onsubmit=e=>{e.preventDefault();if(!save.disabled&&dueDateOK(date.value))return setDeadline(date.value)};
 if(dueDateOK(current)){remove=btn(T('Remove deadline','حذف الموعد'),()=>setDeadline(''));actions.append(remove);}
 form.append(node('p',(c.athlete_name||T('Athlete','رياضي'))+' · '+T('Week of ','أسبوع ')+fmt(trainingWeek,{day:'numeric',month:'short',year:'numeric'})),field(T('Send by','الإرسال قبل أو في تاريخ'),date),deadlineHelp(localDeadline(id)),actions,status);
 d.append(form);openDialog(d);
}
function renderCalendarDeadline(c){
 const panel=node('section',undefined,'planning-banner'),desc=node('div'),date=readDeadlines()[deadlineKey(c,week)],assigned=weekAssigned(c,week);
 desc.append(node('strong',T('Program deadline','موعد إرسال البرنامج')));
 if(assigned)desc.append(node('p',T('Full-week program assigned in MZActive.','البرنامج الأسبوعي معيّن في MZActive.'),'muted'));
 else if(dueDateOK(date))desc.append(node('p',deadlineState(date)+' · '+fmt(date,{weekday:'short',day:'numeric',month:'short',year:'numeric'}),'muted'));
 else desc.append(node('p',T('No deadline set for this week.','لم يُحدد موعد لهذا الأسبوع.'),'muted'));
 desc.append(deadlineHelp(localDeadline(deadlineKey(c,week))));
 panel.append(desc);
 if(['local','account'].includes(deadlineMode)&&(!assigned||dueDateOK(date)))panel.append(btn(dueDateOK(date)?T('Edit deadline','تعديل الموعد'):T('Set deadline','تحديد الموعد'),()=>editDeadline(c,week)));
 return panel;
}
function renderDeadlineQueue(){
 const rows=pendingDeadlines(),panel=node('section',undefined,'panel');
 panel.id='programDeadlines';
 panel.append(node('h2',T('Programs to send','البرامج المطلوب إرسالها')+' ('+rows.length+')'),deadlineHelp());
 if(!rows.length)panel.append(node('p',T('No unassigned weeks with a deadline. Open an athlete’s calendar to set one.','لا توجد أسابيع بموعد إرسال بلا حصص معيّنة. افتح تقويم الرياضي لتحديد موعد.'),'muted'));
 for(const {c,trainingWeek,date} of rows){
  const row=node('div',undefined,'listrow'),desc=node('div');
  desc.append(node('strong',c.athlete_name||T('Athlete','رياضي')),
   node('small',deadlineState(date)+' · '+fmt(date,{weekday:'short',day:'numeric',month:'short',year:'numeric'}),'muted'),
   node('small',T('Training week of ','أسبوع التدريب ابتداءً من ')+fmt(trainingWeek,{day:'numeric',month:'short',year:'numeric'}),'muted'));
  if(localDeadline(deadlineKey(c,trainingWeek)))desc.append(deadlineHelp(true));
  row.append(desc,btn(T('Open calendar','فتح التقويم'),()=>{
   if(!valid()||busy||libraryBusy||!connections.some(x=>x.id===c.id))return;
   week=trainingWeek;selectAthlete(c.id);
  }));panel.append(row);
 }
 return panel;
}
const reviewedOnDeviceKey=()=>owner?'mza-studio-review:'+owner:'';
const reviewFingerprint=s=>JSON.stringify([s.programId,s.id,s.completed_at,s.actual_km??null,s.duration_minutes??null]);
function recentCoachLogs(reference=Date.now()){
 const cutoff=reference-7*86400000,entries=new Map();
 for(const c of connections){
  for(const s of published(c)){
   const stamp=Date.parse(s.completed_at);
   if(!s.id||!s.programId||!Number.isFinite(stamp)||stamp<cutoff||stamp>reference)continue;
   const fingerprint=reviewFingerprint(s);
   entries.set(fingerprint,{c,s,stamp,fingerprint});
  }
 }
 return [...entries.values()].sort((a,b)=>b.stamp-a.stamp);
}
function readReviewed(){
 const v=read(localStorage,reviewedOnDeviceKey(),[]);
 return Array.isArray(v)?v.filter(x=>typeof x==='string').slice(-250):[];
}
function renderCoachToday(){
 const host=$('screen');
 host.append(heading(T('Today’s work','مهام اليوم'),T('Plan upcoming weeks and review recent logs from one place.','خطّط للأسابيع المقبلة وراجع الحصص المسجّلة من مكان واحد.')));
 const body=node('div',undefined,'coach-today-grid'),dates=node('section',undefined,'panel'),logs=node('section',undefined,'panel');
 dates.id='coachTodayPrograms';logs.id='coachTodayLogs';
 const now=today();
 const deadlines=pendingDeadlines().filter(row=>row.date<=shift(now,7));
 const reviewed=new Set(readReviewed()),all=recentCoachLogs(),pending=all.filter(row=>!reviewed.has(row.fingerprint));
 dates.append(node('h2',T('Programs due within 7 days','برامج مستحقة خلال 7 أيام')+' ('+deadlines.length+')'),deadlineHelp());
 if(!deadlines.length&&['local','account'].includes(deadlineMode))dates.append(node('p',T('No upcoming or overdue deadlines set.','لا توجد مواعيد محددة قريبة أو متأخرة.'),'muted'));
 function rows(panel,items,renderRow){
  for(const item of items.slice(0,5))panel.append(renderRow(item));
  if(items.length>5){
   const more=node('details',undefined,'quick-options');more.append(node('summary',T('Show '+(items.length-5)+' more','عرض المزيد ('+(items.length-5)+')')));
   for(const item of items.slice(5))more.append(renderRow(item));panel.append(more);
  }
 }
 rows(dates,deadlines,({c,trainingWeek,date})=>{
  const row=node('div',undefined,'listrow'),desc=node('div');
  desc.append(node('strong',c.athlete_name||T('Athlete','رياضي')),node('small',deadlineState(date)+' · '+fmt(date,{day:'numeric',month:'short',year:'numeric'}),'muted'),
   node('small',T('Week of ','أسبوع ')+fmt(trainingWeek,{day:'numeric',month:'short',year:'numeric'}),'muted'));
  row.append(desc,btn(T('Open week','فتح الأسبوع'),()=>{
   if(!valid()||busy||libraryBusy||!connections.some(x=>x.id===c.id))return;
   week=trainingWeek;selectAthlete(c.id);
  }));
  return row;
 });
 logs.append(node('h2',T('Workout logs to review','حصص مسجّلة للمراجعة')+' ('+pending.length+')'),
  node('p',T('Last 7 days. Review marks are kept in this browser only.','آخر 7 أيام. تُحفظ علامات المراجعة في هذا المتصفح فقط.'),'muted'));
 if(!pending.length)logs.append(node('p',T('No recent logs waiting for review on this device.','لا توجد سجلات حديثة تنتظر المراجعة على هذا الجهاز.'),'muted'));
 function logRow({c,s,fingerprint},alreadyReviewed=false){
  const row=node('div',undefined,'listrow'),desc=node('div');
  desc.append(node('strong',parse(s).title||T('Workout','حصة')),
   node('small', (c.athlete_name||T('Athlete','رياضي'))+' · '+fmt(s.date,{day:'numeric',month:'short'}),'muted'));
  row.append(desc,btn(alreadyReviewed?T('View log','عرض السجل'):T('Review log','مراجعة السجل'),()=>{
   if(!valid()||busy||libraryBusy||!connections.some(x=>x.id===c.id))return;
   viewPublished(s,(d)=>{
    d.append(node('p',T('Athlete: ','الرياضي: ')+(c.athlete_name||T('Athlete','رياضي')),'muted'));
    const compare=node('p',undefined,'info');
    const p=parse(s), measure=(km,min)=>[Number(km)>0?Number(km)+T(' km',' كم'):'',Number(min)>0?Number(min)+T(' min',' دقيقة'):''].filter(Boolean).join(' · ')||T('Not recorded','غير مسجّل');
    compare.append(node('strong',T('Planned: ','المخطط: ')),document.createTextNode(measure(p.km,p.minutes)),node('br'),
     node('strong',T('Logged: ','المنجز المسجّل: ')),document.createTextNode(measure(s.actual_km,s.duration_minutes)));
    d.append(compare);
    if(!alreadyReviewed){
     const status=node('p',undefined,'muted');status.setAttribute('role','status');
     d.append(btn(T('Mark reviewed','تحديد كمراجَعة'),()=>{
      if(!valid())return;
      const keys=[...new Set([...readReviewed(),fingerprint])].slice(-250);
      if(!write(localStorage,reviewedOnDeviceKey(),keys)){
       status.textContent=T('This browser could not save the review mark.','تعذّر حفظ علامة المراجعة في هذا المتصفح.');return;
      }
      d.close();render();
     }),status);
    }
   });
  }));
  return row;
 }
 rows(logs,pending,row=>logRow(row));
 const finished=all.filter(row=>reviewed.has(row.fingerprint));
 if(finished.length){
  const done=node('details',undefined,'quick-options');done.append(node('summary',T('Reviewed on this device','رُوجعت على هذا الجهاز')+' ('+finished.length+')'));
  rows(done,finished,row=>logRow(row,true));logs.append(done);
 }
 body.append(dates,logs);host.append(body);
}
function renderCalendar(){const host=$('screen'),a=athlete(),h=heading(T('Training calendar','تقويم التدريب'),T('Plan privately or select an athlete to assign training.','خطط بشكل خاص أو اختر رياضياً لتعيين التدريب.'));host.append(h,btn(T('See today’s work','عرض مهام اليوم'),()=>changeScreen('today')));
const tools=node('div',undefined,'toolbar'),pick=node('select');pick.id='athleteSelect';pick.append(new Option(T('Private planning — no athlete required','تخطيط خاص — دون رياضي'),''));for(const c of connections)pick.append(new Option(c.athlete_name||T('Athlete','رياضي'),c.id));pick.value=selected;pick.disabled=busy;pick.onchange=()=>selectAthlete(pick.value);
const label=field(T('Calendar for','تقويم'),pick);label.classList.add('grow');tools.append(label,btn('‹',()=>{week=shift(week,-7);render()}),node('strong',fmt(week,{day:'numeric',month:'short'})+' – '+fmt(planEnd(week),{day:'numeric',month:'short',year:'numeric'})),btn('›',()=>{week=shift(week,7);render()}),btn(T('Today','اليوم'),()=>{week=calendarWeek(today());render()}));
tools.children[1].setAttribute('aria-label',T('Previous week','الأسبوع السابق'));tools.children[3].setAttribute('aria-label',T('Next week','الأسبوع التالي'));host.append(tools);
const range=node('select');range.id='calendarPlanLength';
range.append(new Option(T('Monday to Sunday (7 days)','الاثنين إلى الأحد (٧ أيام)'),'7'),
 new Option(T('Saturday to next Saturday (8 days)','السبت إلى السبت التالي (٨ أيام)'),'8'),
 new Option(T('Saturday to next Sunday (9 days)','السبت إلى الأحد التالي (٩ أيام)'),'9'));
range.value=String(planDays);range.disabled=busy||libraryBusy;
range.onchange=()=>setPlanLength(Number(range.value));
const rangeNote=node('p',T('Each range keeps separate drafts. Published workouts keep their dates. Arrows move by one week.','لكل نطاق مسوداته الخاصة. وتحتفظ الحصص المنشورة بتواريخها. تنقلك الأسهم أسبوعاً واحداً.'),'muted');
host.append(field(T('Program length','مدة البرنامج'),range),rangeNote);
if(a){
 host.append(btn(T('Review this week','راجع هذا الأسبوع'),()=>changeScreen('progress')),btn(T('Weekly report with Isak','تقرير الأسبوع مع Isak'),()=>openIsakWeeklyReport(a)));
 if(planDays>7)host.append(node('p',T('Switch to Monday view to manage program deadlines.','بدّل إلى عرض الاثنين لإدارة مواعيد إرسال البرامج.'),'muted'));
 else host.append(renderCalendarDeadline(a));
}
if(!a){const intro=node('div',undefined,'planning-banner');const copy=node('div');copy.append(node('strong',T('Your private planning calendar','تقويم التخطيط الخاص بك')),node('p',T('Build a week privately, then export a PDF for anyone or copy it to a linked athlete. Nothing is sent until you choose to share.','خطّط للأسبوع بشكل خاص، ثم صدّر ملف PDF لأي رياضي أو انسخ الخطة إلى رياضي مرتبط. لا يُرسل شيء حتى تختار المشاركة.'),'muted'));intro.append(copy,btn(T('My athletes','رياضيوني'),()=>changeScreen('athletes')));host.append(intro)}
const d=draft(),rows=published(),grid=node('div',undefined,'week');grid.id='calendarGrid';grid.dataset.planDays=String(planDays);
const quick=node('div',undefined,'studio-quick-start');
const build=btn(T('Build with Isak','ابنِ حصة مع Isak'),startGuidedWorkout,'primary');
build.disabled=!!d.pending;
quick.append(build,node('small',T('Start with an editable outline. Nothing is sent.','ابدأ بهيكل قابل للتعديل. لن يُرسل شيء.'),'muted'));
host.append(quick);
host.append(weeklySummary(rows,d.sessions,week,!a));
for(let i=0;i<planDays;i++){const date=shift(week,i),col=node('section',undefined,'day'+(date===today()?' today':''));col.dataset.date=date;const top=node('div',undefined,'day-head');top.append(node('span',fmt(date,{weekday:'short'})),node('b',fmt(date,{day:'numeric'})));col.append(top);
for(const s of rows.filter(s=>s.date===date)){const p=parse(s),card=btn('',()=>viewPublished(s),'workout planned'+(s.completed_at?' done':''));card.append(node('small',T(...(sports[s.sport_type]||sports.other))),node('b',p.title),node('small',workoutMeasure(p.km,p.minutes),'workout-measure'),node('small',s.completed_at?T('Completed','مكتملة'):T('Published','منشورة')));col.append(card)}
for(const s of d.sessions.filter(s=>s.date===date)){const card=btn('',()=>editWorkout(date,s),'workout');card.append(node('small',T(...(sports[s.sport]||sports.other))),node('b',s.title),node('small',workoutMeasure(s.km,s.minutes),'workout-measure'),node('small',T('Draft','مسودة')+' · '+(s.exercises||[]).length+' '+T('exercises','تمارين')));const group=node('div',undefined,'draft-workout');group.append(card);if(!d.pending){const quick=btn(T('Move / copy','نقل / نسخ'),()=>openDraftDayAction(s.id),'add');quick.setAttribute('aria-label',T('Move / copy: ','نقل / نسخ: ')+s.title);group.append(quick)}col.append(group)}
const add=btn(T('+ Workout','+ حصة'),()=>editWorkout(date),'add');add.disabled=!!d.pending;const from=btn(T('From library','من المكتبة'),()=>openLibrary(date),'add');from.disabled=!!d.pending;col.append(add,from);if(clipboard&&!d.pending){const paste=btn(T('Paste','لصق'),()=>{if(d.sessions.length>=35){notice(T('Maximum 35 workouts per week.','الحد الأقصى 35 حصة أسبوعياً.'),true);return}d.sessions.push({...structuredClone(clipboard),id:crypto.randomUUID(),date});persist();render()},'add');col.append(paste)}grid.append(col)}
host.append(grid);const legend=node('div',undefined,'legend');for(const [c,l] of [['',T('Draft','مسودة')],['published',T('Published','منشورة')],['complete',T('Completed','مكتملة')]]){const x=node('span');x.append(node('i',undefined,'dot '+c),document.createTextNode(l));legend.append(x)}host.append(legend);
const actions=node('div',undefined,'controls');const library=btn(T('Add from library','أضف من المكتبة'),()=>openLibrary(week));library.disabled=!!d.pending;actions.append(library);const save=btn(T('Save week as template','حفظ الأسبوع كقالب'),()=>saveTemplate());save.disabled=!d.sessions.length||!!d.pending||planDays>7;const publish=btn(d.pending?T('Retry publishing','إعادة محاولة النشر'):T('Send to my athlete','إرسال إلى رياضيّي'),()=>publishDialog(),'primary');publish.disabled=!d.sessions.length||!a;const repeat=btn(T('Repeat draft week','تكرار مسودة الأسبوع'),repeatDraftWeek);repeat.disabled=!d.sessions.length||!!d.pending;actions.append(repeat,save);if(a)actions.append(publish);else{const send=btn(T('Send to my athlete','إرسال إلى رياضيّي'),()=>chooseProgramRecipient(d.sessions),'primary');send.disabled=!d.sessions.length||!connections.length;actions.append(send)}if(a||d.sessions.length){const pdf=btn(T('WhatsApp PDF','ملف PDF للواتساب'),()=>openWeekPdf(a),!a?'primary':undefined);pdf.disabled=!(d.sessions.length||rows.some(s=>s.date>=week&&s.date<=planEnd(week)));actions.prepend(pdf)}actions.append(btn(T('PDF history','سجل ملفات PDF'),openPdfHistory));host.append(actions);
if(planDays>7)host.append(node('p',T('Use Repeat draft week to reuse all dates. Save as template is available for 7-day weeks only.','استخدم تكرار المسودة لإعادة استخدام جميع الأيام. يتوفر حفظ القالب للأسابيع ذات السبعة أيام فقط.'),'muted'));
if(d.pending)host.append(node('p',T('This draft was saved on the server but publishing did not complete. Retry; editing is locked to avoid duplicate programs.','حُفظت المسودة في الخادم لكن لم يكتمل النشر. أعد المحاولة؛ التعديل مقفل لتجنب التكرار.'),'info'));
}
function openPdfHistory(){
 if(!valid())return;
 const identity=owner, auth=session, history=window.MZACoachPdfHistory;
 const d=titleDialog(T('PDF history','سجل ملفات PDF'));
 const region=node('div'), status=node('p',undefined,'muted');status.setAttribute('role','status');
 const active=()=>valid()&&owner===identity&&session===auth&&d.open&&region.isConnected;
 const local=T('Saved only in this browser for this coach. Clearing browser data can erase these copies. MZActive cannot verify WhatsApp sends or delivery.','تُحفظ النسخ لهذا المدرب في هذا المتصفح فقط. قد يؤدي مسح بيانات المتصفح إلى فقدانها. لا تتحقق MZActive من الإرسال أو التسليم عبر واتساب.');
 const when=t=>new Intl.DateTimeFormat(T('en-GB','ar-QA'),{dateStyle:'medium',timeStyle:'medium'}).format(t);
 const unavailable=()=>{if(active())status.textContent=T('PDF history is unavailable in this browser.','سجل ملفات PDF غير متاح في هذا المتصفح.');};
 let updating=false;
 async function update(action){
  if(!active()||updating)return;
  updating=true;status.textContent='';
  try{await action();await renderHistory();}catch{unavailable();}finally{updating=false;}
 }
 async function renderHistory(){
  if(!active())return;
  const rows=await history.list(identity);
  if(!active())return;
  region.replaceChildren();
  if(!rows.length)region.append(node('p',T('No PDF copies saved on this device yet.','لا توجد نسخ PDF محفوظة على هذا الجهاز بعد.'),'muted'));
  for(const row of rows){
   const card=node('article',undefined,'card'), actions=node('div',undefined,'controls');
   const title=row.recipient||T('Unnamed athlete','رياضي بلا اسم');
   const actionStatus=[
    T('PDF saved','حُفظ ملف PDF')+' · '+when(row.savedAt),
    row.sharedAt?T('Handed to share menu','مُرر إلى قائمة المشاركة')+' · '+when(row.sharedAt):'',
    row.downloadedAt?T('Download started','بدأ التنزيل')+' · '+when(row.downloadedAt):'',
    row.sentAt?T('Coach-marked sent','سجّل المدرب أنه أرسل الملف')+' · '+when(row.sentAt):T('Send not confirmed','لم يتم تأكيد الإرسال')
   ].filter(Boolean);
   card.append(node('h3',title),node('p',row.week+' — '+(dateOK(row.weekEnd)?row.weekEnd:shift(row.week,6))+' · '+(row.version==='draft'?T('Draft week','مسودة الأسبوع'):T('Published workouts','الحصص المنشورة'))+' · '+T('Copy','النسخة')+' '+row.id.slice(0,8)));
   for(const item of actionStatus)card.append(node('p',item,'muted'));
   actions.append(btn(T('Download exact PDF','تنزيل ملف PDF نفسه'),()=>{
    if(!active())return;
    try{window.MZACoachWeekPdf.download(new File([row.pdf],row.filename,{type:'application/pdf'}));
     void update(()=>history.downloaded(identity,row.id));
    }catch{status.textContent=T('The PDF could not be downloaded.','تعذر تنزيل ملف PDF.');}
   }),btn(row.sentAt?T('Undo sent mark','إلغاء علامة الإرسال'):T('Mark as sent','وضع علامة أنه أُرسل'),()=>update(()=>history.mark(identity,row.id,!row.sentAt))),btn(T('Delete local copy','حذف النسخة المحلية'),()=>{
    if(!active()||!window.confirm(T('Delete this PDF copy from this browser?','حذف نسخة PDF هذه من هذا المتصفح؟')))return;
    void update(()=>history.remove(identity,row.id));
   }));
   card.append(actions);region.append(card);
  }
 }
 d.append(node('p',local,'info'),status,region);
 openDialog(d);void renderHistory().catch(unavailable);
}
function openWeekPdf(a){
 if(!valid()||busy||libraryBusy||(athlete()?.id||'')!==(a?.id||''))return;
 const pdf=window.MZACoachWeekPdf, context=key(), start=week, end=planEnd(start), currentDraft=ownDraft().slice(), live=(a?published(a):[]).filter(w=>w.date>=start&&w.date<=end);
 const d=titleDialog(a?T('Training week PDF','ملف PDF لأسبوع التدريب'):T('Weekly PDF on WhatsApp','ملف الأسبوع عبر واتساب')), recipient=input('text'), name=a?.athlete_name||T('Athlete','الرياضي');
 const identity=owner, auth=session;
 const active=()=>valid()&&owner===identity&&session===auth&&status.isConnected&&d.open&&key()===context&&(athlete()?.id||'')===(a?.id||'');
 recipient.maxLength=80;
 const version=node('select');
 if(currentDraft.length)version.append(new Option(T('Draft week','مسودة الأسبوع'),'draft'));
 if(live.length)version.append(new Option(T('Published workouts','الحصص المنشورة'),'published'));
 if(live.length)version.value='published';
 const info=node('p',T('Select WhatsApp and confirm the right chat in the device share menu. The recipient does not need an MZActive account. This does not publish the week in MZActive.','اختر واتساب وتأكد من المحادثة الصحيحة في قائمة المشاركة بالجهاز. لا يحتاج المستلم إلى حساب على MZActive. لا يؤدي ذلك إلى نشر الأسبوع في MZActive.'),'info');
 const status=node('p',undefined,'muted');status.setAttribute('role','status');
 const count=node('p',undefined,'muted');
 const controls=node('div',undefined,'controls');let file=null,snapshot=null,sharing=false,canShare=false;
 const historyStatus=node('p',undefined,'muted');historyStatus.setAttribute('aria-live','polite');
 async function keep(chosen,action){
  if(!chosen)return;
  try{await window.MZACoachPdfHistory.save(identity,chosen,action);
   if(active())historyStatus.textContent=T('Exact copy saved in PDF history on this device.','حُفظت نسخة مطابقة في سجل ملفات PDF على هذا الجهاز.');
  }catch{if(active())historyStatus.textContent=T('This browser could not save a history copy. You can still share or download the PDF.','تعذّر حفظ نسخة في السجل. لا يزال بإمكانك مشاركة ملف PDF أو تنزيله.');}
 }
 const saveCopy=btn(T('Save a copy','حفظ نسخة'),()=>{if(active())void keep(snapshot,'save');});
 const download=btn(T('Download PDF','تنزيل PDF'),()=>{
  if(!active()||!file)return;
  try{pdf.download(file);status.textContent=T('Download started. Attach the PDF as a document in the right WhatsApp chat.','بدأ التنزيل. أرفق ملف PDF كمستند في محادثة واتساب الصحيحة.');void keep(snapshot,'download');}
  catch{status.textContent=T('The PDF could not be downloaded.','تعذر تنزيل ملف PDF.');}
 });
 const share=btn(T('Share PDF via WhatsApp','مشاركة PDF عبر واتساب'),async()=>{
  if(!active()||!file||!canShare||sharing)return;
  const chosen=snapshot;
  sharing=true;share.disabled=true;version.disabled=true;recipient.disabled=true;
  try{
   await navigator.share({files:[chosen.file]});
   void keep(chosen,'share');
   if(active())status.textContent=T('PDF handed to the device share menu. Check WhatsApp for the message; MZActive cannot confirm delivery.','تم تمرير ملف PDF إلى قائمة المشاركة في الجهاز. تحقق من الرسالة في واتساب؛ لا يمكن لـ MZActive تأكيد التسليم.');
  }catch(e){
   void keep(chosen,'save');
   if(active())status.textContent=e?.name==='AbortError'?T('Sharing canceled. No send was confirmed.','أُلغيت المشاركة. لم يتم تأكيد الإرسال.'):T('Could not share the file here. Download the PDF and attach it in WhatsApp.','تعذرت مشاركة الملف هنا. نزّل ملف PDF وأرفقه في واتساب.');
  }finally{sharing=false;share.disabled=!file||!canShare;version.disabled=false;recipient.disabled=false;}
 },'primary');
 controls.append(share,download,saveCopy);
 const contactKey='mza-studio-whatsapp-contacts:'+identity;
 const normalize=value=>{
  const phone=value.trim().replace(/[\s().-]/g,'');
  return /^\+[1-9]\d{7,14}$/.test(phone)?phone:'';
 };
 const saved=node('select'), phone=input('tel'), labelField=input('text'), contactStatus=node('p',undefined,'muted');
 phone.maxLength=32;phone.autocomplete='off';phone.dir='ltr';phone.placeholder='+974 0000 0000';
 labelField.maxLength=80;labelField.autocomplete='off';contactStatus.setAttribute('aria-live','polite');
 const fallback=node('a',T('Open the WhatsApp chat','فتح محادثة واتساب'));fallback.target='_blank';fallback.rel='noopener noreferrer';fallback.hidden=true;
 const clearLink=()=>{fallback.hidden=true;fallback.removeAttribute('href');};
 const phoneInvalid=()=>T('Enter the international number starting with + and the country code.','أدخل الرقم بالصيغة الدولية، بدءاً بـ + ثم رمز الدولة.');
 function contacts(){
  const rows=read(localStorage,contactKey,[]);
  return Array.isArray(rows)?rows.filter(r=>typeof r?.phone==='string'&&normalize(r.phone)===r.phone&&typeof r?.label==='string'):[];
 }
 function refreshContacts(selectedPhone=''){
  saved.replaceChildren(new Option(T('Choose a saved contact','اختر جهة اتصال محفوظة'),''));
  for(const row of contacts().slice().sort((a,b)=>a.label.localeCompare(b.label)))saved.append(new Option((row.label||T('Unnamed contact','جهة اتصال بلا اسم'))+' · •••• '+row.phone.slice(-4),row.phone));
  saved.value=selectedPhone;
  removeContact.disabled=!saved.value;
  saveContact.textContent=saved.value?T('Update athlete contact','تحديث بيانات التواصل مع الرياضي'):T('Add athlete','إضافة رياضي');
 }
 function storeContacts(rows){
  try{localStorage.setItem(contactKey,JSON.stringify(rows));return true;}catch{return false;}
 }
 const saveContact=btn(T('Add athlete','إضافة رياضي'),()=>{
  if(!active())return;
  const number=normalize(phone.value);
  if(!number){contactStatus.textContent=phoneInvalid();phone.focus();return;}
  const rows=contacts(), existing=rows.find(item=>item.phone===number);
  const label=labelField.value.trim()||(!a?recipient.value.trim():'');
  if(!label||label.replace(/\D/g,'').length>=7){
   contactStatus.textContent=T('Enter a name, not a phone number, for the athlete.','أدخل اسم الرياضي، لا رقم الهاتف.');labelField.focus();return;
  }
  const next=rows.filter(item=>item.phone!==number);
  if(next.length>=100){contactStatus.textContent=T('Remove a saved contact before adding another.','احذف جهة اتصال محفوظة قبل إضافة أخرى.');return;}
  if(!storeContacts([...next,{phone:number,label}])){
   contactStatus.textContent=T('This browser could not save the contact. Use More PDF options to download the file.','تعذّر حفظ جهة الاتصال. استخدم خيارات PDF إضافية لتنزيل الملف.');return;
  }
  phone.value=number;labelField.value=label;refreshContacts(number);if(!a){recipient.value=label;prepare();}clearLink();
  contactEditor.open=false;
  contactStatus.textContent=existing?T('Saved contact updated.','حُدّثت جهة الاتصال المحفوظة.'):T('Contact saved on this browser.','حُفظت جهة الاتصال في هذا المتصفح.');
 });
 const removeContact=btn(T('Remove saved contact','حذف جهة الاتصال المحفوظة'),()=>{
  if(!active()||!saved.value)return;
  if(!storeContacts(contacts().filter(item=>item.phone!==saved.value))){
   contactStatus.textContent=T('Could not remove the saved contact.','تعذّر حذف جهة الاتصال المحفوظة.');return;
  }
  labelField.value=phone.value=recipient.value='';refreshContacts();contactEditor.open=!contacts().length;prepare();contactStatus.textContent=T('Saved contact removed.','حُذفت جهة الاتصال المحفوظة.');
 });
 const downloadChat=btn(T('Open WhatsApp & download PDF','فتح واتساب وتنزيل PDF'),()=>{
  const number=normalize(phone.value);
  if(!active()||!file||!number||saved.value!==number)return;
  clearLink();
  const url='https://wa.me/'+number.slice(1);
  try{
   pdf.download(file);void keep(snapshot,'download');
  }catch{
   contactStatus.textContent=T('The PDF could not be downloaded. The chat was not opened.','تعذّر تنزيل ملف PDF. لم تُفتح المحادثة.');return;
  }
  try{
   const chat=window.open('about:blank','_blank');
   if(!chat)throw Error('popup_blocked');
   chat.opener=null;
   chat.location.replace(url);
   contactStatus.textContent=T('Download started and the WhatsApp chat was requested. Attach the PDF as a document and press Send.','بدأ التنزيل وطُلب فتح محادثة واتساب. أرفق ملف PDF كمستند ثم اضغط إرسال.');
  }catch{
   fallback.href=url;fallback.hidden=false;
   contactStatus.textContent=T('Download started. Open the chat using the link below, attach the PDF as a document, then press Send.','بدأ التنزيل. افتح المحادثة من الرابط أدناه، وأرفق ملف PDF كمستند ثم اضغط إرسال.');
  }
 },'primary');
 function syncContact(){
  clearLink();const selectedContact=contacts().find(item=>item.phone===saved.value&&item.phone===normalize(phone.value));
  downloadChat.disabled=!file||!selectedContact;
  recipientCheck.textContent=selectedContact?T('To: ','إلى: ')+selectedContact.label+' · '+selectedContact.phone:'';
 }
 saved.onchange=()=>{
  const chosen=contacts().find(item=>item.phone===saved.value);
  phone.value=chosen?.phone||'';labelField.value=chosen?.label||'';
  refreshContacts(chosen?.phone||'');
  if(!a){recipient.value=chosen?.label||'';if(chosen)contactEditor.open=false;prepare();}
  contactStatus.textContent='';syncContact();
 };
 phone.oninput=()=>{
  if(saved.value&&saved.value!==normalize(phone.value))refreshContacts();
  contactStatus.textContent='';syncContact();
 };
 const contactArea=node('div'), contactEditor=node('details'), contactButtons=node('div',undefined,'controls');
 const recipientCheck=node('p',undefined,'muted');recipientCheck.setAttribute('aria-live','polite');
 contactEditor.open=!contacts().length;
 contactButtons.append(saveContact,removeContact);
 contactEditor.append(node('summary',T('Add or edit an athlete','إضافة رياضي أو تعديله')),
  node('p',T('Contacts are saved in this browser only. No athlete account needed.','تُحفظ جهات الاتصال في هذا المتصفح فقط. لا يحتاج الرياضي إلى حساب.'),'muted'),
  field(T('Athlete contact name','اسم الرياضي لدى جهة الاتصال'),labelField),
  field(T('WhatsApp phone number','رقم هاتف واتساب'),phone),contactButtons);
 contactArea.append(field(T('Saved WhatsApp contacts','جهات اتصال واتساب المحفوظة'),saved),recipientCheck,contactEditor,
  node('div',undefined,'controls'),node('p',T('In WhatsApp, attach the downloaded PDF as a document, then press Send. Nothing is sent automatically.','في واتساب، أرفق ملف PDF الذي نزّلته كمستند، ثم اضغط إرسال. لا يُرسل شيء تلقائياً.'),'info'),
  contactStatus,fallback);
 contactArea.querySelector(':scope > .controls').append(downloadChat);
 refreshContacts();syncContact();
 function prepare(){
  file=null;snapshot=null;syncContact();canShare=false;share.disabled=download.disabled=saveCopy.disabled=true;historyStatus.textContent='';
  const chosen=version.value==='draft'?currentDraft:live;
  const rows=[...chosen].sort((a,b)=>a.date.localeCompare(b.date));
  const byDay=new Map();
  for(const w of rows){
   if(!byDay.has(w.date))byDay.set(w.date,[]);
   const details=version.value==='draft'?parse({details:serialize(w)}):parse(w);
   const parts=[T(...(sports[w.sport||w.sport_type]||sports.other)),details.title,workoutMeasure(details.km,details.minutes)].filter(Boolean);
   byDay.get(w.date).push(parts.join(' · '),details.notes,video.valid(details.videoId)?video.url(details.videoId):'');
  }
  count.textContent=rows.length+' '+T('workouts in the file','حصص في الملف')+' · '+version.selectedOptions[0].text;
  try{
   if(!pdf||!rows.length)throw Error('pdf_unavailable');
   const label=a?name:recipient.value.trim();
   if(!a&&/^[+\d() .-]+$/.test(label)&&label.replace(/\D/g,'').length>=7){status.textContent=T('Use a name or leave it blank, not a phone number.','اكتب اسماً أو اترك الحقل فارغاً، ولا تدخل رقم هاتف.');return;}
   const sections=[...byDay].map(([date,details])=>({heading:fmt(date,{weekday:'long',day:'numeric',month:'long'}),details}));
   file=pdf.makeFile({lang:document.documentElement.lang,title:T('Weekly training plan','برنامج التدريب الأسبوعي'),
    meta:[(a||recipient.value.trim())?T('Athlete: ','الرياضي: ')+(a?name:recipient.value.trim()):'',myProfile?.display_name?T('Coach: ','المدرب: ')+myProfile.display_name:'',start+' → '+end+' · '+version.selectedOptions[0].text],
    sections,filename:'MZA-Training-Week-'+start+(end===shift(start,6)?'':'-to-'+end)+'.pdf'});
   snapshot={file,recipient:label,week:start,weekEnd:end,version:version.value};
   download.disabled=saveCopy.disabled=false;syncContact();
   try{canShare=typeof navigator.share==='function'&&navigator.canShare?.({files:[file]})===true;}catch{}
   share.disabled=!canShare;
   status.textContent=canShare?'':T('File sharing is unavailable in this browser. Download the PDF and attach it in WhatsApp.','مشاركة الملفات غير متاحة في هذا المتصفح. نزّل ملف PDF وأرفقه في واتساب.');
  }catch{status.textContent=T('Could not prepare this week’s PDF.','تعذّر تجهيز ملف PDF لهذا الأسبوع.');}
 }
 d.append(node('p',(a?name+' · ':'')+start+' — '+end));
 if(!a){recipient.onchange=()=>{
  const chosen=contacts().find(item=>item.phone===saved.value);
  if(chosen&&chosen.label!==recipient.value.trim()){
   phone.value=labelField.value='';refreshContacts();
   contactStatus.textContent=T('The PDF name changed. Choose the WhatsApp contact again to confirm.','تغيّر الاسم على ملف PDF. اختر جهة اتصال واتساب مرة أخرى للتأكيد.');
  }
  prepare();
 };}
 if(version.options.length>1)d.append(field(T('Include','المحتوى'),version));
 d.append(count);
 if(a)d.append(info,controls,status,historyStatus);
 else{
  const more=node('details');
  more.append(node('summary',T('More PDF options','خيارات PDF إضافية')),field(T('Athlete name (optional)','اسم الرياضي (اختياري)'),recipient),
   info,controls,status,btn(T('PDF history','سجل ملفات PDF'),openPdfHistory));
  d.append(contactArea,historyStatus,more);
 }
 version.onchange=prepare;
 openDialog(d);prepare();
}
function openDraftDayAction(id){
 if(!valid()||busy||libraryBusy)return;
 const context=key(),d=draft(),source=d.sessions.find(w=>w.id===id);
 if(!source||d.pending)return;
 const dates=Array.from({length:planDays},(_,i)=>shift(week,i));
 const dlg=titleDialog(T('Move or copy workout','نقل الحصة أو نسخها'));
 const rows=node('div',undefined,'draft-day-choices'),status=node('p',undefined,'info');status.setAttribute('role','status');
 const hint=node('small',T('Only this draft changes. Nothing is sent to the athlete.','يتغيّر هذا العنصر في المسودة فقط. لا يُرسل شيء إلى الرياضي.'),'muted');
 const capacity=T('Maximum 35 workouts per week. You can still move this workout.','الحد الأقصى 35 حصة أسبوعياً. لا يزال بإمكانك نقل هذه الحصة.');
 function apply(mode,day){
  if(!valid()||busy||libraryBusy||key()!==context||d!==draft()||d.pending||!dates.includes(day))return;
  const original=d.sessions.find(w=>w.id===id);
  if(!original||original.date!==source.date)return;
  const before=d.sessions;
  if(mode==='move'&&day===original.date)return;
  if(mode==='copy'&&before.length>=35){status.textContent=capacity;return;}
  d.sessions=mode==='move'
   ?before.map(w=>w.id===id?{...w,date:day}:w)
   :[...before,{...structuredClone(original),id:crypto.randomUUID(),date:day}];
  if(!write(sessionStorage,storageKey(),drafts)){
   d.sessions=before;
   status.textContent=T('Could not save this change. The draft is unchanged.','تعذّر حفظ التغيير. بقيت المسودة دون تغيير.');return;
  }
  dlg.close();render();
  const label=fmt(day,{weekday:'long',day:'numeric',month:'short'});
  notice((mode==='move'?T('Workout moved to ','نُقلت الحصة إلى '):T('Workout copied to ','نُسخت الحصة إلى '))+label+'.');
 }
 for(const date of dates){
  const label=fmt(date,{weekday:'long',day:'numeric',month:'short'});
  const row=node('div',undefined,'draft-day-choice'),name=node('div',undefined,'draft-day-label');row.dataset.targetDay=date;
  name.append(node('strong',label));
  if(date===source.date)name.append(node('small',T('Current day','اليوم الحالي'),'muted'));
  const move=btn(T('Move','نقل'),()=>apply('move',date),'primary'),copy=btn(T('Copy','نسخ'),()=>apply('copy',date));
  move.setAttribute('aria-label',T('Move to ','نقل إلى ')+label);
  copy.setAttribute('aria-label',T('Copy to ','نسخ إلى ')+label);
  move.disabled=date===source.date;copy.disabled=d.sessions.length>=35;
  row.append(name,move,copy);rows.append(row);
 }
 if(d.sessions.length>=35)status.textContent=capacity;
 dlg.append(node('p',source.title),hint,rows,status);
 openDialog(dlg);
}
function appendAthleteWorkoutLink(dialog, id){
 if(!window.MZActiveAuth.isWorkoutId(id))return;
 const url=new URL('/athlete-studio.html',location.origin);
 url.searchParams.set('workout',id);
 const status=node('p',undefined,'info');status.setAttribute('role','status');
 const fallback=input('url',url.href);fallback.readOnly=true;fallback.hidden=true;
 const label=field(T('Athlete workout link','رابط الحصة للرياضي'),fallback);label.hidden=true;
 const copyLink=btn(T('Copy athlete workout link','انسخ رابط الحصة للرياضي'),async()=>{
  try{
   await navigator.clipboard.writeText(url.href);
   status.textContent=T('Link copied. The athlete opens it using their account.','تم نسخ الرابط. يفتحه الرياضي من حسابه.');
  }catch{
   label.hidden=fallback.hidden=false;
   fallback.focus();fallback.select();
   status.textContent=T('Copy this link to share it with the athlete.','انسخ الرابط لمشاركته مع الرياضي.');
  }
 });
 dialog.append(copyLink,label,status);
}
function viewPublished(s,appendReview){const p=parse(s),d=titleDialog(p.title||T('Workout','حصة'));d.append(node('p',T(...(sports[s.sport_type]||sports.other))+' · '+s.date),node('p',[p.km?p.km+' km':'',p.minutes?p.minutes+' min':''].filter(Boolean).join(' · '),'muted'));const pre=node('p');video.appendInstructions(pre,p.notes,T('Watch demonstration on YouTube','شاهد شرح التمرين على يوتيوب'),p.exerciseLength);video.appendLink(d,p.videoId,T('Watch workout video','شاهد فيديو الحصة'));d.append(pre,node('p',s.completed_at?T('Completed · logged distance and time: ','مكتملة · المسافة والوقت المسجلان: ')+Number(s.actual_km||0)+' km / '+Number(s.duration_minutes||0)+' min':T('Published. Existing workouts are read-only here to protect athlete results.','منشورة. الحصص السابقة للعرض فقط لحماية نتائج الرياضي.'),'info'));appendAthleteWorkoutLink(d,s.id);if(s.sport_type==='strength'&&p.exerciseLength>0)window.MZAStrengthLogs?.configure(d,s.id,false);if(appendReview)appendReview(d);openDialog(d)}
// Isak's guided starter is local and only supplies labels, never a training dose.
const guidedOutlines={
 run:[['Warm-up','الإحماء'],['Main run: distance or time + pace','الجري الرئيسي: المسافة أو الوقت + الوتيرة'],['Recoveries between reps','الراحة بين التكرارات'],['Cool-down','التهدئة']],
 strength:[['Warm-up','الإحماء'],['Exercises: sets × reps, load and rest','التمارين: المجموعات × التكرارات، الوزن والراحة'],['Technique notes','ملاحظات الأداء']],
 swim:[['Warm-up','الإحماء'],['Drills','تمارين التقنية'],['Main set: meters, effort and rest','المجموعة الرئيسية: الأمتار، الجهد والراحة'],['Cool-down','التهدئة']],
 bike:[['Warm-up','الإحماء'],['Main set: duration, watts or effort','المجموعة الرئيسية: المدة، الواط أو الجهد'],['Recovery and cool-down','الاستشفاء والتهدئة']],
 recovery:[['Activity','النشاط'],['Duration and effort','المدة والجهد'],['Coach notes','ملاحظات المدرب']],
 other:[['Warm-up','الإحماء'],['Main work','الجزء الرئيسي'],['Coach notes','ملاحظات المدرب']],
};
function startGuidedWorkout(){
 if(!valid()||busy||libraryBusy||draft().pending)return;
 const context=key(),start=week,d=titleDialog(T('Build with Isak','ابنِ حصة مع Isak')),f=node('form',undefined,'form-grid'),date=node('select');
 for(let i=0;i<planDays;i++){const day=shift(start,i);date.append(new Option(fmt(day,{weekday:'long',day:'numeric',month:'short'}),day))}
 if(inPlan(today(),start))date.value=today();
 const next=node('button',T('Open workout builder','افتح محرر الحصة'),'primary');next.type='submit';
 f.append(field(T('Workout day','يوم الحصة'),date),next);
 f.onsubmit=e=>{e.preventDefault();if(!valid()||busy||libraryBusy||key()!==context||draft().pending||!inPlan(date.value,start))return;editWorkout(date.value,null,null,false,true)};
 d.append(f);openDialog(d);
}
const guidedOutline=(type)=> (guidedOutlines[type]||guidedOutlines.other).map(label=>T(...label)+': ').join('\n');
function workoutGuide(notes,sport,open){
 const guide=node('details',undefined,'quick-options isak-guide'),summary=node('summary',T('Isak · Workout starter','Isak · بداية الحصة')),selector=node('select'),status=node('small',undefined,'info');
 guide.open=open;status.setAttribute('role','status');
 for(const [id,labels] of Object.entries(sports))selector.append(new Option(T(...labels),id));
 selector.value=sport.value;
 selector.onchange=()=>{status.textContent=''};
 function insert(){
  if(!valid())return;
  if(notes.value.trim()){status.textContent=T('Your existing instructions were kept. The starter only fills empty instructions.','تم الاحتفاظ بتعليماتك. الهيكل يملأ خانة التعليمات الفارغة فقط.');return}
  const type=selector.value;
  const outline=guidedOutline(type);
  notes.value=outline;sport.value=type;sport.dispatchEvent(new Event('change'));
  notes.focus();notes.setSelectionRange(outline.indexOf('\n'),outline.indexOf('\n'));
  status.textContent=T('Outline added. Fill in the details for your athlete.','تمت إضافة الهيكل. أضف التفاصيل المناسبة لرياضيك.');
 }
 guide.append(summary,node('p',T('Choose a sport and add a blank outline. You set the distance, intensity, and recovery.','اختر الرياضة وأضف هيكلاً فارغاً. أنت تحدد المسافة والشدة والراحة.'),'muted'),field(T('Starter sport','رياضة الحصة'),selector),btn(T('Add editable outline','أضف هيكلاً قابلاً للتعديل'),insert),status);
 return guide;
}
function runningIntervals(notes,sport){
 const panel=node('details',undefined,'quick-options'),fields=node('div',undefined,'fields'),status=node('p',undefined,'info');
 status.setAttribute('role','status');
 let lastBlock='';
 function entry(name,ar,mode,placeholder){
  const x=input('text');x.inputMode=mode;x.maxLength=12;x.placeholder=placeholder;x.dir='ltr';fields.append(field(T(name,ar),x));return x;
 }
 const warm=entry('Warm-up (min)','الإحماء (دقيقة)','numeric','');
 const reps=entry('Running repetitions','عدد تكرارات الجري','numeric','');
 const meters=entry('Distance per rep (m)','مسافة كل تكرار (م)','numeric','');
 const pace=entry('Target pace (min:sec/km)','الوتيرة المستهدفة (دقيقة:ثانية/كم)','text','mm:ss');
 const rest=entry('Between reps (sec)','الراحة بين التكرارات (ثانية)','numeric','');
 const cool=entry('Cool-down (min)','التهدئة (دقيقة)','numeric','');
 const normalize=value=>value.trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<'۰'?0x660:0x6f0)));
 const int=(field,min,max,optional=false)=>{
  const v=normalize(field.value);
  if(optional&&!v)return 0;
  return /^\d{1,5}$/.test(v)&&+v>=min&&+v<=max?+v:null;
 };
 function insert(){
  if(!valid())return;
  const w=int(warm,0,180,true),n=int(reps,1,100),m=int(meters,1,100000),r=int(rest,0,3600),c=int(cool,0,180,true);
  const p=normalize(pace.value),match=/^(\d{1,2}):([0-5]\d)$/.exec(p);
  if([w,n,m,r,c].includes(null)||!match||(+match[1]===0&&+match[2]===0)){
   status.textContent=T('Enter valid repetitions, metres, pace (mm:ss/km) and recovery. Warm-up and cool-down are optional.','أدخل تكرارات ومسافة ووتيرة (دقيقة:ثانية/كم) وراحة صحيحة. الإحماء والتهدئة اختياريان.');return;
  }
  const target=Number(match[1])+':'+match[2], distance=m>=1000?T(m/1000+' km',m/1000+' كم'):T(m+' m',m+' م');
  const lines=[T('Running intervals','تكرارات الجري')];
  if(w)lines.push(T('Warm-up: '+w+' min','الإحماء: '+w+' دقيقة'));
  lines.push(T(n+' × '+distance+' at '+target+' /km',n+' × '+distance+' بوتيرة '+target+' /كم'));
  if(n>1)lines.push(r?T('Recovery between reps: '+r+' sec','الراحة بين التكرارات: '+r+' ثانية'):T('No recovery between reps','دون راحة بين التكرارات'));
  if(c)lines.push(T('Cool-down: '+c+' min','التهدئة: '+c+' دقيقة'));
  const block=lines.join('\n');
  if(lastBlock&&!notes.value.includes(lastBlock)){
   status.textContent=T('Your manual changes were kept. Edit the text below to update the intervals.','تم الاحتفاظ بتعديلاتك. حدّث التكرارات في النص أدناه.');return;
  }
  const next=lastBlock?notes.value.replace(lastBlock,block):[notes.value.trimEnd(),block].filter(Boolean).join('\n\n');
  if(next.length>notes.maxLength){
   status.textContent=T('Not enough room. Shorten the instructions before adding intervals.','اختصر التعليمات قبل إضافة التكرارات.');return;
  }
  notes.value=next;sport.value='run';lastBlock=block;
  status.textContent=T('Intervals added. Review the instructions, then save the workout.','أُضيفت التكرارات. راجع التعليمات ثم احفظ الحصة.');
 }
 const visibility=()=>{panel.hidden=!['other','run'].includes(sport.value);if(panel.hidden)panel.open=false};
 sport.addEventListener('change',visibility);visibility();
 panel.append(node('summary',T('Build running intervals','بناء تكرارات الجري')),fields,btn(T('Add intervals to workout','أضف التكرارات إلى الحصة'),insert),status);
 return panel;
}
function editWorkout(date,existing,seedExercise,libraryMode=false,guided=false){if(!valid()||(!libraryMode&&draft().pending))return;const context=key(),d=titleDialog(T('Workout builder','محرر الحصة')+(libraryMode?'':' · '+fmt(date,{weekday:'long',day:'numeric',month:'short'}))),form=node('form',undefined,'form-grid');const w=existing?structuredClone(existing):{id:crypto.randomUUID(),date,sport:seedExercise?lib.sport[seedExercise.category]:'other',title:seedExercise?T(seedExercise.en,seedExercise.ar):'',km:'',minutes:'',notes:'',exercises:[]};if(seedExercise)w.exercises.push({id:seedExercise.id,category:seedExercise.category,en:seedExercise.en,ar:seedExercise.ar,videoId:seedExercise.videoId||'',sets:'',reps:'',weight:'',distance:'',duration:'',pace:'',rest:''});
form.classList.add('quick-write');const close=d.querySelector('.dialog-top button');close.textContent='×';close.setAttribute('aria-label',T('Close','إغلاق'));close.classList.add('quick-close');
const notes=node('textarea');notes.value=w.notes||'';notes.rows=8;notes.maxLength=1000;notes.placeholder=T('Write the workout just as you would on paper…','اكتب الحصة التدريبية بطريقتك المعتادة…');notes.dir='auto';notes.classList.add('quick-notes');let workoutDay;
if(!libraryMode){
 workoutDay=node('select');
 for(let i=0;i<planDays;i++){const day=shift(week,i);workoutDay.append(new Option(fmt(day,{weekday:'long',day:'numeric',month:'short'}),day));}
 workoutDay.value=date;form.append(field(T('Workout day','يوم الحصة'),workoutDay));
}
const notesField=field(T('Coach instructions','تعليمات المدرب'),notes);form.append(notesField);
const workoutVideo=input('url',video.url(w.videoId));
workoutVideo.maxLength=500;workoutVideo.dir='ltr';workoutVideo.placeholder='https://www.youtube.com/watch?v=…';
const videoPreview=node('span');
const updateWorkoutVideo=()=>{
 const id=video.idFromUrl(workoutVideo.value);
 workoutVideo.setCustomValidity(workoutVideo.value.trim()&&!id?T('Enter a valid HTTPS YouTube video link.','أدخل رابط فيديو يوتيوب صالحاً وآمناً.'):'');
 videoPreview.replaceChildren();
 video.appendLink(videoPreview,id,T('Preview workout video','معاينة فيديو الحصة'));
 videoPreview.hidden=!id;
 return id;
};
workoutVideo.oninput=updateWorkoutVideo;
updateWorkoutVideo();
form.append(field(T('Workout video link (optional)','رابط فيديو الحصة (اختياري)'),workoutVideo),videoPreview);
const name=input('text',w.title);name.maxLength=120;name.placeholder=T('Optional — generated from your writing','اختياري — يُنشأ من نص الحصة');const sport=node('select');for(const [id,names] of Object.entries(sports))sport.append(new Option(T(...names),id));sport.value=w.sport;const km=input('number',w.km),min=input('number',w.minutes);km.min=min.min='0';km.max='1000';km.step='0.1';min.max='10080';min.step='1';const fields=node('div',undefined,'fields');fields.append(field(T('Workout name','اسم الحصة'),name),field(T('Sport','الرياضة'),sport),field(T('Planned distance (km)','المسافة (كم)'),km),field(T('Planned minutes','المدة (دقائق)'),min));const advanced=node('details',undefined,'quick-options');advanced.append(node('summary',T('Workout details (optional)','تفاصيل الحصة (اختيارية)')),fields);form.append(advanced);
form.insertBefore(workoutGuide(notes,sport,guided),notesField);
form.insertBefore(runningIntervals(notes,sport),notesField);
const exercisePanel=node('details',undefined,'quick-options');const exerciseSummary=node('summary');exercisePanel.append(exerciseSummary);exercisePanel.open=!!seedExercise;function updateExerciseSummary(){exerciseSummary.textContent=T('Exercise library','مكتبة التمارين')+(w.exercises.length?' · '+w.exercises.length:'')}updateExerciseSummary();form.append(exercisePanel);
const exerciseList=node('div',undefined,'list');function renderRows(){updateExerciseSummary();exerciseList.replaceChildren();w.exercises.forEach((e,i)=>{const row=node('div',undefined,'exercise-row'),head=node('div',undefined,'controls');head.append(node('strong',T(e.en,e.ar)),btn(T('Remove','حذف'),()=>{w.exercises.splice(i,1);renderRows()},'danger'));row.append(head);const cue=exerciseTechnique(e);if(cue)row.append(node('p',cue,'muted exercise-technique'));const fields=node('div',undefined,'fields');for(const [k,en,ar,type,max] of [['sets','Sets','المجموعات','number',100],['reps','Reps','التكرارات','text',32],['weight','Weight (kg)','الوزن (كغ)','number',1000],['distance','Distance (km)','المسافة (كم)','number',1000],['duration','Duration (min)','المدة (دقائق)','number',10080],['pace','Pace (mm:ss/km)','الوتيرة (دقيقة:ثانية/كم)','text',12],['rest','Rest (sec)','الراحة (ثوانٍ)','number',3600]]){const x=input(type,e[k]||'');if(type==='number'){x.min='0';x.max=String(max);x.step=['weight','distance'].includes(k)?'0.1':'1'}else{x.maxLength=max;if(k==='pace')x.pattern='[0-9]{1,3}:[0-5][0-9]'}x.oninput=()=>e[k]=x.value;fields.append(field(T(en,ar),x))}const v=input('url',video.url(e.videoId));v.maxLength=500;v.placeholder='https://www.youtube.com/watch?v=…';v.oninput=()=>{const id=video.idFromUrl(v.value);v.setCustomValidity(v.value.trim()&&!id?T('Enter a valid HTTPS YouTube video link.','أدخل رابط فيديو يوتيوب صالحاً وآمناً.'):'' );e.videoId=id;preview.hidden=!id;if(id)preview.href=video.url(id)};const preview=node('a',T('Preview video ↗','معاينة الفيديو ↗'),'mza-video-link');preview.target='_blank';preview.rel='noopener noreferrer';preview.href=video.url(e.videoId);preview.hidden=!video.valid(e.videoId);row.append(fields,field(T('YouTube demonstration (optional)','شرح التمرين على يوتيوب (اختياري)'),v),preview);exerciseList.append(row)})}renderRows();exercisePanel.append(exerciseList);
const search=input('search');search.placeholder=T('Search exercise names, muscle or equipment','ابحث باسم التمرين أو العضلة أو المعدات');const results=node('div',undefined,'picker-results');function searchRows(){results.replaceChildren();for(const x of lib.search(search.value,'all',allExercises()).slice(0,20)){const b=btn(T(x.en,x.ar)+' · '+x.equipment,()=>{if(w.exercises.length>=20)return;w.exercises.push({id:x.id,category:x.category,en:x.en,ar:x.ar,videoId:x.videoId||''});if(sport.value==='other'&&lib.sport[x.category])sport.value=lib.sport[x.category];renderRows()});results.append(b)}}search.oninput=searchRows;exercisePanel.addEventListener('toggle',()=>{if(exercisePanel.open&&!results.childElementCount)searchRows()});if(exercisePanel.open)searchRows();exercisePanel.append(field(T('Add exercise','أضف تمريناً'),search),results);
const actions=node('div',undefined,'form-actions'),status=node('p',undefined,'info');status.setAttribute('role','status');const save=node('button',T('Save workout','حفظ الحصة'),'primary');save.type='submit';actions.append(save);if(existing&&!libraryMode){actions.append(btn(T('Save to library','حفظ في المكتبة'),async()=>{if(!confirm(T('Save a reusable copy of the last saved workout? Remove private athlete information first.','حفظ نسخة من الحصة؟ احذف معلومات الرياضي الخاصة أولاً.')))return;if(await storeWorkout(existing,false)){d.close();notice(T('Workout saved to library.','تم حفظ الحصة في المكتبة.'));render()} }),btn(T('Copy','نسخ'),()=>{clipboard=structuredClone(existing);d.close();render()}),btn(T('Delete draft','حذف المسودة'),()=>{if(!confirm(T('Delete this draft workout?','حذف مسودة الحصة؟')))return;draft().sessions=draft().sessions.filter(s=>s.id!==existing.id);persist();d.close();render()},'danger'))}form.append(actions,status);form.onsubmit=async e=>{e.preventDefault();if(!valid()||libraryBusy||(!libraryMode&&(key()!==context||draft().pending)))return;const workoutVideoId=updateWorkoutVideo();if(!workoutVideo.reportValidity())return;const text=notes.value;if(!w.exercises.length&&!workoutVideoId&&Object.keys(guidedOutlines).some(type=>text.trim()===guidedOutline(type).trim())){status.textContent=T('Fill in the workout outline before saving.','املأ هيكل الحصة قبل الحفظ.');notes.focus();return}if(!text.trim()&&!w.exercises.length&&!workoutVideoId){status.textContent=T('Write the workout or add a video or exercise.','اكتب الحصة أو أضف فيديو أو تمريناً.');notes.focus();return}const derive=value=>String(value||'').split(/\r?\n/).find(line=>line.trim())?.trim().slice(0,120)||'';const oldAuto=existing&&existing.title===derive(existing.notes);const explicit=name.value.trim();const title=(!explicit||(oldAuto&&explicit===existing.title))?(derive(text)||T('Workout','حصة')):explicit;if(workoutDay&&(!inPlan(workoutDay.value,week)))return;if(workoutDay)w.date=workoutDay.value;Object.assign(w,{title,sport:sport.value,km:km.value,minutes:min.value,notes:text,videoId:workoutVideoId});if(serialize(w).length>1600){status.textContent=T('This workout is too long for the existing program API. Shorten it.','الحصة طويلة على النظام الحالي. اختصرها.');return}if(libraryMode){if(!await storeWorkout(w,!!existing)){status.textContent=T('Could not save workout.','تعذر حفظ الحصة.');return}d.close();notice(T('Workout saved to library.','تم حفظ الحصة في المكتبة.'));render();return}const list=draft().sessions,index=list.findIndex(s=>s.id===w.id),previous=list[index];if(index<0){if(list.length>=35){status.textContent=T('Maximum 35 workouts per week.','الحد الأقصى 35 حصة أسبوعياً.');return}list.push(w)}else list[index]=w;if(!write(sessionStorage,storageKey(),drafts)){if(index<0)list.pop();else list[index]=previous;status.textContent=T('This browser could not save the workout. Your edits are still here.','تعذّر على المتصفح حفظ الحصة. تعديلاتك ما زالت هنا.');return}d.close();render()};d.append(form);openDialog(d)}
function serialize(w){
 const ar=document.documentElement.lang==='ar';
 const encode=withCues=>{
  const desc=(w.exercises||[]).map(e=>{
   const cue=withCues?exerciseTechnique(e):'';
   const notes=[e.notes,cue].filter(Boolean).join(' ');
   return lib.format(e,{...e,notes},ar)+(video.valid(e.videoId)?'\n'+video.url(e.videoId):'');
  }).join('\n');
  return w.title+'\n[MZ:'+JSON.stringify({km:Number(w.km||0),minutes:Number(w.minutes||0),...(video.valid(w.videoId)?{workoutVideoId:w.videoId}:{}),exerciseLength:desc.length})+']\n'+(desc?desc+'\n':'')+w.notes;
 };
 // Descriptions are optional: preserve the original prescription and coach notes
 // if the richer copy would exceed the current program API's 1600-character cap.
 const detailed=encode(true);
 return detailed.length<=1600?detailed:encode(false);
}
async function refreshAthletes(){const data=await api('/api/connections');loadConnections(data);void loadAccountDeadlines().then(()=>{if(valid())render()})}
async function decideRequest(c,status){
 if(busy||!valid())return;
 if(status==='declined'&&!confirm(T('Decline this coaching request?','رفض طلب التدريب؟')))return;
 busy=true;
 try{const r=await api('/api/connections/'+encodeURIComponent(c.id),'PATCH',{status});if(!r.updated)throw Error('decision_not_confirmed');await refreshAthletes();notice(T('Request updated.','تم تحديث الطلب.'))}
 catch{notice(T('Request update not confirmed. Refresh requests before retrying.','لم يتم تأكيد تحديث الطلب. حدّث الطلبات قبل المحاولة مجدداً.'),true)}
 finally{busy=false;render()}
}
function renderAthletes(){
 const host=$('screen'),h=heading(T('Athletes & teams','الرياضيون والفرق'),T('Manage coaching relationships in this workspace.','أدر علاقات التدريب من مساحة العمل.'));h.append(btn(T('Refresh','تحديث'),async()=>{if(busy)return;busy=true;try{const [links,snapshot]=await Promise.all([api('/api/connections'),api('/api/dashboard')]);if(valid()){loadConnections(links);programs=snapshot.programs||[];await loadAccountDeadlines();if(valid())notice()}}catch{notice(T('Could not refresh athletes and programs.','تعذر تحديث الرياضيين والبرامج.'),true)}finally{busy=false;render()}}));host.append(h,renderDeadlineQueue());
 const inbox=node('section',undefined,'panel');inbox.append(node('h2',T('Coaching requests','طلبات التدريب')+' ('+requests.length+')'));
 if(myProfile?.id){
  const guestInbox=node('a',T('Guest messages and requests','رسائل وطلبات الزوار'),'text-link');
  guestInbox.href='/coach.html?id='+encodeURIComponent(myProfile.id)+'#bookings';
  inbox.append(guestInbox);
 }
 for(const c of requests){const row=node('div',undefined,'listrow'),desc=node('div'),actions=node('div',undefined,'controls');desc.append(node('strong',c.athlete_name||T('Athlete','رياضي')),node('small',T('Pending request','طلب قيد المراجعة'),'muted'));actions.append(btn(T('Accept','قبول'),()=>decideRequest(c,'accepted'),'primary'),btn(T('Decline','رفض'),()=>decideRequest(c,'declined')));row.append(desc,actions);inbox.append(row)}
 if(!requests.length)inbox.append(node('p',T('No pending requests.','لا توجد طلبات معلقة.'),'muted'));host.append(inbox);
 const panel=node('section',undefined,'panel');panel.append(node('h2',T('My athletes','رياضيوني')));
 for(const c of connections){const row=node('div',undefined,'listrow'),desc=node('div');desc.append(node('strong',c.athlete_name||T('Athlete','رياضي')),node('small',T('Accepted coaching relationship','علاقة تدريب مقبولة'),'muted'));const actions=node('div',undefined,'controls');const name=c.athlete_name||T('Athlete','رياضي');const profile=node('a',T('Athlete page','صفحة الرياضي'),'secondary athlete-page-link');profile.href='/coach-studio.html?view=athlete&athlete='+encodeURIComponent(c.id);profile.setAttribute('aria-label',T('Athlete page: ','صفحة الرياضي: ')+name);actions.append(profile,btn(T('Open calendar','فتح التقويم'),()=>selectAthlete(c.id)),btn(T('Messages','الرسائل'),()=>openMessages(c)));row.append(desc,actions);panel.append(row)}
 if(!connections.length)panel.append(node('p',T('No connected athletes yet. Start building programs in your private calendar.','لا يوجد رياضيون مرتبطون بعد. ابدأ بناء البرامج في تقويمك الخاص.'),'muted'),btn(T('Start planning','ابدأ التخطيط'),()=>selectAthlete(''),'primary'));host.append(panel);
 const group=node('section',undefined,'panel');group.append(node('h2',T('My teams','فرقي')),btn(T('Create team','إنشاء فريق'),createTeam,'primary'));
 for(const team of teams){const row=node('div',undefined,'listrow'),desc=node('div');desc.append(node('strong',team.name),node('small',(team.members||[]).length+' '+T('members','أعضاء'),'muted'));if(team.join_code)desc.append(node('small',T('Join code: ','رمز الانضمام: ')+team.join_code,'muted'));row.append(desc,btn(T('View members','عرض الأعضاء'),()=>{const d=titleDialog(team.name);for(const m of team.members||[])d.append(node('p',m.display_name||T('Member','عضو')));if(!(team.members||[]).length)d.append(node('p',T('No members yet.','لا يوجد أعضاء بعد.'),'muted'));openDialog(d)}));group.append(row)}
 if(!teams.length)group.append(node('p',T('No teams yet.','لا توجد فرق بعد.'),'muted'));host.append(group)
}
async function openMessages(c){
 if(busy||!valid()||!connections.some(x=>x.id===c.id))return;
 const d=titleDialog(T('Messages','الرسائل')+' · '+(c.athlete_name||T('Athlete','رياضي'))),list=node('div',undefined,'list'),f=node('form',undefined,'form-grid'),message=node('textarea'),send=node('button',T('Send message','إرسال رسالة'),'primary'),status=node('p',undefined,'info');
 message.required=true;message.maxLength=2000;message.rows=3;send.type='submit';status.setAttribute('role','status');f.append(field(T('Message','الرسالة'),message),send,status);d.append(list,f);openDialog(d);
 const path='/api/connections/'+encodeURIComponent(c.id)+'/messages';
 async function load(){const data=await api(path);list.replaceChildren();for(const m of data.messages||[]){const row=node('div',undefined,'listrow'),desc=node('div');desc.append(node('strong',m.sender_user_id===owner?T('You','أنت'):(c.athlete_name||T('Athlete','رياضي'))),node('p',m.body||''));row.append(desc);list.append(row)}if(!list.children.length)list.append(node('p',T('No messages yet.','لا توجد رسائل بعد.'),'muted'))}
 busy=true;send.disabled=true;try{await load()}catch{status.textContent=T('Messages unavailable. Reopen to retry.','الرسائل غير متاحة. أعد فتح النافذة.')}finally{busy=false;send.disabled=false}
 f.onsubmit=async e=>{e.preventDefault();if(busy||!valid()||!message.value.trim())return;busy=true;send.disabled=true;try{const r=await api(path,'POST',{body:message.value.trim()});if(!r.id)throw Error('not_confirmed');message.value='';status.textContent=T('Message sent.','تم إرسال الرسالة.');await load()}catch{status.textContent=T('Check the conversation before retrying.','تحقق من المحادثة قبل إعادة المحاولة.')}finally{busy=false;send.disabled=false}};
}
function createTeam(){const d=titleDialog(T('Create team','إنشاء فريق')),f=node('form',undefined,'form-grid'),name=input();name.required=true;name.maxLength=80;const save=node('button',T('Create team','إنشاء فريق'),'primary');save.type='submit';const status=node('p',undefined,'info');status.setAttribute('role','status');f.append(field(T('Team name','اسم الفريق'),name),save,status);f.onsubmit=async e=>{e.preventDefault();if(busy||!valid()||!name.value.trim())return;busy=true;save.disabled=true;try{const r=await api('/api/dashboard/teams','POST',{name:name.value.trim()});if(!r.id)throw Error('not_confirmed');teams.push({...r,is_coach:true,members:[]});d.close();notice(T('Team created.','تم إنشاء الفريق.'));render()}catch{status.textContent=T('Team creation not confirmed. Refresh before retrying.','لم يتم تأكيد إنشاء الفريق. حدّث الصفحة قبل المحاولة.')}finally{busy=false;save.disabled=false}};d.append(f);openDialog(d)}
function renderProfile(){
 const host=$('screen'),p=myProfile||{};host.append(heading(T('My profile','ملفي الشخصي'),T('Your coaching identity and public information.','هويتك التدريبية ومعلوماتك العامة.')));
 const panel=node('section',undefined,'panel'),identity=node('div',undefined,'profile-identity'),avatar=node('div',undefined,'profile-avatar'),title=node('h2',p.display_name||T('Coach','مدرب')),identityText=node('div');
 avatar.textContent=(p.display_name||'MZA').split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase();
 if(p.has_profile_photo&&p.id){const photo=node('img');photo.alt=T('Profile photo','صورة الملف');photo.src=window.MZACTIVE_API_BASE+'/api/providers/'+encodeURIComponent(p.id)+'/photo?v='+encodeURIComponent(p.profile_photo_updated_at||'');photo.onerror=()=>photo.remove();avatar.append(photo)}
 identityText.append(title,node('p',T('Approved coach','مدرب معتمد')+' · '+[p.city,p.country].filter(Boolean).join(' · '),'muted'));identity.append(avatar,identityText);panel.append(identity,node('h3',T('About','نبذة')),node('p',p.bio||T('No biography added yet.','لم تُضف نبذة بعد.')));
 for(const [label,value] of [[T('Specialties','التخصصات'),(p.specialties||[]).join(' · ')],[T('Languages','اللغات'),(p.languages||[]).join(' · ')],[T('Qualifications','المؤهلات'),p.qualifications],[T('Services','الخدمات'),(p.services||[]).join(' · ')]]){if(value){panel.append(node('h3',label),node('p',value))}}
 const actions=node('div',undefined,'controls');if(p.id){const publicLink=node('a',T('View public profile','عرض الملف العام'),'primary');publicLink.href='/coach.html?id='+encodeURIComponent(p.id);actions.append(publicLink)}
 const builder=node('a',T('Coach Profile Builder','منشئ ملف المدرب'),'secondary');builder.href='/coach-profile-builder.html';
 const changePhoto=node('a',T('Change profile photo','تغيير صورة الملف'),'primary');changePhoto.href='/coach-profile-builder.html#photoFile';
 actions.append(changePhoto,builder,btn(T('Edit profile','تعديل الملف'),editProfile));panel.append(actions);host.append(panel)
}
function editProfile(){
 const p=myProfile;if(!p||!valid())return;
 const d=titleDialog(T('Edit profile','تعديل الملف')),f=node('form',undefined,'form-grid'),name=input('text',p.display_name||''),city=input('text',p.city||''),bio=node('textarea');name.required=city.required=true;name.maxLength=100;city.maxLength=80;bio.maxLength=4000;bio.rows=5;bio.value=p.bio||'';
 const specialties=node('textarea');specialties.rows=3;specialties.value=(p.specialties||[]).join('\n');specialties.maxLength=732;specialties.placeholder=T('e.g. Football, Handball, Karate — one specialty per line','مثلاً كرة القدم، كرة اليد، الكاراتيه — كل تخصص في سطر');
 const save=node('button',T('Save profile','حفظ الملف'),'primary');save.type='submit';const status=node('p',undefined,'info');status.setAttribute('role','status');
 f.append(field(T('Name','الاسم'),name),field(T('City','المدينة'),city),field(T('Biography','النبذة'),bio),field(T('Specialties (one per line)','التخصصات (كل تخصص في سطر)'),specialties),save,status);
 f.onsubmit=async e=>{e.preventDefault();if(busy||!valid())return;busy=true;save.disabled=true;
 try{const fresh=(await api('/api/me/profile')).profile;if(!fresh||fresh.status!=='approved'||fresh.id!==p.id||fresh.updated_at!==p.updated_at)throw Error('profile_changed');
 const required=['specialties','languages','social_links','public_fields','program_durations'];if(required.some(k=>!Array.isArray(fresh[k])))throw Error('profile_data_incomplete');
 const nextSpecialties=specialties.value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);if(nextSpecialties.length>12||nextSpecialties.some(v=>v.length>60)){status.textContent=T('Use up to 12 specialties, 60 characters each.','أدخل حتى ١٢ تخصصاً، بحد أقصى ٦٠ حرفاً لكل تخصص.');return}
 const body={expected_updated_at:fresh.updated_at,action:fresh.submission_state==='draft'?'draft':'submit',provider_type:fresh.provider_type,display_name:name.value.trim(),city:city.value.trim(),bio:bio.value,country:fresh.country,specialties:nextSpecialties,languages:fresh.languages,experience_years:fresh.experience_years,indicative_rate_qar:fresh.indicative_rate_qar,program_durations:fresh.program_durations,whatsapp_number:fresh.whatsapp_number||'',whatsapp_public:fresh.whatsapp_public===true||fresh.whatsapp_public===1,social_links:fresh.social_links,public_fields:fresh.public_fields};
 const result=await api('/api/me/profile','PUT',body);if(result.status!=='approved')throw Error('profile_not_confirmed');myProfile=(await api('/api/me/profile')).profile;d.close();notice(T('Profile saved.','تم حفظ الملف.'));render()
 }catch{status.textContent=T('Profile save not confirmed. Reload the page before retrying.','لم يتم تأكيد حفظ الملف. أعد تحميل الصفحة قبل المحاولة.')}finally{busy=false;save.disabled=false}};d.append(f);openDialog(d)
}
function renderExercises(){const host=$('screen');host.append(heading(T('Exercise library','مكتبة التمارين'),T('Search movements by name, muscle or equipment.','ابحث بالاسم أو العضلة أو المعدات.')));const box=node('section',undefined,'panel'),controls=node('div',undefined,'controls'),q=input('search'),category=node('select');q.placeholder=T('Search exercises','ابحث عن التمارين');q.setAttribute('aria-label',q.placeholder);category.setAttribute('aria-label',T('Category','التصنيف'));category.append(new Option(T('All categories','كل التصنيفات'),'all'));for(const [id,names] of Object.entries(lib.categories))category.append(new Option(T(...names),id));controls.append(q,category,btn(T('Create exercise','إنشاء تمرين'),createExercise,'primary'));const list=node('div',undefined,'list'),count=node('p',undefined,'muted');function paint(){list.replaceChildren();const items=lib.search(q.value,category.value,allExercises());count.textContent=items.length+' '+T('exercises','تمرين');for(const e of items){const row=node('div',undefined,'listrow'),desc=node('div');desc.append(node('strong',T(e.en,e.ar)),node('small',e.muscle+' · '+e.equipment,'muted'));const cue=exerciseTechnique(e);if(cue)desc.append(node('small',cue,'muted exercise-technique'));if(video.valid(e.videoId)){const link=node('a',T('Watch demonstration ↗','شاهد الشرح ↗'),'mza-video-link');link.href=video.url(e.videoId);link.target='_blank';link.rel='noopener noreferrer';desc.append(link)}const add=btn(T('Use in workout','استعمل في حصة'),()=>{const d=titleDialog(T('Choose a day','اختر اليوم')),pick=node('select');for(let i=0;i<planDays;i++)pick.append(new Option(fmt(shift(week,i),{weekday:'long',day:'numeric',month:'short'}),shift(week,i)));d.append(pick,btn(T('Continue','متابعة'),()=>{const date=pick.value;d.close();screen='calendar';render();editWorkout(date,null,e)},'primary'));openDialog(d)});row.append(desc,add);list.append(row)}}q.oninput=paint;category.onchange=paint;box.append(controls,count,list);host.append(box);paint()}
async function storeWorkout(w,replace){
 if(!valid())return false;
 const copy=structuredClone(w);delete copy.date;copy.id=replace?w.id:crypto.randomUUID();
 return saveLibraryItem('workout',copy,replace);
}
function createExercise(){
 if(!valid())return;
 const d=titleDialog(T('Create exercise','إنشاء تمرين')),f=node('form',undefined,'form-grid'),en=input(),ar=input(),muscle=input(),equipment=input(),cat=node('select'),v=input('url');v.maxLength=500;v.placeholder='https://www.youtube.com/watch?v=…';v.oninput=()=>v.setCustomValidity(v.value.trim()&&!video.idFromUrl(v.value)?T('Enter a valid HTTPS YouTube video link.','أدخل رابط فيديو يوتيوب صالحاً وآمناً.'):'');
 for(const [id,names] of Object.entries(lib.categories))cat.append(new Option(T(...names),id));
 for(const x of [en,ar,muscle,equipment]){x.required=true;x.maxLength=100}
 f.append(field(T('English name','الاسم بالإنجليزية'),en),field(T('Arabic name','الاسم بالعربية'),ar),field(T('Category','التصنيف'),cat),field(T('Target muscles','العضلات المستهدفة'),muscle),field(T('Equipment','المعدات'),equipment),field(T('YouTube demonstration (optional)','شرح التمرين على يوتيوب (اختياري)'),v));
 const save=node('button',T('Save exercise','حفظ التمرين'),'primary');save.type='submit';f.append(save);
 f.onsubmit=async e=>{e.preventDefault();if(!valid()||libraryBusy||customExercises.length>=150)return;const values=[en,ar,muscle,equipment].map(x=>x.value.trim());if(values.some(x=>!x))return;const [eName,aName,m,eq]=values;const item={id:'custom-'+crypto.randomUUID(),category:cat.value,en:eName,ar:aName,muscle:m,equipment:eq,videoId:video.idFromUrl(v.value)};if(await saveLibraryItem('exercise',item)){d.close();render();notice(libraryMessage())}};
 d.append(f);openDialog(d);
}
function addSavedWorkout(date,w){
 if(!valid()||draft().pending||draft().sessions.length>=35)return false;
 if(!inPlan(date,week))return false;
 draft().sessions.push({...structuredClone(w),date,id:crypto.randomUUID()});persist();return true;
}
function openLibrary(date){
 if(draft().pending)return;
 const d=titleDialog(T('Add from library','أضف من المكتبة')),q=input('search'),list=node('div',undefined,'list');d.classList.add('library-drawer');const pick=node('select');for(let i=0;i<planDays;i++){const v=shift(week,i);pick.append(new Option(fmt(v,{weekday:'long',day:'numeric',month:'short'}),v))}pick.value=date;
 q.placeholder=T('Search saved workouts','ابحث عن الحصص المحفوظة');q.setAttribute('aria-label',q.placeholder);
 function paint(){list.replaceChildren();for(const w of savedWorkouts.filter(x=>x.title.toLowerCase().includes(q.value.trim().toLowerCase()))){const row=node('div',undefined,'listrow'),desc=node('div');desc.append(node('strong',w.title),node('small',T(...(sports[w.sport]||sports.other))+' · '+w.exercises.length+' '+T('exercises','تمارين'),'muted'));row.append(desc,btn(T('Add to calendar','أضف للتقويم'),()=>{if(addSavedWorkout(pick.value,w)){d.close();render()}}));list.append(row)}if(!list.children.length)list.append(node('p',T('No matching saved workouts. Create one in the Workout library.','لا توجد حصص محفوظة مطابقة. أنشئ حصة في مكتبة الحصص.'),'empty'))}
 q.oninput=paint;d.append(field(T('Add to date','أضف إلى التاريخ'),pick),node('h3',T('Saved workouts','الحصص المحفوظة')),q,list,btn(T('Open workout library','افتح مكتبة الحصص'),()=>{d.close();changeScreen('sessions')}));
 const programsList=node('div',undefined,'list');d.append(node('h3',T('Weekly program templates','قوالب البرامج الأسبوعية')),node('p',T('Copies fill the selected calendar week starting Monday.','تبدأ النسخ في يوم الاثنين من الأسبوع المختار.'),'info'),programsList);
 for(const p of templates){const row=node('div',undefined,'listrow');row.append(node('strong',p.name),btn(T('Apply to week','طبق على الأسبوع'),()=>{if(draft().sessions.length||draft().pending){notice(T('Choose an empty draft week first.','اختر أسبوع مسودة فارغاً أولاً.'),true);d.close();return}draft().sessions=p.sessions.map(s=>({...structuredClone(s),id:crypto.randomUUID(),date:templateDate(s.offset)}));persist();d.close();render()}));programsList.append(row)}
 if(!templates.length)programsList.append(node('p',T('No saved program templates.','لا توجد قوالب برامج محفوظة.'),'muted'));paint();openDialog(d);
}
function renderSavedWorkouts(){
 const host=$('screen'),h=heading(T('Workout library','مكتبة الحصص'),T('Create reusable sessions before assigning them to any athlete.','أنشئ حصصاً قابلة لإعادة الاستخدام قبل تعيينها للرياضي.'));h.append(btn(T('Create workout','إنشاء حصة'),()=>editWorkout(week,null,null,true),'primary'));host.append(h);
 const panel=node('section',undefined,'panel'),q=input('search'),list=node('div',undefined,'list');q.placeholder=T('Search workouts','ابحث عن الحصص');q.setAttribute('aria-label',q.placeholder);
 function paint(){list.replaceChildren();for(const w of savedWorkouts.filter(x=>x.title.toLowerCase().includes(q.value.trim().toLowerCase()))){const row=node('div',undefined,'listrow'),desc=node('div');desc.append(node('strong',w.title),node('small',T(...(sports[w.sport]||sports.other))+' · '+w.exercises.length+' '+T('exercises','تمارين'),'muted'));const actions=node('div',undefined,'controls');actions.append(btn(T('Edit','تعديل'),()=>editWorkout(week,w,null,true)),btn(T('Delete','حذف'),async()=>{if(confirm(T('Delete this library workout? Assigned copies will not change.','حذف هذه الحصة؟ لن تتغير النسخ المعينة.'))&&await deleteLibraryItem('workout',w))paint()},'danger'));row.append(desc,actions);list.append(row)}if(!list.children.length)list.append(node('p',T('No saved workouts yet.','لا توجد حصص محفوظة بعد.'),'empty'))}
 q.oninput=paint;panel.append(q,node('p',T('Keep private athlete data out of reusable sessions.','تجنب معلومات الرياضي الخاصة في الحصص.'),'info'),list);host.append(panel);paint();
}
function saveTemplate(){if(planDays>7||!ownDraft().length)return;const d=titleDialog(T('Save reusable week','حفظ أسبوع قابل لإعادة الاستخدام')),name=input('text');name.maxLength=100;name.placeholder=T('Template name','اسم القالب');const status=node('p',undefined,'info');d.append(node('p',T('Remove private athlete information from workout notes before saving a reusable template.','احذف معلومات الرياضي الخاصة من الملاحظات قبل حفظ قالب قابل لإعادة الاستخدام.'),'info'),field(name.placeholder,name),btn(T('Save template','حفظ القالب'),async()=>{const n=name.value.trim();if(!n){status.textContent=T('Enter a name.','أدخل اسماً.');return}if(templates.length>=40){status.textContent=T('Maximum 40 templates.','الحد الأقصى 40 قالباً.');return}const rows=ownDraft().map(s=>({...structuredClone(s),offset:days.indexOf(days[(new Date(s.date+'T00:00:00Z').getUTCDay()+6)%7]),date:undefined}));if(!await saveLibraryItem('program',{id:crypto.randomUUID(),name:n,sessions:rows}))return;d.close();notice(libraryMessage())},'primary'),status);openDialog(d)}
function renderTemplates(){const host=$('screen');host.append(heading(T('Programs & templates','البرامج والقوالب'),T('Reusable weekly programs, separate from athlete calendars.','برامج أسبوعية قابلة لإعادة الاستخدام ومنفصلة عن تقويم الرياضي.')));const box=node('section',undefined,'panel');box.append(node('h2',T('My reusable templates','قوالبي')),btn(T('Create program','إنشاء برنامج'),()=>selectAthlete(''),'primary'));for(const p of templates){const row=node('div',undefined,'listrow'),desc=node('div');desc.append(node('strong',p.name),node('small',p.sessions.length+' '+T('workouts','حصص'),'muted'));row.append(desc,btn(T('Apply to selected week','طبق على الأسبوع المختار'),()=>{if(draft().sessions.length||draft().pending){notice(T('Choose an empty draft week first.','اختر أسبوع مسودة فارغاً أولاً.'),true);return}draft().sessions=p.sessions.map(s=>({...structuredClone(s),id:crypto.randomUUID(),date:templateDate(s.offset)}));persist();screen='calendar';notice(T('Template copied into the draft.','نُسخ القالب إلى المسودة.'));render()}),btn(T('Send to my athlete','إرسال إلى رياضيّي'),()=>chooseProgramRecipient(p.sessions),'primary'),btn(T('Delete','حذف'),async()=>{if(!confirm(T('Delete this template?','حذف هذا القالب؟')))return;if(await deleteLibraryItem('program',p))render()},'danger'));box.append(row)}if(!templates.length)box.append(node('p',T('Create a private draft week and save it as a template. No athlete required.','أنشئ أسبوعاً خاصاً واحفظه كقالب دون الحاجة إلى رياضي.'),'empty'));host.append(box);const prev=node('section',undefined,'panel');prev.append(node('h2',T('Existing programs','البرامج السابقة')));for(const p of programs){const row=node('div',undefined,'listrow'),desc=node('div');desc.append(node('strong',p.athlete_name||T('Program','برنامج')),node('small',(p.start_date||p.week_start||'')+' · '+(p.sessions||[]).length+' '+T('workouts','حصص'),'muted'));row.append(desc);prev.append(row)}host.append(prev)}
function weekReviewSessions(a,rows,start){
 const end=planEnd(start),seen=new Set();
 const sharedIds=new Set(programs.filter(p=>p.sent_at&&p.athlete_user_id===a.athlete_user_id&&p.coach_user_id===owner).map(p=>p.id));
 return rows.filter(s=>s.date>=start&&s.date<=end&&['strength','run'].includes(s.sport_type)&&sharedIds.has(s.programId)&&s.id&&!seen.has(s.id)&&seen.add(s.id)).sort((x,y)=>x.date.localeCompare(y.date));
}
function openIsakWeeklyReport(a){
 if(!valid()||busy||libraryBusy||!window.MZAWeeklyReport||athlete()?.id!==a.id)return;
 const start=week,activeKey=key(),tools=window.MZAWeeklyReport,sessionRows=weekReviewSessions(a,published(a),start);
 const d=titleDialog(T('Weekly report with Isak','تقرير الأسبوع مع Isak')),identity=owner;
 const active=()=>valid()&&owner===identity&&d.open&&area.isConnected&&key()===activeKey;
 const dates=fmt(start,{day:'numeric',month:'short'})+' – '+fmt(planEnd(start),{day:'numeric',month:'short',year:'numeric'});
 const area=node('textarea');area.rows=11;area.maxLength=1500;area.id='isakWeeklyReportDraft';area.disabled=true;
 const status=node('p',undefined,'muted');status.setAttribute('role','status');
 const prefsKey='mza-report-preferences:'+identity,initial=tools.prefs(read(localStorage,prefsKey,tools.defaultPrefs));
 const length=node('select'),focus=node('select');
 length.append(new Option(T('Short','مختصر'),'short'),new Option(T('Detailed','مفصّل'),'detailed'));length.value=initial.length;
 focus.append(new Option(T('Running first','الجري أولاً'),'running'),new Option(T('Strength first','القوة أولاً'),'strength'));focus.value=initial.focus;
 const chosen=()=>tools.prefs({length:length.value,focus:focus.value});
 const controls=node('div',undefined,'toolbar'),actions=node('div',undefined,'controls'),options=node('details',undefined,'quick-options');
 let rows=[],logs={},loading=true,generated='';
 function generate(){
  if(!active()||loading)return;
  if(area.value.trim()&&area.value!==generated&&!confirm(T('Replace the edited draft with a fresh summary?','استبدال المسودة المعدّلة بملخص جديد؟')))return;
  const text=tools.compose({rows,strengthLogs:logs,language:document.documentElement.lang,preferences:chosen(),dates});
  generated=text.length<=1500?text:text.slice(0,1497)+'…';area.value=generated;
  status.textContent=T('Draft ready. Edit anything before using it.','المسودة جاهزة. عدّلها قبل استخدامها.');
 }
 const regenerate=btn(T('Refresh draft','حدّث المسودة'),generate),use=btn(T('Use as private note','استعملها كملاحظة خاصة'),()=>{
  if(!active()||loading||!area.value.trim())return;
  const message=area.value.trim();
  let target=$('coachWeeklyReview')?.querySelector('.weekly-review-note textarea');
  if(target?.readOnly)return;
  if(target?.value.trim()&&!confirm(T('Replace the unsent note?','استبدال الملاحظة غير المرسلة؟')))return;
  if(!target){changeScreen('progress');target=$('coachWeeklyReview')?.querySelector('.weekly-review-note textarea');}
  if(!target)return;
  target.value=message;d.close();target.focus();target.scrollIntoView({block:'nearest'});
 },'primary');
 const remember=btn(T('Remember my report preferences','احفظ تفضيلاتي للتقارير'),()=>{
  if(!active())return;
  status.textContent=write(localStorage,prefsKey,chosen())?T('Preferences saved for this browser. Report text isn’t stored.','حُفظت التفضيلات في هذا المتصفح. نص التقرير لا يُحفظ.'):T('Could not save preferences here.','تعذّر حفظ التفضيلات هنا.');
 });
 const reset=btn(T('Forget my preferences','انسَ تفضيلاتي'),()=>{
  if(!active())return;
  try{localStorage.removeItem(prefsKey);length.value=tools.defaultPrefs.length;focus.value=tools.defaultPrefs.focus;status.textContent=T('Preferences cleared.','تم مسح التفضيلات.');}
  catch{status.textContent=T('Could not clear preferences here.','تعذّر مسح التفضيلات هنا.');}
 });
 regenerate.disabled=use.disabled=true;
 controls.append(field(T('Report length','طول التقرير'),length),field(T('First section','القسم الأول'),focus));
 options.append(node('summary',T('How Isak writes my reports','طريقة صياغة Isak لتقاريري')),controls,remember,reset);
 actions.append(regenerate,use);
 d.append(node('p',(a.athlete_name||T('Selected athlete','الرياضي المختار'))+' · '+dates,'muted'),
  node('p',T('Drafted from the recorded week, on this device. Check the figures and edit before using it. Nothing is sent from this screen.','مسودة من سجلات الأسبوع، تُنشأ على هذا الجهاز. راجع الأرقام وعدّل النص قبل استخدامه. لا يُرسل شيء من هذه الشاشة.'),'info'),
  options,field(T('Editable report draft','مسودة التقرير قابلة للتعديل'),area),actions,status);
 openDialog(d);
 if(!sessionRows.length){status.textContent=T('No published running or strength workouts to report.','لا توجد حصص جري أو قوة منشورة لإعداد التقرير.');return;}
 status.textContent=T('Collecting the recorded week…','جارٍ جمع سجلات الأسبوع…');
 void(async()=>{
  const jobs=[];
  for(const s of sessionRows){
   const p=parse(s);
   rows.push({id:s.id,sport:s.sport_type,complete:!!s.completed_at,plannedKm:Number(p.km),actualKm:s.actual_km,duration:s.duration_minutes,
    hasIntervals:s.sport_type==='run'&&p.notes.split('\n').some(l=>/^\d{1,3} × \d+/.test(l))});
   if(s.sport_type==='strength'&&p.exerciseLength>0&&window.MZActiveAuth.isWorkoutId(s.id))jobs.push(s.id);
  }
  // Limit concurrency without truncating the athlete’s week.
  for(let i=0;i<jobs.length&&active();i+=4)await Promise.all(jobs.slice(i,i+4).map(async id=>{
   try{const r=await api('/api/dashboard/program-sessions/'+encodeURIComponent(id)+'/strength-log');
    if(active()&&Array.isArray(r.plan)&&Array.isArray(r.entries))logs[id]=r;
   }catch{}
  }));
  if(!active())return;
  loading=false;area.disabled=false;regenerate.disabled=use.disabled=false;generate();
 })();
}
function weeklyReview(a,rows,start){
 const end=planEnd(start),activeKey=draftKey(a.id,start);
 const panel=node('section',undefined,'panel weekly-review');panel.id='coachWeeklyReview';
 const sessions=weekReviewSessions(a,rows,start);
 const active=()=>valid()&&panel.isConnected&&key()===activeKey;
 const dates=fmt(start,{day:'numeric',month:'short'})+' – '+fmt(end,{day:'numeric',month:'short',year:'numeric'});
 const n=new Intl.NumberFormat(T('en-GB','ar-QA'),{maximumFractionDigits:2});
 const measure=(km,min)=>{
  const parts=[];
  if(typeof km==='number'&&Number.isFinite(km)&&km>0)parts.push(n.format(km)+T(' km',' كم'));
  if(typeof min==='number'&&Number.isFinite(min)&&min>0)parts.push(n.format(min)+T(' min',' دقيقة'));
  return parts.join(' · ');
 };
 const counts=sessions.filter(s=>s.completed_at).length;
 panel.append(node('h2',T('Weekly review: running and strength','مراجعة الأسبوع: الجري والقوة')),
  node('p',dates+' · '+T(n.format(counts)+' of '+n.format(sessions.length)+' workouts marked complete',n.format(counts)+' من '+n.format(sessions.length)+' حصة محدّدة كمكتملة'),'muted'));
 if(!sessions.length){panel.append(node('p',T('No published running or strength workouts for this week.','لا توجد حصص جري أو قوة منشورة لهذا الأسبوع.'),'empty'));return panel;}
 const list=node('div',undefined,'weekly-review-list');panel.append(list);
 for(const s of sessions){
  const p=parse(s),item=node('article',undefined,'weekly-review-item');
  item.append(node('h3',p.title||T('Workout','حصة')),node('small',fmt(s.date,{day:'numeric',month:'short',weekday:'short'})+' · '+T(...sports[s.sport_type])+' · '+(s.completed_at?T('Complete','مكتملة'):T('Not marked complete','لم تُحدَّد كمكتملة')),'muted'));
  if(s.sport_type==='run'){
   const interval=p.notes.split('\n').find(x=>/^\d{1,3} × \d+(?:\.\d+)? (?:km|m|كم|م) (?:at|بوتيرة) \d{1,2}:[0-5]\d \/(?:km|كم)$/.test(x));
   const planned=measure(Number(p.km),Number(p.minutes));
   item.append(node('p',T('Planned: ','المخطط: ')+([interval,planned].filter(Boolean).join(' · ')||T('See workout instructions','راجع تعليمات الحصة'))),
    node('p',T('Logged: ','المسجّل: ')+(measure(s.actual_km,s.duration_minutes)||T('Distance and time not logged','المسافة والوقت غير مسجّلين')),'muted'));
   if(interval)item.append(node('small',T('Completed intervals are not tracked here.','عدد التكرارات المنجزة غير مسجّل هنا.'),'muted'));
  }else if(p.exerciseLength>0&&window.MZActiveAuth.isWorkoutId(s.id)){
   const detail=node('details',undefined,'quick-options'),output=node('div'),status=node('p',undefined,'muted');
   status.setAttribute('role','status');let loaded=false,loading=false;
   detail.append(node('summary',T('Compare planned and logged sets','قارن المجموعات المخططة والمسجّلة')),status,output);item.append(detail);
   detail.addEventListener('toggle',async()=>{
    if(!detail.open||loaded||loading||!active())return;
    loading=true;status.textContent=T('Loading sets…','جارٍ تحميل المجموعات…');
    try{
     const r=await api('/api/dashboard/program-sessions/'+encodeURIComponent(s.id)+'/strength-log');
     if(!active())return;
     if(!Array.isArray(r.plan)||!Array.isArray(r.entries))throw Error('invalid_strength_log');
     for(const ex of r.plan){
      if(!Number.isSafeInteger(ex.index)||!Number.isSafeInteger(ex.sets)||ex.sets<1||ex.sets>12)continue;
      const value=e=>e&&Number.isFinite(e.reps)?n.format(e.reps)+(Number.isFinite(e.kg)?' × '+n.format(e.kg)+T(' kg',' كغ'):''):T('Not logged','غير مسجّلة');
      const sets=Array.from({length:ex.sets},(_,i)=>value(r.entries.find(e=>e.exercise===ex.index&&e.set===i+1)));
      const block=node('div',undefined,'weekly-review-sets');
      block.append(node('strong',ex.name),node('p',T('Planned: ','المخطط: ')+[n.format(ex.sets)+T(' sets',' مجموعات'),ex.reps?ex.reps+T(' reps',' تكرار'):'',ex.weight].filter(Boolean).join(' · ')),
       node('p',T('Logged by set: ','المسجّل لكل مجموعة: ')+sets.join(' / '),'muted'));
      output.append(block);
     }
     status.textContent=output.childElementCount?'':T('No comparable set plan.','لا توجد مجموعات قابلة للمقارنة.');loaded=true;
    }catch(e){if(active()){status.textContent=e.status===404?T('No set comparison is available for this workout.','مقارنة المجموعات غير متاحة لهذه الحصة.'):T('Could not load sets. Close and reopen to retry.','تعذّر تحميل المجموعات. أغلق القسم وأعد فتحه للمحاولة.');loaded=e.status===404}}
    finally{loading=false}
   });
  }else item.append(node('p',T('No structured set plan to compare.','لا توجد خطة مجموعات مفصّلة للمقارنة.'),'muted'));
  item.append(btn(T('View workout','عرض الحصة'),()=>{if(active())viewPublished(s)}));list.append(item);
 }
 const form=node('form',undefined,'weekly-review-note'),comment=node('textarea'),status=node('p',undefined,'muted'),submit=node('button',T('Send private note','إرسال ملاحظة خاصة'),'primary');
 const me=owner,athleteName=a.athlete_name||T('Selected athlete','الرياضي المختار'),prefix=T('Weekly review · ','مراجعة الأسبوع · ')+dates+'\n';
 status.setAttribute('role','status');comment.rows=3;comment.required=true;comment.maxLength=1500;submit.type='submit';let sending=false;
 form.append(field(T('Note to ','ملاحظة إلى ')+athleteName,comment),node('small',T('Only your written note is sent in MZActive messages. Workout data is not attached.','تُرسل ملاحظتك المكتوبة فقط في رسائل MZActive، من دون إرفاق بيانات الحصص.'),'muted'),submit,status);
 form.onsubmit=async e=>{
  e.preventDefault();const body=comment.value.trim();if(!body||sending||!active())return;
  if(!confirm(T('Send this note to '+athleteName+'?', 'إرسال هذه الملاحظة إلى '+athleteName+'؟')))return;
  sending=true;submit.disabled=true;comment.readOnly=true;status.textContent='';
  try{
   const latest=await api('/api/connections');
   if(!active())return;
   if(!latest.connections?.some(c=>c.id===a.id&&c.coach_user_id===me&&c.athlete_user_id===a.athlete_user_id&&c.status==='accepted'&&c.workspace_status!=='closed')){
    status.textContent=T('This coaching connection is no longer active. Nothing was sent.','رابط التدريب لم يعد نشطاً. لم يُرسل شيء.');return;
   }
   const r=await api('/api/connections/'+encodeURIComponent(a.id)+'/messages','POST',{body:prefix+body});
   if(!r.id)throw Error('message_not_confirmed');
   if(active()){comment.value='';status.textContent=T('Private note sent.','أُرسلت الملاحظة الخاصة.');}
  }catch{if(active())status.textContent=T('Could not confirm delivery. Check Messages before retrying.','لم يتأكّد الإرسال. تحقّق من الرسائل قبل المحاولة مرة أخرى.');}
  finally{sending=false;submit.disabled=false;comment.readOnly=false;}
 };
 panel.append(form);return panel;
}
function renderProgress(){const host=$('screen'),rows=published(),a=athlete();host.append(heading(a?(a.athlete_name||T('Selected athlete','الرياضي المختار')):T('Performance','الأداء'),a?T('Private athlete workspace','مساحة الرياضي الخاصة'):T('Select an athlete in Calendar.','اختر رياضياً في التقويم.')));if(a){const controls=node('div',undefined,'toolbar');const previous=btn('‹',()=>{week=shift(week,-7);render()});previous.setAttribute('aria-label',T('Previous week','الأسبوع السابق'));const next=btn('›',()=>{week=shift(week,7);render()});next.setAttribute('aria-label',T('Next week','الأسبوع التالي'));controls.append(previous,node('strong',fmt(week,{day:'numeric',month:'short'})+' – '+fmt(planEnd(week),{day:'numeric',month:'short',year:'numeric'})),next,btn(T('Today','اليوم'),()=>{week=calendarWeek(today());render()}));controls.append(btn(T('Weekly report with Isak','تقرير الأسبوع مع Isak'),()=>openIsakWeeklyReport(a)));host.append(controls,weeklySummary(rows,[],week),weeklyReview(a,rows,week));}const done=rows.filter(r=>r.completed_at),stats=node('div',undefined,'stats');for(const [v,l] of [[done.length+'/'+rows.length,T('All-time completed','جميع الحصص المكتملة')],[done.reduce((s,r)=>s+Number(r.actual_km||0),0).toFixed(1)+' km',T('All-time logged distance','إجمالي المسافة المسجلة')],[done.reduce((s,r)=>s+Number(r.duration_minutes||0),0)+' min',T('All-time logged duration','إجمالي المدة المسجلة')]]){const x=node('div',undefined,'stat');x.append(node('b',v),document.createTextNode(l));stats.append(x)}host.append(stats);for(const s of done.sort((a,b)=>b.date.localeCompare(a.date))){const row=node('div',undefined,'listrow'),desc=node('div');desc.append(node('strong',parse(s).title),node('small',s.date+' · '+Number(s.actual_km||0)+' km · '+Number(s.duration_minutes||0)+' min','muted'));row.append(desc,btn(T('View','عرض'),()=>viewPublished(s)));host.append(row)}}
function chooseProgramRecipient(sessions){
 if(!valid()||busy||libraryBusy||!sessions.length||!connections.length)return;
 const sourceWeek=week,sourceKey=key(),source=structuredClone(sessions),d=titleDialog(T('Send to my athlete','إرسال إلى رياضيّي')),form=node('form',undefined,'form-grid'),pick=node('select');
 pick.required=true;pick.id='programRecipient';pick.setAttribute('aria-label',T('Athlete','الرياضي'));pick.append(new Option(T('Choose athlete','اختر رياضياً'),''));
 for(const c of connections)pick.append(new Option(c.athlete_name||T('Athlete','رياضي'),c.id));
 const next=node('button',T('Review and send','مراجعة وإرسال'),'primary');next.type='submit';const status=node('p',undefined,'info');status.setAttribute('role','status');
 form.append(field(T('Athlete','الرياضي'),pick),node('p',T('Your original program stays private. An independent copy is prepared for the selected athlete; nothing is sent until you confirm.','يبقى برنامجك الأصلي خاصاً. تُجهز نسخة مستقلة للرياضي المحدد ولا يُرسل شيء حتى تؤكد.'),'info'),next,status);d.append(form);
 form.onsubmit=e=>{e.preventDefault();if(!valid()||busy||libraryBusy||key()!==sourceKey)return;const target=connections.find(c=>c.id===pick.value);if(!target)return;const targetKey=draftKey(target.id,sourceWeek);const existing=drafts[targetKey];if(existing?.sessions?.length||existing?.pending){status.textContent=T('This athlete already has a draft for this week. Choose another athlete or manage that draft first.','لدى هذا الرياضي مسودة في هذا الأسبوع. اختر رياضياً آخر أو أدر تلك المسودة أولاً.');return}
 drafts[targetKey]={sessions:source.map(w=>({...structuredClone(w),id:crypto.randomUUID(),date:w.date||templateDate(w.offset)})),pending:''};persist();d.close();selectAthlete(target.id);publishDialog()};
 openDialog(d)
}
function publishDialog(){if(!valid()||!athlete()||busy||!ownDraft().length)return;const a=athlete(),context=key(),d=titleDialog(T('Publish training week','نشر أسبوع التدريب'));d.append(node('p',(a.athlete_name||T('Athlete','رياضي'))+' · '+week+' — '+planEnd(week)+' · '+ownDraft().length+' '+T('workouts','حصص')));const f=node('form',undefined,'form-grid');f.append(node('p',T('This publishes the week to the selected athlete account. Existing sessions are not replaced.','ينشر الأسبوع لحساب الرياضي المحدد. لن يتم استبدال الحصص الحالية.'),'info'));const confirmBtn=node('button',T('Publish to athlete','نشر للرياضي'),'primary');confirmBtn.type='submit';const status=node('p',undefined,'info');status.setAttribute('role','status');f.append(confirmBtn,status);d.append(f);f.onsubmit=async e=>{e.preventDefault();if(busy||key()!==context||!valid())return;busy=true;confirmBtn.disabled=true;try{const linked=await api('/api/connections');const c=(linked.connections||[]).find(x=>x.id===a.id&&x.coach_user_id===owner&&x.status==='accepted'&&x.workspace_status!=='closed'&&x.athlete_user_id===a.athlete_user_id);if(!c)throw Error(T('Athlete connection is no longer active.','علاقة الرياضي لم تعد نشطة.'));const current=draft(),isRetry=Boolean(current.pending);if(!isRetry){if(current.sessions.some(s=>!inPlan(s.date,week)))throw Error(T('A workout falls outside the program dates.','توجد حصة خارج تواريخ البرنامج.'));const source=planDays===7?current.sessions:[...current.sessions].sort((x,y)=>x.date.localeCompare(y.date));const sessions=source.map(s=>({day_key:days[(new Date(s.date+'T00:00:00Z').getUTCDay()+6)%7],sport_type:s.sport,details:serialize(s),session_date:s.date}));if(sessions.some(s=>s.details.length>1600))throw Error(T('A workout exceeds the current API length limit.','إحدى الحصص تتجاوز الحد المسموح.'));const result=await api('/api/dashboard/programs','POST',{athlete_name:a.athlete_name||T('Athlete','رياضي'),connected_athlete_connection_id:c.id,athlete_type:'general',team_id:null,athlete_user_id:null,duration_unit:planDays===7?'weeks':'days',duration_value:planDays===7?1:planDays,start_date:week,week_start:week,weeks:[{week_start:week,sessions}],coach_note:''});if(!result.id)throw Error('save_failed');current.pending=result.id;persist()}let sent; if(isRetry){const snapshot=await api('/api/dashboard');const prior=(snapshot.programs||[]).find(p=>p.id===current.pending&&p.athlete_user_id===c.athlete_user_id&&p.sent_at);if(prior)sent={sent:true};}if(!sent)sent=await api('/api/dashboard/programs/'+encodeURIComponent(current.pending)+'/send','POST',{channel:'mzactive',athlete_user_id:c.athlete_user_id});if(!sent.sent)throw Error('publish_not_confirmed');delete drafts[context];persist();d.close();notice(T('Published successfully to the athlete.','تم نشر البرنامج للرياضي.'));try{const data=await api('/api/dashboard');programs=data.programs||[]}catch{notice(T('Published. Refresh to see the updated calendar.','تم النشر. حدّث الصفحة لرؤية التقويم.'))}render()}catch(error){status.textContent=error.message==='athlete_not_connected'?T('Athlete connection is no longer active.','علاقة الرياضي لم تعد نشطة.'):error.message==='invalid_flexible_program'?T('The server could not accept this draft. Try again after the server update.','تعذّر قبول المسودة. أعد المحاولة بعد تحديث الخادم.'):String(error.message||'request_failed');notice(T('Publishing not confirmed. Your draft is retained.','لم يتم تأكيد النشر. تم الاحتفاظ بالمسودة.'),true)}finally{busy=false;confirmBtn.disabled=false;render()}};openDialog(d)}
function labels(){$('switchToAthlete').textContent=T('Athlete workspace','مساحة الرياضي');$('classic').textContent=T('My profile','ملفي الشخصي');$('lang').textContent=T('العربية','English');$('logout').textContent=T('Sign out','تسجيل الخروج');$('navTitle').textContent=T('WORKSPACE','مساحة العمل');$('otherTools').textContent=T('Additional tools (legacy)','أدوات إضافية (الواجهة السابقة)')}
function setLang(lang){document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';labels()}
$('classic').onclick=e=>{if(valid()){e.preventDefault();changeScreen('profile')}};
$('lang').onclick=()=>{const lang=T('ar','en');try{localStorage.setItem('mzactive-language-manual',lang)}catch{}setLang(lang);if(valid())render()};
$('logout').onclick=async()=>{if(busy||libraryBusy)return;try{await api('/api/auth/logout','POST',{})}catch{}localStorage.removeItem(window.MZActiveAuth.KEY);sessionStorage.removeItem(window.MZActiveAuth.KEY);location.assign('/dashboard.html#loginForm')};
$('dialog').addEventListener('cancel',e=>{if(busy||libraryBusy)e.preventDefault()});
window.addEventListener('storage',e=>{if(e.key===window.MZActiveAuth.KEY&&!valid())location.reload()});
(async()=>{try{setLang(localStorage.getItem('mzactive-language-manual')==='ar'?'ar':'en');session=window.MZActiveAuth.token();if(!session){location.replace('/dashboard.html#loginForm');return;}const [access,profile,data,link]=await Promise.all([api('/api/me/access'),api('/api/me/profile'),api('/api/dashboard'),api('/api/connections')]);if(access.account_type!=='provider'||!access.user?.id||data.role!=='provider'||profile.profile?.status!=='approved'||!['coach','bodybuilding_coach'].includes(profile.profile.provider_type))throw Error('approved_coach_required');$('switchToAthlete').hidden=access.can_use_athlete_workspace!==true;owner=access.user.id;try{const n=Number(localStorage.getItem(calendarPreferenceKey()));if(n===8||n===9)planDays=n}catch{}week=calendarWeek(today());myProfile=profile.profile;loadConnections(link);programs=data.programs||[];teams=(data.teams||[]).filter(t=>t.is_coach);drafts=read(sessionStorage,storageKey(),{});if(!drafts||typeof drafts!=='object'||Array.isArray(drafts))drafts={};templates=read(localStorage,templateKey(),[]);if(!Array.isArray(templates))templates=[];savedWorkouts=read(localStorage,workoutKey(),[]);if(!Array.isArray(savedWorkouts))savedWorkouts=[];customExercises=read(localStorage,customKey(),[]);if(!Array.isArray(customExercises))customExercises=[];await loadAccountLibrary();if(!valid())return;deadlineMode='loading';if(connections.length===1)selected=connections[0].id;const params=new URLSearchParams(location.search),entry=params.get('view');if(['profile','athletes','today'].includes(entry))screen=entry;if(entry==='athlete'){const requested=connections.find(c=>c.id===params.get('athlete'));selected=requested?.id||'';screen=requested?'progress':'athletes';}$('gate').hidden=true;$('studio').hidden=false;$('logout').hidden=false;render();void loadAccountDeadlines().then(()=>{if(valid())render()})}catch(error){
 if(error.status===401&&session&&session===window.MZActiveAuth.token()){
  for(const storage of [sessionStorage,localStorage])if(storage.getItem(window.MZActiveAuth.KEY)===session)storage.removeItem(window.MZActiveAuth.KEY);
  location.replace('/dashboard.html#loginForm');return;
 }
 if(error.message==='session_changed'){location.reload();return}
 const denied=error.message==='approved_coach_required'||error.status===403;
 $('gateMessage').textContent=denied?T('This workspace is available to approved coaches.','مساحة العمل للمدربين المعتمدين فقط.'):T('Your workspace could not load. Please retry. Your account is still signed in.','تعذر تحميل مساحة العمل. أعد المحاولة؛ ما زال حسابك مسجلاً.');
 const link=$('gateAction');link.hidden=false;link.textContent=denied?T('Go to my account','الانتقال إلى حسابي'):T('Try again','أعد المحاولة');link.href=denied?'/dashboard.html?legacy=1':'/coach-studio.html';
 }})();
})();
