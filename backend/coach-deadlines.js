/* Private planning dates, scoped to the coach and a current athlete connection. */
const base = '/api/dashboard/coach-deadlines';
const idPattern = '[0-9a-fA-F-]{36}';
const route = new RegExp('^'+base+'/('+idPattern+')/(\\d{4}-\\d{2}-\\d{2})$');
function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value+'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value;
}
const currentConnection = "c.status='accepted' AND COALESCE(c.workspace_status,'active')<>'closed'";
export async function coachDeadlinesApi(request,env,user,reply,readJson){
  const send=(body,status=200)=>reply(request,env,body,status);
  const coach=user.role==='provider'&&await env.DB.prepare(
    "SELECT id FROM provider_profiles WHERE user_id=? AND status='approved' AND provider_type IN ('coach','bodybuilding_coach')"
  ).bind(user.id).first();
  if(!coach)return send({error:'approved_coach_required'},403);
  const path=new URL(request.url).pathname;
  if(path===base&&request.method==='GET'){
    const rows=await env.DB.prepare(
      `SELECT d.connection_id,d.week_start,d.due_date,d.revision FROM coach_week_deadlines d
      JOIN coach_connections c ON c.id=d.connection_id AND c.coach_user_id=d.coach_user_id
      WHERE d.coach_user_id=? AND ${currentConnection} ORDER BY d.week_start DESC,d.connection_id`
    ).bind(user.id).all();
    return send({deadlines_version:1,deadlines:rows.results||[]});
  }
  const match=route.exec(path);
  if(!match||request.method!=='PUT')return send({error:'not_found'},404);
  const [,connection,week]=match;
  const body=await readJson(request),due=body?.due_date,revision=body?.expected_revision;
  if(!validDate(week)||new Date(week+'T00:00:00Z').getUTCDay()!==1||
     (due!==null&&!validDate(due))||!Number.isSafeInteger(revision)||revision<0||revision>=1000000)
    return send({error:'invalid_deadline'},400);
  const allowed=await env.DB.prepare(`SELECT c.id FROM coach_connections c WHERE c.id=? AND c.coach_user_id=? AND ${currentConnection}`)
    .bind(connection,user.id).first();
  if(!allowed)return send({error:'athlete_not_connected'},403);
  // A revisioned tombstone prevents a stale device from resurrecting a removed deadline.
  const now=new Date().toISOString();
  const changed=revision===0
    ? await env.DB.prepare(`INSERT OR IGNORE INTO coach_week_deadlines
        (coach_user_id,connection_id,week_start,due_date,revision,updated_at)
        SELECT c.coach_user_id,c.id,?,?,1,? FROM coach_connections c
        WHERE c.id=? AND c.coach_user_id=? AND ${currentConnection}`).bind(week,due,now,connection,user.id).run()
    : await env.DB.prepare(`UPDATE coach_week_deadlines SET due_date=?,revision=revision+1,updated_at=?
        WHERE coach_user_id=? AND connection_id=? AND week_start=? AND revision=?
        AND EXISTS(SELECT 1 FROM coach_connections c WHERE c.id=coach_week_deadlines.connection_id
          AND c.coach_user_id=coach_week_deadlines.coach_user_id AND ${currentConnection})`)
      .bind(due,now,user.id,connection,week,revision).run();
  if(!changed.meta?.changes)return send({error:'deadline_conflict'},409);
  return send({connection_id:connection,week_start:week,due_date:due,revision:revision+1});
}
