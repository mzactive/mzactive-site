/* Private set logger, mounted only on signed-in strength workout dialogs. */
(()=>{
'use strict';
const t=(en,ar)=>document.documentElement.lang==='ar'?ar:en;
const el=(tag,text,cls)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;};
const integer=(value)=>/^\d{1,3}$/.test(value);
const decimal=(value)=>/^\d{1,4}(?:\.\d{1,2})?$/.test(value);
const normalized=value=>value.trim().replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<'۰'?0x660:0x6f0))).replace(/[٫,]/g,'.');
const label=(text,control)=>{const l=el('label',text);l.append(control);return l;};
const key=(exercise,set)=>exercise+':'+set;
const planned=p=>[p.reps?t('Reps: ','التكرارات: ')+p.reps:'',p.weight?t('Load: ','الوزن: ')+p.weight:''].filter(Boolean).join(' · ');
function configure(dialog,sessionId,isAthlete){
 if(!window.MZActiveAuth?.isWorkoutId(sessionId))return;
 const token=window.MZActiveAuth?.token();if(!token)return;
 const host=el('section',undefined,'mza-strength-log');host.hidden=true;dialog.append(host);
 const active=()=>host.isConnected&&dialog.open&&token===window.MZActiveAuth?.token();
 const endpoint=window.MZACTIVE_API_BASE+'/api/dashboard/program-sessions/'+encodeURIComponent(sessionId)+'/strength-log';
 async function use(method,body){
  const headers={authorization:'Bearer '+token};
  if(body)headers['content-type']='application/json';
  const r=await fetch(endpoint,{method,headers,cache:'no-store',...(body?{body:JSON.stringify(body)}:{})});
  if(!r.ok)throw Object.assign(Error('strength_log_unavailable'),{status:r.status});
  return r.json();
 }
 void(async()=>{
  let data;
  try{data=await use('GET')}catch(error){
   if(error.status!==404&&active()){
    host.hidden=false;host.append(el('p',t('Set log unavailable. Reopen this workout to retry.','سجل المجموعات غير متاح. أعد فتح الحصة للمحاولة.'),'muted'));
   }
   return;
  }
  if(!active()||!Array.isArray(data.plan)||!data.plan.length||!Array.isArray(data.entries)||!Number.isSafeInteger(data.revision))return;
  let rev=data.revision,sending=false;
  const entryMap=new Map(data.entries.map(e=>[key(e.exercise,e.set),e]));
  host.hidden=false;
  host.append(el('h3',isAthlete?t('Log actual sets','سجّل المجموعات المنجزة'):t('Planned and logged strength','خطة القوة والتنفيذ المسجّل')));
  const fields=[],form=el('form'),status=el('p',undefined,'muted');status.setAttribute('role','status');
  const target=isAthlete?form:host;
  if(isAthlete)form.append(el('small',t('Fill only the sets you want to log. Blank weight means no weight recorded. Save sets separately, then mark the workout complete.','سجّل المجموعات التي تريدها. ترك الوزن فارغاً يعني أنه غير مسجّل. احفظ المجموعات ثم سجّل الحصة كمكتملة.'),'muted'));
  for(const p of data.plan){
   if(!Number.isSafeInteger(p.index)||!Number.isSafeInteger(p.sets)||p.sets<1||p.sets>12)continue;
   const section=el('fieldset'),legend=el('legend',p.name);legend.dir='auto';section.append(legend);
   const summary=planned(p);
   section.append(el('p',t('Planned: ','المخطط: ')+p.sets+t(' sets',' مجموعات')+(summary?' · '+summary:''),'muted'));
   for(let i=1;i<=p.sets;i++){
    const slot=entryMap.get(key(p.index,i)),name=t('Set '+i,'المجموعة '+i),row=el('div',undefined,'mza-strength-log-row');
    row.append(el('strong',name));
    if(isAthlete){
     const reps=el('input'),kg=el('input');reps.inputMode='numeric';kg.inputMode='decimal';reps.dir=kg.dir='ltr';reps.maxLength=4;kg.maxLength=8;
     if(slot){reps.value=String(slot.reps);kg.value=slot.kg===null?'':String(slot.kg);}
     const description=legend.textContent+' · '+name+' · ';
     reps.setAttribute('aria-label',description+t('Actual reps','التكرارات الفعلية'));kg.setAttribute('aria-label',description+t('Actual kg','الوزن الفعلي بالكيلوغرام'));
     row.append(label(t('Reps','التكرارات'),reps),label(t('kg','كغ'),kg));fields.push({exercise:p.index,set:i,reps,kg});
    }else{
     row.append(el('span',slot?t(slot.reps+' reps',slot.reps+' تكرار')+(slot.kg===null?'':' · '+slot.kg+t(' kg',' كغ')):t('Not logged','غير مسجّلة')));
    }
    section.append(row);
   }
   target.append(section);
  }
  if(!isAthlete)return;
  const save=el('button',t('Save sets','حفظ المجموعات'),'secondary');save.type='submit';form.append(save,status);host.append(form);
  form.onsubmit=async e=>{
   e.preventDefault();if(sending||!active())return;
   const entries=[];
   for(const f of fields){
    const reps=normalized(f.reps.value),kg=normalized(f.kg.value);if(!reps&&!kg)continue;
    if(!integer(reps)||Number(reps)>500||(kg&&(!decimal(kg)||Number(kg)>1000))){
     status.textContent=t('Enter a valid repetition count and optional weight.','أدخل عدداً صحيحاً للتكرارات ووزناً صحيحاً إن رغبت.');(!integer(reps)||Number(reps)>500?f.reps:f.kg).focus();return;
    }
    entries.push({exercise:f.exercise,set:f.set,reps:Number(reps),kg:kg?Number(kg):null});
   }
   sending=true;save.disabled=true;status.textContent='';
   try{
    const result=await use('PUT',{entries,expected_revision:rev});
    if(!active())return;
    if(result.saved!==true||result.revision!==rev+1)throw Error('strength_log_not_confirmed');
    rev=result.revision;status.textContent=t('Sets saved.','تم حفظ المجموعات.');
   }catch(error){
    if(active())status.textContent=error.status===409?t('This log changed elsewhere. Reopen the workout to check the latest log before saving.','تغيّر السجل في مكان آخر. أعد فتح الحصة للتحقق من آخر سجل قبل الحفظ.'):t('Could not confirm the save. Your entries are still here.','لم يتأكد الحفظ. بياناتك لا تزال هنا.');
   }finally{sending=false;save.disabled=false;}
  };
 })();
}
window.MZAStrengthLogs={configure};
})();
