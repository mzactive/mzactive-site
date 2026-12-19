// Presentation only. No jobs, effects, sends, APIs, or business permissions.
export const ZONE='Asia/Qatar';
export const DOHA_SHIFT=Object.freeze({opens:6*60, closes:20*60});
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:ZONE,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
export function presence(at=new Date(),shift=DOHA_SHIFT) {
  const {opens,closes}=shift;
  if(!Number.isInteger(opens)||!Number.isInteger(closes)||opens<0||closes>1440||opens>=closes) throw new RangeError('Use a valid same-day visual shift');
  const parts=Object.fromEntries(clock.formatToParts(at).map(({type,value})=>[type,value]));
  const minute=60*Number(parts.hour)+Number(parts.minute);
  return Object.freeze({minute,showStaff:minute>=opens&&minute<closes});
}
