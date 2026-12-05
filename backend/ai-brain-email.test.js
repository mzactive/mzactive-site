import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import worker from './worker.js';

const PASSWORD = 'local-ai-brain-test-password';

function makeEnv() {
  const db = new DatabaseSync(':memory:');
  const migrations = new URL('./migrations/', import.meta.url);
  for (const file of readdirSync(migrations).filter((file) => file.endsWith('.sql')).sort((a, b) => parseInt(a) - parseInt(b))) {
    db.exec(readFileSync(new URL(file, migrations), 'utf8'));
  }
  const env = {
    DATA_COLLECTION_ENABLED: 'true', ADMIN_EMAILS: 'admin@example.test', ADMIN_SETUP_KEY: 'local-setup-key',
    RESEND_API_KEY: 'test-only-mail-key', EMAIL_FROM: 'MZActive <no-reply@example.test>',
    DB: {
      prepare(sql) {
        const stmt = db.prepare(sql);
        let params = [];
        return {
          bind(...values) { params = values; return this; },
          first() { return stmt.get(...params); },
          all() { return { results: stmt.all(...params) }; },
          run() { return { meta: stmt.run(...params) }; },
        };
      },
      batch(statements) {
        db.exec('BEGIN');
        try {
          const results = statements.map((statement) => statement.run());
          db.exec('COMMIT');
          return results;
        } catch (error) { db.exec('ROLLBACK'); throw error; }
      },
    },
  };
  return { db, env };
}

async function call(env, path, method = 'GET', body, token, expected = 200) {
  const headers = body?.email === env.ADMIN_EMAILS && method === 'POST' && path === 'auth/register'
    ? { 'x-admin-setup-key': env.ADMIN_SETUP_KEY } : {};
  if (token) headers.authorization = 'Bearer ' + token;
  const response = await worker.fetch(new Request('https://api.example.test/api/' + path, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  }), env);
  const raw = await response.text();
  assert.equal(response.status, expected, method + ' ' + path + ' → ' + raw);
  return raw ? JSON.parse(raw) : {};
}

function mockResend(emails) {
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    emails.push({ url: String(url), body: JSON.parse(init?.body || '{}') });
    return new Response(JSON.stringify({ id: 'mock_email_' + emails.length }), {
      status: 200, headers: { 'content-type': 'application/json' },
    });
  };
  return () => { globalThis.fetch = original; };
}

async function adminToken(env) {
  return (await call(env, 'auth/register', 'POST', {
    email: env.ADMIN_EMAILS, password: PASSWORD, consent: true,
  }, null, 201)).token;
}

test('new registrations notify the admin without exposing personal data', async () => {
  const { env } = makeEnv();
  const emails = [], restore = mockResend(emails);
  try {
    await adminToken(env);
    await call(env, 'auth/register', 'POST', {
      email: 'private-coach@example.test', password: PASSWORD, consent: true, provider_type: 'coach',
    }, null, 201);
    await call(env, 'auth/register', 'POST', {
      email: 'private-athlete@example.test', password: PASSWORD, consent: true, account_type: 'member',
    }, null, 201);

    const adminEmails = emails.filter((item) => item.body.to?.[0] === 'mzactive@yahoo.com');
    assert.equal(adminEmails.length, 2);
    assert.ok(adminEmails.some((item) => item.body.subject.includes('new Sports Coach registration')));
    assert.ok(adminEmails.some((item) => item.body.subject.includes('new Athlete registration')));
    assert.ok(adminEmails.some((item) => item.body.text.includes('profile completion or review status')));
    for (const item of adminEmails) {
      assert.doesNotMatch(item.body.text, /private-coach@example\.test|private-athlete@example\.test|password/i);
    }
  } finally { restore(); }
});

test('duplicate notifications are prevented by stable event keys', async () => {
  const { env, db } = makeEnv();
  const emails = [], restore = mockResend(emails);
  try {
    await adminToken(env);
    await call(env, 'auth/register', 'POST', {
      email: 'dedupe@example.test', password: PASSWORD, consent: true, provider_type: 'pacer',
    }, null, 201);
    await call(env, 'auth/register', 'POST', {
      email: 'dedupe@example.test', password: PASSWORD, consent: true, provider_type: 'pacer',
    }, null, 409);
    const keys = db.prepare('SELECT event_key FROM ai_brain_outbox').all().map((row) => row.event_key);
    assert.equal(new Set(keys).size, keys.length);
    assert.equal(emails.filter((item) => item.body.subject.includes('new Champion Pacer registration')).length, 1);
  } finally { restore(); }
});

