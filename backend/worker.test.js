import test from "node:test";
import assert from "node:assert/strict";
import worker, { cleanList, clampInt, clampNullableInt, cleanProfilePhotoUrl, emailValue, hashPassword, normalizeWhatsApp, cleanSocialLinks, profilePhotoType, readJson, verifyPassword } from "./worker.js";

test("normalizes valid email and rejects malformed or unbounded values", () => {
  assert.equal(emailValue("  Runner@Example.com "), "runner@example.com");
  assert.equal(emailValue("not-an-email"), "");
  assert.equal(emailValue("x".repeat(300) + "@example.com"), "");
});

test("accepts Qatar local and international WhatsApp numbers", () => {
  assert.equal(normalizeWhatsApp("+974 0000 0000"), "97400000000");
  assert.equal(normalizeWhatsApp("00000000"), "97400000000");
  assert.equal(normalizeWhatsApp("+1 (202) 555-0101"), "12025550101");
  assert.equal(normalizeWhatsApp("123"), null);
  assert.equal(normalizeWhatsApp(""), "");
});

test("accepts only safe HTTPS social profile links and caps the list", () => {
  assert.deepEqual(cleanSocialLinks(["https://instagram.com/runner", "https://strava.com/athletes/1"]), ["https://instagram.com/runner", "https://strava.com/athletes/1"]);
  assert.deepEqual(cleanSocialLinks(""), []);
  assert.equal(cleanSocialLinks(["javascript:alert(1)"]), null);
  assert.equal(cleanSocialLinks(["http://example.com"]), null);
  assert.equal(cleanSocialLinks(["https://example.com", "https://two.example", "https://three.example", "https://four.example", "https://five.example", "https://six.example"]), null);
});

test("accepts a public HTTPS profile photo link but rejects unsafe links", () => {
  assert.equal(cleanProfilePhotoUrl("https://images.example.com/coach.jpg"), "https://images.example.com/coach.jpg");
  assert.equal(cleanProfilePhotoUrl(""), "");
  assert.equal(cleanProfilePhotoUrl("http://images.example.com/coach.jpg"), null);
  assert.equal(cleanProfilePhotoUrl("javascript:alert(1)"), null);
});

test("recognizes only supported profile photo formats", () => {
  assert.equal(profilePhotoType(Uint8Array.from([0xff, 0xd8, 0xff, 0x00]).buffer), "image/jpeg");
  assert.equal(profilePhotoType(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).buffer), "image/png");
  assert.equal(profilePhotoType(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]).buffer), "image/webp");
  assert.equal(profilePhotoType(Uint8Array.from([1, 2, 3]).buffer), "");
});

test("bounds profile list and numeric fields", () => {
  assert.deepEqual(cleanList([" Running ", "<script>", "other"], 2, 20), ["Running", "<script>"]);
  assert.equal(clampInt(100, 0, 60), 60);
  assert.equal(clampInt("4", 0, 60), 0);
  assert.equal(clampNullableInt(150000, 0, 100000), 100000);
  assert.equal(clampNullableInt(null, 0, 100000), null);
});

test("password hashes use a random salt and verify only the matching secret", async () => {
  const first = await hashPassword("a sufficiently long password");
  const second = await hashPassword("a sufficiently long password");
  assert.notEqual(first, second);
  assert.match(first, /^pbkdf2-sha256\$100000\$/);
  assert.equal(await verifyPassword("a sufficiently long password", first), true);
  assert.equal(await verifyPassword("incorrect password", first), false);
});

test("body parser rejects invalid and oversized JSON", async () => {
  assert.deepEqual(await readJson(new Request("https://api.example.test", { method: "POST", body: "{\"ok\":true}" })), { ok: true });
  assert.equal(await readJson(new Request("https://api.example.test", { method: "POST", body: "not json" })), null);
  assert.equal(await readJson(new Request("https://api.example.test", { method: "POST", body: "x".repeat(17_000) })), null);
});

test("intake remains closed by default and rejects unapproved browser origins", async () => {
  const noDatabase = { DB: { prepare() { throw new Error("Disabled intake must not touch D1"); } } };
  const closed = await worker.fetch(new Request("https://api.example.test/api/auth/register", { method: "POST", body: "{}" }), noDatabase);
  assert.equal(closed.status, 503);
  assert.equal((await closed.json()).error, "intake_paused");
  const blocked = await worker.fetch(new Request("https://api.example.test/health", { headers: { Origin: "https://evil.example" } }), noDatabase);
  assert.equal(blocked.status, 403);
});

