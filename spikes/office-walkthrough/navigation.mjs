// World units are metres. Renderers and movement share this geometry.
export const SITE = Object.freeze({
  xmin:-6, xmax:6, zmin:-5, zmax:8,
  top:5.7, bottom:1.7, stairLeft:-5.55, stairRight:-3.45, treads:8, rise:.3,
});
export const SPAWN=Object.freeze({x:2.85,z:7.2,y:2.4,yaw:-.6,pitch:-.2});
export const NORA=Object.freeze({x:1.9,z:.25});
export const GUIDE=Object.freeze([{x:2.85,z:6.12},{x:-4.5,z:6.12},{x:-4.5,z:1.25},{x:-4.5,z:.25},NORA]);
export const FURNITURE=Object.freeze([
  {id:"ceo",x:-.1,z:7.15,w:3,d:.82,y:2.4,h:.82,color:[.22,.19,.14]},
  {id:"nora",x:1.9,z:-1.17,w:2.6,d:.85,y:0,h:.79,color:[.32,.25,.17]},
  {id:"isak",x:-.3,z:-3.7,w:2.55,d:1.02,y:0,h:.8,color:[.21,.29,.28]},
  {id:"sara",x:-3.4,z:-1.74,w:1.7,d:.8,y:0,h:.73,color:[.23,.29,.27]},
  {id:"mika",x:4.4,z:-2.7,w:1.6,d:.8,y:0,h:.73,color:[.22,.27,.28]},
]);
const radius=.16, stepRun=(SITE.top-SITE.bottom)/SITE.treads;
const inStair=x=>x>=SITE.stairLeft&&x<=SITE.stairRight;
export function surface(x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z)||x<SITE.xmin||x>SITE.xmax||z<SITE.zmin||z>SITE.zmax)return null;
  if(z>=SITE.top)return SITE.rise*SITE.treads;
  if(z<=SITE.bottom)return 0;
  if(!inStair(x))return null;
  return SITE.rise*Math.min(SITE.treads,1+Math.floor((z-SITE.bottom)/stepRun));
}
function legal(x,z,y){
  for(const dx of [-radius,radius])for(const dz of [-radius,radius])if(surface(x+dx,z+dz)===null)return false;
  return !FURNITURE.some(o=>Math.abs(y-o.y)<.1&&Math.abs(x-o.x)<o.w/2+radius&&Math.abs(z-o.z)<o.d/2+radius);
}
function axis(state,dx,dz){
  const x=state.x+dx,z=state.z+dz,y=surface(x,z);
  if(y===null||Math.abs(state.y-y)>.35||!legal(x,z,y))return state;
  return {...state,x,z,y};
}
export function move(state,dx,dz){
  if(!Number.isFinite(dx)||!Number.isFinite(dz))return state;
  // Prevent oversized event/timer deltas from tunnelling through geometry.
  const distance=Math.hypot(dx,dz),scale=distance>.5?.5/distance:1;
  dx*=scale;dz*=scale;
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.065));
  for(let i=0;i<steps;i++)state=axis(axis(state,dx/steps,0),0,dz/steps);
  return state;
}
export const isAtNora=state=>state.y===0&&Math.hypot(state.x-NORA.x,state.z-NORA.z)<.28;
export function follow(state,index,dt){
  if(index>=GUIDE.length)return {state,index,finished:isAtNora(state)};
  const target=GUIDE[index],dx=target.x-state.x,dz=target.z-state.z,remaining=Math.hypot(dx,dz);
  if(remaining<.035)return {state,index:index+1,finished:index+1===GUIDE.length&&isAtNora(state)};
  const speed=1.75*Math.max(0,Math.min(.06,dt));
  const travel=Math.min(remaining,speed);
  const moved=move(state,dx*travel/remaining,dz*travel/remaining);
  const yaw=Math.atan2(dx,-dz);
  const delta=Math.atan2(Math.sin(yaw-state.yaw),Math.cos(yaw-state.yaw));
  return {state:{...moved,yaw:state.yaw+Math.max(-.12,Math.min(.12,delta)),pitch:-.23},index,finished:false,
    blocked:travel>0&&Math.hypot(moved.x-state.x,moved.z-state.z)<.001};
}
