'use strict';

const { test, expect } = require('./pw.cjs');
const { assertOfflineSafe, installApiMock, json } = require('./helpers.cjs');

const preview = {
  level: 'beginner', target: '10K',
  summary: 'Self-reported beginner runner training about 15 km/week.',
  paceAnalysis: 'Current benchmark 5:30/km from comfortable pace.',
  assumptions: ['Self-reported only.', 'Rounded to 5 seconds.', 'Educational guidance.'],
  paces: { currentPace: 330, easy: [378, 420], long: [360, 400], tempo: null, interval: null, targetPace: 300, targetPaceLabel: '5:00/km', targetKm: 10, targetSeconds: 3000 },
  heart: { method: 'effort', note: 'Use the talk test.' },
  goalAssessment: { status: 'ambitious', text: 'Your goal is ambitious relative to the recent evidence.' },
  weekPlan: [{ day_key: 'monday', sport: 'run', detail: 'Easy 2-4 km.' }],
  advice: [{ title: 'Your Priority', text: 'Build a consistent easy-run base.' }],
  racePrep: { target: '10K', weeks: 3, items: ['Stay relaxed at the start.'] },
  raceCard: { distance: 10, targetTime: '50:00', pace: '5:00/km', splitsLabel: 'Mathematical splits', splits: [{ label: '0–1 km', time: '5:00', cumulative: '5:00' }], strategy: 'Start controlled.', warmup: '10 minutes easy.' },
};
const assessment = { experience: 'beginner', goal: 'time', target_distance: '10K', target_time: '50:00', frequency: 3, weekly_km: 15, days: ['monday', 'wednesday', 'saturday'] };
const plan = { assessment, preview, program: { id: 'plan-e2e', sessions: [{ id: 'session-e2e', session_code: 'RIQ-01', day_key: 'monday', details: 'Easy 2-4 km', completed_at: null }] }, shares: [], advice: [], race_results: [] };

test('guest assessment shows full results before optional account creation', async ({ page }) => {
  const mock = await installApiMock(page, {
    overrides: {
      'POST /api/run-iq/preview': json({ assessment, preview }),
      'GET /api/run-iq/coaches': json({ coaches: [{ id: 'coach-e2e', display_name: 'E2E Running Coach', city: 'Doha', country: 'Qatar', specialties: ['Running'], services: [], languages: [], profile_url: 'coach.html?id=coach-e2e' }] }),
      'POST /api/auth/register': json({ token: 'e2e-token', user: { id: 'e2e-member' }, account_type: 'member' }),
      'POST /api/run-iq/save': json({ saved: true, program_id: 'plan-e2e', week_start: '2026-11-23', sessions: 1 }),
      'GET /api/run-iq/me': json(plan),
      'POST /api/run-iq/race-result': json({ saved: true, result: { summary: 'Completed 10K.', recovery: '3-5 lighter days.' } }),
    },
  });
  await page.goto('/run-iq.html');
  await page.locator('#fullAssessmentLabel').click();

  await expect(page.locator('#signupSection')).toBeHidden();
  await page.locator('#levelOptions button[data-value="beginner"]').click();
  await page.locator('#nextButton').click();
  await page.locator('#goalOptions button[data-value="time"]').click();
  await page.locator('#nextButton').click();
  await page.locator('#recentDistance').fill('10K');
  await page.locator('#recentTime').fill('55:00');
  await page.locator('#nextButton').click();
  await expect(page.locator('#city')).toBeHidden();
  await page.locator('#qPrefs').click();
  await expect(page.locator('#city')).toBeVisible();
  await page.locator('#qPrefs').click();
  await page.getByRole('button', { name: 'See My Results' }).click();

  await expect(page.locator('#resultsSection')).toBeVisible();
  await expect(page.locator('#dashboard')).toContainText('Self-reported beginner runner');
  await expect(page.locator('#paceCards')).toContainText('5:00/km');
  await expect(page.locator('#adviceCards')).toContainText('Build a consistent easy-run base');
  await expect(page.locator('#raceCard')).toContainText('50:00');
  await expect(page.locator('#signupSection')).toBeVisible();
  await expect(page.locator('#saveForm')).toBeHidden();
  await expect(page.locator('#coachGrid')).toContainText('E2E Running Coach');
  await expect(page.locator('#feedbackCard')).toBeVisible();
  await expect(page.locator('#feedbackOptions')).toContainText('Yes');
  await page.locator('#feedbackOptions button[data-rating="yes"]').click();
  await page.locator('#feedbackComment').fill('Clear results');
  await page.locator('#feedbackSend').click();
  await expect(page.locator('#feedbackStatus')).toContainText('Thank you');
  await expect.poll(() => mock.calls.some(call => call.method === 'POST' && call.path === '/api/run-iq/feedback' && call.body?.rating === 'yes')).toBe(true);
  await expect.poll(() => mock.calls.some(call => call.method === 'POST' && call.path === '/api/run-iq/events' && call.body?.event_name === 'page_view')).toBe(true);

  await page.locator('#revealSave').click();
  await expect(page.locator('#saveForm')).toBeVisible();
  await page.locator('#saveName').fill('E2E Runner');
  await page.locator('#saveEmail').fill('runner@example.invalid');
  await page.locator('#savePassword').fill('local-run-iq-password');
  await page.locator('#saveConsent').check();
  await page.locator('#saveButton').click();
  await expect(page.locator('#planResult')).toBeVisible();
  await expect(page.locator('#planSessions')).toContainText('RIQ-01');
  await expect.poll(() => mock.calls.some(call => call.method === 'POST' && call.path === '/api/run-iq/save')).toBe(true);

  await page.locator('#actualDistance').fill('10K');
  await page.locator('#actualTime').fill('52:30');
  await page.locator('#raceButton').click();
  await expect(page.locator('#raceOutcome')).toContainText('Completed 10K');
  assertOfflineSafe(mock);
});