test("health reports closed intake without accessing storage", async () => {
  const noDatabase = { DB: { prepare() { throw new Error("Health check must not touch D1"); } } };
  const response = await worker.fetch(new Request("https://api.example.test/health"), noDatabase);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, intake_enabled: false });
});

test("Admin queue rejects a caller without an authenticated session", async () => {
  const noDatabase = { DB: { prepare() { throw new Error("Unauthenticated Admin calls must not query D1"); } } };
  const response = await worker.fetch(new Request("https://api.example.test/api/admin/applications"), noDatabase);
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "unauthorized" });
});

test("pending profile photos are served only through the authenticated Admin route", async () => {
  const photoBytes = Uint8Array.from([0xff, 0xd8, 0xff, 0x00]);
  const makeEnv = (role) => ({ DB: { prepare(sql) { return { bind() { return this; }, async first() {
    if (sql.includes("JOIN users")) return { id: "admin-id", email: "admin@example.com", role, is_super_admin: role === "admin" ? 1 : 0 };
    if (sql.includes("profile_photo_bytes")) return { profile_photo_bytes: photoBytes, profile_photo_content_type: "image/jpeg" };
    return null;
  } }; } } });
  const url = "https://api.example.test/api/admin/providers/12345678-1234-1234-1234-123456789012/photo";
  const request = () => new Request(url, { headers: { Authorization: `Bearer ${"a".repeat(40)}` } });

  const allowed = await worker.fetch(request(), makeEnv("admin"));
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get("content-type"), "image/jpeg");
  assert.equal(allowed.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(new Uint8Array(await allowed.arrayBuffer()), photoBytes);

  const denied = await worker.fetch(request(), makeEnv("provider"));
  assert.equal(denied.status, 403);
  assert.deepEqual(await denied.json(), { error: "forbidden" });
});

test("Admin can add a photo to an approved profile without changing its approval", async () => {
  const token = "a".repeat(40), id = "12345678-1234-1234-1234-123456789012";
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
  const tokenHash = btoa(String.fromCharCode(...digest)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  let updateSql = "", updateParams = [];
  const env = { DB: { prepare(sql) { let params = []; return {
    bind(...values) { params = values; return this; },
    async first() {
      if (sql.includes("SELECT u.id")) return params[0] === tokenHash ? { id: "admin-id", email: "admin@example.com", role: "admin", is_super_admin: 1 } : null;
      if (sql.includes("SELECT id,status FROM provider_profiles")) return { id, status: "approved" };
      return null;
    },
    async run() { updateSql = sql; updateParams = params; return { meta: { changes: 1 } }; },
  }; } } };
  const photo = Uint8Array.from([0xff, 0xd8, 0xff, 0x00]);
  const response = await worker.fetch(new Request(`https://api.example.test/api/admin/providers/${id}/photo`, {
    method: "PUT", headers: { Authorization: `Bearer ${token}`, "content-type": "image/jpeg" }, body: photo,
  }), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { photo_uploaded: true, status: "approved", updated_at: updateParams[3] });
  assert.match(updateSql, /SET profile_photo_bytes=/);
  assert.doesNotMatch(updateSql, /status=/);
  assert.deepEqual(new Uint8Array(updateParams[0]), photo);
});

test("member registration uses the existing account role without creating a public provider profile", async () => {
  const statements = [], batches = [];
  const env = { DATA_COLLECTION_ENABLED: "true", DB: {
    prepare(sql) { let params = []; return { sql, bind(...values) { params = values; this.params = params; return this; }, async first() { return sql.includes("RETURNING request_count") ? { request_count: 1 } : null; }, async run() { statements.push({ sql, params }); return { meta: { changes: 1 } }; } }; },
    async batch(items) { batches.push(items.map((item) => item.sql)); return items.map(() => ({ success: true })); },
  } };
  const response = await worker.fetch(new Request("https://api.example.test/api/auth/register", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ account_type: "member", display_name: "Runner", email: "runner@example.com", password: "a sufficiently long password", consent: true }),
  }), env);
  assert.equal(response.status, 201);
  assert.equal((await response.json()).user.role, "member");
  assert.equal(batches.length, 1);
  assert.equal(batches[0].length, 1);
  assert.match(batches[0][0], /INSERT INTO users/);
  assert.ok(statements.some((item) => item.sql.includes("INSERT INTO sessions")));
});

