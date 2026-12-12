'use strict';
const { test, expect } = require('./pw.cjs');
const { assertOfflineSafe, communityFixture, communityEventFixture, installApiMock, json, seedSession } = require('./helpers.cjs');

const id = 'a1000000-0000-4000-8000-000000000001';
const secondId = 'a1000000-0000-4000-8000-000000000002';
const invite = '/community.html#qatar-running-clubs';
const list = '/api/community/qatar-running';
const guest = { member: false, owner: false, can_manage: false, can_post: false };
const title = 'Friday Corniche Run';
const club = { id, name: 'Corniche Running Crew', location: 'Doha', description: 'Easy weekly runs.' };
const second = { ...club, id: secondId, name: 'Lusail Running Crew', location: 'Lusail' };
const startsAt = '2027-01-15T03:30:00.000Z';
const runId = 'b1000000-0000-4000-8000-000000000001';
const event = { id: runId, club_id: id, club_name: club.name, starts_at: startsAt, location: 'Corniche Park', title, description: 'Meet by the public gate.' };

test('shared invite opens Arabic hub with public club attribution, search and a meetup link', async ({ page }) => {
  await page.addInitScript(() => {
    if (!window.localStorage.getItem('mzactive-language-manual')) window.localStorage.setItem('mzactive-language-manual', 'ar');
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: value => { window.copiedClubLink = value; } } });
  });
  const mock = await installApiMock(page, {
    communityDetail: communityFixture({ ...club, viewer: guest }),
    communityEvents: [communityEventFixture({ title, location: event.location, starts_at: startsAt })],
    overrides: {
      ['GET ' + list + '/clubs/' + id]: json({ club, events: [event], posts: [{ title: 'Club training announcement', summary: 'Public club details.' }] }),
      ['GET ' + list]: ({ query }) => query.view === 'runs' ? json({ events: query.day === '2027-01-15' && query.place === 'Corniche' ? [event] : [] })
        : query.q ? json({ clubs: [second], next_offset: null })
        : query.offset ? json({ clubs: [second], next_offset: null })
          : json({ clubs: [club], events: [event], updates: [
            { club_id: id, club_name: club.name, title: 'Club training announcement', summary: 'Public club details.' },
          ], next_offset: 18 }),
    },
  });
  await page.goto(invite);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { name: 'نوادي الجري في قطر', exact: true })).toBeVisible();
  await expect(page.locator('#qrc-events')).toContainText(club.name);
  expect(await page.locator('#qrc-clubs').evaluate((node) => node.getBoundingClientRect().top < document.getElementById('qrc-events').getBoundingClientRect().top)).toBe(true);
  await expect(page.locator('#qrc-events')).toContainText('بتوقيت الدوحة');
  await expect(page.locator('#qrc-updates')).toContainText('Club training announcement');
  await page.locator('#qrc-share').click();
  expect(await page.evaluate(() => window.copiedClubLink)).toContain(invite);
  await page.locator('#qrc-more').click();
  await expect(page.locator('#qrc-clubs')).toContainText(second.name);
  await expect(page.locator('#qrc-clubs')).toContainText(club.name);
  await page.locator('#qrc-query').fill('Lusail');
  await page.locator('#qrc-search button').click();
  await expect(page.locator('#qrc-clubs')).not.toContainText(club.name);
  await expect(page.locator('#qrc-clubs')).toContainText(second.name);
  await page.locator('#qrc-run-day').fill('2027-01-15');
  await page.locator('#qrc-run-place').fill('Lusail');
  await page.locator('#qrc-run-search button[type=submit]').click();
  await expect(page.locator('#qrc-no-events')).toBeVisible();
  await page.locator('#qrc-run-place').fill('Corniche');
  await page.locator('#qrc-run-search button[type=submit]').click();
  await expect(page.locator('#qrc-events')).toContainText(title);
  await page.locator('#qrc-organizer').click();
  await expect(page.locator('#qrc-account a').first()).toBeVisible();
  await page.locator('#qrc-events a').click();
  await expect(page.locator('h1')).toHaveText(club.name);
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page).toHaveURL(new RegExp('running-club\\.html.*#runs-' + runId + '$'));
  await expect(page.locator('#qcp-runs')).toContainText('Corniche Park');
  await expect(page.locator('#qcp-updates')).toContainText('Club training announcement');
  await page.locator('#qcp-share').click();
  expect(await page.evaluate(() => window.copiedClubLink)).toMatch(/running-club\.html\?id=/);
  await page.locator('#qcp-language').click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await expect(page.locator('#qcp-runs')).toContainText('Doha time');
  await page.locator('#qcp-community').click();
  await expect(page.locator('#communityEventList')).toContainText(title);
  await expect(page.locator('#joinButton')).toHaveText('Sign in to join');
  await expect(page.locator('#qrc-add-meetup')).toBeHidden();
  expect(mock.calls.filter(call => call.method !== 'GET')).toEqual([]);
  assertOfflineSafe(mock);
});

