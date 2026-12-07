/* Private, print-ready weekly plan. No persistence, uploads or external requests on load. */
(() => {
'use strict';
const VIDEO=window.MZAWorkoutVideo;
const LABELS={
 en:{title:'Weekly training plan',athlete:'Athlete',coach:'Coach',print:'Print / Save as PDF',close:'Close',loading:'Preparing your weekly plan…',
  help:'In your print dialog, choose Save as PDF if you want a file.',empty:'No workout assigned.',workout:'Workout',exercises:'Exercises',
  demo:'Watch demonstration on YouTube ↗',exerciseLink:'Watch demonstration on YouTube: ',workoutLink:'Watch workout video ↗',km:'km',minutes:'min'},
 ar:{title:'خطة التدريب الأسبوعية',athlete:'الرياضي',coach:'المدرب',print:'طباعة / حفظ بصيغة PDF',close:'إغلاق',loading:'جارٍ تجهيز خطتك الأسبوعية…',
  help:'في نافذة الطباعة، اختر الحفظ بصيغة PDF إذا كنت تريد ملفاً.',empty:'لا توجد حصة مخصصة.',workout:'حصة',exercises:'التمارين',
  demo:'شاهد شرح التمرين على يوتيوب ↗',exerciseLink:'شاهد شرح التمرين على يوتيوب: ',workoutLink:'شاهد فيديو الحصة ↗',km:'كم',minutes:'د'},
};
const SPORTS={run:['Run','جري'],bike:['Cycling','دراجات'],swim:['Swimming','سباحة'],strength:['Strength','قوة'],recovery:['Recovery','استشفاء'],other:['Other','أخرى']};
let account='',session='',epoch=0,dialog=null,printRoot=null;
const valid=()=>Boolean(account&&session&&window.MZActiveAuth?.token()===session&&window.mzStudioDashboard?.role==='member');
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const btn=(name,action)=>{const b=el('button',name,'secondary');b.type='button';b.onclick=action;return b;};
function assigned(rows){return valid()&&Array.isArray(rows)?rows.filter(s=>s.ownerAccountId===account):[];}
function reset(){
 epoch++;document.body.classList.remove('mza-week-plan-open');
 if(dialog?.open)dialog.close();
 dialog?.remove();printRoot?.remove();dialog=null;printRoot=null;
}
function initialize(athleteId,token){reset();account=athleteId;session=token;}
function signOut(){reset();account='';session='';}
const matchDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d);
const advance=(date,days)=>{const day=new Date(date+'T00:00:00Z');day.setUTCDate(day.getUTCDate()+days);return day.toISOString().slice(0,10);};
function parse(text){
 const lines=String(text||'').split('\n');let meta={};
 if(lines[1]?.startsWith('[MZ:')&&lines[1].endsWith(']')){
  try{const parsed=JSON.parse(lines[1].slice(4,-1));if(parsed&&typeof parsed==='object'&&!Array.isArray(parsed))meta=parsed;}catch{}
  return {title:lines[0],body:lines.slice(2).join('\n'),meta};
 }
 return {title:lines[0],body:lines.slice(1).join('\n'),meta};
}
async function athleteName(){
 const id=account,token=session;
 try{
  const response=await fetch(window.MZACTIVE_API_BASE+'/api/me/sports-profile',{headers:{authorization:'Bearer '+token},cache:'no-store'});
  if(!response.ok)return '';
  const p=(await response.json()).profile;
  return valid()&&account===id&&session===token&&p?.user_id===id&&typeof p.display_name==='string'?p.display_name.trim().slice(0,80):'';
 }catch{return '';}
}
function presentation({start,end,rows,name,locale,c}){
 const ar=locale==='ar',num=new Intl.NumberFormat(ar?'ar-QA':'en-GB',{maximumFractionDigits:2});
 const fmt=(day,options)=>new Intl.DateTimeFormat(ar?'ar-QA':'en-GB',{calendar:'gregory',timeZone:'UTC',...options}).format(new Date(day+'T00:00:00Z'));
 const textDir=(tag,text,cls)=>{const n=el(tag,text,cls);n.dir='auto';return n;};
 const article=el('article',undefined,'mza-week-plan');article.dir=ar?'rtl':'ltr';article.lang=locale;
 const head=el('header',undefined,'mza-week-plan__header'),brand=el('span',undefined,'mza-week-plan__brand'),logo=el('img');
 logo.src='/assets/brand/mzactive-logo-gold.png';logo.alt='MZActive';logo.width=136;logo.height=50;brand.append(logo);
 const title=el('div');title.append(el('h1',c.title),textDir('p',name||c.athlete,'mza-week-plan__athlete'),
  el('p',fmt(start,{day:'numeric',month:'short',year:'numeric'})+' — '+fmt(end,{day:'numeric',month:'short',year:'numeric'}),'mza-week-plan__range'));
 head.append(brand,title);article.append(head);
 const coaches=new Map((window.mzStudioDashboard.connectedCoaches||[]).filter(x=>x.status==='accepted'&&typeof x.display_name==='string'&&x.display_name.trim()).map(x=>[x.coach_user_id,x.display_name.trim().slice(0,80)]));
 const hasMeasure=value=>Number.isFinite(Number(value))&&Number(value)>0;
 for(let i=0;i<7;i++){
  const date=advance(start,i),workouts=rows.filter(x=>x.date===date);
  const day=el('section',undefined,'mza-week-plan__day'),label=el('h2',fmt(date,{weekday:'long',day:'numeric',month:'short'}));
  day.append(label);
  if(!workouts.length)day.append(el('p',c.empty,'mza-week-plan__empty'));
  for(const entry of workouts){
   const {title,body,meta}=parse(entry.details),workout=el('div',undefined,'mza-week-plan__workout');
   const sport=(SPORTS[entry.sport_type]||SPORTS.other)[ar?1:0];
   const measures=[hasMeasure(meta.km)?num.format(Number(meta.km))+' '+c.km:'',hasMeasure(meta.minutes)?num.format(Number(meta.minutes))+' '+c.minutes:''].filter(Boolean);
   workout.append(textDir('h3',title||c.workout),el('p',[sport,...measures].join(' · '),'mza-week-plan__meta'));
   const coach=coaches.get(entry.coachId);if(coach)workout.append(textDir('p',c.coach+': '+coach,'mza-week-plan__meta'));
   VIDEO.appendLink(workout,meta.workoutVideoId,c.workoutLink);
   if(body){
    const instructions=el('div',undefined,'mza-week-plan__instructions');
    VIDEO.appendAthleteWorkout(instructions,body,meta.exerciseLength,{exercises:c.exercises,legacy:c.demo,demonstration:c.demo,forExercise:name=>c.exerciseLink+name});
    workout.append(instructions);
   }
   day.append(workout);
  }
  article.append(day);
 }
 return article;
}
async function open(start,end,rows){
 if(!valid()||!VIDEO||!matchDate(start)||!matchDate(end))return;
 const visible=assigned(rows).filter(s=>matchDate(s.date)&&s.date>=start&&s.date<=end);
 if(!visible.length)return;
 reset();
 const call=epoch,locale=document.documentElement.lang==='ar'?'ar':'en',c=LABELS[locale];
 const surface=dialog=el('dialog',undefined,'mza-week-plan-dialog');surface.id='mzaWeeklyPlanDialog';
 surface.setAttribute('aria-label',c.title);
 const tools=el('div',undefined,'mza-week-plan-controls'),mount=el('div'),loading=el('p',c.loading);
 loading.setAttribute('role','status');mount.append(loading);
 const print=btn(c.print,()=>{if(valid()&&surface.open&&printRoot)window.print();});
 print.disabled=true;
 tools.append(btn(c.close,()=>surface.close()),print,el('small',c.help));surface.append(tools,mount);document.body.append(surface);
 surface.addEventListener('close',()=>{if(dialog===surface)reset();});surface.showModal();
 const profileName=await athleteName();
 const publishedNames=new Set(visible.map(row=>typeof row.ownerDisplayName==='string'?row.ownerDisplayName.trim().slice(0,80):'').filter(Boolean));
 const name=profileName||(publishedNames.size===1?[...publishedNames][0]:'');
 if(call!==epoch||!valid()||!surface.open)return;
 const article=presentation({start,end,rows:visible,name,locale,c});
 mount.replaceChildren(article);
 printRoot=el('div');printRoot.id='mzaWeeklyPlanPrint';printRoot.hidden=true;
 printRoot.append(article.cloneNode(true));document.body.append(printRoot);
 document.body.classList.add('mza-week-plan-open');print.disabled=false;
}
window.addEventListener('storage',()=>{if(session&&!valid())signOut();});
window.addEventListener('beforeprint',()=>{if(session&&!valid())signOut();});
window.MZAAthleteWeekDocument={initialize,signOut,canPrint:rows=>assigned(rows).length>0,open};
})();
