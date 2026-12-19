// Persistent owner-only Isak history, derived from committed lifecycle facts.
const WINDOW = 30 * 86400000;
const SOURCE = `WITH notices AS (
  SELECT 'isak-registration:' || u.id AS key, u.created_at AS happened_at,
    CASE WHEN o.subject IN ('MZ AI Brain: new Sports Coach registration','MZ AI Brain: new Bodybuilding Coach registration')
      OR EXISTS (SELECT 1 FROM provider_profiles p WHERE p.user_id=u.id
        AND p.provider_type IN ('coach','bodybuilding_coach') AND COALESCE(p.retains_athlete_workspace,0)=0)
      THEN 'coach_registration' ELSE 'registration' END AS kind,
    CASE o.status WHEN 'sent' THEN 'accepted' WHEN 'pending' THEN 'pending'
      WHEN 'failed' THEN 'failed' ELSE 'not_recorded' END AS email_status
  FROM users u LEFT JOIN ai_brain_outbox o ON o.event_key='registration:' || u.id AND o.kind='registration'
  WHERE u.role!='admin' AND u.created_at>=? AND u.created_at<=?
  UNION ALL
  SELECT 'isak-coach-application:' || p.id, p.submitted_at,'coach_application','not_recorded'
  FROM provider_profiles p JOIN users u ON u.id=p.user_id AND u.role!='admin'
  WHERE p.retains_athlete_workspace=1 AND p.submitted_at>=? AND p.submitted_at<=?
)`;

export async function ownerRegistrationNotices(request, env, user, reply, isSuperAdmin) {
  const send=(body,code=200)=>{
    const r=reply(request,env,body,code);r.headers.set("Cache-Control","no-store");return r;
  };
  if(!isSuperAdmin(user))return send({error:"forbidden"},403);
  if(!["GET","PATCH"].includes(request.method))return send({error:"method_not_allowed"},405);
  const now=new Date().toISOString(),since=new Date(Date.parse(now)-WINDOW).toISOString();
  try {
    if(request.method==="PATCH"){
      const body=await request.json().catch(()=>null),through=body?.through;
      if(typeof through!=="string"||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(through)||!Number.isFinite(Date.parse(through))||through>now||through<since)
        return send({error:"invalid_snapshot"},400);
      const claim=await env.DB.prepare(SOURCE+`
        INSERT OR IGNORE INTO management_notification_reads(user_id,category,entity_id,read_at)
        SELECT ?, 'ai', key, ? FROM notices`).bind(since,through,since,through,user.id,now).run();
      return send({marked:Number(claim.meta?.changes||0)});
    }
    const rows=(await env.DB.prepare(SOURCE+`
      SELECT n.kind,n.happened_at,n.email_status,(r.read_at IS NOT NULL) AS seen,
        SUM(CASE WHEN r.read_at IS NULL THEN 1 ELSE 0 END) OVER() AS unread
      FROM notices n LEFT JOIN management_notification_reads r
      ON r.user_id=? AND r.category='ai' AND r.entity_id=n.key
      ORDER BY n.happened_at DESC,n.key DESC LIMIT 20`)
      .bind(since,now,since,now,user.id).all()).results||[];
    return send({through:now,unread:Number(rows[0]?.unread||0),
      notices:rows.map(({kind,happened_at,email_status,seen})=>({kind,happened_at,email_status,seen:seen===1}))});
  } catch {return send({error:"owner_notices_unavailable"},503);}
}
