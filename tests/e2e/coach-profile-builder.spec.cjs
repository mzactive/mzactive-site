'use strict';

const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { test, expect } = require('./pw.cjs');
const { installApiMock, json } = require('./helpers.cjs');

const builder = '/coach-profile-builder.html';
const portrait = path.resolve(__dirname, '../../assets/brand/mzactive-logo.webp');

test('review mode edits, restores a photo, books and exports in Arabic on mobile', async ({ page }) => {
  const mock = await installApiMock(page);
  await page.goto(builder + '?demo=1');
  await expect(page.getByRole('heading', { name: 'Coach Profile Builder' })).toBeVisible();
  await page.getByRole('button', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
  await page.getByLabel('الاسم الكامل').fill('مدرب الاختبار');
  await page.getByLabel('صورة الملف الشخصي').setInputFiles(portrait);
  await expect(page.locator('#previewPhoto')).toBeVisible();
  await page.getByRole('button', { name: 'حفظ الملف' }).click();
  await expect(page.locator('#saveStatus')).toHaveText('تم حفظ الملف.');
  await page.reload();
  await expect(page.locator('#previewName')).toHaveText('مدرب الاختبار');
  await expect(page.locator('#previewPhoto')).toBeVisible();

  await page.getByRole('button', { name: 'اطلب جلسة تدريبية' }).click();
  await page.getByLabel('اسمك').fill('رياضي الاختبار');
  await page.getByLabel('هدفك التدريبي').fill('التحضير لنصف الماراثون');
  await page.getByRole('button', { name: 'إرسال طلب تجريبي' }).click();
  await expect(page.locator('#bookingStatus')).toHaveText('تم حفظ الطلب التجريبي في هذا المتصفح.');

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'تنزيل PNG' }).click(),
  ]);
  const png = await readFile(await download.path());
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1080, 1080]);
  expect(mock.calls).toEqual([]);
});

test('coach saves the same profile record and non-coach accounts are blocked', async ({ page }) => {
  const profile = {
    id: 'test-coach', provider_type: 'coach', status: 'approved',
    display_name: 'Test Coach', city: 'Doha', country: 'Qatar',
    specialties: ['Running'], languages: ['English'], program_durations: [1],
    public_fields: ['bio'], social_links: ['https://example.com/coach'],
    whatsapp_number: '12025550123', whatsapp_public: 1,
    updated_at: '2026-11-30T00:00:00.000Z', submission_state: 'submitted',
  };
  const mock = await installApiMock(page, {
    profile,
    overrides: {
      'POST /api/auth/login': json({ token: 'synthetic-coach-session', account_type: 'provider', dashboard_path: '/dashboard.html' }),
      'GET /api/me/access': json({ account_type: 'provider', dashboard_path: '/dashboard.html' }),
      'GET /api/me/profile': (_ctx, state) => json({ profile: state.profile }),
      'GET /api/providers/test-coach': json({ provider: profile }),
      'PUT /api/me/profile': (ctx, state) => {
        expect(ctx.body.expected_updated_at).toBe(state.profile.updated_at);
        expect(ctx.body.provider_type).toBe('coach');
        expect(ctx.body.public_fields).toEqual(['bio']);
        expect(ctx.body.social_links).toEqual(profile.social_links);
        expect(ctx.body.whatsapp_number).toBe('+12025550123');
        const updated_at = '2026-11-30T00:01:00.000Z';
        state.profile = { ...state.profile, ...ctx.body, updated_at };
        return json({ status: 'approved', submission_state: 'submitted', updated_at });
      },
    },
  });
  await page.goto(builder);
  await page.getByRole('link', { name: 'Sign in as a coach' }).click();
  await page.locator('#loginEmail').fill('coach@example.invalid');
  await page.locator('#loginPassword').fill('synthetic-password');
  await page.locator('#loginForm button[type="submit"]').click();
  await expect(page).toHaveURL(new RegExp(builder.replace('.', '\\.') + '$'));
  await expect(page.getByRole('link', { name: 'View public profile' })).toHaveAttribute('href', 'coach.html?id=test-coach');
  await expect(page.getByRole('button', { name: 'Copy booking link' })).toBeVisible();
  await expect(page.locator('#bookingUrl')).toHaveValue(/coach\.html\?id=test-coach&contact=coaching$/);
  await page.getByLabel('Full name').fill('Updated Coach');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.locator('#saveStatus')).toHaveText('Profile saved.');
  await page.reload();
  await expect(page.getByLabel('Full name')).toHaveValue('Updated Coach');
  mock.profile = { provider_type: 'pacer' };
  await page.reload();
  await expect(page.locator('#gateStatus')).toContainText('requires a coach profile');
  await expect(page.getByRole('button', { name: 'Save profile' })).toBeHidden();
  expect(mock.calls.filter(call => call.method === 'PUT')).toHaveLength(1);
});

