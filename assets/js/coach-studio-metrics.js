/* Weekly coach metrics. No network access; all data comes from the authorized calendar. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.MZAStudioMetrics=api})(typeof window!=='undefined'?window:globalThis,function(){
 'use strict';
 const positive=value=>{if(value===null||value===undefined||value===''||typeof value==='boolean')return null;const n=Number(value);return Number.isFinite(n)&&n>0?n:null};
 function metric(rows,read){let total=0,count=0;for(const row of rows){const n=positive(read(row));if(n!==null){total+=n;count++}}return {total:count?total:null,count}}
 function summarize(published,drafts,start,end,parse){
  const inWeek=row=>typeof row.date==='string'&&row.date>=start&&row.date<=end;
  const assigned=published.filter(inWeek),privateDrafts=drafts.filter(inWeek),completed=assigned.filter(s=>Boolean(s.completed_at));
  const planned=assigned.map(row=>({...row,plan:parse(row)}));
  return {assigned:assigned.length,drafts:privateDrafts.length,completed:completed.length,
   plannedKm:metric(planned,s=>s.plan.km),plannedMinutes:metric(planned,s=>s.plan.minutes),
   draftKm:metric(privateDrafts,s=>s.km),draftMinutes:metric(privateDrafts,s=>s.minutes),
   actualKm:metric(completed,s=>s.actual_km),actualMinutes:metric(completed,s=>s.duration_minutes)};
 }
 return {summarize};
});
