const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.resolve(__dirname,'..',f),'utf8');
const css = read('assets/css/unified-coach-cards.css');
const home = read('assets/js/homepage.js');
const directory = read('coaches.html');
test('shared coach portrait design is limited to homepage and coach directory',()=>{
 const inlineDirectory=directory.match(/<style id="unified-coach-cards">([\s\S]*?)<\/style>/);assert.ok(inlineDirectory);assert.equal(inlineDirectory[1].trim(),css.trim());
 const inline=read('index.html').match(/<style id="unified-coach-cards">([\s\S]*?)<\/style>/);
 assert.ok(inline);assert.equal(inline[1].trim(),css.trim());
 for(const f of ['coach.html','pacer.html','pacer-profile.html','providers.html']) assert.doesNotMatch(read(f), /unified-coach-cards\.css/);
 assert.match(css,/aspect-ratio:4\/4\.25!important/);
 assert.match(css,/object-position:50% 25%!important/);
 assert.match(css,/repeat\(2,minmax\(0,1fr\)\)/);
 assert.match(css,/\[dir="rtl"\]/);
});
test('coach images and logo use existing original sources and genuine public data',()=>{
 assert.match(home,/portrait\.append\(brand\)/);
 assert.match(home,/portrait\.append\(image\)/);
 assert.match(home,/assets\/brand\/mzactive-logo\.webp/);
 assert.match(directory,/assets\/brand\/mzactive-logo\.webp/);
 assert.match(home,/profile\.verified === true/);
 assert.match(directory,/p\.verified===true/);
 assert.match(home,/publicFields\.has\('profile_photo'\)/);
 assert.match(directory,/visible\.has\('profile_photo'\)/);
 assert.match(home,/\['coach', 'bodybuilding_coach'\]\.includes\(profile\.provider_type\)/);
});

test('coach cards use original photos without background replacement',()=>{
 assert.match(home,/\/photo\?v=/);assert.match(directory,/\/photo\?v=/);
 assert.doesNotMatch(home,/\/card-photo\?v=/);assert.doesNotMatch(directory,/\/card-photo\?v=/);
});

test('coach cards prioritize real booking requests without replacing profile links',()=>{
 assert.match(home,/node\('article', 'coach-card'\)/);
 assert.match(home,/book\.href = profileUrl \+ '&contact=coaching'/);
 assert.match(home,/view\.href = profileUrl/);
 assert.match(home,/actions\.append\(book, view\)/);
 assert.match(directory,/request\.href=view\.href\+'&contact=coaching'/);
 assert.match(directory,/actions\.append\(request,view\)/);
 assert.match(css,/\.book-coach \{[\s\S]*?display:flex!important/);
 const profile=read('assets/js/coach-profile.js');
 assert.match(profile,/intent === 'coaching'/);
 assert.match(profile,/\/api\/bookings/);
});