test('shared booking link opens the existing public request form for athletes', async ({ page }) => {
  const profile = {
    id: 'aaaaaaaa-1111-4111-8111-111111111111', provider_type: 'coach', display_name: 'Test Coach',
    status: 'approved', program_durations: [1, 3],
  };
  const mock = await installApiMock(page, {
    overrides: {
      'GET /api/providers/aaaaaaaa-1111-4111-8111-111111111111': json({ provider: profile }),
      'POST /api/bookings': json({ request_id: 'synthetic-booking' }, 201),
    },
  });
  await page.goto('/coach.html?id=aaaaaaaa-1111-4111-8111-111111111111&contact=coaching');
  const booking = page.getByRole('dialog');
  await expect(booking).toBeVisible();
  await booking.getByLabel('Your name').fill('Test Athlete');
  await booking.getByLabel('Mobile number').fill('+97455555555');
  await booking.getByLabel('Program length').selectOption('3');
  await booking.getByLabel('What would you like to work on?').fill('Marathon preparation');
  await booking.locator('[name="consent"]').check();
  await booking.getByRole('button', { name: 'Send request' }).click();
  await expect(booking.locator('#contactStatus')).toContainText('Request sent.');
  expect(mock.calls.find(call => call.method === 'POST' && call.path === '/api/bookings').body).toMatchObject({
    provider_id: 'aaaaaaaa-1111-4111-8111-111111111111', session_type: 'training', program_duration_months: 3,
  });
});

test('an approved coach uploads a portrait without losing the booking link or Studio access', async ({ page }) => {
  const profile = {
    id: 'aaaaaaaa-1111-4111-8111-111111111111',
    provider_type: 'coach', status: 'approved', verified: true,
    display_name: 'Self-service Coach', city: 'Doha', country: 'Qatar',
    specialties: ['Running'], languages: ['English'], program_durations: [1],
    public_fields: ['profile_photo', 'bio'], social_links: [],
    updated_at: '2026-12-07T00:00:00.000Z', submission_state: 'submitted',
  };
  const mock = await installApiMock(page, {
    session: true,
    profile,
    overrides: {
      'GET /api/me/access': json({ account_type: 'provider', user: { id: 'e2e-coach' } }),
      'GET /api/me/profile': (_ctx, state) => json({ profile: state.profile }),
      ['GET /api/providers/' + profile.id]: (_ctx, state) => json({ provider: state.profile }),
      'PUT /api/me/profile/photo': (ctx, state) => {
        const updated_at = '2026-12-07T00:01:00.000Z';
        state.profile = { ...state.profile, has_profile_photo: true, updated_at };
        return json({ status: state.profile.status, photo_uploaded: true, updated_at });
      },
    },
  });
  await page.addInitScript(() => sessionStorage.setItem('mzactive-provider-session', 'e2e-only-mock-token-not-a-secret'));
  await page.goto(builder);
  await expect(page.getByRole('link', { name: 'View public profile' })).toBeVisible();
  await page.getByLabel('Profile photo').setInputFiles(portrait);
  await page.getByRole('button', { name: 'Save photo only' }).click();
  await expect(page.locator('#saveStatus')).toHaveText('Profile photo updated.');
  await expect(page.getByRole('button', { name: 'Copy booking link' })).toBeVisible();
  await page.goto('/coach-studio.html?view=profile');
  await expect(page.locator('#studio')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Self-service Coach' })).toBeVisible();
  expect(mock.calls.filter(call => call.method === 'PUT').map(call => call.path)).toEqual(['/api/me/profile/photo']);
});