test('Help Me Choose suggests a conservative level and can be accepted', async ({ page }) => {
  const mock = await installApiMock(page, {
    overrides: {
      'POST /api/run-iq/preview': json({ assessment: {}, preview: { level: 'advanced', target: '10K', summary: 'Advanced preview', assumptions: [], paces: {}, heart: {}, goalAssessment: { text: '' }, weekPlan: [], advice: [], raceCard: null } }),
      'GET /api/run-iq/coaches': json({ coaches: [] }),
    },
  });
  await page.goto('/run-iq.html');
  await page.locator('#fullAssessmentLabel').click();
  await page.locator('#levelOptions button[data-value="help"]').click();
  await expect(page.locator('#levelHelper')).toBeVisible();
  await page.locator('.helper-choice[data-group="freq"][data-value="low"]').click();
  await page.locator('.helper-choice[data-group="distance"][data-value="short"]').click();
  await page.locator('.helper-choice[data-group="experience"][data-value="new"]').click();
  await expect(page.locator('.helper-result')).toContainText('Beginner');
  await page.getByRole('button', { name: 'Change my answers' }).click();
  await page.locator('.helper-choice[data-group="freq"][data-value="high"]').click();
  await page.locator('.helper-choice[data-group="distance"][data-value="long"]').click();
  await page.locator('.helper-choice[data-group="experience"][data-value="structured"]').click();
  await expect(page.locator('.helper-result')).toContainText('Advanced');
  await page.getByRole('button', { name: 'Use this level' }).click();
  await expect(page.locator('#levelOptions button[data-value="advanced"]')).toHaveClass(/on/);
  await page.locator('#nextButton').click();
  await page.locator('#goalOptions button[data-value="fitness"]').click();
  await page.locator('#nextButton').click();
  await page.locator('#nextButton').click();
  await page.locator('#nextButton').click();
  await expect.poll(() => mock.calls.some(call => call.method === 'POST' && call.path === '/api/run-iq/preview' && call.body?.experience === 'advanced')).toBe(true);
  assertOfflineSafe(mock);
});

