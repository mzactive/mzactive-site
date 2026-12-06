'use strict';
const {test,expect}=require('./pw.cjs');
const {installApiMock,json,seedSession,assertOfflineSafe}=require('./helpers.cjs');
const owner='coach-action',link='deadline-free-fixture-link';
function dates(){
 const now=new Date(),monday=new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()));
 monday.setUTCDate(monday.getUTCDate()-((monday.getUTCDay()+6)%7));
 return Array.from({length:7},(_,i)=>{
  const d=new Date(monday);d.setUTCDate(d.getUTCDate()+i);return d.toISOString().slice(0,10);
 });
}
for(const [method,action,lang] of [['editor','move','en'],['editor','copy','en'],['quick','move','en'],['quick','copy','ar']]){
 test(method+' '+action+' controls from a synthetic draft card ('+lang+')',async({browser})=>{
  const context=await browser.newContext({baseURL:process.env.BASE_URL||'http://127.0.0.1:8080',viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  try{
   const page=await context.newPage(),days=dates(),key='mza-studio-v2-draft:'+owner;
   const entry={id:'draft-one',date:days[2],title:'Tempo',sport:'run',km:'8',minutes:'42',notes:'Warm up first',exercises:[]};
   await page.addInitScript(({key,link,week,entry,lang})=>{
    sessionStorage.setItem(key,JSON.stringify({[link+'|'+week]:{pending:'',sessions:[entry]}}));
    localStorage.setItem('mzactive-language-manual',lang);
   },{key,link,week:days[0],entry,lang});
   const mock=await installApiMock(page,{
    connections:[{id:link,coach_user_id:owner,athlete_user_id:'athlete-fixture',athlete_name:'Synthetic athlete',status:'accepted',workspace_status:'active'}],
    profile:{status:'approved',provider_type:'coach'},dashboard:{role:'provider',teams:[],programs:[]},
    overrides:{'GET /api/me/access':json({account_type:'provider',user:{id:owner}})},
   });
   await seedSession(page,{storage:'session'});
   await page.goto('/coach-studio.html');
   const destination=days[4],day=d=>page.locator('#calendarGrid .day[data-date="'+d+'"]'),dialog=page.locator('#dialog');
   const source=day(days[2]).locator('.workout').filter({hasText:'Tempo'});
   await expect(source).toBeVisible();
   let controls=0;
   const click=async element=>{await element.click();controls++};
   if(method==='editor'){
    await click(source);
    if(action==='move'){
     await dialog.getByLabel('Workout day',{exact:true}).selectOption(destination);controls++;
     await click(dialog.getByRole('button',{name:'Save workout',exact:true}));
    } else {
     await click(dialog.getByRole('button',{name:'Copy',exact:true}));
     await click(day(destination).getByRole('button',{name:'Paste',exact:true}));
    }
   } else {
    if(lang==='ar')await expect(page.locator('html')).toHaveAttribute('dir','rtl');
    await click(day(days[2]).getByRole('button',{name:lang==='ar'?'نقل / نسخ: Tempo':'Move / copy: Tempo',exact:true}));
    const row=dialog.locator('[data-target-day="'+destination+'"]');
    await click(row.getByRole('button',{name:action==='move'?/^Move to /:/^نسخ إلى /}));
   }
   await expect(day(destination).locator('.workout').filter({hasText:'Tempo'})).toBeVisible();
   await expect(source).toHaveCount(action==='move'?0:1);
   const stored=await page.evaluate(({key,context})=>JSON.parse(sessionStorage.getItem(key))[context].sessions,{key,context:link+'|'+days[0]});
   expect(stored).toHaveLength(action==='move'?1:2);
   expect(stored.at(-1).id==='draft-one').toBe(action==='move');
   expect(stored.at(-1).notes).toBe(entry.notes);
   expect(controls).toBe(method==='quick'?2:3);
   expect(mock.calls.filter(call=>call.method!=='GET')).toHaveLength(0);
   assertOfflineSafe(mock);
  }finally{await context.close()}
 });
}
