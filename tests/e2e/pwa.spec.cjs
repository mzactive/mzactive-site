'use strict';

const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { test, expect } = require('./pw.cjs');
const { assertOfflineSafe, installApiMock } = require('./helpers.cjs');

test.use({ serviceWorkers: 'allow' });

const workerSource = readFileSync(resolve(__dirname, '../../sw.js'), 'utf8');
const previousCache = 'mza-shell-e2e-previous';
const previousWorker = workerSource.replace(/const CACHE = '[^']+'/,
  `const CACHE = '${previousCache}'`);

test('a PWA update stays silent while a Pacer signup form is open', async ({ page, context }) => {
  let workerScript = previousWorker;
  await context.route('**/sw.js*', route => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: workerScript,
  }));

  const registerPage = '/pacer-register.html';
  const mock = await installApiMock(page);
  await page.goto(registerPage);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await page.locator('#display_name').fill('Test Pacer');
  await page.locator('#email').fill('test@example.invalid');

  workerScript = workerSource;
  await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
  await expect.poll(() => page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return registration.waiting?.state;
  })).toBe('installed');
  await expect(page.locator('.mza-update-banner')).toHaveCount(0);
  await expect(page.locator('#display_name')).toHaveValue('Test Pacer');
  await expect(page.locator('#email')).toHaveValue('test@example.invalid');
  await expect.poll(() => page.evaluate(name => caches.has(name), previousCache)).toBe(true);
  assertOfflineSafe(mock);

  await page.close();
  const returningPage = await context.newPage();
  const returningMock = await installApiMock(returningPage);
  await returningPage.goto(registerPage);
  await expect.poll(() => returningPage.evaluate(async name => {
    return Boolean(navigator.serviceWorker.controller) && !(await caches.has(name));
  }, previousCache)).toBe(true);
  await expect(returningPage.locator('#display_name')).toBeVisible();
  await expect(returningPage.locator('.mza-update-banner')).toHaveCount(0);
  assertOfflineSafe(returningMock);
});
