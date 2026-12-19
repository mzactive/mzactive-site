import {test} from "node:test";
import assert from "node:assert/strict";
import {pose,apply,IDLE,WORK} from "./state.mjs";
const q="2026-12-19T08:00:00.000Z",s="2026-12-19T08:00:01.000Z",f="2026-12-19T08:00:02.000Z";
const task=(status,started_at=s,finished_at=null)=>({task:{preset:"isak.operations_review.v1",status,queued_at:q,started_at,finished_at}});
test("only confirmed running plays work; completion and block return to idle",()=>{
  assert.deepEqual(pose({task:null}),{mode:"idle",clip:IDLE});
  assert.deepEqual(pose(task("queued",null)),{mode:"queued",clip:IDLE});
  assert.deepEqual(pose(task("running")),{mode:"working",clip:WORK});
  assert.deepEqual(pose(task("completed",s,f)),{mode:"done",clip:IDLE});
  assert.deepEqual(pose(task("blocked",s,f)),{mode:"blocked",clip:IDLE});
});
test("no loading, acceptance, invalid time, or foreign preset becomes work",()=>{
  const other=task("running");other.task.preset="other";
  for(const invalid of [undefined,{accepted:true},task("running",null),task("running",f,s),other])
    assert.deepEqual(pose(invalid),{mode:"unavailable",clip:null});
});
test("viewer receives actual clip name; terminal and reduced motion interrupt",()=>{
  const viewer={availableAnimations:[IDLE,WORK],play(){this.playing=true},pause(){this.playing=false}};
  apply(viewer,task("running"));
  assert.equal(viewer.animationName,WORK);
  assert.equal(viewer.playing,true);
  apply(viewer,task("completed",s,f));
  assert.equal(viewer.animationName,IDLE);
  apply(viewer,task("running"),true);
  assert.equal(viewer.playing,false);
  apply(viewer,undefined);
  assert.equal(viewer.playing,false);
});
