'use strict';
const {test,expect}=require('./pw.cjs');
const {installApiMock,json,seedSession,assertOfflineSafe}=require('./helpers.cjs');
const coach='strength-coach',athlete='11111111-1111-4111-8111-111111111111',program='33333333-3333-4333-8333-333333333333',session='44444444-4444-4444-8444-444444444444';
const endpoint='/api/dashboard/program-sessions/'+session+'/strength-log';
for(const lang of ['en','ar'])test('athlete saves actual sets and coach reads them ('+lang+')',async({page,context})=>{
 const t=(en,ar)=>lang==='ar'?ar:en;
 const name=t('Squat','القرفصاء'),prescription=name+t(' — sets: 3 · reps: 8 · weight: 40 kg',' — مجموعات: 3 · تكرارات: 8 · الوزن: 40 kg');
 const now=new Date(),date=now.toISOString().slice(0,10),stamp=new Date(now.getTime()-60000).toISOString();
 const details=t('Strength session','حصة قوة')+'\n[MZ:'+JSON.stringify({exerciseLength:prescription.length})+']\n'+prescription;
 let entries=[],revision=0;
 const plan=[{index:0,name,sets:3,reps:'8',weight:'40 kg'}];
 const dashboard={teams:[],programs:[{id:program,athlete_user_id:athlete,athlete_name:'Athlete Fixture',coach_user_id:coach,
  week_start:date,sent_at:stamp,sessions:[{id:session,session_date:date,sport_type:'strength',details,completed_at:stamp}]}]};
 const langSetup=async p=>p.addInitScript(l=>localStorage.setItem('mzactive-language-manual',l),lang);
 await langSetup(page);
 const athleteMock=await installApiMock(page,{overrides:{
  'GET /api/me/access':json({account_type:'member',user:{id:athlete}}),
  'GET /api/me/sports-profile':json({profile:{user_id:athlete,display_name:'Athlete Fixture'}}),
  'GET /api/dashboard':json({role:'member',...dashboard}),
  ['GET '+endpoint]:()=>json({plan,entries,revision}),
  ['PUT '+endpoint]:({body})=>{expect(body.expected_revision).toBe(revision);entries=body.entries;return json({saved:true,entries,revision:++revision})},
 }});
 await seedSession(page,{storage:'session'});
 await page.goto('/athlete-studio.html?workout='+session);
 const d=page.locator('#mzaAthleteWorkout');
 await expect(d.getByRole('heading',{name:t('Log actual sets','سجّل المجموعات المنجزة')})).toBeVisible();
 const set=(i,en,ar)=>d.getByLabel(name+' · '+t('Set '+i,'المجموعة '+i)+' · '+t(en,ar),{exact:true});
 for(const [i,reps] of [[1,'8'],[2,'8'],[3,t('6','٦')]]){
  await set(i,'Actual reps','التكرارات الفعلية').fill(reps);
  await set(i,'Actual kg','الوزن الفعلي بالكيلوغرام').fill('40');
 }
 await d.getByRole('button',{name:t('Save sets','حفظ المجموعات'),exact:true}).click();
 await expect(d.getByText(t('Sets saved.','تم حفظ المجموعات.'),{exact:true})).toBeVisible();
 expect(entries).toEqual([8,8,6].map((reps,index)=>({exercise:0,set:index+1,reps,kg:40})));
 expect(athleteMock.calls.filter(x=>x.method==='POST')).toHaveLength(0);
 const p=await context.newPage();await langSetup(p);
 const coachMock=await installApiMock(p,{connections:[{id:'conn-strength',coach_user_id:coach,athlete_user_id:athlete,athlete_name:'Athlete Fixture',status:'accepted',workspace_status:'active'}],
  profile:{status:'approved',provider_type:'bodybuilding_coach'},dashboard:{role:'provider',...dashboard},
  overrides:{'GET /api/me/access':json({account_type:'provider',user:{id:coach}}),['GET '+endpoint]:()=>json({plan,entries,revision})}
 });
 await seedSession(p,{storage:'session'});await p.goto('/coach-studio.html?view=today');
 await p.locator('#coachTodayLogs').getByRole('button',{name:t('Review log','مراجعة السجل')}).click();
 const coachDialog=p.locator('#dialog .mza-strength-log');
 await expect(coachDialog.getByRole('heading',{name:t('Planned and logged strength','خطة القوة والتنفيذ المسجّل')})).toBeVisible();
 await expect(coachDialog).toContainText(t('Planned: 3 sets · Reps: 8 · Load: 40 kg','المخطط: 3 مجموعات · التكرارات: 8 · الوزن: 40 kg'));
 await expect(coachDialog).toContainText(t('6 reps · 40 kg','6 تكرار · 40 كغ'));
 await expect(coachDialog.locator('input')).toHaveCount(0);
 expect(coachMock.calls.filter(x=>x.method!=='GET')).toHaveLength(0);
 assertOfflineSafe(coachMock);assertOfflineSafe(athleteMock);
});
