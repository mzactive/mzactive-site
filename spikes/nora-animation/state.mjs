// One-way projection of the allowlisted #243 GET response; never calls the task API.
const PRESET = "isak.operations_review.v1";
export const IDLE = "Human Armature|Idle";
export const WORK = "Human Armature|Working";
const instant = v => typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v) && Number.isFinite(Date.parse(v)) ? Date.parse(v) : NaN;

export function pose(payload) {
  if(payload && Object.hasOwn(payload,"task") && payload.task===null)return {mode:"idle",clip:IDLE};
  const t=payload?.task;
  if(t?.preset!==PRESET)return {mode:"unavailable",clip:null};
  const q=instant(t.queued_at),s=instant(t.started_at),f=instant(t.finished_at);
  if(!Number.isFinite(q))return {mode:"unavailable",clip:null};
  if(t.status==="queued" && t.started_at===null && t.finished_at===null)return {mode:"queued",clip:IDLE};
  if(t.status==="running" && q<=s && t.finished_at===null)return {mode:"working",clip:WORK};
  if(t.status==="completed" && q<=s && s<=f)return {mode:"done",clip:IDLE};
  if(t.status==="blocked" && q<=s && s<=f)return {mode:"blocked",clip:IDLE};
  return {mode:"unavailable",clip:null};
}

export function apply(viewer, payload, reducedMotion=false){
  const next=pose(payload);
  if(!next.clip || reducedMotion || !viewer.availableAnimations?.includes(next.clip)){
    viewer.pause();return next.mode;
  }
  if(viewer.animationName!==next.clip)viewer.animationName=next.clip;
  viewer.play();
  return next.mode;
}
