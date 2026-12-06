const ROOT = "/api/dashboard/program-schedules";
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;
const MAX_AHEAD_MS = 90 * 86_400_000;
const FIELDS = "id,program_id,athlete_user_id,channel,scheduled_for,status,reviewed_program_updated_at,created_at,cancelled_at";
const REQUEST_KEYS = new Set(["program_id","athlete_user_id","channel","scheduled_for","reviewed_program_updated_at","review_confirmed"]);
const START_ROLES = "status='approved' AND provider_type IN ('coach','bodybuilding_coach')";

function strictUtc(value) {
  if (typeof value !== "string" || !UTC.test(value)) return "";
  const when = new Date(value);
  if (!Number.isFinite(when.getTime())) return "";
  const canonical = when.toISOString();
  return canonical === (value.length === 20 ? value.replace("Z", ".000Z") : value) ? canonical : "";
}

function allowPreparation(env, emailDeliveryConfigured) {
  return env.PROGRAM_EMAIL_SCHEDULE_PREVIEW === "true" && emailDeliveryConfigured(env);
}

async function currentSchedule(db, coachId, programId) {
  return db.prepare(`SELECT ${FIELDS} FROM coach_program_schedules
    WHERE coach_user_id=? AND program_id=? AND status='prepared'`).bind(coachId, programId).first();
}

async function eligibleRecipient(db, coachId, athleteId) {
  return db.prepare(`SELECT u.email,pref.email_enabled
    FROM users u
    LEFT JOIN user_notification_preferences pref ON pref.user_id=u.id
    WHERE u.id=? AND u.role='provider' AND COALESCE(u.account_status,'active')='active'
      AND NOT EXISTS (SELECT 1 FROM provider_profiles WHERE user_id=u.id)
      AND EXISTS (SELECT 1 FROM coach_connections c WHERE c.coach_user_id=? AND c.athlete_user_id=u.id
        AND c.status='accepted' AND c.workspace_status='active')`).bind(athleteId, coachId).first();
}

