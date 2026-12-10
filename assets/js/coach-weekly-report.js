/* Coach-reviewed reports are composed locally from already-permitted logs.
   This module never sends messages or stores report text. */
(function(root,factory){
 const value=factory();
 if(typeof module==='object'&&module.exports)module.exports=value;
 else root.MZAWeeklyReport=value;
})(typeof window==='object'?window:globalThis,()=>{
 'use strict';
 const defaultPrefs=Object.freeze({length:'short',focus:'running'});
 const prefs=value=>({
  length:value?.length==='detailed'?'detailed':'short',
  focus:value?.focus==='strength'?'strength':'running',
 });
 const metric=x=>typeof x==='number'&&Number.isFinite(x)&&x>0?x:null;
 function compose({rows=[],strengthLogs={},language='en',preferences={},dates=''}){
  const ar=language==='ar',T=(e,a)=>ar?a:e;
  const p=prefs(preferences),f=new Intl.NumberFormat(ar?'ar-QA':'en-GB',{maximumFractionDigits:2});
  const n=x=>f.format(x);
  const runs=rows.filter(x=>x.sport==='run'),strength=rows.filter(x=>x.sport==='strength');
  const complete=list=>list.filter(x=>x.complete).length;
  const registered=(list,key)=>list.map(x=>metric(x[key])).filter(x=>x!==null);
  const total=(values,unit)=>values.length?n(values.reduce((sum,x)=>sum+x,0))+' '+unit:T('not recorded','غير مسجّل');
  const runSection=[],strengthSection=[];
  if(runs.length){
   const planned=registered(runs,'plannedKm'),actual=registered(runs,'actualKm'),duration=registered(runs,'duration');
   runSection.push(T('Running: '+n(complete(runs))+'/'+n(runs.length)+' workouts marked complete.','الجري: '+n(complete(runs))+'/'+n(runs.length)+' حصص محدّدة كمكتملة.'));
   runSection.push(T('Planned distance: ','المسافة المخططة: ')+total(planned,T('km','كم'))+T(' · Logged distance: ',' · المسافة المسجّلة: ')+total(actual,T('km','كم'))+T(' · Logged time: ',' · الوقت المسجّل: ')+total(duration,T('min','دقيقة'))+'.');
   if(actual.length!==runs.length)runSection.push(T('Distance logged for '+n(actual.length)+'/'+n(runs.length)+' running workouts.','المسافة مسجّلة في '+n(actual.length)+'/'+n(runs.length)+' من حصص الجري.'));
   if(runs.some(x=>x.hasIntervals))runSection.push(T('Completed interval reps aren’t tracked.','عدد تكرارات الجري المنجزة غير مسجّل.'));
  }
  if(strength.length){
   strengthSection.push(T('Strength: '+n(complete(strength))+'/'+n(strength.length)+' workouts marked complete.','القوة: '+n(complete(strength))+'/'+n(strength.length)+' حصص محدّدة كمكتملة.'));
   let planned=0,logged=0,withPlans=0,missing=0;const different=[];
   for(const s of strength){
    const data=strengthLogs[s.id];
    if(!Array.isArray(data?.plan)||!data.plan.length)continue;
    let hasPlan=false;
    for(const e of data.plan){
     if(!Number.isSafeInteger(e.sets)||e.sets<1||e.sets>12||!Number.isSafeInteger(e.index))continue;
     hasPlan=true;planned+=e.sets;
     const repetitions=/^\d{1,3}$/.test(e.reps)?+e.reps:null;
     const entries=Array.from({length:e.sets},(_,i)=>data.entries?.find(x=>x?.exercise===e.index&&x?.set===i+1&&Number.isInteger(x?.reps)&&x.reps>=0)??null);
     logged+=entries.filter(Boolean).length;missing+=entries.filter(x=>!x).length;
     if(repetitions!==null&&entries.some(x=>x&&x.reps!==repetitions)){
      const actual=entries.map(x=>x?n(x.reps)+(Number.isFinite(x.kg)&&x.kg>=0?' × '+n(x.kg)+' '+T('kg','كغ'):''):'—').join(' / ');
      different.push(String(e.name||T('Exercise','تمرين')).slice(0,55)+': '+T('planned ','المخطط ')+n(e.sets)+' × '+n(repetitions)+T(' · logged ',' · المسجّل ')+actual+'.');
     }
    }
    if(hasPlan)withPlans++;
   }
   if(withPlans)strengthSection.push(T('Sets logged: '+n(logged)+'/'+n(planned)+' across '+n(withPlans)+'/'+n(strength.length)+' strength workouts with set data.','المجموعات المسجّلة: '+n(logged)+'/'+n(planned)+' في '+n(withPlans)+'/'+n(strength.length)+' من حصص القوة ذات بيانات المجموعات.'));
   else strengthSection.push(T('No comparable set logs are available.','لا تتوفّر سجلات مجموعات يمكن مقارنتها.'));
   if(different.length)strengthSection.push(...different.slice(0,p.length==='detailed'?5:1));
   if(p.length==='detailed'&&missing)strengthSection.push(T('A dash means a set wasn’t logged, not zero reps.','الشرطة تعني أن المجموعة لم تُسجّل، لا أن التكرارات كانت صفراً.'));
  }
  const blocks=p.focus==='strength'?[strengthSection,runSection]:[runSection,strengthSection];
  return [T('Training summary · ','ملخص التدريب · ')+dates,...blocks.filter(b=>b.length).map(b=>b.join('\n'))].join('\n\n');
 }
 return {compose,prefs,defaultPrefs};
});