test('Arabic Run IQ renders RTL with translated step cards', async ({ page }) => {
  const mock = await installApiMock(page, { overrides: { 'GET /api/run-iq/coaches': json({ coaches: [] }) } });
  await page.addInitScript(() => { try { localStorage.setItem('mzactive-language-manual', 'ar'); } catch {} });
  await page.goto('/run-iq.html');
  await page.locator('#fullAssessmentLabel').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('body')).toHaveClass(/rtl/);
  await expect(page.locator('#levelOptions')).toContainText('مبتدئ');
  await expect(page.locator('#levelOptions')).toContainText('ساعدني في الاختيار');
  await page.locator('#levelOptions button[data-value="help"]').click();
  await expect(page.locator('#levelHelper')).toContainText('ثلاثة أسئلة قصيرة');
  assertOfflineSafe(mock);
});

test('first visit shows a two-field pace estimate and keeps the full assessment optional',async({page})=>{
  const {cleanAssessment,analyzeAssessment}=await import('../../backend/run-iq.js');
  const mock=await installApiMock(page,{overrides:{'POST /api/run-iq/preview':({body})=>json({preview:analyzeAssessment(cleanAssessment(body))})}});
  await page.goto('/run-iq.html');
  await expect(page.getByRole('heading',{name:'Find your easy-run pace'})).toBeVisible();
  await expect(page.locator('#quickPaceForm input, #quickPaceForm select')).toHaveCount(2);
  await expect(page.locator('#levelOptions')).toBeHidden();
  await page.getByLabel('Race distance').selectOption('10K');
  await page.getByLabel('Finish time').fill('50:70');
  await page.getByRole('button',{name:'Get my pace'}).click();
  await expect(page.locator('#quickStatus')).toContainText('Enter a finish time');
  expect(mock.calls.filter(c=>c.path==='/api/run-iq/preview')).toHaveLength(0);
  await page.getByLabel('Finish time').fill('50:00');
  await page.getByRole('button',{name:'Get my pace'}).click();
  await expect(page.locator('#quickEasyRange')).toHaveText('5:55–6:35 min/km');
  await expect(page.locator('#quickResult')).not.toContainText('Long run');
  await expect(page.locator('#signupSection')).toBeHidden();
  const sent=mock.calls.find(c=>c.path==='/api/run-iq/preview');
  expect(sent.body).toEqual({experience:'beginner',goal:'fitness',recent_distance:'10K',recent_time:'50:00',recent_when:'recent'});
  expect(mock.calls.filter(c=>c.path==='/api/auth/register'||c.path==='/api/run-iq/save')).toHaveLength(0);
  await page.locator('#fullAssessmentLabel').click();
  await expect(page.locator('#recentTime')).toHaveValue('50:00');
  await expect(page.locator('#levelOptions')).toBeVisible();
  assertOfflineSafe(mock);
});
test('quick pace route renders Arabic RTL and accepts Arabic numerals',async({page})=>{
  const {cleanAssessment,analyzeAssessment}=await import('../../backend/run-iq.js');
  const mock=await installApiMock(page,{overrides:{'POST /api/run-iq/preview':({body})=>json({preview:analyzeAssessment(cleanAssessment(body))})}});
  await page.addInitScript(()=>localStorage.setItem('mzactive-language-manual','ar'));
  await page.goto('/run-iq.html');
  await expect(page.locator('html')).toHaveAttribute('dir','rtl');
  await expect(page.getByRole('heading',{name:'اعرف وتيرتك للجري السهل'})).toBeVisible();
  await page.getByLabel('مسافة السباق').selectOption('10K');
  await page.getByLabel('زمن الإنهاء').fill('٥٠:٠٠');
  await page.getByRole('button',{name:'احسب وتيرتي'}).click();
  await expect(page.locator('#quickEasyRange')).toHaveText('5:55–6:35 د/كم');
  await expect(page.locator('#fullAssessment')).not.toHaveAttribute('open','');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
  assertOfflineSafe(mock);
});

