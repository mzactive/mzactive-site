'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('homepage now promotes pacer discovery instead of the retired SAMLA banner', () => {
  const html = read('index.html');
  assert.match(html, /id="pacerDiscoveryBanner"/);
  assert.match(html, /data-en="Find My Pacer"/);
  assert.match(html, /href="pacer.html#champions"/);
  assert.doesNotMatch(html, /id="samlaCampaignBanner"/);
});

test('SAMLA calculator locks official stage distances and keeps tools independent', () => {
  const html = read('samla/index.html');
  for (const distance of ['distance: 3', 'distance: 50', 'distance: 6', 'distance: 33', 'distance: 75']) {
    assert.match(html, new RegExp(distance.replace(' ', '\\s*')));
  }
  assert.match(html, /44-hour cut-off|حد قطع 44 ساعة/);
  assert.match(html, /id="carbButton"/);
  assert.match(html, /id="gelButton"/);
  assert.match(html, /id="distributeButton"/);
  assert.match(html, /id="shareCardButton"/);
  assert.match(html, /not affiliated with or endorsed by SAMLA/);
  assert.match(html, /mzactive\.com\/samla/);
});

test('admin can control the SAMLA campaign', () => {
  const admin = read('assets/js/admin.js');
  const worker = read('backend/worker.js');
  assert.match(admin, /admin\/campaigns\/samla/);
  assert.match(worker, /path === "\/api\/admin\/campaigns\/:id"|\^\\\/api\\\/admin\\\/campaigns\\\/\(\[\\w-\]\{1,40\}\)\$/);
  assert.match(worker, /site_campaigns/);
});
