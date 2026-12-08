'use strict';

const { test, expect } = require('./pw.cjs');
const { installApiMock, json, seedSession, assertOfflineSafe } = require('./helpers.cjs');

const coach = 'e2e-coach';
const athlete = '11111111-1111-4111-8111-111111111111';
const program = '33333333-3333-4333-8333-333333333333';
const workout = '44444444-4444-4444-8444-444444444444';
const clip = 'https://www.youtube.com/watch?v=nfX7IFK9UNI';

for (const lang of ['en', 'ar']) {
test(`[${lang}] an assigned strength workout reaches the athlete, print plan and completion log`, async ({ page, context }) => {
  const t = (en, ar) => lang === 'ar' ? ar : en;
  const exercise = t('Goblet squat', 'القرفصاء بالدمبل');
  const technique = t("Hold the dumbbell close to your chest. Lower between your hips and stand with your whole foot on the floor.", "أمسك الدمبل قريباً من صدرك. اخفض الوركين ثم قف مع إبقاء كامل القدم على الأرض.");
  const directions = t('Studio strength fixture', 'حصة قوة تجريبية');
  const assertPrescription = async surface => {
    for (const [field, value] of Object.entries({ sets: '3', reps: '8', load: t('16 kg', '16 كغ'), rest: t('90 sec', '90 ث') })) {
      await expect(surface.locator(`[data-dose-field="${field}"] dd`)).toHaveText(value);
    }
  };
  await page.addInitScript(value => localStorage.setItem('mzactive-language-manual', value), lang);
  const coachMock = await installApiMock(page, {
    connections: [{ id: 'conn-a', coach_user_id: coach, athlete_user_id: athlete, athlete_name: 'Athlete Fixture', status: 'accepted', workspace_status: 'active' }],
    profile: { status: 'approved', provider_type: 'coach' },
    dashboard: { role: 'provider', teams: [], programs: [] },
    overrides: {
      'GET /api/me/access': json({ account_type: 'provider', user: { id: coach }, dashboard_path: '/dashboard.html' }),
      'POST /api/dashboard/programs': json({ id: program }, 201),
      ['POST /api/dashboard/programs/' + program + '/send']: json({ sent: true, program_id: program }),
    },
  });
  await seedSession(page, { storage: 'session' });
  await page.goto('/coach-studio.html');
  await expect(page.locator('#studio')).toBeVisible();
  await page.locator('#athleteSelect').selectOption('conn-a');
  await page.getByRole('button', { name: t('Next week', 'الأسبوع التالي') }).click();
  const day = page.locator('#calendarGrid .day').first();
  const assignedDate = await day.getAttribute('data-date');
  await day.getByRole('button', { name: t('+ Workout', '+ حصة'), exact: true }).click();
  const editor = page.locator('#dialog');
  await editor.getByText(t('Workout details (optional)', 'تفاصيل الحصة (اختيارية)'), { exact: true }).click();
  await editor.locator('label').filter({has: page.getByText(t('Sport', 'الرياضة'), { exact: true })}).locator('select').selectOption('strength');
  await editor.getByLabel(t('Coach instructions', 'تعليمات المدرب')).fill(directions);
  await editor.locator('details').filter({ hasText: t('Exercise library', 'مكتبة التمارين') }).evaluate(el => { el.open = true; });
  await editor.getByLabel(t('Add exercise', 'أضف تمريناً')).fill(exercise);
  await editor.getByRole('button', { name: exercise, exact: false }).click();
  await expect(editor.getByText(technique, { exact: true })).toBeVisible();
  await editor.getByLabel(t('Sets', 'المجموعات'), { exact: true }).fill('3');
  await editor.getByLabel(t('Reps', 'التكرارات'), { exact: true }).fill('8');
  await editor.getByLabel(t('Weight (kg)', 'الوزن (كغ)'), { exact: true }).fill('16');
  await editor.getByLabel(t('Rest (sec)', 'الراحة (ثوانٍ)'), { exact: true }).fill('90');
  await expect(editor.getByRole('link', { name: t('Preview video ↗', 'معاينة الفيديو ↗') })).toHaveAttribute('href', clip);
  await editor.getByRole('button', { name: t('Save workout', 'حفظ الحصة') }).click();
  expect(coachMock.calls.filter(x => x.method === 'POST' && x.path.includes('/api/dashboard/programs'))).toHaveLength(0);
  await page.getByRole('button', { name: t('Send to my athlete', 'إرسال إلى رياضيّي'), exact: true }).click();
  await expect(editor.locator('input[type="tel"]')).toHaveCount(0);
  await editor.getByRole('button', { name: t('Publish to athlete', 'نشر للرياضي') }).click();
  await expect(editor).toBeHidden();
  const calls = coachMock.calls.filter(x => x.method === 'POST' && x.path.includes('/api/dashboard/programs'));
  expect(calls).toHaveLength(2);
  expect(calls[0].body.connected_athlete_connection_id).toBeTruthy();
  expect(calls[0].body.athlete_phone).toBeUndefined();
  expect(calls[1].body.athlete_user_id).toBe(athlete);
  const payload = calls[0].body.weeks[0].sessions[0];
  expect(payload.sport_type).toBe('strength');
  expect(payload.details).toContain(clip);
  expect(payload.details).toContain(technique);
  expect(payload.details.length).toBeLessThanOrEqual(1600);

  const athletePage = await context.newPage();
  const athleteMock = await installApiMock(athletePage, {
    overrides: {
      'GET /api/me/access': json({ account_type: 'member', user: { id: athlete }, dashboard_path: '/dashboard.html' }),
      'GET /api/me/sports-profile': lang==='ar'?json({ profile: { user_id: athlete, display_name: 'Athlete Fixture' } }):json({error:'profile_not_found'},404),
      'GET /api/dashboard': json({
        role: 'member', teams: [], connectedCoaches: [{ coach_user_id: coach, status: 'accepted', display_name: 'Coach Fixture' }],
        programs: [{ id: program, athlete_user_id: athlete, athlete_name: 'Athlete Fixture', coach_user_id: coach,
          week_start: assignedDate, sent_at: '2026-12-07T12:00:00Z',
          sessions: [{ ...payload, id: workout, session_date: assignedDate }] }],
      }),
      ['POST /api/dashboard/program-sessions/' + workout + '/complete']: json({ completed_at: new Date().toISOString() }),
    },
  });
  await athletePage.addInitScript(value => { localStorage.setItem('mzactive-language-manual', value); window.print = () => { window.fixturePrint = true; }; }, lang);
  await seedSession(athletePage, { storage: 'session' });
  await athletePage.goto('/dashboard.html?program=' + program + '#athleteProgramHistory');
  await expect(athletePage).toHaveURL('/athlete-studio.html?program='+program);
  const calendar = athletePage.locator('#mzaAthleteCalendar');
  await expect(calendar).toBeVisible();
  await expect(calendar.locator('#linkedAthleteProgram')).toContainText('Athlete Fixture');
  await expect(calendar.locator('[data-athlete-date="' + assignedDate + '"]')).toHaveAttribute('aria-pressed','true');
  await calendar.getByRole('button', { name: t('Print this program / PDF', 'طباعة هذا البرنامج / PDF') }).click();
  const doc = athletePage.locator('#mzaWeeklyPlanDialog');
  await expect(doc.getByText('Athlete Fixture', { exact: true })).toBeVisible();
  const assignedLabel = new Intl.DateTimeFormat(t('en-GB','ar-QA'),{calendar:'gregory',timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}).format(new Date(assignedDate+'T00:00:00Z'));
  await expect(doc.locator('.mza-week-plan__range')).toContainText(assignedLabel);
  await expect(doc.getByRole('img', { name: 'MZActive' })).toBeVisible();
  await expect(doc.locator('.mza-week-plan')).toHaveAttribute('dir', t('ltr', 'rtl'));
  await assertPrescription(doc);
  await expect(doc.locator('.mza-athlete-exercise-list').getByText(technique, { exact: true })).toBeVisible();
  const namedDemo = { name: t('Watch demonstration on YouTube: ', 'شاهد شرح التمرين على يوتيوب: ') + exercise };
  await expect(doc.getByRole('link', namedDemo)).toHaveAttribute('href', clip);
  await doc.getByRole('button', { name: t('Print / Save as PDF', 'طباعة / حفظ بصيغة PDF') }).click();
  expect(await athletePage.evaluate(() => window.fixturePrint)).toBe(true);
  await athletePage.emulateMedia({ media: 'print' });
  await assertPrescription(athletePage.locator('#mzaWeeklyPlanPrint'));
  await athletePage.emulateMedia({ media: 'screen' });
  await doc.getByRole('button', { name: t('Close', 'إغلاق'), exact: true }).click();
  await calendar.locator('[data-athlete-date="' + assignedDate + '"]').click();
  await calendar.getByRole('button', { name: t('View workout', 'عرض الحصة') }).click();
  const details = athletePage.locator('#mzaAthleteWorkout');
  await expect(details.getByRole('link', namedDemo)).toHaveAttribute('href', clip);
  await assertPrescription(details);
  await expect(details.locator('.mza-athlete-exercise-list').getByText(technique, { exact: true })).toBeVisible();
  await details.getByLabel(t('Actual duration (min)', 'المدة الفعلية (دقائق)')).fill('35');
  await details.getByRole('button', { name: t('Mark completed / save log', 'تسجيل الحصة كمكتملة') }).click();
  await expect(calendar.getByText('1 / 1', { exact: true })).toBeVisible();
  expect(athleteMock.calls.find(x => x.path.endsWith('/complete'))?.body).toEqual({ completed: true, actual_km: 0, duration_minutes: 35 });
  assertOfflineSafe(coachMock);
  assertOfflineSafe(athleteMock);
});
}

test('a signed-out program link resumes after login and an unowned program stays unavailable', async ({page})=>{
 const link='/athlete-studio.html?program='+program;
 const mock=await installApiMock(page,{overrides:{
  'GET /api/me/access':json({account_type:'member',user:{id:athlete},dashboard_path:'/dashboard.html'}),
  'POST /api/auth/login':json({token:'e2e-only-program-session',account_type:'member',dashboard_path:'/dashboard.html'}),
  'GET /api/dashboard':json({role:'member',teams:[],programs:[]}),
 }});
 await page.goto(link);
 await expect(page).toHaveURL('/dashboard.html?program='+program+'#loginForm');
 await page.locator('#loginEmail').fill('athlete@example.invalid');
 await page.locator('#loginPassword').fill('synthetic-password');
 await page.locator('#loginForm button[type="submit"]').click();
 await expect(page).toHaveURL(link);
 await expect(page.getByText('This program is unavailable in your account.')).toBeVisible();
 await expect(page.locator('#linkedAthleteProgram')).toHaveCount(0);
 assertOfflineSafe(mock);
});
