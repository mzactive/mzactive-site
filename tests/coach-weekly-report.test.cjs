'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {compose,prefs}=require('../assets/js/coach-weekly-report.js');
test('weekly draft preserves coverage, missing measurements, and recorded zero reps',()=>{
 const output=compose({dates:'7–13 Dec',rows:[
  {id:'r1',sport:'run',complete:true,plannedKm:6,actualKm:5,duration:24,hasIntervals:true},
  {id:'r2',sport:'run',complete:false,plannedKm:4,actualKm:null,duration:null},
  {id:'s1',sport:'strength',complete:false},
 ],strengthLogs:{s1:{plan:[{index:0,sets:3,reps:'8',name:'Squat'}],entries:[{exercise:0,set:1,reps:0,kg:40},{exercise:0,set:3,reps:6,kg:null}]}},preferences:{length:'detailed',focus:'strength'}});
 assert(output.indexOf('Strength:')<output.indexOf('Running:'));
 assert.match(output,/Planned distance: 10 km · Logged distance: 5 km · Logged time: 24 min/);
 assert.match(output,/Distance logged for 1\/2/);
 assert.match(output,/logged 0 × 40 kg \/ — \/ 6/);
 assert.match(output,/Completed interval reps aren’t tracked/);
});
test('missing actual distance is not represented as zero and unknown preferences are dropped',()=>{
 const output=compose({rows:[{sport:'run',plannedKm:6,actualKm:null}],language:'ar'});
 assert.match(output,/المسافة المسجّلة: غير مسجّل/);
 assert.deepEqual(prefs({focus:'strength',text:'private',length:'typo'}),{length:'short',focus:'strength'});
});