test('race finish calculator is local, preserves easy entry and offers optional exact splits',async({page})=>{
  const mock=await installApiMock(page);
  await page.setViewportSize({width:390,height:844});
  await page.goto('/run-iq.html');
  await page.getByLabel('Finish time').fill('50:00');
  await page.getByRole('button',{name:'Race finish time'}).click();
  await expect(page.getByRole('heading',{name:'Calculate your finish time'})).toBeVisible();
  await expect(page.locator('#assessment')).toBeHidden();
  await page.getByLabel('Minutes',{exact:true}).fill('0');
  await page.getByRole('button',{name:'Calculate finish times'}).click();
  await expect(page.locator('#racePaceStatus')).toContainText('greater than zero');
  await page.getByLabel('Minutes',{exact:true}).fill('5');
  await page.getByRole('button',{name:'Calculate finish times'}).click();
  const finish=page.locator('#raceFinishRows');
  await expect(finish.getByRole('row')).toHaveCount(6);
  await expect(finish.getByRole('button',{name:/^5 km .*25:00/})).toBeVisible();
  await expect(finish.getByRole('button',{name:/^10 km .*50:00/})).toBeVisible();
  const marathon=finish.getByRole('button',{name:/^Marathon .*3:30:59/});
  const marathonSplits=page.locator('#raceFinishRows-marathon-splits');
  await expect(marathon).toHaveAttribute('aria-expanded','false');
  await expect(marathonSplits.locator('tbody tr')).toHaveCount(0);
  await marathon.getByText('3:30:59',{exact:true}).click();
  await expect(marathon).toHaveAttribute('aria-expanded','true');
  await expect(marathonSplits.locator('tbody tr')).toHaveCount(43);
  await expect(marathonSplits.locator('tbody tr').last()).toHaveText(/42\.195 km.*3:30:59/);
  await marathon.press('Enter');
  await expect(marathonSplits).toBeHidden();
  await expect(marathon).toBeFocused();
  await expect(page.locator('#racePaceDetails')).not.toHaveAttribute('open','');
  await page.getByText('Compare nearby paces',{exact:true}).click();
  await expect(page.locator('#raceCompareHead')).toHaveText('Distance4:004:305:005:306:00');
  await expect(page.locator('#raceCompareHead .selected-pace')).toHaveText('5:00');
  await page.locator('#raceCompareRows').getByRole('button',{name:/^Marathon/}).click();
  await expect(page.locator('#raceCompareRows-marathon-splits tbody tr')).toHaveCount(43);
  await expect(page.locator('#raceCompareRows-marathon-splits tbody tr').last()).toContainText('3:30:59');
  const km=page.getByRole('radio',{name:'min/km'}),mi=page.getByRole('radio',{name:'min/mi'});
  await expect(page.getByRole('group',{name:'Pace unit'})).toBeVisible();
  await expect(km).toBeVisible();await expect(mi).toBeVisible();await expect(km).toBeChecked();
  for(const width of [320,390,430]){
    await page.setViewportSize({width,height:844});
    const rail=await page.locator('.pace-unit-options').boundingBox();
    const kmTarget=await km.boundingBox(),miTarget=await mi.boundingBox(),cta=await page.locator('#calculateRace').boundingBox();
    expect(kmTarget.height).toBeGreaterThanOrEqual(44);expect(miTarget.height).toBeGreaterThanOrEqual(44);
    expect(kmTarget.y).toBe(miTarget.y);
    expect(rail.width).toBeGreaterThanOrEqual(150);expect(rail.width).toBeLessThanOrEqual(180);
    expect(cta.width).toBeGreaterThan(rail.width);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
  }
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:'reduce',forcedColors:'active'});
  expect(await page.locator('#calculateRace').evaluate(b=>getComputedStyle(b).transitionDuration)).toBe('0s');
  expect(await page.locator('#paceKm').evaluate(x=>getComputedStyle(x).backgroundColor)).not.toBe(await page.locator('#paceMi').evaluate(x=>getComputedStyle(x).backgroundColor));
  await page.emulateMedia({reducedMotion:'no-preference',forcedColors:'none'});
  await km.focus();await km.press('ArrowRight');
  await expect(mi).toBeChecked();
  await expect(page.locator('#racePaceResults')).toBeHidden();
  await page.getByLabel('Minutes',{exact:true}).fill('8');
  await page.getByRole('button',{name:'Calculate finish times'}).click();
  await expect(page.locator('#raceCompareRows .race-race-entry').filter({hasText:'10 miles'}).locator('.selected-pace')).toHaveText('1:20:00');
  await page.locator('#raceCompareRows').getByRole('button',{name:/^10 miles/}).click();
  await expect(page.locator('#raceCompareRows-10mi-splits tbody tr')).toHaveCount(10);
  await expect(page.locator('#raceCompareRows-10mi-splits tbody tr').last()).toContainText('10 mi');
  await page.getByRole('button',{name:'Easy-run pace'}).click();
  await expect(page.getByLabel('Finish time')).toHaveValue('50:00');
  await expect(page.locator('#assessment')).toBeVisible();
  expect(mock.calls.filter(c=>c.path==='/api/run-iq/preview')).toHaveLength(0);
  expect(await page.locator('header .main-nav').evaluate(nav=>nav.scrollWidth<=nav.clientWidth+1)).toBe(true);
  assertOfflineSafe(mock);
});
test('race finish times support Arabic numerals and compact RTL',async({page})=>{
  const mock=await installApiMock(page);
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>localStorage.setItem('mzactive-language-manual','ar'));
  await page.goto('/run-iq.html');
  await expect(page.locator('html')).toHaveAttribute('dir','rtl');
  await page.getByRole('button',{name:'زمن إنهاء السباق'}).click();
  await expect(page.getByRole('radio',{name:'دقيقة / كم'})).toBeVisible();
  await expect(page.getByRole('radio',{name:'دقيقة / ميل'})).toBeVisible();
  await expect(page.getByRole('radio',{name:'دقيقة / كم'})).toBeChecked();
  await page.getByLabel('دقائق',{exact:true}).fill('٧');
  await page.getByLabel('ثوانٍ',{exact:true}).fill('٠٠');
  await page.getByRole('button',{name:'احسب أزمنة الإنهاء'}).click();
  const arabicRace=page.locator('#raceFinishRows').getByRole('button',{name:/^ماراثون .*4:55:22/});
  await arabicRace.click();
  await expect(page.locator('#raceFinishRows-marathon-splits tbody tr')).toHaveCount(43);
  await expect(page.locator('#raceFinishRows-marathon-splits tbody tr').last()).toContainText('4:55:22');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
  expect(mock.calls.filter(c=>c.path==='/api/run-iq/preview')).toHaveLength(0);
  assertOfflineSafe(mock);
});

