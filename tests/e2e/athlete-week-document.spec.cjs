'use strict';
const {test,expect}=require('./pw.cjs');
const {installApiMock,json,seedSession,assertOfflineSafe}=require('./helpers.cjs');

const athlete='10000000-0000-4000-8000-000000000001',coach='10000000-0000-4000-8000-000000000002',other='10000000-0000-4000-8000-000000000003';
const video='dQw4w9WgXcQ';
function dateOffset(value,days){const d=new Date(value+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
async function setup(page,{lang='en',profileId=athlete,strength=false}={}){
 const now=new Date(),today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
 const start=dateOffset(today,-((now.getDay()+6)%7));
 const prescription=(strength?'Step-up — sets: 3 · reps: 8 · weight: 16 kg · rest: 90 sec':'Step-up — 3 sets × 8 reps')+'\nhttps://youtu.be/'+video;
 const details='Hill repetitions\n[MZ:'+JSON.stringify({...(strength?{}:{km:6.5,minutes:42}),exerciseLength:prescription.length})+']\n'+prescription+'\nBring water.';
 const make=(athleteId,sessionId,date,description)=>({id:sessionId+'-plan',athlete_user_id:athleteId,coach_user_id:coach,week_start:start,
  sessions:[{id:sessionId,session_date:date,sport_type:strength?'strength':'run',details:description}]});
 const mock=await installApiMock(page,{overrides:{
  'GET /api/me/access':json({account_type:'member',user:{id:athlete},dashboard_path:'/dashboard.html'}),
  'GET /api/dashboard':json({role:'member',teams:[],connectedCoaches:[{coach_user_id:coach,status:'accepted',display_name:'Coach Fixture'}],programs:[
   make(athlete,'week-plan-safe',today,details),
   make(athlete,'next-week',dateOffset(start,7),'Next week workout'),
   make(other,'foreign-entry',today,'Wrong account workout'),
  ]}),
  'GET /api/me/sports-profile':json({profile:{user_id:profileId,display_name:'Athlete Fixture'}}),
 }});
 await page.addInitScript(l=>{localStorage.setItem('mzactive-language-manual',l);window.print=()=>{window.testPrintCalled=true};},lang);
 await seedSession(page,{storage:'session'});await page.goto('/athlete-studio.html');
 return mock;
}

test('private weekly document prints only authorized assigned sessions and safe clickable exercise links',async({page})=>{
 const mock=await setup(page);const requests=[];page.on('request',request=>{if(/youtube\.com|youtu\.be/.test(new URL(request.url()).hostname))requests.push(request.url());});
 await expect(page.locator('#mzaAthleteCalendar')).toBeVisible();
 await page.getByRole('button',{name:'Weekly plan PDF'}).click();
 const dialog=page.locator('#mzaWeeklyPlanDialog');
 await expect(dialog.getByRole('heading',{name:'Weekly training plan'})).toBeVisible();
 await expect(dialog.getByText('Athlete Fixture',{exact:true})).toBeVisible();
 await expect(dialog.getByText('Coach: Coach Fixture',{exact:true})).toBeVisible();
 await expect(dialog.getByText('Hill repetitions',{exact:true})).toBeVisible();
 await expect(dialog.getByText('Next week workout',{exact:true})).toHaveCount(0);
 await expect(dialog.getByText('Wrong account workout',{exact:true})).toHaveCount(0);
 await expect(dialog.locator('.mza-week-plan__day')).toHaveCount(7);
 await expect(dialog.getByRole('img',{name:'MZActive'})).toHaveAttribute('src','/assets/brand/mzactive-logo-gold.png');
 await expect(dialog.getByRole('link',{name:'Watch demonstration on YouTube: Step-up'})).toHaveAttribute('href','https://www.youtube.com/watch?v='+video);
 expect(requests).toEqual([]);
 await dialog.getByRole('button',{name:'Print / Save as PDF'}).click();
 expect(await page.evaluate(()=>window.testPrintCalled)).toBe(true);
 await page.emulateMedia({media:'print'});
 const print=page.locator('#mzaWeeklyPlanPrint');
 await expect(print).toBeVisible();await expect(print.getByText('Hill repetitions',{exact:true})).toBeVisible();
 await expect(page.locator('#workspace')).toBeHidden();await expect(dialog).toBeHidden();
 await page.emulateMedia({media:'screen'});
 await dialog.getByRole('button',{name:'Close'}).click();await expect(print).toHaveCount(0);
 const writes=mock.calls.filter(x=>['PATCH','PUT','POST','DELETE'].includes(x.method));expect(writes).toEqual([]);
 assertOfflineSafe(mock);
});

test('Arabic document is RTL and rejects a mismatched profile name',async({page})=>{
 const mock=await setup(page,{lang:'ar',profileId:other});
 await page.getByRole('button',{name:'ملف الخطة الأسبوعية'}).click();
 const dialog=page.locator('#mzaWeeklyPlanDialog'),doc=dialog.locator('.mza-week-plan');
 await expect(doc).toHaveAttribute('dir','rtl');await expect(doc).toHaveAttribute('lang','ar');
 await expect(dialog.getByRole('heading',{name:'خطة التدريب الأسبوعية'})).toBeVisible();
 await expect(dialog.getByText('الرياضي',{exact:true})).toBeVisible();
 await expect(dialog.getByText('Athlete Fixture',{exact:true})).toHaveCount(0);
 await expect(dialog.getByRole('button',{name:'طباعة / حفظ بصيغة PDF'})).toBeEnabled();
 assertOfflineSafe(mock);
});

test('strength values match in the athlete workout and the Arabic print plan',async({page})=>{
 const mock=await setup(page,{lang:'ar',strength:true});
 await page.locator('#mzaAthleteCalendar').getByRole('button',{name:'عرض الحصة',exact:true}).first().click();
 const workout=page.locator('#mzaAthleteWorkout');
 const fields=['sets','reps','load','rest'],text=['المجموعات3','التكرارات8','الوزن16 كغ','الراحة90 ث'];
 for(const [i,key] of fields.entries())await expect(workout.locator('[data-dose-field="'+key+'"]')).toHaveText(text[i]);
 await workout.getByRole('button',{name:'إغلاق',exact:true}).click();
 await page.getByRole('button',{name:'ملف الخطة الأسبوعية'}).click();
 const preview=page.locator('#mzaWeeklyPlanDialog');
 for(const [i,key] of fields.entries())await expect(preview.locator('[data-dose-field="'+key+'"]')).toHaveText(text[i]);
 await expect(preview.getByRole('link',{name:'شاهد شرح التمرين على يوتيوب: Step-up'})).toHaveAttribute('href','https://www.youtube.com/watch?v='+video);
 await page.emulateMedia({media:'print'});
 const print=page.locator('#mzaWeeklyPlanPrint');
 for(const [i,key] of fields.entries())await expect(print.locator('[data-dose-field="'+key+'"]')).toHaveText(text[i]);
 assertOfflineSafe(mock);
});