test("member accounts can join a coach team with its join code", async () => {
  const token = "m".repeat(40), code = "ABCD2345";
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
  const tokenHash = btoa(String.fromCharCode(...digest)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  let joined = null;
  const env = { DB: { prepare(sql) { let params = []; return {
    bind(...values) { params = values; return this; },
    async first() {
      if (sql.includes("SELECT u.id")) return params[0] === tokenHash ? { id: "member-id", email: "runner@example.com", role: "provider" } : null;
      if (sql.includes("SELECT id FROM provider_profiles")) return null;
      if (sql.includes("WHERE join_code=?")) return params[0] === code ? { id: "team-id", name: "Morning Runners" } : null;
      return null;
    },
    async run() { if (sql.includes("INSERT INTO training_team_members")) joined = params; return { meta: { changes: 1 } }; },
  }; } } };
  const response = await worker.fetch(new Request("https://api.example.test/api/dashboard/teams/join", {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ join_code: "abcd-2345", display_name: "Runner" }),
  }), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { team_id: "team-id", team_name: "Morning Runners" });
  assert.equal(joined[2], "Runner");
});

test("member dashboard reports the member role despite the legacy provider database role", async () => {
  const token = "m".repeat(40);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
  const tokenHash = btoa(String.fromCharCode(...digest)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  const env = { DB: { prepare(sql) { let params = []; return {
    bind(...values) { params = values; return this; },
    async first() {
      if (sql.includes("SELECT u.id")) return params[0] === tokenHash ? { id: "member-id", email: "runner@example.com", role: "provider" } : null;
      if (sql.includes("SELECT id FROM provider_profiles")) return null;
      return null;
    },
    async all() { return { results: [] }; },
  }; } } };
  const response = await worker.fetch(new Request("https://api.example.test/api/dashboard", {
    headers: { authorization: `Bearer ${token}` },
  }), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { role: "member", teams: [], programs: [], connectedCoaches: [] });
});

test("approved coaches can create teams with an eight-character share code", async () => {
  const token = "c".repeat(40);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
  const tokenHash = btoa(String.fromCharCode(...digest)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  let created = null;
  const env = { DB: { prepare(sql) { let params = []; return {
    bind(...values) { params = values; return this; },
    async first() {
      if (sql.includes("SELECT u.id")) return params[0] === tokenHash ? { id: "coach-id", email: "coach@example.com", role: "provider" } : null;
      if (sql.includes("FROM provider_profiles WHERE user_id=? AND status='approved'")) return { id: "profile-id" };
      if (sql.includes("RETURNING request_count")) return { request_count: 1 };
      return null;
    },
    async run() { if (sql.includes("INSERT INTO training_teams")) created = params; return { meta: { changes: 1 } }; },
  }; } } };
  const response = await worker.fetch(new Request("https://api.example.test/api/dashboard/teams", {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ name: "Morning runners" }),
  }), env);
  assert.equal(response.status, 201);
  const result = await response.json();
  assert.equal(result.name, "Morning runners");
  assert.match(result.join_code, /^[2-9A-HJ-NP-Z]{8}$/);
  assert.equal(created[2], "Morning runners");
  assert.equal(created[3], result.join_code);
});

