import test from "node:test";
import assert from "node:assert/strict";
import {SITE,SPAWN,GUIDE,FURNITURE,surface,move,follow,isAtNora} from "./navigation.mjs";
test("walking uses all eight physically different stair heights and stops at Nora",()=>{
 let s={...SPAWN},i=0,finished=false;
 const heights=new Set([s.y]);
 for(let k=0;k<1300&&!finished;k++){
   const r=follow(s,i,1/60);assert.ok(!r.blocked,"guide is walkable");
   assert.ok(Math.abs(r.state.y-s.y)<=.31);
   s=r.state;i=r.index;finished=r.finished;heights.add(Math.round(s.y*10)/10);
 }
 assert.equal(finished,true);
 assert.equal(i,GUIDE.length);
 assert.equal(isAtNora(s),true);
 assert.deepEqual([...heights],[2.4,2.1,1.8,1.5,1.2,.9,.6,.3,0]);
});
test("guard boundaries and walls stop camera without teleport or artificial fall",()=>{
 let s={...SPAWN};
 for(let i=0;i<30;i++)s=move(s,0,-.3);
 assert.ok(s.z>=SITE.top);assert.equal(s.y,2.4);
 for(let i=0;i<30;i++)s=move(s,500,0);
 assert.ok(s.x<SITE.xmax);assert.equal(s.y,2.4);
 assert.equal(surface(4,3),null);assert.equal(surface(0,-2),0);
});
test("desk collides and no oversized movement tunnels through",()=>{
 const desk=FURNITURE.find(d=>d.id==="nora");
 let s={...SPAWN,x:desk.x,z:.25,y:0};
 for(let i=0;i<10;i++)s=move(s,0,-500);
 assert.ok(s.z>desk.z+desk.d/2);
 assert.equal(s.y,0);
 const stable=move(s,NaN,4);assert.deepEqual(stable,s);
});
