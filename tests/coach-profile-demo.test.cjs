'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync(require('node:path').join(__dirname,'../coach-profile-demo.html'),'utf8');
test('public coach example is clearly fictional and never accepts a booking',()=>{
 assert.match(html,/DEMONSTRATION PROFILE — Fictional example/);
 assert.match(html,/ملف تجريبي/);
 assert.match(html,/noindex,nofollow/);
 assert.match(html,/b\.disabled=true/);
 assert.match(html,/document\.documentElement\.dir=lang==='ar'\?'rtl':'ltr'/);
 assert.doesNotMatch(html,/fetch\s*\(|\/api\/|<form\b|wa\.me|mailto:/i);
 assert.match(html,/href="\/coaches\.html"/);
});
