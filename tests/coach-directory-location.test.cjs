'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const html = fs.readFileSync(path.join(__dirname, '../coaches.html'), 'utf8');
const start = html.indexOf('function normalize(value)');
const end = html.indexOf('function publicFields(p)', start);
assert.ok(start >= 0 && end > start, 'use the actual inline directory normalization');
const matchesLocation = vm.runInNewContext(html.slice(start, end) + '\n;matchesLocation;');
const publicCity = new Set(['city']);

test('homepage City, Country options and handwritten partial locations find public coach profiles', () => {
  for (const query of ['Doha, Qatar', 'doha,qatar', 'DOHA، QATAR', '  Doha  Qatar  ', 'Doh', 'Qatar']) {
    assert.equal(matchesLocation(query, ['Doha', 'Qatar'], publicCity), true, query);
  }
  assert.equal(matchesLocation('São José, Brazil', ['Sao Jose', 'Brazil'], publicCity), true);
  assert.equal(matchesLocation('الدوحة، قَطَر', ['الدَّوحة', 'قطر'], publicCity), true);
  assert.equal(matchesLocation('Qatar', ['', 'Qatar'], publicCity), true);
});

test('location filter preserves public visibility and does not accept empty normalized searches', () => {
  assert.equal(matchesLocation('Doha, Qatar', ['Doha', 'Qatar'], new Set()), false);
  assert.equal(matchesLocation('', ['Doha', 'Qatar'], new Set()), true);
  assert.equal(matchesLocation(',', ['Doha', 'Qatar'], publicCity), false);
  assert.equal(matchesLocation('Doha, Kuwait', ['Doha', 'Qatar'], publicCity), false);
  assert.equal(matchesLocation('Doha', ['Qatar'], publicCity), false);
});