test('the daily report runs at 07:00 Asia/Qatar using real database counts', async () => {
  const { env, db } = makeEnv();
  const emails = [], restore = mockResend(emails);
  try {
    await adminToken(env);
    await call(env, 'auth/register', 'POST', {
      email: 'report-coach@example.test', password: PASSWORD, consent: true, provider_type: 'coach',
    }, null, 201);
    const providerId = db.prepare("SELECT id FROM provider_profiles WHERE provider_type='coach'").get().id;
    db.prepare(`INSERT INTO booking_requests(id,provider_id,customer_name,customer_phone,city,goal_summary,consent_at,created_at,session_type,status)
      VALUES(?,?,?,?,?,?,?,?,?,'received')`)
      .run('report-booking', providerId, 'Report Athlete', '55555555', 'Doha', 'Report request',
        new Date().toISOString(), new Date().toISOString(), 'training');

    const wrongTime = Date.UTC(2026, 10, 23, 3, 59, 0);
    await worker.scheduled({ scheduledTime: wrongTime }, env);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM ai_brain_reports').get().count, 0);
    assert.equal(emails.filter((item) => item.body.subject.includes('daily report')).length, 0);

    const dueTime = Date.UTC(2026, 10, 23, 4, 0, 0);
    await worker.scheduled({ scheduledTime: dueTime }, env);
    const stored = db.prepare('SELECT * FROM ai_brain_reports').get();
    assert.equal(stored.report_date, '2026-11-23');
    const counts = JSON.parse(stored.counts_json);
    assert.equal(counts.new_coaches, 1);
    assert.equal(counts.booking_requests, 1);
    assert.equal(counts.pending_approvals, 1);
    assert.equal(emails.filter((item) => item.body.subject.includes('daily report')).length, 1);

    await worker.scheduled({ scheduledTime: dueTime }, env);
    assert.equal(emails.filter((item) => item.body.subject.includes('daily report')).length, 1);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM ai_brain_reports').get().count, 1);
  } finally { restore(); }
});

test('admin settings and test email require confirmation and super-admin access', async () => {
  const { env } = makeEnv();
  const emails = [], restore = mockResend(emails);
  try {
    const admin = await adminToken(env);
    const coach = await call(env, 'auth/register', 'POST', {
      email: 'settings-coach@example.test', password: PASSWORD, consent: true, provider_type: 'coach',
    }, null, 201);

    await call(env, 'admin/ai-brain', 'PATCH', { report_time: '08:30' }, coach.token, 403);
    await call(env, 'admin/ai-brain', 'PATCH', { report_time: '08:30' }, admin, 400);
    const updated = await call(env, 'admin/ai-brain', 'PATCH', {
      notifications_enabled: true, report_time: '08:30', confirm: true,
    }, admin);
    assert.equal(updated.settings.report_time, '08:30');
    await call(env, 'admin/ai-brain', 'PATCH', { report_time: '25:00', confirm: true }, admin, 400);

    const before = emails.length;
    await call(env, 'admin/ai-brain/test-email', 'POST', {}, admin, 400);
    const sent = await call(env, 'admin/ai-brain/test-email', 'POST', { confirm: true }, admin);
    assert.equal(sent.delivered, true);
    assert.ok(sent.provider_id);
    assert.equal(emails.length, before + 1);
    assert.equal(emails.at(-1).body.to[0], 'mzactive@yahoo.com');

    const overview = await call(env, 'admin/ai-brain', 'GET', undefined, admin);
    assert.equal(overview.settings.report_time, '08:30');
    assert.equal(overview.email.configured, true);
    assert.ok(overview.email.sent >= 1);
  } finally { restore(); }
});

test('disabling notifications stops registration emails but keeps accounts working', async () => {
  const { env } = makeEnv();
  const emails = [], restore = mockResend(emails);
  try {
    const admin = await adminToken(env);
    await call(env, 'admin/ai-brain', 'PATCH', { notifications_enabled: false, confirm: true }, admin);
    const before = emails.length;
    await call(env, 'auth/register', 'POST', {
      email: 'quiet-athlete@example.test', password: PASSWORD, consent: true, account_type: 'member',
    }, null, 201);
    assert.equal(emails.length, before);
    const overview = await call(env, 'admin/ai-brain', 'GET', undefined, admin);
    assert.equal(overview.settings.notifications_enabled, false);
  } finally { restore(); }
});

const coachFacts = { action: 'draft', sport: 'distance running', audience: 'first-time marathoners', approach: 'gradual mileage and race pacing' };

async function registerCoach(env, email, details = {}) {
  return call(env, 'auth/register', 'POST', {
    email, password: PASSWORD, consent: true, provider_type: 'coach', display_name: 'Synthetic Coach', ...details,
  }, null, 201);
}

