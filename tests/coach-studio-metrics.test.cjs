'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {summarize}=require('../assets/js/coach-studio-metrics.js');
test('weekly metrics keep assigned, completed and unsent drafts separate',()=>{
 const rows=[{date:'2026-11-30',plan:{km:10,minutes:60},actual_km:9,duration_minutes:54,completed_at:'2026-11-30'},{date:'2026-12-01',plan:{km:8,minutes:40}},{date:'2026-12-07',plan:{km:90},completed_at:'2026-12-07',actual_km:90}];
 const result=summarize(rows,[{date:'2026-12-02',km:7,minutes:40}],'2026-11-30','2026-12-06',s=>s.plan);
 assert.equal(result.assigned,2);assert.equal(result.completed,1);assert.equal(result.drafts,1);
 assert.deepEqual(result.plannedKm,{total:18,count:2});assert.deepEqual(result.actualKm,{total:9,count:1});assert.equal(result.draftKm.total,7);assert.equal(result.plannedMinutes.total,100);
});
test('missing, invalid and zero-only measurements remain unknown',()=>{
 const result=summarize([{date:'2026-12-01',plan:{km:'bad',minutes:''},completed_at:'yes',actual_km:0,duration_minutes:null}],[],'2026-11-30','2026-12-06',s=>s.plan);
 assert.equal(result.completed,1);assert.equal(result.plannedKm.total,null);assert.equal(result.actualKm.total,null);assert.equal(result.actualMinutes.total,null);
});