test("provider photo upload is visible to Admin while remaining private before approval", async () => {
  const providerToken = "p".repeat(40), adminToken = "a".repeat(40);
  const tokenHash = async (token) => {
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
    return btoa(String.fromCharCode(...digest)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  };
  const sessions = new Map([[await tokenHash(providerToken), { id: "provider-id", email: "provider@example.com", role: "provider" }], [await tokenHash(adminToken), { id: "admin-id", email: "admin@example.com", role: "admin", is_super_admin: 1 }]]);
  let storedPhoto = null;
  const env = { DATA_COLLECTION_ENABLED: "true", DB: { prepare(sql) { let params = []; return {
    bind(...values) { params = values; return this; },
    async first() {
      if (sql.includes("SELECT u.id")) return sessions.get(params[0]) || null;
      if (sql.includes("status='approved'")) return null;
      if (sql.includes("SELECT status,review_note,provider_type,updated_at")) return { status: "pending", provider_type: "coach" };
      if (sql.includes("profile_photo_bytes")) return storedPhoto;
      return null;
    },
    async run() {
      if (sql.startsWith("UPDATE provider_profiles SET profile_photo_bytes=")) storedPhoto = { profile_photo_bytes: params[0], profile_photo_content_type: params[1] };
      return { meta: { changes: 1 } };
    },
  }; } } };
  const id = "12345678-1234-1234-1234-123456789012";
  const photo = Uint8Array.from([0xff, 0xd8, 0xff, 0x00]);
  const uploaded = await worker.fetch(new Request("https://api.example.test/api/me/profile/photo", {
    method: "PUT", headers: { Authorization: `Bearer ${providerToken}`, "content-type": "image/jpeg" }, body: photo,
  }), env);
  assert.equal(uploaded.status, 200);
  assert.equal((await uploaded.json()).photo_uploaded, true);

  const adminView = await worker.fetch(new Request(`https://api.example.test/api/admin/providers/${id}/photo`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  }), env);
  assert.equal(adminView.status, 200);
  assert.deepEqual(new Uint8Array(await adminView.arrayBuffer()), photo);

  const publicView = await worker.fetch(new Request(`https://api.example.test/api/providers/${id}/photo`), env);
  assert.equal(publicView.status, 404);
});

test("profile edits accept optional details and normalize Qatar WhatsApp numbers", async () => {
  const token = "p".repeat(40);
  let saved = null;
  const env = { DATA_COLLECTION_ENABLED: "true", DB: { prepare(sql) { let params = []; return {
    bind(...values) { params = values; return this; },
    async first() {
      if (sql.includes("SELECT u.id")) return { id: "provider-id", email: "provider@example.com", role: "provider" };
      if (sql.includes("FROM provider_profiles WHERE user_id=?")) return { status: "pending", review_note: null, program_durations_json: "[1,3]" };
      return null;
    },
    async run() { if (sql.includes("SET provider_type=?")) saved = params; return { meta: { changes: 1 } }; },
  }; } } };
  const response = await worker.fetch(new Request("https://api.example.test/api/me/profile", {
    method: "PUT", headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ provider_type: "coach", display_name: "", city: "", bio: "", program_durations: [1], whatsapp_number: "00000000", whatsapp_public: true, social_links: ["javascript:alert(1)"] }),
  }), env);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).warnings, ["social_links_skipped"]);
  assert.equal(saved[1], ""); // preserve the existing display name
  assert.equal(saved[12], "97400000000");
  assert.equal(saved[13], 1);
  assert.equal(saved[14], "[]"); // unsafe links are skipped, not rendered
});

test("AI chat is bounded, uses the assistant binding, and does not persist chat text", async () => {
  const queries = [];
  let inputSeen;
  const env = {
    DB: { prepare(sql) { queries.push(sql); return { bind() { return this; }, async first() { return { request_count: 1 }; }, async run() { return { meta: { changes: 0 } }; } }; } },
    AI: { async run(model, input) { inputSeen = { model, input }; return { response: "Use the coach directory to find a profile." }; } },
  };
  const response = await worker.fetch(new Request("https://api.example.test/api/assistant/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "How do I find a coach?", history: [{ role: "user", content: "Hello" }] }),
  }), env);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { answer: "Use the coach directory to find a profile." });
  assert.equal(inputSeen.model, "@cf/meta/llama-3.1-8b-instruct-fast");
  assert.equal(inputSeen.input.max_tokens, 180);
  assert.equal(inputSeen.input.messages.at(-1).content, "How do I find a coach?");
  assert.ok(queries.some((sql) => sql.includes("ai_chat_usage")));
  assert.ok(queries.every((sql) => !sql.includes("Hello") && !sql.includes("How do I find a coach?")));
});

function momoDirectoryEnv({ ai } = {}) {
  const approvedRow = {
    id: "11111111-2222-4333-8444-555555555555",
    display_name: "Approved Test Runner",
    city: "Doha",
    country: "Qatar",
    provider_type: "coach",
    specialties_json: JSON.stringify(["Fitness and running"]),
    services_json: JSON.stringify([]),
    public_fields_json: JSON.stringify(["city","specialties","services","languages"]),
  };
  return {
    DB: {
      prepare(sql) {
        if (sql.includes("FROM provider_profiles")) return {
          bind() { return this; },
          async all() { return { results: [approvedRow] }; },
        };
        return {
          bind() { return this; },
          async first() { return { request_count: 1 }; },
          async run() { return { meta: { changes: 0 } }; },
        };
      },
    },
    ...(ai ? { AI: ai } : {}),
  };
}