test('Momo drafts and saves only the authenticated coach’s reviewed bio with an atomic audit', async () => {
  const { env, db } = makeEnv();
  env.RESEND_API_KEY = '';
  const first = await registerCoach(env, 'first@example.test', { bio: 'Existing biography', specialties: ['Running'], city: 'Doha' });
  const second = await registerCoach(env, 'second@example.test');
  const athlete = await call(env, 'auth/register', 'POST', {
    email: 'test-athlete@example.test', password: PASSWORD, consent: true, account_type: 'member',
  }, null, 201);
  const profile = () => db.prepare('SELECT id,bio,city,country,status,display_name,specialties_json,public_fields_json,submission_state FROM provider_profiles WHERE user_id=?').get(first.user.id);
  const before = profile();

  await call(env, 'momo/onboarding', 'GET', undefined, null, 401);
  assert.equal((await call(env, 'momo/onboarding', 'GET', undefined, athlete.token)).account_type, 'member');
  await call(env, 'momo/onboarding', 'POST', coachFacts, athlete.token, 403);
  const checklist = await call(env, 'momo/onboarding', 'GET', undefined, first.token);
  assert.deepEqual(checklist.required.map(({ key }) => key), ['profile_photo']);
  assert.ok(checklist.required[0].ar.includes('صورة'));
  assert.equal(checklist.has_bio, true);

  const draft = await call(env, 'momo/onboarding', 'POST', coachFacts, first.token);
  assert.equal(draft.bio, 'I coach distance running and work with first-time marathoners. My coaching approach focuses on gradual mileage and race pacing.');
  assert.deepEqual(profile(), before);
  const confirmation = { action: 'confirm', confirm: true, draft_id: draft.draft_id, bio: draft.bio };
  await call(env, 'momo/onboarding', 'POST', { ...confirmation, confirm: false }, first.token, 400);
  await call(env, 'momo/onboarding', 'POST', confirmation, second.token, 409);
  await call(env, 'momo/onboarding', 'POST', { ...confirmation, bio: 'Tampered text' }, first.token, 409);
  const results = await Promise.all([0, 1].map(() => worker.fetch(new Request('https://api.example.test/api/momo/onboarding', {
    method: 'POST', headers: { authorization: 'Bearer ' + first.token }, body: JSON.stringify(confirmation),
  }), env)));
  assert.deepEqual(results.map(response => response.status).sort((a, b) => a - b), [200, 409]);
  assert.deepEqual({ ...profile() }, { ...before, bio: draft.bio });

  const events = db.prepare("SELECT action,detail FROM account_events WHERE action LIKE 'momo_%' ORDER BY rowid").all();
  assert.deepEqual(events.map(({ action }) => action), ['momo_bio_drafted', 'momo_bio_saved']);
  assert.ok(events.every(({ detail }) => !detail.includes('marathoners')));
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM momo_profile_confirmations').all()).includes('marathoners'));
});

test('Arabic draft uses provided facts and expires after a concurrent profile edit or timeout', async () => {
  const { env, db } = makeEnv();
  env.RESEND_API_KEY = '';
  const coach = await registerCoach(env, 'arabic@example.test');
  const makeDraft = () => call(env, 'momo/onboarding', 'POST', {
    action: 'draft', language: 'ar', sport: 'الجري', audience: 'عدّائي الماراثون', approach: 'التدرج في التدريب',
  }, coach.token);
  const confirm = draft => call(env, 'momo/onboarding', 'POST', {
    action: 'confirm', confirm: true, draft_id: draft.draft_id, bio: draft.bio,
  }, coach.token, 409);
  const draft = await makeDraft();
  assert.equal(draft.bio, 'أقدّم تدريباً في الجري، وأعمل مع عدّائي الماراثون. يعتمد أسلوبي التدريبي على التدرج في التدريب.');
  db.prepare('UPDATE provider_profiles SET updated_at=?,bio=? WHERE user_id=?').run(new Date(Date.now() + 1000).toISOString(), 'Edited separately', coach.user.id);
  await confirm(draft);
  const expired = await makeDraft();
  db.prepare('UPDATE momo_profile_confirmations SET expires_at=0 WHERE user_id=?').run(coach.user.id);
  await confirm(expired);
  assert.equal(db.prepare('SELECT bio FROM provider_profiles WHERE user_id=?').get(coach.user.id).bio, 'Edited separately');
});

test('Momo reminders honor both opt-outs, skip completed profiles and deduplicate repeated cron', async () => {
  const { env, db } = makeEnv();
  const emails = [], restore = mockResend(emails);
  env.MOMO_COACH_REMINDER_EMAILS = 'true';
  try {
    const quiet = await registerCoach(env, 'quiet-momo@example.test');
    const emailOff = await registerCoach(env, 'quiet-email@example.test');
    const due = await registerCoach(env, 'due-momo@example.test');
    const complete = await registerCoach(env, 'complete-coach@example.test', { bio: 'Complete coach bio', specialties: ['Running'] });
    const photo = db.prepare('UPDATE provider_profiles SET profile_photo_url=? WHERE user_id=?');
    photo.run('https://example.test/photo.jpg', complete.user.id);
    await call(env, 'momo/onboarding', 'PATCH', { reminders_enabled: false }, quiet.token);
    await call(env, 'dashboard/notification-preferences', 'PATCH', { email_enabled: false }, emailOff.token);
    const booking = db.prepare(`INSERT INTO booking_requests(id,provider_id,customer_name,customer_phone,city,goal_summary,consent_at,created_at,session_type,status)
      VALUES(?,?,'Test athlete','55555555','Doha','Race goal',?,?,'training','received')`);
    const past = new Date(Date.now() - 49 * 3600000).toISOString();
    db.prepare("UPDATE users SET created_at=? WHERE role='provider'").run(past);
    for (const coach of [quiet, emailOff, due]) {
      db.prepare("UPDATE provider_profiles SET status='approved' WHERE user_id=?").run(coach.user.id);
      const row = db.prepare('SELECT id FROM provider_profiles WHERE user_id=?').get(coach.user.id);
      booking.run('booking-' + coach.user.id, row.id, past, past);
    }
    const tick = { scheduledTime: Date.now() };
    await Promise.all([worker.scheduled(tick, env), worker.scheduled(tick, env)]);
    const reminders = emails.filter(({ body }) => (body.subject || '').includes('Complete your coach profile') || (body.text || '').includes('A request is awaiting your response'));
    assert.equal(reminders.length, 2);
    assert.ok(reminders.every(({ body }) => body.to[0] === 'due-momo@example.test' && body.text.includes('momo=onboarding')));
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM coach_notification_outbox WHERE status='sent' AND event_key LIKE 'momo%'").get().count, 2);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM account_events WHERE action='momo_reminder_preference'").get().count, 1);
    assert.equal((await call(env, 'momo/onboarding', 'GET', undefined, quiet.token)).reminders_enabled, false);
  } finally { restore(); }
});

