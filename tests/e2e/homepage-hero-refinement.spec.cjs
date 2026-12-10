'use strict';

const { test, expect } = require('./pw.cjs');

const heroLinks = [
  ['Find a Coach', 'coaches.html'],
  ['Find a Pacer', 'pacer.html#champions'],
  ['Sign Up as a Coach', 'providers.html#provider-portal'],
  ['Join the Community', 'community.html'],
];

async function openHomepage(page, lang = 'en') {
  await page.addInitScript((language) => {
    localStorage.setItem('mzactive-language-manual', language);
    localStorage.setItem('mzactive-join-dialog-seen', '1');
    localStorage.setItem('mza-install-promo-dismissed', '1');
    sessionStorage.setItem('mza-install-promo-dismissed', '1');
  }, lang);
  await page.goto('/index.html?hero-verify=1');
  await expect(page.locator('.hero h1')).toBeVisible();
}

test('hero renders the two-part headline and responsive artwork without overflow', async ({ page }) => {
  await openHomepage(page);
  await expect(page.locator('.hero h1')).toHaveText('Find Your Coach. Elevate Your Performance.');
  await expect(page.locator('.hero-features li')).toHaveCount(4);
  const image = page.locator('.hero-image img');
  await expect.poll(() => image.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  await expect.poll(() => image.evaluate((img) => img.currentSrc)).toMatch(/mzactive-hero-sled-\d+w\.webp$/);

  const downloads = await page.evaluate(() =>
    performance.getEntriesByType('resource')
      .filter((entry) => entry.name.includes('/mzactive-hero-sled-'))
      .map((entry) => entry.decodedBodySize)
  );
  expect(downloads).toHaveLength(1);
  expect(downloads[0]).toBeGreaterThan(0);
  expect(downloads[0]).toBeLessThanOrEqual(120 * 1024);

  const layout = await page.locator('.hero').evaluate((hero) => {
    const art = hero.querySelector('.hero-image').getBoundingClientRect();
    const title = hero.querySelector('h1').getBoundingClientRect();
    return {
      heroWidth: hero.clientWidth,
      contentWidth: hero.scrollWidth,
      titleLeft: title.left,
      artLeft: art.left,
      artTop: art.top,
      titleTop: title.top,
      mobile: matchMedia('(max-width: 875px)').matches,
      actionHeights: [...hero.querySelectorAll('.hero-actions a')].map((link) => link.offsetHeight),
    };
  });
  expect(layout.contentWidth).toBeLessThanOrEqual(layout.heroWidth);
  if (layout.mobile) expect(layout.artTop).toBeLessThan(layout.titleTop);
  else expect(layout.artLeft).toBeLessThan(layout.titleLeft);
  for (const height of layout.actionHeights) expect(height).toBeGreaterThanOrEqual(44);
});

test('Arabic uses localized content, RTL button order and an English toggle', async ({ page }) => {
  await openHomepage(page, 'ar');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.locator('.hero h1')).toHaveText('اعثر على مدربك. ارتقِ بأدائك.');
  await expect(page.locator('.hero-description')).toContainText('تواصل مع مدربين معتمدين');
  await expect(page.locator('.hero-image img')).toHaveAttribute('alt', 'رياضية تدفع زلاجة أوزان تحت قوس ذهبي');
  const links = page.locator('.hero-actions a');
  await expect(links).toHaveText(['ابحث عن مدرب', 'ابحث عن مرافق', 'سجّل كمدرّب', 'انضم إلى المجتمع']);
  const positions = await links.evaluateAll((items) => items.map((link) => link.getBoundingClientRect().left));
  expect(positions[0]).toBeGreaterThan(positions[1]);
  expect(positions[2]).toBeGreaterThan(positions[3]);
  await page.getByRole('banner').getByRole('button', { name: /English/ }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('.hero h1')).toHaveText('Find Your Coach. Elevate Your Performance.');
});

test('all four hero links keep their destinations and keyboard access', async ({ page }) => {
  await openHomepage(page);
  const links = page.locator('.hero-actions a');
  await expect(links).toHaveCount(heroLinks.length);
  const secondary = page.locator('.hero-actions .hero-secondary');
  await expect(secondary).toHaveCount(2);
  for (const action of await secondary.all()) {
    await expect(action).toHaveCSS('background-color', 'rgb(16, 47, 53)');
    await expect(action).toHaveCSS('text-decoration-line', 'none');
    expect((await action.boundingBox()).height).toBeGreaterThanOrEqual(44);
  }

  for (const [name, href] of heroLinks) {
    const link = page.locator('.hero-actions').getByRole('link', { name, exact: true });
    await expect(link).toHaveAttribute('href', href);
    await link.focus();
    await expect(link).toBeFocused();
    expect(await link.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe('solid');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new URL(href, page.url()).href);
    await page.goto('/index.html?hero-verify=1');
  }
});

test('Isak leaves the hero buttons clear at the bottom of a phone screen', async ({ page }) => {
  await openHomepage(page);
  test.skip(!(await page.evaluate(() => matchMedia('(max-width:700px)').matches)), 'mobile-only clearance');
  await page.locator('.hero-actions').evaluate(element => element.scrollIntoView({block:'end'}));
  await expect(page.locator('body')).toHaveAttribute('data-isak-action-clearance','');
  await expect(page.locator('#mz-assistant-launcher')).toHaveCSS('visibility','hidden');
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator('body')).not.toHaveAttribute('data-isak-action-clearance','');
  await expect(page.locator('#mz-assistant-launcher')).toHaveCSS('visibility','visible');
});
