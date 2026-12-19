// Opt-in first Office desk. No model, network, external tools or user records.
const PRESET = "isak.operations_review.v1";
const TITLE = "Isak operations review";
const STALE = 5 * 60 * 1000;
const ELIGIBLE = "agent_type='operations' AND source='manual' AND title=? AND input_json=?";
function bindings() { return [TITLE, JSON.stringify({ preset: PRESET })]; }
function changes(result) { return result?.meta?.changes === 1; }

export async function officeDeskApi(request, env, user, reply, context) {
  const response = (body, status = 200) => {
    const result = reply(request, env, body, status);
    result.headers.set("Cache-Control", "no-store");
    return result;
  };
  if (!user || user.role !== "admin" || user.is_super_admin !== 1) return response({ error: "forbidden" }, 403);
  try {
    if (request.method === "GET") {
      const row = await env.DB.prepare(`SELECT status,created_at,started_at,completed_at,output_json FROM owner_agent_tasks
        WHERE ${ELIGIBLE} ORDER BY created_at DESC,id DESC LIMIT 1`).bind(...bindings()).first();
      if (!row) return response({ task: null });
      let result = null;
      if (row.status === "completed") {
        // Keep output bounded even if the stored row contains unexpected fields.
        try {
          const saved = JSON.parse(row.output_json);
          const fields = ["open_booking_requests", "pending_administrator_reviews"];
          if (fields.every((field) => Number.isSafeInteger(saved[field]) && saved[field] >= 0)) {
            result = Object.fromEntries(fields.map((field) => [field, saved[field]]));
          }
        } catch { /* malformed is unavailable, not zero */ }
      }
      return response({ task: { preset: PRESET, status: row.status === "failed" ? "blocked" : row.status,
        queued_at: row.created_at, started_at: row.started_at, finished_at: row.completed_at, result } });
    }
    if (request.method !== "POST") return response({ error: "method_not_allowed" }, 405);
    // No arbitrary prompt, options or actions accepted.
    const body = await request.json().catch(() => null);
    if (!body || Object.keys(body).length !== 1 || body.preset !== PRESET) return response({ error: "invalid_preset" }, 400);
    const now = new Date().toISOString();
    const created = await env.DB.prepare(`INSERT INTO owner_agent_tasks(id,agent_type,source,title,status,approval_status,input_json,created_at)
      SELECT ?,'operations','manual',?,'queued','not_required',?,? WHERE NOT EXISTS (
        SELECT 1 FROM owner_agent_tasks WHERE ${ELIGIBLE} AND (status IN ('queued','running') OR created_at>=?)
      )`).bind(crypto.randomUUID(), ...bindings(), now, ...bindings(), new Date(Date.parse(now)-60_000).toISOString()).run();
    if (!changes(created)) return response({ error: "review_already_active_or_recent" }, 409);
    if (context?.waitUntil) context.waitUntil(runQueuedOfficeDesk(env).catch(() => {}));
    return response({ accepted: true, preset: PRESET }, 202);
  } catch {
    return response({ error: "desk_unavailable" }, 503);
  }
}

// Called in waitUntil for quick pickup and by the existing cron as a recovery path.
export async function runQueuedOfficeDesk(env, now = Date.now()) {
  const started = new Date(now).toISOString();
  await env.DB.prepare(`UPDATE owner_agent_tasks SET status='failed',error_message='review_interrupted',completed_at=?
    WHERE ${ELIGIBLE} AND status='running' AND started_at<?`).bind(started, ...bindings(), new Date(now-STALE).toISOString()).run();
  const queued = await env.DB.prepare(`SELECT id FROM owner_agent_tasks WHERE ${ELIGIBLE}
    AND status='queued' ORDER BY created_at,id LIMIT 1`).bind(...bindings()).first();
  if (!queued) return false;
  const claim = await env.DB.prepare(`UPDATE owner_agent_tasks SET status='running',started_at=? WHERE id=? AND ${ELIGIBLE} AND status='queued'`)
    .bind(started, queued.id, ...bindings()).run();
  if (!changes(claim)) return false;

  let output = null;
  try {
    const row = await env.DB.prepare(`SELECT
      (SELECT COUNT(*) FROM booking_requests WHERE status IN ('received','reviewing')) AS open_booking_requests,
      (SELECT COUNT(*) FROM provider_profiles WHERE status='pending') AS pending_administrator_reviews`).first();
    for (const key of ["open_booking_requests", "pending_administrator_reviews"]) {
      if (!Number.isSafeInteger(row?.[key]) || row[key] < 0) throw Error("unavailable");
    }
    output = JSON.stringify({ open_booking_requests: row.open_booking_requests, pending_administrator_reviews: row.pending_administrator_reviews });
  } catch { /* fail closed; never store underlying exception details */ }

  const finished = new Date(Math.max(now,Date.now())).toISOString();
  const saved = await env.DB.prepare(`UPDATE owner_agent_tasks SET status=?,output_json=?,error_message=?,completed_at=?
    WHERE id=? AND ${ELIGIBLE} AND status='running' AND started_at=?`)
    .bind(output ? "completed" : "failed", output, output ? null : "aggregate_unavailable", finished, queued.id, ...bindings(), started).run();
  return changes(saved);
}