test('public FAQ works in English and Arabic without AI and routes pacer bookings correctly', async () => {
  const { env } = makeEnv();
  const en = await call(env, 'assistant/chat', 'POST', { message: 'How do I book a pacer?', language: 'en' });
  const ar = await call(env, 'assistant/chat', 'POST', { message: 'نسيت كلمة المرور', language: 'ar' });
  assert.equal(en.source, 'faq');
  assert.match(en.answer, /provider must respond/);
  assert.equal(en.link.href, '/pacer.html');
  assert.equal(ar.source, 'faq');
  assert.match(ar.answer, /بريدك المسجّل/);
  assert.equal(ar.link.href, '/dashboard.html#loginForm');
});

test('dedicated Pacer registration queues one admin notice and counts as Pacer in the report', async () => {
  const { env, db } = makeEnv();
  const emails = [], restore = mockResend(emails);
  try {
    const body = { email: 'pacer-synthetic@example.test', display_name: 'Synthetic Pacer', password: PASSWORD, consent: true };
    await call(env, 'pacer/register', 'POST', body, null, 201);
    await call(env, 'pacer/register', 'POST', body, null, 409);
    assert.equal(emails.filter(({ body }) => body.subject.includes('new Pacer registration')).length, 1);
    await worker.scheduled({ scheduledTime: Date.UTC(2026, 10, 23, 4) }, env);
    const report = JSON.parse(db.prepare('SELECT counts_json FROM ai_brain_reports').get().counts_json);
    assert.equal(report.new_pacers, 1);
    assert.equal(report.new_athletes, 0);
  } finally { restore(); }
});

test('a transient mail failure retries safely and manual and scheduled reports share an outbox event', async (t) => {
  const { env, db } = makeEnv();
  // A single date anchors both the forced run and the scheduled run.
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-01T04:00:00Z') });
  const realFetch = globalThis.fetch, deliveries = [];
  let failReport = true;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body), key = new Headers(init.headers).get('idempotency-key');
    deliveries.push({ body, key });
    if (body.subject.includes('daily report') && failReport) return new Response('{}', { status: 503 });
    return new Response(JSON.stringify({ id: 'mock-provider-id' }), { status: 200 });
  };
  try {
    const admin = await adminToken(env);
    await call(env, 'admin/ai-brain/run', 'POST', { confirm: true }, admin);
    assert.equal(db.prepare('SELECT email_status FROM ai_brain_reports').get().email_status, 'failed');
    failReport = false;
    t.mock.timers.tick(3600000);
    await Promise.all([worker.scheduled({ scheduledTime: Date.now() }, env), worker.scheduled({ scheduledTime: Date.now() }, env)]);
    await call(env, 'admin/ai-brain/run', 'POST', { confirm: true }, admin);
    const report = db.prepare('SELECT * FROM ai_brain_reports').get();
    assert.equal(report.email_status, 'sent');
    assert.equal(report.provider_id, 'mock-provider-id');
    assert.deepEqual(deliveries.map(({ key }) => key), ['mz-ai-brain/daily-report:2026-12-01', 'mz-ai-brain/daily-report:2026-12-01']);
    assert.deepEqual(deliveries[0].body, deliveries[1].body);
  } finally { globalThis.fetch = realFetch; }
});

