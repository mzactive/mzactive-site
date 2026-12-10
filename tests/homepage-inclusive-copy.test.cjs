const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');

test('homepage hero presents the approved headline and localized content', () => {
  assert.match(html, /data-en="Find Your Coach\." data-ar="اعثر على مدربك\."/);
  assert.match(html, /data-en="Elevate Your Performance\." data-ar="ارتقِ بأدائك\."/);
  assert.match(html, /Connect with verified coaches, pacers and sports experts/);
  assert.match(html, /تواصل مع مدربين معتمدين ومرافقي جري وخبراء رياضيين/);
});

test('hero keeps branding, photography and the four calls to action in order', () => {
  assert.match(html, /class="hero"/);
  assert.match(html, /assets\/images\/mzactive-hero-sled\.jpg/);
  const actions = html.match(/<div class="hero-actions" data-isak-clear>([\s\S]*?)<\/div>/)?.[1] ?? '';
  const hrefs = [...actions.matchAll(/href="([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(hrefs, ['coaches.html', 'pacer.html#champions', 'providers.html#provider-portal', 'community.html']);
  assert.match(actions, /data-en="Find a Coach"/);
  assert.match(actions, /data-en="Find a Pacer"/);
  assert.match(actions, /data-en="Sign Up as a Coach" data-ar="سجّل كمدرّب">Sign Up as a Coach<\/a>/);
  assert.match(actions, /data-en="Join the Community" data-ar="انضم إلى المجتمع"/);
  assert.match(html, /<h1 id="hero-title"><span data-en="Find Your Coach\."/);
  assert.match(html, /<span class="highlight" data-en="Elevate Your Performance\."/);
});
