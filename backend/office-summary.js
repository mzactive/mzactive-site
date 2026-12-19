const reportStatuses = new Set(["pending", "sent", "failed", "disabled"]);
const analysisStatuses = new Set(["pending", "running", "completed", "failed"]);
const analysisDesks = new Set(["operations", "monitoring", "analytics", "marketing", "growth", "community", "support"]);
const amount = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
const state = (value, allowed) => allowed.has(value) ? value : null;
const isoTime = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value) && Number.isFinite(Date.parse(value)) ? value : null;
const date = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) ? value : null;

// Isolate failures by source. Never initialize missing settings, read stored
// payloads or account records, or take any action on existing queues.
async function readOnly(read) {
  try { return await read(); }
  catch { return null; }
}

export async function officeSummary(env, emailConfigured, now = Date.now()) {
  const since = new Date(now - 30 * 86400000).toISOString();
  const [sales, operations, product, analysis, report] = await Promise.all([
    readOnly(async () => {
      const data = await env.DB.prepare("SELECT COUNT(CASE WHEN status IN ('received','reviewing') THEN 1 END) AS open_requests, COUNT(CASE WHEN created_at>=? THEN 1 END) AS requests_30d FROM booking_requests").bind(since).first();
      return data ? {open_requests: amount(data.open_requests), requests_30d: amount(data.requests_30d)} : null;
    }),
    readOnly(async () => {
      const data = await env.DB.prepare("SELECT (SELECT COUNT(*) FROM provider_profiles WHERE status='pending' AND COALESCE(submission_state,'submitted')<>'draft') AS submitted_profiles_pending, (SELECT COUNT(*) FROM ai_brain_outbox WHERE status='pending') AS admin_emails_pending, (SELECT COUNT(*) FROM ai_brain_outbox WHERE status='failed') AS admin_emails_failed").first();
      return data ? {
        submitted_profiles_pending: amount(data.submitted_profiles_pending),
        admin_emails_pending: amount(data.admin_emails_pending),
        admin_emails_failed: amount(data.admin_emails_failed),
      } : null;
    }),
    readOnly(async () => {
      const data = await env.DB.prepare("SELECT COUNT(CASE WHEN event_name='assessment_started' THEN 1 END) AS starts_30d, COUNT(CASE WHEN event_name='assessment_completed' THEN 1 END) AS completed_30d FROM run_iq_events WHERE created_at>=? AND event_name IN ('assessment_started','assessment_completed')").bind(since).first();
      return data ? {starts_30d: amount(data.starts_30d), completed_30d: amount(data.completed_30d)} : null;
    }),
    readOnly(async () => {
      const data = await env.DB.prepare(`SELECT last.agent_type,last.status,last.created_at,
        (SELECT COUNT(*) FROM owner_agent_tasks WHERE status='completed' AND approval_status='pending') AS waiting_approval
        FROM (SELECT 1) seed
        LEFT JOIN (SELECT agent_type,status,created_at FROM owner_agent_tasks
          WHERE source='scheduled' ORDER BY created_at DESC LIMIT 1) last ON 1=1`).first();
      return data ? {
        latest: data.created_at ? {desk: state(data.agent_type,analysisDesks), status: state(data.status,analysisStatuses), at: isoTime(data.created_at)} : null,
        waiting_approval: amount(data.waiting_approval),
      } : null;
    }),
    readOnly(async () => {
      const data = await env.DB.prepare("SELECT report_date,created_at,email_status FROM ai_brain_reports ORDER BY created_at DESC LIMIT 1").first();
      return {latest: data ? {date: date(data.report_date), at: isoTime(data.created_at), email_status: state(data.email_status,reportStatuses)} : null};
    }),
  ]);
  return {
    generated_at: new Date(now).toISOString(), window_start: since,
    isak: {analysis, report, email_configured: emailConfigured === true},
    sales, operations, product,
  };
}
