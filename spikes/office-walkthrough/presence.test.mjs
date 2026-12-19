import test from 'node:test';
import assert from 'node:assert/strict';
import {presence,DOHA_SHIFT} from './presence.mjs';
test('hits the inclusive Doha opening and exclusive closing regardless of device time zone',()=>{
 for(const [date,want] of [['2026-12-20T02:59:59Z',false],['2026-12-20T03:00:00Z',true],['2026-12-20T16:59:59Z',true],['2026-12-20T17:00:00Z',false],['2026-12-19T21:00:00Z',false],['2026-12-19T22:05:00-05:00',true]]) {
   assert.equal(presence(new Date(date)).showStaff,want,date);
 }
});
test('accepts an earlier visual close without changing global defaults',()=>{
 const when=new Date('2026-12-20T16:00:00Z');
 assert.equal(presence(when,{opens:360,closes:1080}).showStaff,false);
 assert.equal(presence(when).showStaff,true);
 assert.equal(DOHA_SHIFT.closes,1200);
 assert.throws(()=>presence(when,{opens:1200,closes:360}),RangeError);
});
