'use strict';
const {test,expect}=require('./pw.cjs');
const {installApiMock,json,seedSession,assertOfflineSafe}=require('./helpers.cjs');
const coach='run-builder-coach',athlete='11111111-1111-4111-8111-111111111111',program='33333333-3333-4333-8333-333333333333';
for(const lang of ['en','ar'])test('running interval draft reaches athlete PDF ('+lang+')',async({page,context})=>{
 const t=(en,ar)=>lang==='ar'?ar:en;
 await page.addInitScript(l=>localStorage.setItem('mzactive-language-manual',l),lang);
 const mock=await installApiMock(page,{
  connections:[{id:'conn-a',coach_user_id:coach,athlete_user_id:athlete,athlete_name:'Athlete Fixture',status:'accepted',workspace_status:'active'}],
  profile:{status:'approved',provider_type:'coach'},dashboard:{role:'provider',teams:[],programs:[]},
  overrides:{'GET /api/me/access':json({account_type:'provider',user:{id:coach}}),'POST /api/dashboard/programs':json({id:program},201),['POST /api/dashboard/programs/'+program+'/send']:json({sent:true})},
 });
 await seedSession(page,{storage:'session'});
 await page.goto('/coach-studio.html');
 await expect(page.locator('#studio')).toBeVisible();
 await page.locator('#athleteSelect').selectOption('conn-a');
 const day=page.locator('#calendarGrid .day').first(), date=await day.getAttribute('data-date');
 await day.getByRole('button',{name:t('+ Workout','+ حصة'),exact:true}).click();
 const editor=page.locator('#dialog'), run=editor.getByText(t('Build running intervals','بناء تكرارات الجري'),{exact:true});
 await editor.getByText(t('Workout details (optional)','تفاصيل الحصة (اختيارية)'),{exact:true}).click();
 const sport=editor.locator('label').filter({has:page.getByText(t('Sport','الرياضة'),{exact:true})}).locator('select');
 await sport.selectOption('strength');
 await expect(run).toBeHidden();
 await sport.selectOption('run');
 await run.click();
 const notes=editor.getByLabel(t('Coach instructions','تعليمات المدرب'));
 await notes.fill(t('Stay relaxed','حافظ على الاسترخاء'));
 const add=editor.getByRole('button',{name:t('Add intervals to workout','أضف التكرارات إلى الحصة')});
 await add.click();
 await expect(notes).toHaveValue(t('Stay relaxed','حافظ على الاسترخاء'));
 for(const [en,ar,value] of [
  ['Warm-up (min)','الإحماء (دقيقة)','15'],['Running repetitions','عدد تكرارات الجري',t('6','٦')],['Distance per rep (m)','مسافة كل تكرار (م)','1000'],
  ['Target pace (min:sec/km)','الوتيرة المستهدفة (دقيقة:ثانية/كم)',t('3:30','٣:٣٠')],['Between reps (sec)','الراحة بين التكرارات (ثانية)','90'],['Cool-down (min)','التهدئة (دقيقة)','10'],
 ])await editor.getByLabel(t(en,ar),{exact:true}).fill(value);
 await add.click();
 await add.click();
 const expected=t('6 × 1 km at 3:30 /km','6 × 1 كم بوتيرة 3:30 /كم');
 expect((await notes.inputValue()).split(expected)).toHaveLength(2);
 await editor.getByRole('button',{name:t('Save workout','حفظ الحصة')}).click();
 expect(mock.calls.filter(x=>x.method==='POST')).toHaveLength(0);
 await page.getByRole('button',{name:t('Send to my athlete','إرسال إلى رياضيّي'),exact:true}).click();
 await editor.getByRole('button',{name:t('Publish to athlete','نشر للرياضي')}).click();
 await expect(editor).toBeHidden();
 const payload=mock.calls.find(x=>x.path==='/api/dashboard/programs'&&x.method==='POST').body.weeks[0].sessions[0];
 expect(payload.sport_type).toBe('run');
 expect(payload.details).toContain(expected);
 const p=await context.newPage();
 await p.addInitScript(l=>localStorage.setItem('mzactive-language-manual',l),lang);
 const athleteMock=await installApiMock(p,{overrides:{
  'GET /api/me/access':json({account_type:'member',user:{id:athlete}}),
  'GET /api/me/sports-profile':json({profile:{user_id:athlete,display_name:'Athlete Fixture'}}),
  'GET /api/dashboard':json({role:'member',teams:[],programs:[{id:program,athlete_user_id:athlete,athlete_name:'Athlete Fixture',coach_user_id:coach,week_start:date,sent_at:new Date().toISOString(),sessions:[{...payload,id:'44444444-4444-4444-8444-444444444444',session_date:date}]}]}),
 }});
 await seedSession(p,{storage:'session'});
 await p.goto('/athlete-studio.html?program='+program);
 const calendar=p.locator('#mzaAthleteCalendar');
 await calendar.getByRole('button',{name:t('Print this program / PDF','طباعة هذا البرنامج / PDF')}).click();
 await expect(p.locator('#mzaWeeklyPlanDialog')).toContainText(expected);
 assertOfflineSafe(mock);assertOfflineSafe(athleteMock);
});