test('Momo completes missing coach fields, generates a factual bio and accepts a confirmed photo', async () => {
  const { env, db } = makeEnv();
  env.RESEND_API_KEY = '';
  const coach = await registerCoach(env, 'fill@example.test', { city: 'Doha' });
  const read = () => db.prepare('SELECT * FROM provider_profiles WHERE user_id=?').get(coach.user.id);
  const before = read();
  const fields = { specialties: ['Running'], languages: ['English'], experience_years: 5, services: ['Marathon plans'] };
  await call(env, 'momo/onboarding', 'POST', { action: 'draft', fields: { city: 'Lusail' } }, coach.token, 400);
  await call(env, 'momo/onboarding', 'POST', { action: 'draft', fields: { verified: 1 } }, coach.token, 400);
  const draft = await call(env, 'momo/onboarding', 'POST', { action: 'draft', fields }, coach.token);
  assert.match(draft.bio, /Running.*Doha.*5 years.*Marathon plans/);
  assert.equal(read().bio, before.bio);
  const confirm = { action: 'confirm', confirm: true, draft_id: draft.draft_id, bio: draft.bio, fields };
  await call(env, 'momo/onboarding', 'POST', { ...confirm, fields: { ...fields, experience_years: 6 } }, coach.token, 409);
  const saved = await call(env, 'momo/onboarding', 'POST', confirm, coach.token);
  const after = read();
  assert.equal(after.bio, draft.bio);
  assert.equal(after.city, before.city);
  assert.equal(after.status, before.status);
  assert.equal(after.public_fields_json, before.public_fields_json);
  assert.deepEqual(JSON.parse(after.specialties_json), ['Running']);
  assert.deepEqual(JSON.parse(after.languages_json), ['English']);
  assert.equal(after.experience_years, 5);

  const photo = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR14AAAAASUVORK5CYII=', 'base64'));
  const upload = (confirmation, version = saved.updated_at) => worker.fetch(new Request(`https://api.example.test/api/momo/onboarding?confirm=${confirmation}&profile_version=${encodeURIComponent(version)}`, {
    method: 'PUT', headers: { authorization: 'Bearer ' + coach.token, 'content-type': 'image/png' }, body: photo,
  }), env);
  assert.equal((await upload(false)).status, 400);
  assert.equal((await upload(true, before.updated_at)).status, 409);
  assert.equal((await upload(true)).status, 200);
  assert.equal((await upload(true)).status, 409);
  assert.equal(read().status, before.status);
  assert.equal(read().profile_photo_content_type, 'image/png');
  assert.deepEqual((await call(env, 'momo/onboarding', 'GET', undefined, coach.token)).required, []);
});

test('unfinished coaches, Pacers and community members are reminded every 48 hours until completion or opt-out', async (t) => {
  const { env, db } = makeEnv();
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-04T10:00:00Z') });
  const emails = [], restore = mockResend(emails);
  env.MOMO_COACH_REMINDER_EMAILS = 'true';
  try {
    const coach = await registerCoach(env, 'coach-cycle@example.test');
    const athlete = await call(env, 'auth/register', 'POST', {
      email: 'athlete-cycle@example.test', password: PASSWORD, consent: true, account_type: 'member',
    }, null, 201);
    await call(env, 'pacer/register', 'POST', {
      email: 'pacer-cycle@example.test', display_name: 'Synthetic Pacer', password: PASSWORD, consent: true,
    }, null, 201);
    const tick = () => worker.scheduled({ scheduledTime: Date.now() }, env);
    const reminders = () => emails.filter(({ body }) => /Complete your (coach|athlete|Pacer) profile/.test(body.subject || ''));
    t.mock.timers.tick(47 * 3600000);
    await tick();
    assert.equal(reminders().length, 0);
    t.mock.timers.tick(3600000);
    await Promise.all([tick(), tick()]);
    assert.equal(reminders().length, 3);
    assert.ok(reminders().some(({ body }) => body.to[0] === 'athlete-cycle@example.test' && body.text.includes('momo=onboarding')));
    assert.ok(reminders().some(({ body }) => body.to[0] === 'pacer-cycle@example.test' && body.text.includes('pacer-dashboard.html') && body.text.includes('profile photo')));
    t.mock.timers.tick(47 * 3600000);
    await tick();
    assert.equal(reminders().length, 3);
    db.prepare("UPDATE pacer_profiles SET bio='Pacing experience',city='Doha',distances_json='[\"10K\"]',photo_bytes=? WHERE email=?").run(new Uint8Array([1,2,3]),'pacer-cycle@example.test');
    db.prepare("UPDATE provider_profiles SET bio='Completed bio',specialties_json='[\"Running\"]',profile_photo_url='https://example.test/photo.jpg' WHERE user_id=?").run(coach.user.id);
    t.mock.timers.tick(3600000);
    await tick();
    assert.equal(reminders().length, 4);
    assert.equal(reminders().at(-1).body.to[0], 'athlete-cycle@example.test');
    const login = await call(env, 'auth/login', 'POST', { email: 'athlete-cycle@example.test', password: PASSWORD });
    assert.equal(login.user.id, athlete.user.id);
    await call(env, 'me/sports-profile', 'PUT', {
      display_name: 'Test runner', sports: ['Running'], goals: 'Finish a first 5K',
    }, login.token);
    assert.equal(db.prepare('SELECT photo_bytes FROM member_sports_profiles WHERE user_id=?').get(athlete.user.id).photo_bytes, null);
    t.mock.timers.tick(48 * 3600000);
    await tick();
    assert.equal(reminders().length, 4);
  } finally { restore(); }
});

