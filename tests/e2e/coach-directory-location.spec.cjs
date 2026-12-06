'use strict';
const { test, expect } = require('./pw.cjs');
const { installApiMock, json, assertOfflineSafe } = require('./helpers.cjs');

const id = '44444444-4444-4444-8444-444444444444';
for (const lang of ['en', 'ar']) {
  test('homepage visitor can use the displayed location and reach the public booking dialog (' + lang + ')', async ({ page }) => {
    const ar = lang === 'ar';
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(value => localStorage.setItem('mzactive-language-manual', value), lang);
    const coach = {
      id, display_name: 'Fixture Running Coach', city: ar ? 'الدوحة' : 'Doha', country: ar ? 'قطر' : 'Qatar',
      provider_type: 'coach', verified: true, specialties: ['Running'], public_fields: ['city', 'specialties']
    };
    const hiddenCity = { ...coach, id: '55555555-5555-4555-8555-555555555555', display_name: 'Fixture Hidden Location', public_fields: ['specialties'] };
    const mock = await installApiMock(page, {
      overrides: {
        'GET /api/providers': json({ providers: [coach, hiddenCity] }),
        ['GET /api/providers/' + id]: json({ provider: coach }),
      }
    });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('dir', ar ? 'rtl' : 'ltr');
    await page.locator('.hero-actions a[href="coaches.html"]').click();
    await expect(page).toHaveURL(/coaches\.html$/);
    await expect(page.locator('html')).toHaveAttribute('dir', ar ? 'rtl' : 'ltr');
    const card = page.locator('#coach-' + id);
    const label = coach.city + ', ' + coach.country;
    await expect(card.getByText(label, { exact: true })).toBeVisible();
    await page.locator('#advancedFilters summary').click();
    await page.locator('#locationSearch').fill(label);
    await page.locator('#searchForm button[type="submit"]').click();
    await expect(page).toHaveURL(/coaches\.html\?/);
    expect(new URL(page.url()).searchParams.get('location')).toBe(label);
    await expect(card.getByRole('heading', { name: coach.display_name })).toBeVisible();
    await expect(page.getByRole('heading', { name: hiddenCity.display_name })).toHaveCount(0);
    await card.locator('a[href*="contact=coaching"]').click();
    await expect(page.locator('#coachContact')).toBeVisible();
    expect(mock.calls.filter(call => call.method !== 'GET')).toHaveLength(0);
    assertOfflineSafe(mock);
  });
}
