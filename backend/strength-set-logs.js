/* Strength logs are separate from workout completion and do not send notifications. */
const idRoute=/^\/api\/dashboard\/program-sessions\/([0-9a-fA-F-]{36})\/strength-log$/;
const numberText=(text)=>text.replace(/[٠-٩۰-۹]/g,c=>String(c.charCodeAt(0)-(c<'۰'?0x660:0x6f0)));
export function strengthPlan(details){
  if(typeof details!=='string'||details.length>1600)return [];
  const lines=details.split('\n'),header=/^\[MZ:(\{.*\})\]$/.exec(lines[1]||'');
  if(!header)return [];
  let end;try{end=JSON.parse(header[1]).exerciseLength}catch{return []}
  const content=lines.slice(2).join('\n');
  if(!Number.isSafeInteger(end)||end<1||end>content.length||(end<content.length&&content[end]!=='\n'))return [];
  const exercises=[];
  for(const [i,line] of content.slice(0,end).split('\n').entries()){
    const [name,prescription]=line.split(' — ');
    if(!name?.trim()||!prescription||name.length>160)continue;
    const fields=new Map(prescription.split(' · ').map(chunk=>{
      const delimiter=chunk.indexOf(': ');
      return delimiter<1?['','']:[chunk.slice(0,delimiter),chunk.slice(delimiter+2).trim()];
    }));
    const sets=numberText(fields.get('sets')||fields.get('مجموعات')||'');
    if(!/^\d{1,2}$/.test(sets)||Number(sets)<1||Number(sets)>12)continue;
    exercises.push({index:i,name:name.trim(),sets:Number(sets),
      reps:(fields.get('reps')||fields.get('تكرارات')||'').slice(0,32),
      weight:(fields.get('weight')||fields.get('الوزن')||'').slice(0,30)});
    if(exercises.length>=20)break;
  }
  return exercises;
}
function normalizeEntries(entries,plan){
  if(!Array.isArray(entries)||entries.length>240)return null;
  const counts=new Map(plan.map(p=>[p.index,p.sets])),used=new Set(),out=[];
  for(const e of entries){
    if(!e||!Number.isSafeInteger(e.exercise)||!counts.has(e.exercise)||
       !Number.isSafeInteger(e.set)||e.set<1||e.set>counts.get(e.exercise)||
       !Number.isSafeInteger(e.reps)||e.reps<0||e.reps>500||
       (e.kg!==null&&(typeof e.kg!=='number'||!Number.isFinite(e.kg)||e.kg<0||e.kg>1000||Math.abs(Math.round(e.kg*100)-e.kg*100)>1e-7)))return null;
    const k=e.exercise+':'+e.set;if(used.has(k))return null;used.add(k);
    out.push({exercise:e.exercise,set:e.set,reps:e.reps,kg:e.kg});
  }
  return out.sort((a,b)=>a.exercise-b.exercise||a.set-b.set);
}
const sessionQuery=`SELECT s.details,p.athlete_user_id,p.coach_user_id,p.target_connection_id FROM athlete_program_sessions_v2 s
  JOIN athlete_programs_v2 p ON p.id=s.program_id WHERE s.id=? AND s.sport_type='strength'
  AND p.athlete_user_id IS NOT NULL AND p.sent_at IS NOT NULL`;
export async function strengthSetLogApi(request,env,user,reply,readJson,isMemberAccount){
  const send=(body,status=200)=>reply(request,env,body,status);
  const match=idRoute.exec(new URL(request.url).pathname);
  if(!match||!['GET','PUT'].includes(request.method))return send({error:'not_found'},404);
  const id=match[1];
  const s=await env.DB.prepare(sessionQuery).bind(id).first();
  if(!s)return send({error:'strength_log_unavailable'},404);
  const athlete=s.athlete_user_id===user.id&&await isMemberAccount(env,user);
  const coach=request.method==='GET'&&user.role==='provider'&&s.coach_user_id===user.id&&Boolean(await env.DB.prepare(`
    SELECT 1 FROM coach_connections c JOIN provider_profiles cp ON cp.user_id=c.coach_user_id
    WHERE c.coach_user_id=? AND c.athlete_user_id=? AND c.status='accepted'
    AND COALESCE(c.workspace_status,'active')<>'closed'
    AND cp.status='approved' AND cp.provider_type IN ('coach','bodybuilding_coach')
    AND (? IS NULL OR c.id=?)`).bind(user.id,s.athlete_user_id,s.target_connection_id,s.target_connection_id).first());
  if(!athlete&&!coach)return send({error:'strength_log_unavailable'},404);
  const plan=strengthPlan(s.details);
  if(!plan.length)return send({error:'strength_log_unavailable'},404);
  if(request.method==='GET'){
    const row=await env.DB.prepare('SELECT entries_json,revision FROM athlete_strength_set_logs WHERE session_id=? AND athlete_user_id=?').bind(id,s.athlete_user_id).first();
    let entries=[];try{entries=row?normalizeEntries(JSON.parse(row.entries_json),plan)||[]:[]}catch{}
    return send({plan,entries,revision:row?.revision||0});
  }
  const body=await readJson(request),rev=body?.expected_revision,entries=normalizeEntries(body?.entries,plan);
  if(!entries||!Number.isSafeInteger(rev)||rev<0||rev>=1000000)return send({error:'invalid_strength_log'},400);
  const now=new Date().toISOString(),json=JSON.stringify(entries);
  const allowed=`EXISTS(SELECT 1 FROM athlete_program_sessions_v2 s JOIN athlete_programs_v2 p ON p.id=s.program_id
       WHERE s.id=? AND s.details=? AND s.sport_type='strength' AND p.athlete_user_id=? AND p.sent_at IS NOT NULL)`;
  const changed=rev===0
    ?await env.DB.prepare(`INSERT OR IGNORE INTO athlete_strength_set_logs
       (session_id,athlete_user_id,entries_json,revision,updated_at) SELECT ?,?,?,1,? WHERE ${allowed}`)
      .bind(id,user.id,json,now,id,s.details,user.id).run()
    :await env.DB.prepare(`UPDATE athlete_strength_set_logs SET entries_json=?,revision=revision+1,updated_at=?
       WHERE session_id=? AND athlete_user_id=? AND revision=? AND ${allowed}`)
      .bind(json,now,id,user.id,rev,id,s.details,user.id).run();
  return changed.meta?.changes?send({saved:true,entries,revision:rev+1}):send({error:'strength_log_conflict'},409);
}
