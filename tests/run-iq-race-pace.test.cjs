'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {UNITS,RACES,parsePace,elapsed,clock,splits}=require('../assets/js/run-iq-race-pace.js');
const row=(seconds,unit)=>RACES.map(race=>clock(elapsed(seconds,race[1],unit)));
test('exact nearest-second finish times for the six distances',()=>{
 assert.deepEqual(row(300,'km'),['25:00','50:00','1:20:28','1:45:29','3:30:59','4:10:00']);
 assert.equal(row(420,'km')[4],'4:55:22');
 assert.equal(row(480,'mi')[2],'1:20:00');
 assert.equal(row(480,'mi')[0],'24:51');
});
test('validates only integer minute/second inputs, including Arabic and Persian numerals',()=>{
 assert.equal(parsePace('٥','٣٠'),330);assert.equal(parsePace('۵','۰۰'),300);
 assert.equal(parsePace('59','59'),3599);assert.equal(parsePace('0','01'),1);
 for(const [m,s] of [['','30'],['00','00'],['-1','10'],['1.5','20'],['60','00'],['5','60'],['1','2s'],['1:20','0']]) assert.equal(parsePace(m,s),null);
 assert.equal(elapsed(300,UNITS.km,'toString'),null);
 assert.equal(elapsed(0,UNITS.km,'km'),null);
 assert.equal(clock(elapsed(-1,UNITS.km,'km')),'—');
});
test('splits are cumulative and include exactly one final fractional/whole marker',()=>{
 let runs=splits(300,42195000,'km');
 assert.equal(runs.length,43);assert.deepEqual(runs.at(-2),{distance:42,time:12600,finish:false});
 assert.deepEqual(runs.at(-1),{distance:42.195,time:12659,finish:true});
 runs=splits(480,UNITS.mi*10,'mi');
 assert.equal(runs.length,10);assert.deepEqual(runs.at(-1),{distance:10,time:4800,finish:true});
 assert.deepEqual(splits(300,UNITS.mi*10,'unknown'),[]);
});