// This is a schedule-preparation preview only. No cron, publish, outbox, or delivery path calls it.
export async function coachProgramScheduleApi(request, env, user, deps) {
  const { reply, readJson, emailDeliveryConfigured, emailValue, randomId } = deps;
  const path = new URL(request.url).pathname;
  const method = request.method;
  const db = env.DB;
  const send = (payload, status) => reply(request, env, payload, status);
  const preparationEnabled = allowPreparation(env, emailDeliveryConfigured);
  if (!user || user.role !== "provider" || !await db.prepare(`SELECT 1 FROM provider_profiles WHERE user_id=? AND ${START_ROLES}`).bind(user.id).first()) {
    return send({error:"approved_coach_required"},403);
  }
  if (method === "GET" && path === ROOT) {
    const result = await db.prepare(`SELECT ${FIELDS} FROM coach_program_schedules WHERE coach_user_id=?
      ORDER BY status='prepared' DESC, scheduled_for ASC, id ASC LIMIT 200`).bind(user.id).all();
    return send({email_dispatch_enabled:false, preparation_enabled:preparationEnabled, schedules:result.results||[]});
  }
  if (method === "DELETE" && path.startsWith(ROOT+"/")) {
    const id = path.slice(ROOT.length+1);
    if (!ID.test(id)) return send({error:"schedule_not_found"},404);
    const result = await db.prepare(`UPDATE coach_program_schedules SET status='cancelled',cancelled_at=?
      WHERE id=? AND coach_user_id=? AND status='prepared' RETURNING ${FIELDS}`)
      .bind(new Date(deps.now?.() ?? Date.now()).toISOString(),id,user.id).first();
    const schedule = result || await db.prepare(`SELECT ${FIELDS} FROM coach_program_schedules WHERE id=? AND coach_user_id=? AND status='cancelled'`)
      .bind(id,user.id).first();
    return schedule ? send({schedule}) : send({error:"schedule_not_found"},404);
  }
  if (method !== "POST" || path !== ROOT) return send({error:"schedule_route_not_found"},404);
  if (!preparationEnabled) return send({error:"schedule_preparation_disabled",email_dispatch_enabled:false},503);

  const body = await readJson(request);
  if (!body || typeof body!=="object" || Array.isArray(body) || Object.keys(body).some(key=>!REQUEST_KEYS.has(key)) ||
      typeof body.program_id!=="string" || !ID.test(body.program_id) ||
      typeof body.athlete_user_id!=="string" || !ID.test(body.athlete_user_id) || body.athlete_user_id===user.id ||
      body.channel!=="email" || body.review_confirmed!==true || !strictUtc(body.reviewed_program_updated_at)) {
    return send({error:"invalid_reviewed_email_schedule"},400);
  }
  const scheduledFor = strictUtc(body.scheduled_for);
  const now = deps.now?.() ?? Date.now();
  const due = Date.parse(scheduledFor);
  if (!scheduledFor || due<=now || due>now+MAX_AHEAD_MS) return send({error:"invalid_schedule_time"},400);

  const program = await db.prepare(`SELECT id,athlete_user_id,source,sent_at,
      COALESCE(updated_at,created_at) AS revision FROM athlete_programs_v2 WHERE id=? AND coach_user_id=?`)
    .bind(body.program_id,user.id).first();
  if (!program) return send({error:"program_not_found"},404);
  if (program.source!=="coach" || program.sent_at || (program.athlete_user_id && program.athlete_user_id!==body.athlete_user_id)) {
    return send({error:"program_not_eligible_for_schedule"},409);
  }
  if (strictUtc(program.revision)!==strictUtc(body.reviewed_program_updated_at)) {
    return send({error:"program_changed_review_again"},409);
  }
  const recipient = await eligibleRecipient(db,user.id,body.athlete_user_id);
  if (!recipient) return send({error:"athlete_not_active_or_connected"},403);
  const email = emailValue(recipient.email);
  if (!email || Number(recipient.email_enabled)!==1) return send({error:"athlete_email_not_enabled"},409);

  // Recheck the status and reviewed revision in the insert itself so a concurrent
  // program edit, coach suspension, recipient account change or disconnect wins.
  const schedule = await db.prepare(`INSERT INTO coach_program_schedules
      (id,program_id,coach_user_id,athlete_user_id,channel,scheduled_for,status,reviewed_program_updated_at,created_at)
    SELECT ?,p.id,p.coach_user_id,u.id,'email',?,'prepared',COALESCE(p.updated_at,p.created_at),?
    FROM athlete_programs_v2 p JOIN users u ON u.id=?
    JOIN user_notification_preferences pref ON pref.user_id=u.id AND pref.email_enabled=1
    WHERE p.id=? AND p.coach_user_id=? AND p.source='coach' AND p.sent_at IS NULL
      AND (p.athlete_user_id IS NULL OR p.athlete_user_id=u.id) AND COALESCE(p.updated_at,p.created_at)=?
      AND u.role='provider' AND COALESCE(u.account_status,'active')='active' AND LOWER(u.email)=?
      AND NOT EXISTS (SELECT 1 FROM provider_profiles WHERE user_id=u.id)
      AND EXISTS (SELECT 1 FROM athlete_program_sessions_v2 WHERE program_id=p.id)
      AND EXISTS (SELECT 1 FROM users me WHERE me.id=p.coach_user_id AND me.role='provider' AND COALESCE(me.account_status,'active')='active')
      AND EXISTS (SELECT 1 FROM provider_profiles WHERE user_id=p.coach_user_id AND ${START_ROLES})
      AND EXISTS (SELECT 1 FROM coach_connections c WHERE c.coach_user_id=p.coach_user_id AND c.athlete_user_id=u.id
        AND c.status='accepted' AND c.workspace_status='active')
    ON CONFLICT DO NOTHING RETURNING ${FIELDS}`)
    .bind(randomId(),scheduledFor,new Date(now).toISOString(),body.athlete_user_id,body.program_id,user.id,program.revision,email.toLowerCase()).first();
  if (schedule) return send({schedule},201);
  const existing = await currentSchedule(db,user.id,body.program_id);
  if (existing && existing.athlete_user_id===body.athlete_user_id && existing.scheduled_for===scheduledFor &&
      existing.reviewed_program_updated_at===program.revision) return send({schedule:existing});
  return send({error:existing?"program_already_scheduled":"program_or_recipient_changed_review_again"},409);
}