test('a Pacer can stop ISAK profile reminders without coach privileges', async (t) => {
  const { env } = makeEnv();
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-04T10:00:00Z') });
  const emails = [], restore = mockResend(emails);
  env.MOMO_COACH_REMINDER_EMAILS = 'true';
  try {
    const email = 'pacer-optout@example.test';
    await call(env, 'pacer/register', 'POST', { email, display_name: 'Test Pacer', password: PASSWORD, consent: true }, null, 201);
    const login = await call(env, 'auth/login', 'POST', { email, password: PASSWORD });
    const path = 'momo/onboarding';
    assert.deepEqual(await call(env, path, 'GET', undefined, login.token), {
      account_type: 'pacer', reminders_enabled: true, email_enabled: true,
    });
    await call(env, path, 'PATCH', { auto_publish_enabled: true }, login.token, 403);
    await call(env, path, 'PATCH', { reminders_enabled: false }, login.token);
    assert.equal((await call(env, path, 'GET', undefined, login.token)).reminders_enabled, false);
    t.mock.timers.tick(48 * 3600000);
    await worker.scheduled({ scheduledTime: Date.now() }, env);
    assert.ok(emails.every(({ body }) => !body.subject.includes('Complete your Pacer profile')));
  } finally { restore(); }
});

test('Momo prepares a bilingual draft after two days even before the coach visits Momo', async (t) => {
  const { env, db } = makeEnv();
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-04T09:00:00Z') });
  env.RESEND_API_KEY = '';
  const coach = await registerCoach(env, 'auto-draft@example.test', { city: 'Doha', specialties: ['الجري'] });
  await registerCoach(env, 'other-draft@example.test', { specialties: ['Cycling'] });
  const tick = () => worker.scheduled({ scheduledTime: Date.now() }, env);
  const query = token => call(env, 'momo/onboarding', 'GET', undefined, token);
  t.mock.timers.tick(47 * 3600000);
  await tick();
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM momo_prepared_profiles').get().count, 0);
  t.mock.timers.tick(3600000);
  await Promise.all([tick(), tick()]);
  const signIn = email => call(env, 'auth/login', 'POST', { email, password: PASSWORD });
  const session = (await signIn('auto-draft@example.test')).token;
  const otherSession = (await signIn('other-draft@example.test')).token;
  const profile = await query(session), draft = profile.prepared_bio;
  assert.equal(profile.has_bio, false);
  assert.match(draft.ar, /الجري.*الدوحة|الجري.*Doha/);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM owner_agent_activity WHERE action='momo_automatic_draft_prepared' AND json_extract(details_json,'$.user_id')=?").get(coach.user.id).count, 1);
  const request = { action: 'confirm', source: 'automatic', draft_id: draft.id, confirm: true, bio: draft.ar, language: 'ar' };
  await call(env, 'momo/onboarding', 'POST', request, otherSession, 409);
  await call(env, 'momo/onboarding', 'POST', { ...request, bio: draft.en }, session, 409);
  await call(env, 'momo/onboarding', 'POST', request, session);
  assert.equal((await query(session)).prepared_bio, null);
  assert.equal(db.prepare('SELECT bio FROM provider_profiles WHERE user_id=?').get(coach.user.id).bio, draft.ar);
});

test('Momo publishes only ready public coaches and preserves verification, private drafts and opt-outs', async () => {
  const { env, db } = makeEnv();
  env.MOMO_AUTO_APPROVE_COACHES = 'true';
  env.RESEND_API_KEY = '';
  const past = new Date(Date.now() - 49 * 3600000).toISOString();
  const cases = [
    { key: 'submitted', submitted: past, expected: 'approved' },
    { key: 'hidden', submitted: past, hidden: true, expected: 'pending' },
    { key: 'opted-out', submitted: past, preference: false, expected: 'pending' },
    { key: 'private-draft', submitted: past, draft: true, expected: 'pending' },
    { key: 'opted-in', submitted: null, preference: true, expected: 'approved' },
  ];
  for (const item of cases) {
    const coach = await registerCoach(env, item.key + '@example.test', { specialties: ['Running'], city: 'Doha' });
    item.user = coach.user.id;
    db.prepare('UPDATE users SET created_at=?,profile_visibility=? WHERE id=?').run(past, item.hidden ? 'hidden' : 'public', item.user);
    db.prepare(`UPDATE provider_profiles SET updated_at=?,submitted_at=?,submission_state=?,profile_photo_bytes=?,
      profile_photo_content_type='image/png' WHERE user_id=?`)
      .run(past, item.submitted, item.draft ? 'draft' : 'submitted', new Uint8Array([137,80,78,71,13,10,26,10]), item.user);
    if (item.preference !== undefined) {
      await call(env, 'momo/onboarding', 'PATCH', { auto_publish_enabled: item.preference }, coach.token);
    }
  }
  const tick = { scheduledTime: Date.now() };
  await Promise.all([worker.scheduled(tick, env), worker.scheduled(tick, env)]);
  for (const item of cases) {
    const profile = db.prepare('SELECT * FROM provider_profiles WHERE user_id=?').get(item.user);
    assert.equal(profile.status, item.expected, item.key);
    assert.equal(profile.verified, 0, item.key);
    if (item.expected === 'approved') {
      assert.match(profile.bio, /I coach Running.*Doha/);
      const { provider } = await call(env, 'providers/' + profile.id);
      assert.equal(provider.id, profile.id);
    } else {
      assert.equal(profile.bio, 'Profile awaiting completion by the provider.', item.key);
    }
  }
  assert.equal(db.prepare(`SELECT COUNT(*) AS count FROM owner_agent_activity WHERE action='momo_profile_published'
    AND json_extract(details_json,'$.from_status')='pending' AND json_extract(details_json,'$.to_status')='approved'`).get().count, 2);
});

