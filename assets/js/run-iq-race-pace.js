/* On-device timing math; nothing is fetched, saved, or sent by this calculator. */
(() => {
  'use strict';
  const UNITS = {km:1000000,mi:1609344}; // Millimetres: exact conversion, including fractional race distances.
  const RACES = [
    ['5k',5000000,'5 km','٥ كم'],['10k',10000000,'10 km','١٠ كم'],['10mi',16093440,'10 miles','١٠ أميال'],
    ['half',21097500,'Half marathon','نصف ماراثون'],['marathon',42195000,'Marathon','ماراثون'],['50k',50000000,'50 km','٥٠ كم']
  ];
  const numeric = raw => {
    const s=String(raw ?? '').trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15));
    return /^\d{1,2}$/.test(s)?Number(s):null;
  };
  const unitSize=unit=>unit==='km'||unit==='mi'?UNITS[unit]:null;
  const parsePace=(minutes,seconds)=>{
    const m=numeric(minutes),s=numeric(seconds);
    return m!==null&&m<=59&&s!==null&&s<=59&&m*60+s>0?m*60+s:null;
  };
  const elapsed=(seconds,distance,unit)=>{
    const divisor=unitSize(unit);
    return Number.isInteger(seconds)&&seconds>0&&Number.isInteger(distance)&&distance>0&&divisor
      ?Math.floor((seconds*distance+divisor/2)/divisor):null;
  };
  const clock=value=>{
    if(value===null)return '—';
    const h=Math.floor(value/3600),m=Math.floor(value/60)%60,s=String(value%60).padStart(2,'0');
    return h?h+':'+String(m).padStart(2,'0')+':'+s:m+':'+s;
  };
  function splits(seconds,distance,unit){
    const step=unitSize(unit);
    if(!step||!Number.isInteger(distance)||distance<=0||!Number.isInteger(seconds)||seconds<=0)return [];
    const list=[];
    for(let d=step;d<distance;d+=step)list.push({distance:d/step,time:elapsed(seconds,d,unit),finish:false});
    list.push({distance:distance/step,time:elapsed(seconds,distance,unit),finish:true});
    return list;
  }
  if(typeof module==='object'&&module.exports){module.exports={UNITS,RACES,parsePace,elapsed,clock,splits};return;}
  const COPY={
    runIqModes:['Run IQ calculators','حاسبات Run IQ'],modeEasy:['Easy-run pace','وتيرة الجري السهل'],modeRace:['Race finish time','زمن إنهاء السباق'],
    raceCalcTitle:['Calculate your finish time','احسب زمن إنهاء السباق'],
    raceCalcLead:['Enter a pace to see finish times for six race distances.','أدخل وتيرتك لمعرفة أزمنة الإنهاء لست مسافات.'],
    paceMinutesLabel:['Minutes','دقائق'],paceSecondsLabel:['Seconds','ثوانٍ'],paceUnitsLabel:['Pace unit','وحدة الوتيرة'],
    paceKm:['min/km','دقيقة / كم'],paceMi:['min/mi','دقيقة / ميل'],calculateRace:['Calculate finish times','احسب أزمنة الإنهاء'],
    raceTimesTitle:['Finish times at this pace','أزمنة الإنهاء بهذه الوتيرة'],raceTimesDistance:['Distance','المسافة'],raceTimesFinish:['Finish time','زمن الإنهاء'],
    raceMathNote:['Assumes a constant pace. Not a prediction of race performance.','الحساب يفترض وتيرة ثابتة، ولا يتنبأ بأدائك في السباق.'],
    moreRaceDetails:['Compare nearby paces','قارن الوتائر القريبة'],
    showSplits:['Splits','الأزمنة المرحلية'],tapRace:['Tap a distance or time for splits.','اضغط على المسافة أو الزمن لعرض الأزمنة المرحلية.'],
    selected:['Selected pace','الوتيرة المختارة'],
    compareDistance:['Distance','المسافة'],
    splitsTitle:['Split times','الأزمنة المرحلية'],
    splitMarker:['Point','النقطة'],splitTime:['Elapsed time','الزمن التراكمي'],
    error:['Enter 0–59 minutes and 0–59 seconds; pace must be greater than zero.','أدخل من ٠ إلى ٥٩ دقيقة ومن ٠ إلى ٥٩ ثانية. يجب أن تكون الوتيرة أكبر من صفر.'],
    finish:['Finish','خط النهاية'],km:['km','كم'],mi:['mi','ميل'],
  };
  const $=id=>document.getElementById(id),arabic=()=>document.documentElement.lang==='ar';
  const txt=key=>COPY[key][arabic()?1:0];
  const raceName=r=>r[arabic()?3:2];
  let mode='easy',result=null,invalid=false,selectedRace='';
  function switchMode(next){
    mode=next;
    const race=next==='race';
    $('easyPaceMode').hidden=race;$('racePaceMode').hidden=!race;
    $('modeEasy').setAttribute('aria-pressed',String(!race));
    $('modeRace').setAttribute('aria-pressed',String(race));
    $('runIqHero').setAttribute('aria-labelledby',race?'raceCalcTitle':'quickTitle');
    document.body.classList.toggle('run-iq-race-mode',race);
  }
  function cell(tr,tag,content,scope,selected=false){
    const td=document.createElement(tag);
    if(scope)td.scope=scope;
    if(selected){td.className='selected-pace';if(tag==='th')td.setAttribute('aria-label',content+' · '+txt('selected'));}
    if(tag==='td'){const bdi=document.createElement('bdi');bdi.dir='ltr';bdi.textContent=content;td.append(bdi);}
    else td.textContent=content;
    tr.append(td);
  }
  const OFFSETS=[-60,-30,0,30,60];
  function addPart(root,tag,text,className){
    const part=document.createElement(tag);
    if(text!==undefined)part.textContent=text;
    if(className)part.className=className;
    root.append(part);return part;
  }
  function syncSplitRows(body){
    for(const row of body.querySelectorAll('.race-inline-splits')){
      const target=RACES.find(r=>r[0]===row.dataset.raceDetail);
      const show=target[0]===selectedRace;
      row.hidden=!show;
      const detail=row.cells[0].firstElementChild;
      detail.replaceChildren();
      if(!show)continue;
      const title=addPart(detail,'h3',raceName(target)+' · '+txt('splitsTitle'));
      title.id=detail.id+'-heading';
      const table=addPart(detail,'table');table.setAttribute('aria-labelledby',title.id);
      const heading=addPart(addPart(table,'thead'),'tr');
      cell(heading,'th',txt('splitMarker'),'col');cell(heading,'th',txt('splitTime'),'col');
      const rows=addPart(table,'tbody'),{pace,unit}=result;
      const number=new Intl.NumberFormat(arabic()?'ar-QA':'en-GB',{maximumFractionDigits:3});
      for(const marker of splits(pace,target[1],unit)){
        const tr=addPart(rows,'tr'),label=number.format(marker.distance)+' '+txt(unit);
        cell(tr,'th',marker.finish?txt('finish')+' ('+label+')':label,'row');
        cell(tr,'td',clock(marker.time));
      }
    }
    for(const b of body.querySelectorAll('button[data-race-id]'))b.setAttribute('aria-expanded',String(b.dataset.raceId===selectedRace));
  }
  function durationRows(id,nearby=false){
    const {pace,unit}=result,body=$(id);body.replaceChildren();
    if(nearby){
      const head=$('raceCompareHead');
      while(head.children.length>1)head.lastElementChild.remove();
      for(const offset of OFFSETS)cell(head,'th',clock(pace+offset>0?pace+offset:null),'col',offset===0);
    }
    for(const [i,race] of RACES.entries()){
      const tr=addPart(body,'tr',undefined,'race-race-entry'+(i%2?' race-striped':''));
      const entry=addPart(tr,nearby?'th':'td',undefined,'race-entry-cell');
      if(nearby)entry.scope='row';else entry.colSpan=2;
      const name=raceName(race),time=clock(elapsed(pace,race[1],unit)),detailId=id+'-'+race[0]+'-splits';
      const trigger=addPart(entry,'button',undefined,'race-split-trigger');trigger.type='button';
      trigger.dataset.raceId=race[0];trigger.setAttribute('aria-controls',detailId);
      trigger.setAttribute('aria-label',name+' · '+time+' · '+txt('showSplits'));
      addPart(trigger,'span',name,'race-row-name');
      if(!nearby){const duration=addPart(trigger,'bdi',time,'race-row-time');duration.dir='ltr';}
      const cue=addPart(trigger,'span',nearby?undefined:txt('showSplits'),'race-row-cue');cue.setAttribute('aria-hidden','true');
      if(nearby)for(const offset of OFFSETS)cell(tr,'td',clock(elapsed(pace+offset,race[1],unit)),null,offset===0);
      const row=addPart(body,'tr',undefined,'race-inline-splits');row.dataset.raceDetail=race[0];
      const detail=addPart(row,'td');detail.colSpan=nearby?6:2;
      addPart(detail,'div',undefined,'race-split-panel').id=detailId;
      trigger.addEventListener('click',()=>{
        selectedRace=selectedRace===race[0]?'':race[0];
        syncSplitRows(body);
      });
    }
    syncSplitRows(body);
  }
  function render(){
    for(const key of Object.keys(COPY)){
      const e=$(key);if(!e)continue;
      if(key==='runIqModes')e.setAttribute('aria-label',txt(key));else e.textContent=txt(key);
    }
    $('racePaceStatus').textContent=invalid?txt('error'):'';
    $('racePaceResults').hidden=!result;
    if(result){
      $('racePaceSummary').textContent=clock(result.pace)+' '+txt(result.unit==='km'?'paceKm':'paceMi');
      durationRows('raceFinishRows');
      compareState();
    }
  }
  $('modeEasy').addEventListener('click',()=>switchMode('easy'));
  $('modeRace').addEventListener('click',()=>switchMode('race'));
  $('racePaceForm').addEventListener('input',()=>{result=null;invalid=false;selectedRace='';render();});
  $('racePaceForm').addEventListener('submit',event=>{
    event.preventDefault();
    const pace=parsePace($('paceMinutes').value,$('paceSeconds').value),unit=$('racePaceForm').querySelector('input[name="paceUnit"]:checked')?.value;
    invalid=!pace||!unitSize(unit);
    selectedRace='';result=invalid?null:{pace,unit};render();
    if(result)$('racePaceResults').focus();else $('paceMinutes').focus();
  });
  function compareState(){
    const open=$('racePaceDetails').open;
    $('racePaceResults').classList.toggle('comparison-open',open);
    if(result&&open)durationRows('raceCompareRows',true);
    else if(result)syncSplitRows($('raceFinishRows'));
  }
  const desktop=window.matchMedia('(min-width: 760px)');
  $('racePaceDetails').open=desktop.matches;
  desktop.addEventListener('change',event=>{$('racePaceDetails').open=event.matches;});
  $('racePaceDetails').addEventListener('toggle',compareState);
  document.addEventListener('mzactive:language-change',render);
  window.addEventListener('hashchange',()=>{if(location.hash==='#assessment')switchMode('easy');});
  switchMode(mode);render();
})();
