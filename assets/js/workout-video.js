/* Safe, click-only YouTube demonstrations. No third-party player or API on load. */
(()=>{'use strict';
 const valid=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id);
 function idFromUrl(value){
  if(typeof value!=='string'||!value.trim())return '';
  try{const u=new URL(value.trim());if(u.protocol!=='https:'||u.username||u.password||u.port)return '';
   const host=u.hostname.toLowerCase(),parts=u.pathname.split('/').filter(Boolean);let id='';
   if(host==='youtu.be'&&parts.length===1)id=parts[0];
   else if(['youtube.com','www.youtube.com','m.youtube.com'].includes(host)){if(u.pathname==='/watch')id=u.searchParams.get('v');else if(parts.length===2&&['shorts','live','embed'].includes(parts[0]))id=parts[1]}
   return valid(id)?id:'';
  }catch{return ''}
 }
 const url=id=>valid(id)?'https://www.youtube.com/watch?v='+id:'';
 function appendLink(root,id,label){
  if(!valid(id))return;
  const link=document.createElement('a');
  link.href=url(id);link.target='_blank';link.rel='noopener noreferrer';
  link.textContent=label;link.className='mza-video-link';
  root.append(link);
  return link;
 }
 function appendInstructions(root,text,label,exerciseLength){
  const structured=Number.isInteger(exerciseLength)&&exerciseLength>=0&&exerciseLength<=text.length;
  const instructions=structured?text.slice(exerciseLength+(exerciseLength?1:0)):'';
  const exerciseText=structured?text.slice(0,exerciseLength):text;
  const lines=String(exerciseText||'').split('\n');
  lines.forEach((line,i)=>{
   if(i)root.append(document.createTextNode('\n'));
   const id=idFromUrl(line);
   if(id)appendLink(root,id,label)
   else root.append(document.createTextNode(line));
  });
  if(structured&&instructions){
   if(exerciseLength)root.append(document.createTextNode('\n'));
   root.append(document.createTextNode(instructions));
  }
  root.style.whiteSpace='pre-wrap';
  root.style.overflowWrap='anywhere';
 }
 // Current and saved Coach Studio prescriptions use locale-specific keys but
 // keep values and units verbatim. Only group recognized strength prescriptions.
 const DOSE_FIELDS=[
  ['sets','sets','مجموعات','Sets','المجموعات'],
  ['reps','reps','تكرارات','Reps','التكرارات'],
  ['load','weight','الوزن','Load','الوزن',' kg',' كغ'],
  ['distance','distance','المسافة','Distance','المسافة',' km',' كم'],
  ['duration','duration','المدة','Duration','المدة',' min',' د'],
  ['pace','pace','الوتيرة','Pace','الوتيرة',' /km',' /كم'],
  ['rest','rest','الراحة','Rest','الراحة',' sec',' ث'],
 ];
 const DOSE_KEYS=new Map(DOSE_FIELDS.flatMap(row=>[[row[1],row],[row[2],row]]));
 function appendDose(item,text){
  const [prescription,...notes]=text.split(' — '),parsed=[],seen=new Set();
  for(const chunk of prescription.split(' · ')){
   const colon=chunk.indexOf(': '),label=chunk.slice(0,colon),value=chunk.slice(colon+2).trim(),row=DOSE_KEYS.get(label);
   if(colon<1||!row||!value||seen.has(row[0])){item.append(doseText(text));return;}
   seen.add(row[0]);parsed.push([row,value]);
  }
  if(!['sets','reps','load'].some(key=>seen.has(key))){item.append(doseText(text));return;}
  const ar=document.documentElement.lang==='ar',list=document.createElement('dl');
  list.className='mza-strength-doses';
  for(const [[key,,,en,arabic,unit,translatedUnit],value] of parsed){
   const group=document.createElement('div'),term=document.createElement('dt'),detail=document.createElement('dd'),typed=document.createElement('bdi');
   group.setAttribute('data-dose-field',key);term.textContent=ar?arabic:en;
   typed.textContent=ar&&unit&&value.endsWith(unit)?value.slice(0,-unit.length)+translatedUnit:value;
   detail.append(typed);group.append(term,detail);list.append(group);
  }
  item.append(list);
  if(notes.length)item.append(doseText(notes.join(' — ')));
 }
 function doseText(text){const p=document.createElement('p');p.textContent=text;return p;}
 // Coach Studio stores one prescription line per exercise, optionally followed
 // by its canonical YouTube URL. The stored boundary keeps later notes separate.
 function appendAthleteWorkout(root,text,exerciseLength,labels){
  const structured=Number.isInteger(exerciseLength)&&exerciseLength>=0
   &&(exerciseLength===0||exerciseLength===text.length||text[exerciseLength]==='\n');
  if(!structured){appendInstructions(root,text,labels.legacy);return}
  const prescription=text.slice(0,exerciseLength);
  const instructions=text.slice(exerciseLength+(exerciseLength?1:0));
  if(prescription){
   const list=document.createElement('ul');
   list.className='mza-athlete-exercise-list';
   list.setAttribute('aria-label',labels.exercises);
   const lines=prescription.split('\n');
   for(let i=0;i<lines.length;i++){
    const line=lines[i];
    if(!line.trim())continue;
    const item=document.createElement('li'),name=document.createElement('strong');
    const cut=line.indexOf(' — ');
    name.textContent=cut<0?line:line.slice(0,cut);
    item.append(name);
    if(cut>=0)appendDose(item,line.slice(cut+3));
    // Only consume a validated URL placed directly after a prescription, never
    // attach an orphan URL to another video or a link in free-form notes.
    const id=!idFromUrl(line)&&idFromUrl(lines[i+1]);
    if(id){
     const link=appendLink(item,id,labels.demonstration);
     link.setAttribute('aria-label',labels.forExercise(name.textContent));
     i++;
    }
    list.append(item);
   }
   root.append(list);
  }
  if(instructions){
   const notes=document.createElement('p');
   notes.textContent=instructions;
   notes.style.whiteSpace='pre-wrap';
   root.append(notes);
  }
  root.style.overflowWrap='anywhere';
 }
 window.MZAWorkoutVideo={valid,idFromUrl,url,appendInstructions,appendAthleteWorkout,appendLink};
})();
