'use strict';
const {test,expect}=require('./pw.cjs');
const {installApiMock,json,seedSession,assertOfflineSafe}=require('./helpers.cjs');
const coach='e2e-coach', athlete='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222';
const id='10000000-0000-4000-8000-000000000001',strength='10000000-0000-4000-8000-000000000002',run='10000000-0000-4000-8000-000000000003';
const link={id,coach_user_id:coach,athlete_user_id:athlete,athlete_name:'Ali Fixture',status:'accepted',workspace_status:'active'};
const strengthPath='/api/dashboard/program-sessions/'+strength+'/strength-log',msg='/api/connections/'+id+'/messages';
async function open(page,lang,closed=false){
 const exercise='Squat — sets: 3 · reps: 8 · weight: 40 kg';
 const stamp=new Date().toISOString(),day=stamp.slice(0,10);
 const program={id:'published',athlete_user_id:athlete,coach_user_id:coach,sent_at:stamp,week_start:day,sessions:[
  {id:run,session_date:day,sport_type:'run',completed_at:stamp,actual_km:5,duration_minutes:24,details:'Intervals\n[MZ:{"km":6}]\n6 × 1 km at 3:30 /km'},
  {id:strength,session_date:day,sport_type:'strength',details:'Strength A\n[MZ:'+JSON.stringify({exerciseLength:exercise.length})+']\n'+exercise},
 ]};
 let connectionReads=0;
 const mock=await installApiMock(page,{profile:{status:'approved',provider_type:'coach'},dashboard:{role:'provider',teams:[],programs:[
  program,{...program,id:'draft',sent_at:null,sessions:[{...program.sessions[0],id:'draft-s',details:'Private draft'}]},
  {...program,id:'other',athlete_user_id:other,sessions:[{...program.sessions[0],id:'other-s',details:'Other athlete'}]},
  {...program,id:'history',sessions:[{...program.sessions[0],id:'history-s',session_date:'2025-01-01',details:'Old week'}]},
 ]},overrides:{
  'GET /api/me/access':json({account_type:'provider',user:{id:coach}}),
  'GET /api/connections':()=>json({connections:[{...link,workspace_status:closed&&++connectionReads>1?'closed':'active'}]}),
  ['GET '+strengthPath]:json({plan:[{index:0,name:'Squat',sets:3,reps:'8',weight:'40 kg'}],entries:[{exercise:0,set:1,reps:8,kg:40},{exercise:0,set:3,reps:6,kg:40}],revision:1}),
  ['POST '+msg]:json({id:'synthetic-message'},201),
 }});
 await page.addInitScript(v=>localStorage.setItem('mzactive-language-manual',v),lang);
 await seedSession(page,{storage:'session'});await page.goto('/coach-studio.html');await page.locator('#athleteSelect').selectOption(id);
 await page.getByRole('button',{name:lang==='ar'?'راجع هذا الأسبوع':'Review this week',exact:true}).click();
 return mock;
}
for(const lang of ['en','ar'])test('weekly review compares real logs and only sends the confirmed note ('+lang+')',async({page})=>{
 const T=(e,a)=>lang==='ar'?a:e;const mock=await open(page,lang),panel=page.locator('#coachWeeklyReview');
 await expect(panel.getByRole('heading',{name:T('Weekly review: running and strength','مراجعة الأسبوع: الجري والقوة')})).toBeVisible();
 await expect(panel).toContainText('6 × 1 km at 3:30 /km');
 await expect(panel).toContainText(T('Logged: 5 km · 24 min','المسجّل: ٥ كم · ٢٤ دقيقة'));
 await expect(panel).toContainText(T('Completed intervals are not tracked here.','عدد التكرارات المنجزة غير مسجّل هنا.'));
 for(const concealed of ['Other athlete','Private draft','Old week'])await expect(panel.getByText(concealed,{exact:true})).toHaveCount(0);
 expect(mock.calls.filter(x=>x.path===strengthPath)).toHaveLength(0);
 await panel.getByText(T('Compare planned and logged sets','قارن المجموعات المخططة والمسجّلة'),{exact:true}).click();
 await expect(panel).toContainText(T('Logged by set: 8 × 40 kg / Not logged / 6 × 40 kg','المسجّل لكل مجموعة: ٨ × ٤٠ كغ / غير مسجّلة / ٦ × ٤٠ كغ'));
 const draft=panel.locator('textarea'),send=panel.getByRole('button',{name:T('Send private note','إرسال ملاحظة خاصة')});
 await draft.fill('Check the last set next week.');
 const rejects=page.waitForEvent('dialog').then(d=>d.dismiss());await send.click();await rejects;
 expect(mock.calls.filter(x=>x.method==='POST')).toHaveLength(0);
 await expect(draft).toHaveValue('Check the last set next week.');
 const approves=page.waitForEvent('dialog').then(d=>{expect(d.message()).toContain('Ali Fixture');return d.accept()});await send.click();await approves;
 await expect(panel.getByRole('status').last()).toHaveText(T('Private note sent.','أُرسلت الملاحظة الخاصة.'));
 const posts=mock.calls.filter(x=>x.method==='POST');expect(posts).toHaveLength(1);expect(posts[0].path).toBe(msg);
 expect(Object.keys(posts[0].body)).toEqual(['body']);expect(posts[0].body.body).toMatch(/Check the last set next week\.$/);
 expect(posts[0].body.body).not.toContain('40 kg');await expect(draft).toHaveValue('');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1)).toBe(true);
 assertOfflineSafe(mock);
});
test('weekly review will not send after the coaching connection closes',async({page})=>{
 const mock=await open(page,'en',true),panel=page.locator('#coachWeeklyReview');
 await panel.locator('textarea').fill('Keep this unsent.');
 const confirm=page.waitForEvent('dialog').then(d=>d.accept());await panel.getByRole('button',{name:'Send private note'}).click();await confirm;
 await expect(panel.getByRole('status').last()).toHaveText('This coaching connection is no longer active. Nothing was sent.');
 expect(mock.calls.filter(x=>x.method==='POST')).toHaveLength(0);
 await expect(panel.locator('textarea')).toHaveValue('Keep this unsent.');assertOfflineSafe(mock);
});
for(const lang of ['en','ar'])test('Isak draft is editable and remembers only explicitly selected report preferences ('+lang+')',async({page})=>{
 const T=(e,a)=>lang==='ar'?a:e;const mock=await open(page,lang);
 await page.locator('[data-screen=calendar]').click();
 await expect(page.getByRole('button',{name:T('Review this week','راجع هذا الأسبوع'),exact:true})).toBeVisible();
 const start=page.getByRole('button',{name:T('Weekly report with Isak','تقرير الأسبوع مع Isak'),exact:true});
 await start.click();const d=page.locator('#dialog'),draft=d.locator('#isakWeeklyReportDraft');
 await expect(draft).toBeEnabled();
 await expect(draft).toHaveValue(T(/Running: 1\/1[\s\S]*Logged distance: 5 km[\s\S]*logged 8 × 40 kg \/ — \/ 6 × 40 kg/,/الجري: ١\/١[\s\S]*المسافة المسجّلة: ٥ كم[\s\S]*المسجّل ٨ × ٤٠ كغ \/ — \/ ٦ × ٤٠ كغ/));
 await d.getByText(T('How Isak writes my reports','طريقة صياغة Isak لتقاريري'),{exact:true}).click();
 await d.getByLabel(T('First section','القسم الأول')).selectOption('strength');
 await d.getByLabel(T('Report length','طول التقرير')).selectOption('detailed');
 expect(await page.evaluate(()=>localStorage.getItem('mza-report-preferences:e2e-coach'))).toBeNull();
 await d.getByRole('button',{name:T('Remember my report preferences','احفظ تفضيلاتي للتقارير')}).click();
 await d.getByRole('button',{name:T('Close','إغلاق'),exact:true}).click();
 await start.click();
 await expect(draft).toHaveValue(T(/Strength:[\s\S]*Running:/,/القوة:[\s\S]*الجري:/));
 await draft.fill('Coach edited draft, private until sent.');
 await d.getByRole('button',{name:T('Use as private note','استعملها كملاحظة خاصة')}).click();
 await expect(page.locator('#coachWeeklyReview textarea')).toHaveValue('Coach edited draft, private until sent.');
 expect(mock.calls.filter(x=>x.method==='POST')).toHaveLength(0);
 const settings=await page.evaluate(()=>localStorage.getItem('mza-report-preferences:e2e-coach'));
 expect(JSON.parse(settings)).toEqual({length:'detailed',focus:'strength'});
 await page.getByRole('button',{name:T('Weekly report with Isak','تقرير الأسبوع مع Isak'),exact:true}).click();
 await d.getByText(T('How Isak writes my reports','طريقة صياغة Isak لتقاريري'),{exact:true}).click();
 await d.getByRole('button',{name:T('Forget my preferences','انسَ تفضيلاتي')}).click();
 expect(await page.evaluate(()=>localStorage.getItem('mza-report-preferences:e2e-coach'))).toBeNull();
 assertOfflineSafe(mock);
});
test('an athlete has a private report page, and an unknown link does not fall back to another athlete',async({page})=>{
 const mock=await open(page,'en');
 await page.locator('[data-screen=athletes]').click();
 await page.getByRole('link',{name:'Athlete page: Ali Fixture'}).click();
 await expect(page).toHaveURL(/view=athlete&athlete=10000000-0000-4000-8000-000000000001/);
 await expect(page.getByRole('heading',{name:'Ali Fixture',exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Weekly report with Isak',exact:true})).toBeVisible();
 await page.goto('/coach-studio.html?view=athlete&athlete=99999999-9999-4999-8999-999999999999');
 await expect(page.getByRole('heading',{name:'My athletes',exact:true})).toBeVisible();
 await expect(page.locator('#coachWeeklyReview')).toHaveCount(0);
 expect(mock.calls.filter(x=>x.method==='POST')).toHaveLength(0);
 assertOfflineSafe(mock);
});
