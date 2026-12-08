'use strict';
const {test,expect}=require('./pw.cjs');
const {installApiMock,json,seedSession,assertOfflineSafe}=require('./helpers.cjs');
for(const lang of ['en','ar'])test('coach reviews a log without sending, and opens the due athlete week ('+lang+')',async({page})=>{
 const t=(en,ar)=>lang==='ar'?ar:en;
 const now=new Date(),today=now.toISOString().slice(0,10);
 const monday=new Date(today+'T00:00:00Z');monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7)+7);
 const upcoming=monday.toISOString().slice(0,10),owner='coach-review',complete=new Date(now.getTime()-60000).toISOString();
 const connections=[
  {id:'conn-running',coach_user_id:owner,athlete_user_id:'a1',athlete_name:'Runner A',status:'accepted',workspace_status:'active'},
  {id:'conn-strength',coach_user_id:owner,athlete_user_id:'a2',athlete_name:'Lifter B',status:'accepted',workspace_status:'active'},
  {id:'conn-closed',coach_user_id:owner,athlete_user_id:'a3',athlete_name:'Former C',status:'accepted',workspace_status:'closed'},
 ];
 const workout=(athlete,id,details,actual_km,duration_minutes,completed_at=complete)=>({
  id:'p'+id,athlete_user_id:athlete,week_start:today,sent_at:complete,sessions:[{id:'s'+id,session_date:today,sport_type:'run',details,actual_km,duration_minutes,completed_at}],
 });
 const mock=await installApiMock(page,{connections,profile:{status:'approved',provider_type:'coach'},dashboard:{role:'provider',teams:[],programs:[
  workout('a1','1','Fixture intervals\n[MZ:{"km":8,"minutes":42}]\nSynthetic instructions',7,40),
  workout('a3','2','Closed athlete log',12,50),
  workout('a1','3','Old athlete log',9,62,new Date(now.getTime()-8*86400000).toISOString()),
 ]},overrides:{
  'GET /api/me/access':json({account_type:'provider',user:{id:owner}}),
  'GET /api/dashboard/coach-deadlines':json({deadlines_version:1,deadlines:[{connection_id:'conn-strength',week_start:upcoming,due_date:today,revision:1}]}),
 }});
 await page.addInitScript(l=>localStorage.setItem('mzactive-language-manual',l),lang);
 await seedSession(page,{storage:'session'});
 await page.goto('/coach-studio.html');
 await page.getByRole('button',{name:t('See today’s work','عرض مهام اليوم'),exact:true}).click();
 await expect(page.getByRole('heading',{name:t('Today’s work','مهام اليوم'),exact:true})).toBeVisible();
 const due=page.locator('#coachTodayPrograms'),logs=page.locator('#coachTodayLogs');
 await expect(due).toContainText('Lifter B');
 await expect(logs).toContainText('Runner A');
 await expect(logs).not.toContainText(/Former C|Old athlete log/);
 await logs.getByRole('button',{name:t('Review log','مراجعة السجل'),exact:true}).click();
 const d=page.locator('#dialog');
 await expect(d).toContainText(t('Planned: 8 km · 42 min','المخطط: 8 كم · 42 دقيقة'));
 await expect(d).toContainText(t('Logged: 7 km · 40 min','المنجز المسجّل: 7 كم · 40 دقيقة'));
 await d.getByRole('button',{name:t('Mark reviewed','تحديد كمراجَعة'),exact:true}).click();
 await expect(d).toBeHidden();
 await expect(logs.getByRole('button',{name:t('Review log','مراجعة السجل'),exact:true})).toHaveCount(0);
 await page.goto('/coach-studio.html?view=today');
 await expect(logs.getByText(t('Reviewed on this device','رُوجعت على هذا الجهاز'),{exact:false})).toBeVisible();
 await due.getByRole('button',{name:t('Open week','فتح الأسبوع'),exact:true}).click();
 await expect(page.locator('#athleteSelect')).toHaveValue('conn-strength');
 await expect(page.locator('#calendarGrid .day').first()).toHaveAttribute('data-date',upcoming);
 expect(mock.calls.filter(x=>x.method!=='GET')).toHaveLength(0);
 assertOfflineSafe(mock);
});