test('Momo prepares bilingual website promotions and can publish reviewed community posts only once', async (t) => {
  const { env, db } = makeEnv();
  env.RESEND_API_KEY = '';
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-04T09:00:00Z') });
  const admin = await adminToken(env);
  const coach = await registerCoach(env, 'content-coach@example.test');
  await call(env, 'admin/assistant', 'POST', { task: 'marketing', content_topic: 'community', prompt: 'Training habits' }, coach.token, 403);

  const draft = await call(env, 'admin/assistant', 'POST', { task: 'marketing', content_topic: 'community', prompt: 'Training habits' }, admin);
  const row = () => db.prepare('SELECT * FROM owner_agent_tasks WHERE id=?').get(draft.task_id);
  const content = JSON.parse(row().output_json).content;
  assert.equal(row().approval_status, 'pending');
  assert.equal(JSON.parse(row().output_json).content_review, undefined);
  assert.equal(content.href, '/community.html');
  for (const locale of ['en','ar']) {
    assert.ok(content[locale].community_post);
    assert.ok(content[locale].website_promo);
    assert.ok(content[locale].ad_copy);
  }
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM community_posts').get().count, 0);

  const decision = { decision: 'approved', publish_community: true };
  await call(env, 'admin/agents/' + draft.task_id, 'PATCH', decision, coach.token, 403);
  await call(env, 'admin/agents/' + draft.task_id, 'PATCH', { ...decision, decision: 'rejected' }, admin, 400);
  const published = await call(env, 'admin/agents/' + draft.task_id, 'PATCH', decision, admin);
  assert.equal(published.post_ids.length, 2);
  assert.equal(row().approval_status, 'pending');
  assert.equal(JSON.parse(row().output_json).community_publication.source, 'admin');
  await call(env, 'admin/agents/' + draft.task_id, 'PATCH', decision, admin, 409);
  await call(env, 'admin/agents/' + draft.task_id, 'PATCH', { decision: 'approved' }, admin);
  assert.equal(row().approval_status, 'approved');
  const posts = db.prepare('SELECT language,status,body FROM community_posts ORDER BY language').all();
  assert.deepEqual(posts.map(({ language,status,body }) => [language,status,body]), [
    ['ar','published',content.ar.community_post], ['en','published',content.en.community_post],
  ]);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM owner_agent_activity WHERE action='momo_community_published'").get().count, 1);

  const tick = { scheduledTime: Date.now() };
  await Promise.all([worker.scheduled(tick, env), worker.scheduled(tick, env)]);
  const scheduled = db.prepare("SELECT * FROM owner_agent_tasks WHERE source='scheduled' AND title='ISAK website content'").all();
  assert.equal(scheduled.length, 1);
  assert.equal(scheduled[0].approval_status, 'pending');
  const editorial = JSON.parse(scheduled[0].output_json);
  assert.ok(['/coaches.html','/community.html'].includes(editorial.content.href));
  assert.equal(editorial.content_review.community_post, 'approved');
  assert.equal(editorial.content_review.website_promo, 'approved');
  assert.equal(editorial.community_publication, undefined);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM owner_agent_activity WHERE action='momo_content_approved'").get().count, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM community_posts').get().count, 2);
});

test('a one-time admin setting lets Momo publish only its weekly website community template', async (t) => {
  const { env, db } = makeEnv();
  env.RESEND_API_KEY = '';
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-04T09:00:00Z') });
  const admin = await adminToken(env);
  const enabled = await call(env, 'admin/ai-brain', 'PATCH', { confirm: true, momo_community_automatic: true }, admin);
  assert.equal(enabled.settings.momo_community_automatic, true);
  const tick = () => worker.scheduled({ scheduledTime: Date.now() }, env);
  await Promise.all([tick(), tick()]);
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM community_posts WHERE status='published'").get().count, 2);
  const task = db.prepare("SELECT * FROM owner_agent_tasks WHERE source='scheduled' AND title='ISAK website content'").get();
  assert.equal(task.approval_status, 'pending');
  const published = JSON.parse(task.output_json);
  assert.equal(published.content.source, 'template');
  assert.equal(published.content_review.reviewer, 'momo');
  assert.equal(published.community_publication.source, 'momo');
  assert.equal(published.community_publication.post_ids.length, 2);
  await call(env, 'admin/agents/' + task.id, 'PATCH', { decision:'approved', publish_community:true }, admin, 409);
  const audit = db.prepare("SELECT actor_user_id,details_json FROM owner_agent_activity WHERE action='momo_community_published'").get();
  assert.equal(audit.actor_user_id, null);
  assert.equal(JSON.parse(audit.details_json).automatic, true);

  t.mock.timers.tick(7 * 86400000);
  const login = await call(env, 'auth/login', 'POST', { email: env.ADMIN_EMAILS, password: PASSWORD });
  await call(env, 'admin/ai-brain', 'PATCH', { confirm: true, momo_community_automatic: false }, login.token);
  await tick();
  assert.equal(db.prepare("SELECT COUNT(*) AS count FROM community_posts WHERE status='published'").get().count, 2);
});

