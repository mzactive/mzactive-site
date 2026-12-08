'use strict';
const {test,expect}=require('./pw.cjs');
const {installApiMock,json,seedSession,assertOfflineSafe}=require('./helpers.cjs');

const coach='coach-deadline',athlete='11111111-1111-4111-8111-111111111111',connection='22222222-2222-4222-8222-222222222222';
function currentMonday(){
  const now=new Date();
  const day=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()));
  day.setUTCDate(day.getUTCDate()-((day.getUTCDay()+6)%7));
  return day.toISOString().slice(0,10);
}
test('weekly deadline syncs across independent devices, including mobile RTL',async({browser})=>{
  const desktop=await browser.newContext(),mobile=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const date=currentMonday();
  let saved=null;
  async function setup(context,lang){
    const page=await context.newPage();
    await page.addInitScript(language=>localStorage.setItem('mzactive-language-manual',language),lang);
    const monitor=await installApiMock(page,{
      connections:[{id:connection,coach_user_id:coach,athlete_user_id:athlete,athlete_name:'Synthetic runner',status:'accepted',workspace_status:'active'}],
      profile:{status:'approved',provider_type:'coach'},dashboard:{role:'provider',teams:[],programs:[]},
      overrides:{
        'GET /api/me/access':json({account_type:'provider',user:{id:coach},dashboard_path:'/dashboard.html'}),
        'GET /api/dashboard/coach-deadlines':()=>json({deadlines_version:1,deadlines:saved?[saved]:[]}),
        ['PUT /api/dashboard/coach-deadlines/'+connection+'/'+date]:({body})=>{
          expect(body.expected_revision).toBe(saved?.revision||0);
          saved={connection_id:connection,week_start:date,due_date:body.due_date,revision:(saved?.revision||0)+1};
          return json(saved);
        },
      },
    });
    await seedSession(page,{storage:'session'});
    await page.goto('/coach-studio.html');
    await expect(page.locator('#studio')).toBeVisible();
    return {page,monitor};
  }
  try{
    const a=await setup(desktop,'en');
    await a.page.getByRole('button',{name:'Set deadline',exact:true}).click();
    const form=a.page.locator('#dialog');
    await form.locator('input[type=date]').fill(date);
    await form.getByRole('button',{name:'Save deadline',exact:true}).click();
    await expect(form).toBeHidden();
    await expect(a.page.getByText('Deadline saved to your account.')).toBeVisible();
    expect(a.monitor.calls.filter(x=>x.method==='PUT').map(x=>x.body.due_date)).toEqual([date]);
    const b=await setup(mobile,'ar');
    await expect(b.page.locator('html')).toHaveAttribute('dir','rtl');
    await b.page.getByRole('button',{name:'تعديل الموعد',exact:true}).click();
    await expect(b.page.locator('#dialog input[type=date]')).toHaveValue(date);
    expect(b.monitor.calls.filter(x=>x.method==='PUT')).toHaveLength(0);
    await b.page.getByRole('button',{name:'حذف الموعد',exact:true}).click();
    await expect(b.page.locator('#dialog')).toBeHidden();
    await expect(b.page.getByRole('button',{name:'تحديد الموعد',exact:true})).toBeVisible();
    expect(saved).toMatchObject({due_date:null,revision:2});
    await a.page.reload();
    await expect(a.page.getByRole('button',{name:'Set deadline',exact:true})).toBeVisible();
    expect(a.monitor.calls.filter(x=>x.method==='PUT')).toHaveLength(1);
    assertOfflineSafe(a.monitor);assertOfflineSafe(b.monitor);
  }finally{await desktop.close();await mobile.close();}
});