test('race finish comparison is expanded on desktop with selected pace highlighted',async({page})=>{
  const mock=await installApiMock(page);
  await page.setViewportSize({width:1200,height:900});
  await page.goto('/run-iq.html');
  await page.getByRole('button',{name:'Race finish time'}).click();
  await page.getByLabel('Minutes',{exact:true}).fill('7');
  await page.getByRole('button',{name:'Calculate finish times'}).click();
  await expect(page.locator('#racePaceDetails')).toHaveAttribute('open','');
  await expect(page.locator('#raceCompareRows .race-inline-splits:visible')).toHaveCount(0);
  await expect(page.locator('#racePaceSummary')).toHaveText('7:00 min/km');
  await expect(page.locator('#raceCompareHead .selected-pace')).toHaveText('7:00');
  await expect(page.locator('#raceCompareRows .race-race-entry').filter({hasText:/^Marathon/}).locator('.selected-pace')).toHaveText('4:55:22');
  await page.locator('#raceCompareRows').getByRole('button',{name:/^Marathon/}).click();
  await expect(page.locator('#raceCompareRows-marathon-splits tbody tr')).toHaveCount(43);
  await expect(page.locator('#raceFinishRows')).toBeHidden();
  const race=await page.locator('#racePaceResults').boundingBox();
  expect(race.width).toBeGreaterThan(800);
  expect(Math.abs(race.x+race.width/2-600)).toBeLessThan(15);
  assertOfflineSafe(mock);
});
