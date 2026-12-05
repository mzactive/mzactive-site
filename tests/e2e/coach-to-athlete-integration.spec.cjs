'use strict';

const { test, expect } = require('./pw.cjs');
const { installApiMock, json, seedSession, assertOfflineSafe } = require('./helpers.cjs');

const coach = 'e2e-coach';
const athlete = '11111111-1111-4111-8111-111111111111';
const program = '33333333-3333-4333-8333-333333333333';
const workout = '44444444-4444-4444-8444-444444444444';
const clip = 'https://www.youtube.com/watch?v=nfX7IFK9UNI';

test('one approved Coach Studio workout reaches the athlete, PDF and completion log', async ({ page, context }) => {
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
  const day = page.locator('#calendarGrid .day').first();
  const assignedDate = await day.getAttribute('data-date');
  await day.getByRole('button', { name: '+ Workout', exact: true }).click();
  const editor = page.locator('#dialog');
  await editor.getByLabel('Coach instructions').fill('Studio strength fixture');
  await editor.locator('details').filter({ hasText: 'Exercise library' }).evaluate(el => { el.open = true; });
  await editor.getByLabel('Add exercise').fill('Goblet squat');
  await editor.getByRole('button', { name: /Goblet squat/ }).click();
  await editor.getByLabel('Sets', { exact: true }).fill('3');
  await editor.getByLabel('Reps', { exact: true }).fill('8');
  await expect(editor.getByRole('link', { name: /Preview video/ })).toHaveAttribute('href', clip);
  await editor.getByRole('button', { name: 'Save workout' }).click();
  expect(coachMock.calls.filter(x => x.method === 'POST' && x.path.includes('/api/dashboard/programs'))).toHaveLength(0);
  await page.getByRole('button', { name: 'Send to my athlete', exact: true }).click();
  await editor.getByLabel('Athlete phone (required by current program API)').fill('+97455555555');
  await editor.getByRole('button', { name: 'Publish to athlete' }).click();
  await expect(editor).toBeHidden();
  const calls = coachMock.calls.filter(x => x.method === 'POST' && x.path.includes('/api/dashboard/programs'));
  expect(calls).toHaveLength(2);
  expect(calls[1].body.athlete_user_id).toBe(athlete);
  const payload = calls[0].body.weeks[0].sessions[0];
  expect(payload.details).toContain(clip);

  const athletePage = await context.newPage();
  const athleteMock = await installApiMock(athletePage, {
    overrides: {
      'GET /api/me/access': json({ account_type: 'member', user: { id: athlete }, dashboard_path: '/dashboard.html' }),
      'GET /api/me/sports-profile': json({ profile: { user_id: athlete, display_name: 'Athlete Fixture' } }),
      'GET /api/dashboard': json({
        role: 'member', teams: [], connectedCoaches: [{ coach_user_id: coach, status: 'accepted', display_name: 'Coach Fixture' }],
        programs: [{ id: program, athlete_user_id: athlete, coach_user_id: coach, week_start: assignedDate,
          sessions: [{ ...payload, id: workout, session_date: assignedDate }] }],
      }),
      ['POST /api/dashboard/program-sessions/' + workout + '/complete']: json({ completed_at: new Date().toISOString() }),
    },
  });
  await athletePage.addInitScript(() => { window.print = () => { window.fixturePrint = true; }; });
  await seedSession(athletePage, { storage: 'session' });
  await athletePage.goto('/athlete-studio.html');
  const calendar = athletePage.locator('#mzaAthleteCalendar');
  await expect(calendar).toBeVisible();
  await calendar.getByRole('button', { name: 'Weekly plan PDF' }).click();
  const doc = athletePage.locator('#mzaWeeklyPlanDialog');
  await expect(doc.getByText('Athlete Fixture', { exact: true })).toBeVisible();
  await expect(doc.getByRole('img', { name: 'MZActive' })).toBeVisible();
  const namedDemo = { name: 'Watch demonstration on YouTube: Goblet squat' };
  await expect(doc.getByRole('link', namedDemo)).toHaveAttribute('href', clip);
  await doc.getByRole('button', { name: 'Print / Save as PDF' }).click();
  expect(await athletePage.evaluate(() => window.fixturePrint)).toBe(true);
  await doc.getByRole('button', { name: 'Close', exact: true }).click();
  await calendar.locator('[data-athlete-date="' + assignedDate + '"]').click();
  await calendar.getByRole('button', { name: 'View workout' }).click();
  const details = athletePage.locator('#mzaAthleteWorkout');
  await expect(details.getByRole('link', namedDemo)).toHaveAttribute('href', clip);
  await details.getByRole('button', { name: 'Mark completed / save log' }).click();
  await expect(calendar.getByText('1 / 1', { exact: true })).toBeVisible();
  expect(athleteMock.calls.find(x => x.path.endsWith('/complete'))?.body.completed).toBe(true);
  assertOfflineSafe(coachMock);
  assertOfflineSafe(athleteMock);
});