test('club organizer creates a Qatar running club and schedules a meetup in Doha time', async ({ page }) => {
  await seedSession(page);
  const newClub = communityFixture({ ...club, location: 'Msheireb, Qatar' });
  const mock = await installApiMock(page, {
    communityDetail: newClub,
    overrides: {
      ['GET ' + list]: json({ clubs: [], events: [], updates: [], next_offset: null }),
      'POST /api/communities': json({ community: newClub }, 201),
    },
  });
  await page.goto(invite);
  await page.locator('#qrc-organizer').click();
  await expect(page.locator('#newCommunitySport')).toHaveValue('running');
  await expect(page.locator('#newCommunityLocation')).toHaveValue('Qatar');
  await page.locator('#newCommunityName').fill(newClub.name);
  await page.locator('#newCommunityDescription').fill('Group running and coaching sessions.');
  await page.locator('#newCommunityLocation').fill('Msheireb');
  await page.locator('#createCommunityForm [type=submit]').click();
  await expect.poll(() => mock.calls.find(call => call.method === 'POST' && call.path === '/api/communities')).toBeTruthy();
  expect(mock.calls.find(call => call.method === 'POST' && call.path === '/api/communities').body)
    .toMatchObject({ sport: 'running', location: 'Msheireb, Qatar', visibility: 'public' });
  await expect(page.locator('#qrc-public-page')).toHaveAttribute('href', 'running-club.html?id=' + id);
  await page.locator('#qrc-add-meetup').click();
  await expect(page.locator('#qrc-event-timezone')).toBeVisible();
  await page.locator('#communityEventTitle').fill(title);
  await page.locator('#communityEventBody').fill('Meet at the park gate and run together.');
  await page.locator('#communityEventStarts').fill('2027-01-15T06:30');
  await page.locator('#communityEventLocation').fill('Corniche Park');
  await page.locator('#communityEventForm [type=submit]').click();
  const match = call => call.method === 'POST' && call.path === '/api/communities/' + id + '/posts';
  await expect.poll(() => mock.calls.find(match)).toBeTruthy();
  expect(mock.calls.find(match).body).toMatchObject({ starts_at: startsAt, timezone: 'Asia/Qatar', title });
  assertOfflineSafe(mock);
});

test('existing account returns from the shared organizer sign-in to the club form', async ({ page }) => {
  await seedSession(page);
  const mock = await installApiMock(page, {
    overrides: {
      'GET /api/me/access': json({ account_type: 'provider', dashboard_path: '/providers.html' }),
      ['GET ' + list]: json({ clubs: [], events: [], updates: [], next_offset: null }),
    },
  });
  await page.goto('/dashboard.html?next=%2Fcommunity.html%3Fclub%3Dadd%23qatar-running-clubs#loginForm');
  await expect(page).toHaveURL(/\/community\.html#createCommunityForm$/);
  await expect(page.locator('#createCommunityForm')).toBeVisible();
  await expect(page.locator('#newCommunityName')).toBeInViewport();
  await page.locator('#newCommunityName').fill('Fixture return flow');
  expect(mock.calls.filter(call => call.method !== 'GET')).toEqual([]);
  assertOfflineSafe(mock);
});

test('a previously shared private club URL does not render club content', async ({ page }) => {
  const mock = await installApiMock(page, {
    overrides: { ['GET ' + list + '/clubs/' + id]: json({ error: 'club_not_found' }, 404) },
  });
  await page.goto('/running-club.html?id=' + id);
  await expect(page.locator('#qcp-status')).toContainText('unavailable or no longer public');
  await expect(page.locator('#qcp-content')).toBeHidden();
  expect(mock.calls.filter(call => call.method !== 'GET')).toEqual([]);
  assertOfflineSafe(mock);
});

test('a signed-in runner resumes the chosen club without automatically joining it', async ({ page }) => {
  await seedSession(page);
  const mock = await installApiMock(page, {
    communityDetail: communityFixture({ ...club, viewer: guest }),
    overrides: { 'GET /api/me/access': json({ account_type: 'member', dashboard_path: '/dashboard.html' }) },
  });
  await page.goto('/dashboard.html?next=%2Fcommunity.html&join-club=' + id + '#loginForm');
  await expect(page).toHaveURL(new RegExp('community\\.html\\?community=' + id + '&club-view=events#communityDetail$'));
  await expect(page.locator('#communityName')).toHaveText(club.name);
  await expect(page.locator('#joinButton')).toHaveText('Join community');
  expect(mock.calls.filter(call => call.method !== 'GET')).toEqual([]);
  assertOfflineSafe(mock);
});
