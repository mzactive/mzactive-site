'use strict';
const {test,expect}=require('./pw.cjs');
const {installApiMock,json,seedSession,assertOfflineSafe}=require('./helpers.cjs');

test.use({viewport:{width:390,height:844},hasTouch:true,isMobile:true,timezoneId:'Asia/Qatar'});

for(const [language,dir,todayLabel,nextLabel] of [
  ['en','ltr','Today','Next planned workout'],
  ['ar','rtl','اليوم','الحصة المخططة التالية']
]){
  test(`Athlete Studio mobile ${language}: completed Today does not hide the next planned session`,async({page})=>{
    await page.clock.setFixedTime(new Date('2026-12-19T12:00:00Z'));
    const memberId='e2e-athlete';
    const plan={id:'synthetic-plan',athlete_user_id:memberId,week_start:'2026-12-19',
      sessions:[
        {id:'future-planned',session_date:'2026-12-21',sport_type:'run',details:'جري Easy 4 km\nCoach notes stay unchanged.'},
        {id:'today-completed',session_date:'2026-12-19',sport_type:'run',completed_at:'2026-12-19T11:00:00Z',details:'Today assignment'},
        {id:'other-completed',session_date:'2026-12-20',sport_type:'run',completed_at:'2026-12-19T11:15:00Z',details:'Early completion'}
      ]};
    const mock=await installApiMock(page,{overrides:{
      'GET /api/me/access':json({user:{id:memberId},account_type:'member',dashboard_path:'/athlete-studio.html'}),
      'GET /api/dashboard':json({role:'member',programs:[plan],connectedCoaches:[]})
    }});
    await seedSession(page,{storage:'session'});
    await page.addInitScript(lang=>localStorage.setItem('mzactive-language-manual',lang),language);
    await page.goto('/athlete-studio.html');
    const panel=page.locator('#mzaAthleteCalendar');
    await expect(page.locator('html')).toHaveAttribute('dir',dir);
    await expect(panel.getByText('Today assignment',{exact:true})).toBeVisible();
    await expect(panel.locator('[data-athlete-date="2026-12-19"]')).toHaveAttribute('aria-pressed','true');
    const shortcut=panel.getByRole('button',{name:nextLabel,exact:true});
    await shortcut.click();
    await expect(panel.locator('[data-athlete-date="2026-12-21"]')).toHaveAttribute('aria-pressed','true');
    await expect(panel.getByText('جري Easy 4 km',{exact:true})).toBeVisible();
    await expect(shortcut).toHaveCount(0);
    await panel.locator('[data-athlete-date="2026-12-27"]').click();
    await expect(shortcut).toHaveCount(0);
    await panel.getByRole('button',{name:todayLabel,exact:true}).click();
    await expect(shortcut).toBeVisible();
    expect(mock.calls.every(c=>c.method==='GET')).toBe(true);
    assertOfflineSafe(mock);
  });
}