test("Momo falls back to the approved coach directory when no AI binding exists", async () => {
  const response = await worker.fetch(new Request("https://api.example.test/api/assistant/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "Find me an approved running coach in Doha", history: [] }),
  }), momoDirectoryEnv());
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.source, "directory");
  assert.equal(data.providers.length, 1);
  assert.equal(data.providers[0].display_name, "Approved Test Runner");
  assert.equal(data.providers[0].profile_url, "https://mzactive.com/coach.html?id=11111111-2222-4333-8444-555555555555");
  assert.match(data.answer, /Approved Test Runner/);
  assert.match(data.answer, /https:\/\/mzactive\.com\/coach\.html\?id=/);
  assert.doesNotMatch(data.answer, /unavailable/i);
});

test("Momo uses the same real-profile fallback when the AI provider throws", async () => {
  const response = await worker.fetch(new Request("https://api.example.test/api/assistant/chat", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "أريد مدرب جري في الدوحة", history: [] }),
  }), momoDirectoryEnv({ AI: { async run() { throw new Error("provider_down"); } } }));
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.source, "directory");
  assert.equal(data.providers[0].display_name, "Approved Test Runner");
  assert.match(data.answer, /ملفات معتمدة/);
});

test("Owner AI Brain requires an Admin session and uses a bounded specialist prompt", async () => {
  const token = "a".repeat(40);
  let inputSeen;
  const env = {
    DB: { async batch(items){return Promise.all(items.map(s=>s.run()))}, prepare(sql) { return { bind() { return this; }, async first() {
      if (sql.includes("SELECT u.id")) return { id: "admin-id", email: "admin@example.com", role: "admin", is_super_admin: 1 };
      if (sql.includes("ai_chat_usage")) return { request_count: 1 };
      if (sql.includes("rate_limit_buckets")) return { request_count: 1 };
      return null;
    }, async run() { return { meta: { changes: 1 } }; } }; } },
    AI: { async run(model, input) { inputSeen = { model, input }; return { response: "1. Review pending requests\n2. Confirm owner priorities" }; } },
  };
  const response = await worker.fetch(new Request("https://api.example.test/api/admin/assistant", {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ task: "operations", prompt: "Review today's unresolved queue." }),
  }), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).answer,"1. Review pending requests\n2. Confirm owner priorities");
  assert.equal(inputSeen.model, "@cf/meta/llama-3.1-8b-instruct-fast");
  assert.equal(inputSeen.input.max_tokens, 500);
  assert.match(inputSeen.input.messages[0].content, /private MZ Active Owner AI Brain/);
});

test("Owner agents expose live business snapshots and approval-controlled task history", async () => {
  const token = "o".repeat(40);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
  const tokenHash = btoa(String.fromCharCode(...digest)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
  const env = { DB: { async batch(items){return Promise.all(items.map(s=>s.run()))}, prepare(sql) { let params = []; return {
    bind(...values) { params = values; return this; },
    async first() {
      if (sql.includes("SELECT u.id")) return params[0] === tokenHash ? { id: "admin-id", email: "owner@example.com", role: "admin", is_super_admin: 1 } : null;
      if (sql.includes("COUNT(*) AS count")) return { count: sql.includes("provider_profiles") ? 3 : 2 };
      if (sql.includes("FROM owner_agent_tasks WHERE id=?")) return { id: params[0], status: "completed", approval_status: "pending", output_json: JSON.stringify({answer:"Draft"}) };
      return null;
    },
    async all() {
      if (sql.includes("FROM owner_agent_tasks")) return { results: [{ id: "12345678-1234-1234-1234-123456789012", agent_type: "operations", source: "manual", title: "Operations queue review", status: "completed", approval_status: "pending", output_json: JSON.stringify({ answer: "Review the queue" }), created_at: "2026-11-18T00:00:00.000Z" }] };
      if (sql.includes("FROM owner_agent_activity")) return { results: [{ id: "activity-id", agent_type: "operations", action: "run_completed", status: "completed", created_at: "2026-11-18T00:00:01.000Z" }] };
      return { results: [] };
    },
    async run() { return { meta: { changes: 1 } }; },
  }; } } };
  const overview = await worker.fetch(new Request("https://api.example.test/api/admin/agents", {
    headers: { Authorization: `Bearer ${token}` },
  }), env);
  assert.equal(overview.status, 200);
  const data = await overview.json();
  assert.equal(data.status, "not_configured");
  assert.equal(data.snapshot.pending_provider_profiles, 3);
  assert.equal(data.tasks[0].approval_status, "pending");

  const decision = await worker.fetch(new Request("https://api.example.test/api/admin/agents/12345678-1234-1234-1234-123456789012", {
    method: "PATCH", headers: { Authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ decision: "approved" }),
  }), env);
  assert.equal(decision.status, 200);
  assert.deepEqual(await decision.json(), { updated: true, decision: "approved", task_id: "12345678-1234-1234-1234-123456789012" });
});