test('Momo directs one coach biography interview to the selected account', async () => {
  const { env, db } = makeEnv();
  const emails = [], restore = mockResend(emails);
  try {
    const admin = await adminToken(env);
    const coach = await registerCoach(env, 'selected-coach@example.test', { provider_type:'coach' });
    const other = await registerCoach(env, 'another-coach@example.test');
    const find = db.prepare('SELECT id,status FROM provider_profiles WHERE user_id=?');
    const selected = find.get(coach.user.id);
    const path = 'admin/momo-bio-requests/' + selected.id;
    await call(env, path, 'POST', {}, other.token, 403);

    const responses = await Promise.all([call(env, path, 'POST', {}, admin),call(env, path, 'POST', {}, admin)]);
    assert.equal(responses.filter(({ created }) => created).length, 1);
    assert.ok(responses.some(({ dashboard_notified,email_accepted }) => dashboard_notified && email_accepted));
    const mail = emails.filter(({ body }) => body.subject.includes('ISAK can write your coach bio'));
    assert.deepEqual(mail.map(({ body }) => body.to[0]), ['selected-coach@example.test']);
    assert.match(mail[0].body.text, /three short questions.*\n|three short questions/);
    assert.equal(db.prepare("SELECT COUNT(*) AS count FROM user_notifications WHERE type='momo_bio_requested' AND user_id=?").get(coach.user.id).count, 1);

    assert.equal((await call(env, 'momo/onboarding', 'GET', undefined, other.token)).bio_requested, false);
    assert.equal((await call(env, 'momo/onboarding', 'GET', undefined, coach.token)).bio_requested, true);
    const draft = await call(env, 'momo/onboarding', 'POST', {
      action:'draft', sport:'fitness', audience:'beginners', approach:'progressive strength training',
    }, coach.token);
    assert.match(draft.bio, /fitness.*beginners.*progressive strength training/);
    const approval = { action:'confirm', confirm:true, draft_id:draft.draft_id, bio:draft.bio };
    await call(env, 'momo/onboarding', 'POST', approval, other.token, 409);
    await call(env, 'momo/onboarding', 'POST', approval, coach.token);
    const status = db.prepare('SELECT p.bio,p.status,r.completed_at FROM provider_profiles p JOIN momo_bio_requests r ON r.profile_id=p.id WHERE p.id=?').get(selected.id);
    assert.equal(status.bio, draft.bio);
    assert.equal(status.status, selected.status);
    assert.ok(status.completed_at);
    assert.equal((await call(env, 'momo/onboarding', 'GET', undefined, coach.token)).bio_requested, false);
    await call(env, path, 'POST', {}, admin, 409);
  } finally { restore(); }
});

test('targeted Momo interviews respect notification preferences and wait for coach answers', async () => {
  const { env, db } = makeEnv();
  env.MOMO_AUTO_APPROVE_COACHES = 'true';
  const emails = [], restore = mockResend(emails);
  try {
    const admin = await adminToken(env);
    const coach = await registerCoach(env, 'quiet-interview@example.test', { specialties:['Fitness'] });
    const old = new Date(Date.now() - 49 * 3600000).toISOString();
    db.prepare('UPDATE users SET created_at=? WHERE id=?').run(old,coach.user.id);
    db.prepare(`UPDATE provider_profiles SET updated_at=?,submitted_at=?,profile_photo_bytes=? WHERE user_id=?`)
      .run(old,old,new Uint8Array([137,80,78,71,13,10,26,10]),coach.user.id);
    await call(env, 'dashboard/notification-preferences', 'PATCH', { email_enabled:false, dashboard_enabled:false }, coach.token);
    const { id } = db.prepare('SELECT id FROM provider_profiles WHERE user_id=?').get(coach.user.id);
    const result = await call(env, 'admin/momo-bio-requests/' + id, 'POST', {}, admin);
    assert.equal(result.created, true);
    assert.equal(result.email_accepted, false);
    assert.equal(result.dashboard_notified, false);
    assert.ok(!emails.some(({ body }) => body.subject.includes('ISAK can write your coach bio')));
    const tick = { scheduledTime:Date.now() };
    await worker.scheduled(tick,env);
    assert.equal(db.prepare('SELECT status FROM provider_profiles WHERE id=?').get(id).status, 'pending');
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM momo_prepared_profiles WHERE profile_id=?').get(id).count, 0);
    assert.equal((await call(env, 'momo/onboarding', 'GET', undefined, coach.token)).bio_requested, true);
  } finally { restore(); }
});
