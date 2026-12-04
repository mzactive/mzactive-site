'use strict';
const {test,expect}=require('./pw.cjs');
const {installApiMock,json}=require('./helpers.cjs');
const id='dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const pacerId='pacer-e2e';
const coach={id,provider_type:'coach',display_name:'Sample Coach',verified:true,city:'Doha',country:'Qatar',bio:'Endurance coaching.',specialties:['Running'],languages:['English','Arabic'],services:['Training plans'],coaching_mode:'both',gallery_slots:[1],has_profile_photo:true,viewer:{authenticated:false,owner:false,can_message:false}};
const pacer={id:pacerId,display_name:'Sample Pacer',status:'approved',verified:true,city:'Doha',country:'Qatar',bio:'Endurance pacing.',distances:['10K'],languages:['English','Arabic'],has_photo:true};
const portrait={status:200,contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="300" height="600"><rect width="300" height="600" fill="#c4aa70"/></svg>'};
async function setup(page,ar=false){
 if(ar)await page.addInitScript(()=>localStorage.setItem('mzactive-language-manual','ar'));
 await installApiMock(page,{overrides:{'GET /api/providers':json({providers:[coach]}),['GET /api/providers/'+id]:json({provider:coach}),['GET /api/providers/'+id+'/photo']:portrait,['GET /api/providers/'+id+'/gallery/1']:portrait,'GET /api/pacers':json({pacers:[pacer]}),['GET /api/pacers/'+pacerId]:json({pacer}),['GET /api/pacers/'+pacerId+'/photo']:portrait}});
}
async function photoCheck(page,selector){
 const photo=page.locator(selector);
 await expect(photo).toBeVisible();
 await expect.poll(()=>photo.evaluate(el=>el.naturalHeight)).toBe(600);
 const metrics=await photo.evaluate(el=>({ratio:el.clientWidth/el.clientHeight,fit:getComputedStyle(el).objectFit,overflow:document.documentElement.scrollWidth-innerWidth}));
 expect(metrics.fit).toBe('contain');
 expect(Math.abs(metrics.ratio-.5)).toBeLessThan(.035);
 expect(metrics.overflow).toBeLessThanOrEqual(1);
}
async function bookingCheck(page,selector){
 const button=page.locator(selector);
 await expect(button).toBeVisible();
 if(await page.evaluate(()=>innerWidth<=720)){
  await expect(button).toHaveCSS('position','fixed');
  await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));
  await expect(button).toBeInViewport();
 }
}
for(const ar of [false,true])test('unified coach and pacer portraits and card navigation '+(ar?'RTL':'LTR'),async({page})=>{
 await setup(page,ar);
 await page.goto('/coaches.html');
 const card=page.locator('#coach-'+id);
 await expect(card).toBeVisible();
 await card.locator('h3').click();
 await expect(page).toHaveURL(new RegExp('coach.html.*id='+id));
 await expect(page.locator('#name')).toBeVisible();
 await photoCheck(page,'#portrait');
 await bookingCheck(page,'#book');
 await page.locator('#book').click();
 await expect(page.locator('#coachContact')).toBeVisible();
 await page.locator('#contactClose').click();
 await expect(page.locator('#bio')).toBeVisible();
 await expect(page.locator('.about-card')).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
 await expect(page.locator('.about-card')).toHaveCSS('border-radius','0px');
 await expect(page.locator('html')).toHaveAttribute('dir',ar?'rtl':'ltr');
 await page.goto('/pacer.html');
 await page.locator('#pacerGrid .pacer-card h3').click();
 await expect(page).toHaveURL(/pacer-profile.html.*id=pacer-e2e/);
 await photoCheck(page,'.pacer-hero img.pacer-photo');
 await bookingCheck(page,'.pacer-booking a:first-child');
 await page.locator('.pacer-booking a:first-child').click();
 await expect(page.locator('#pacerQuickBooking')).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('dir',ar?'rtl':'ltr');
});