test("Coach registration creates a pending public profile and login starts a session", async () => {
  const statements = [], batches = [];
  const env = { DATA_COLLECTION_ENABLED: "true", DB: {
    prepare(sql) { let params = []; return { sql, bind(...values) { params = values; return this; },
      async first() {
        if (sql.includes("FROM users WHERE email=?")) return null;
        if (sql.includes("FROM users u")) return null;
        if (sql.includes("RETURNING request_count")) return { request_count: 1 };
        return null;
      },
      async run() { statements.push(sql); return { meta: { changes: 1 } }; },
    }; },
    async batch(items) { batches.push(items); return items.map(() => ({ success: true })); },
  } };
  const register = await worker.fetch(new Request("https://api.example.test/api/auth/register", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ account_type: "provider", provider_type: "coach", display_name: "Test Coach", city: "Doha", whatsapp_number: "66297954", whatsapp_public: true, bio: "Running coach", consent: true, email: "coach@example.com", password: "12-characters-minimum" }),
  }), env);
  assert.equal(register.status, 201);
  assert.equal((await register.json()).user.role, "provider");
  assert.equal(batches.length, 1);
  assert.ok(batches[0].some((item) => item.sql?.includes("INSERT INTO provider_profiles")));
});

test("Booking intake saves a pending manual-payment request", async () => {
  let inserted = null;
  const env = { DATA_COLLECTION_ENABLED: "true", DB: { prepare(sql) { let params = []; return {
    bind(...values) { params = values; return this; },
    async first() { return sql.includes("RETURNING request_count") ? { request_count: 1 } : null; },
    async run() { if (sql.includes("INSERT INTO booking_requests")) inserted = params; return { meta: { changes: 1 } }; },
  }; } } };
  const response = await worker.fetch(new Request("https://api.example.test/api/bookings", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ customer_name: "Runner", customer_phone: "66297954", city: "Doha", goal_summary: "Complete a 10K", session_type: "training", consent: true }),
  }), env);
  assert.equal(response.status, 201);
  assert.equal((await response.json()).status, "received_pending_payment");
  assert.ok(inserted);
});

test("AI chat stops at the shared daily cap", async () => {
  let modelCalled = false;
  const env = { DB: { prepare(sql) { return { bind() { return this; }, async first() { return sql.includes("ai_chat_usage") ? null : { request_count: 1 }; }, async run() { return { meta: { changes: 0 } }; } }; } }, AI: { async run() { modelCalled = true; return { response: "not expected" }; } } };
  const response = await worker.fetch(new Request("https://api.example.test/api/assistant/chat", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: "Where do I find a coach?" }),
  }), env);
  assert.equal(response.status, 429);
  assert.deepEqual(await response.json(), { error: "daily_limit_reached" });
  assert.equal(modelCalled, false);
});

test("Momo never substitutes unrelated profiles for requested sport",async()=>{
 const res=await worker.fetch(new Request("https://api.example.test/api/assistant/chat",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({message:"Find a swimming coach in Doha"})}),momoDirectoryEnv());
 const data=await res.json();assert.equal(res.status,200);assert.deepEqual(data.providers,[]);assert.match(data.answer,/couldn't find a confirmed match/i);
});
test("Momo uses the preceding user turn for follow-up matching",async()=>{
 const res=await worker.fetch(new Request("https://api.example.test/api/assistant/chat",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({message:"In Doha",history:[{role:"user",content:"I want a running coach"}]})}),momoDirectoryEnv());
 const data=await res.json();assert.equal(data.providers.length,1);assert.equal(data.providers[0].display_name,"Approved Test Runner");
});
