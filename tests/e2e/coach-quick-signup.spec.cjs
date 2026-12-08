'use strict';
const {test,expect}=require('./pw.cjs');
const {installApiMock,json,assertOfflineSafe,FAKE_TOKEN}=require('./helpers.cjs');

for (const [lang,type] of [['en','coach'],['ar','bodybuilding_coach']]) {
  test(lang+' coach creates an account without a phone',async({page})=>{
    const mock=await installApiMock(page,{
      profile:{id:'coach-draft',provider_type:type,status:'pending',submission_state:'draft',display_name:'Sample Coach'},
      overrides:{'POST /api/auth/register':json({token:FAKE_TOKEN,user:{id:'coach-user',role:'provider'},account_type:'provider'},201)}
    });
    await page.addInitScript(l=>localStorage.setItem('mzactive-language-manual',l),lang);
    await page.goto('/providers.html#provider-portal');
    const form=page.locator('#providerRegister');
    await expect(form).toBeVisible();
    await expect(page.locator('#providerIntro h2')).toHaveText(lang==='ar'?'أنشئ ملفك المهني مجاناً':'Create your free professional profile');
    await form.locator('[name=provider_type]').selectOption(type);
    await expect(form.locator('[name=whatsapp_number]')).toBeHidden();
    await expect(form.locator('[name=whatsapp_number]')).toBeDisabled();
    await expect(form.locator('[name=city]')).toBeHidden();
    await form.locator('[name=display_name]').fill('Sample Coach');
    await form.locator('[name=email]').fill('sample-coach@example.invalid');
    await form.locator('[name=password]').fill('only-a-synthetic-test-1');
    await form.locator('[name=consent]').check();
    await form.locator('button[type=submit]').click();
    await expect(page.locator('#providerProfile')).toBeVisible();
    const calls=mock.calls.filter(c=>c.path==='/api/auth/register');
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toMatchObject({provider_type:type,display_name:'Sample Coach',city:'',whatsapp_number:'',whatsapp_public:false,consent:true});
    assertOfflineSafe(mock);
  });
}

test('other roles retain contact requirements and coach selection excludes their entered details',async({page})=>{
  const mock=await installApiMock(page);
  await page.goto('/providers.html#provider-portal');
  const form=page.locator('#providerRegister');
  const type=form.locator('[name=provider_type]');
  await type.selectOption('pacer');
  const phone=form.locator('[name=whatsapp_number]');
  await expect(phone).toBeVisible();
  await expect(phone).toHaveJSProperty('required',true);
  await phone.fill('+97412345678');
  await type.selectOption('coach');
  await expect(phone).toBeDisabled();
  await expect(phone).toHaveJSProperty('required',false);
  expect(mock.calls.filter(c=>c.path==='/api/auth/register')).toHaveLength(0);
  assertOfflineSafe(mock);
});
