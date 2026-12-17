'use strict';
const {test,expect}=require('./pw.cjs');
const {installApiMock,json,seedSession,assertOfflineSafe}=require('./helpers.cjs');
const coach='e2e-coach',athlete='11111111-1111-4111-8111-111111111111',second='22222222-2222-4222-8222-222222222222',program='33333333-3333-4333-8333-333333333333';
const connection=(id,user,name)=>({id,coach_user_id:coach,athlete_user_id:user,athlete_name:name,status:'accepted',workspace_status:'active'});
const connections=[connection('conn-a',athlete,'Alex Runner'),connection('conn-b',second,'Sam Athlete'),{...connection('conn-c','no-access','Closed athlete'),workspace_status:'closed'}];
function localDate(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
async function open(page,{type='coach',signedIn=true,overrides={},libraryItems=null,athleteConnections=connections,profileData={}}={}){
 const mock=await installApiMock(page,{libraryItems,connections:athleteConnections,profile:{status:'approved',provider_type:type,...profileData},dashboard:{role:'provider',teams:[],programs:[{id:'old',athlete_user_id:athlete,athlete_name:'Alex Runner',week_start:localDate(),sessions:[{id:program,session_date:localDate(),sport_type:'run',details:'Existing completed run\nKeep steady',completed_at:'2026-11-24T07:00:00Z',actual_km:5,duration_minutes:30}]}]},overrides:{'GET /api/me/access':json({account_type:'provider',user:{id:coach},dashboard_path:'/dashboard.html'}),...overrides}});
 if(signedIn)await seedSession(page,{storage:'session'});
 await page.goto('/coach-studio.html');return mock;
}
async function choose(page,id='conn-a'){await expect(page.locator('#studio')).toBeVisible();await page.locator('#athleteSelect').selectOption(id)}
async function create(page){await page.locator('#calendarGrid .day').first().getByRole('button',{name:'+ Workout',exact:true}).click();const d=page.locator('#dialog');await d.locator('details').filter({hasText:'Workout details (optional)'}).evaluate(x=>x.open=true);await d.getByLabel('Workout name').fill('Strength A');await d.locator('details').filter({hasText:'Exercise library'}).evaluate(x=>x.open=true);await d.getByLabel('Add exercise').fill('goblet');await d.getByRole('button',{name:/Goblet squat/}).click();await d.getByLabel('Sets',{exact:true}).fill('3');await d.getByLabel('Reps',{exact:true}).fill('10');await d.getByLabel('Weight (kg)').fill('12');await d.getByRole('button',{name:'Save workout'}).click();await expect(page.locator('#calendarGrid').getByText('Strength A')).toBeVisible()}
test('calendar shows only selected athletes and preserves separate drafts',async({page})=>{const mock=await open(page);await choose(page);await expect(page.getByText('Existing completed run')).toBeVisible();await create(page);await choose(page,'conn-b');await expect(page.getByText('Strength A')).toHaveCount(0);await expect(page.getByText('Existing completed run')).toHaveCount(0);await choose(page);await expect(page.getByText('Strength A')).toBeVisible();await page.reload();await choose(page);await expect(page.getByText('Strength A')).toBeVisible();await expect(page.locator('#athleteSelect option')).toHaveCount(3);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1&&Math.abs(visualViewport.width-document.documentElement.clientWidth)<=2)).toBe(true);assertOfflineSafe(mock)});
test('workout publishes to actual accepted athlete user without replacing completed session',async({page})=>{const mock=await open(page,{overrides:{'POST /api/dashboard/programs':json({id:program},201),['POST /api/dashboard/programs/'+program+'/send']:json({sent:true,program_id:program})}});await choose(page);await create(page);await page.getByRole('button',{name:'Send to my athlete',exact:true}).click();const d=page.locator('#dialog');await d.getByRole('button',{name:'Publish to athlete'}).click();await expect(d).not.toBeVisible();await expect(page.getByText('Published successfully to the athlete.')).toBeVisible();const calls=mock.calls.filter(x=>x.method==='POST'&&x.path.includes('/api/dashboard/programs'));expect(calls).toHaveLength(2);expect(calls[0].body.athlete_user_id).toBeNull();expect(calls[0].body.connected_athlete_connection_id).toBeTruthy();expect(calls[0].body.athlete_phone).toBeUndefined();expect(calls[0].body.weeks[0].sessions[0].details).toContain('Goblet squat');expect(calls[0].body.weeks[0].sessions[0].details).toContain('sets: 3');expect(calls[1].body.athlete_user_id).toBe(athlete);await expect(page.getByText('Existing completed run')).toBeVisible();await expect(page.locator('#athleteSelect')).toBeEnabled();assertOfflineSafe(mock)});
test('saved draft is retried without duplicate create if publishing fails',async({page})=>{const path='POST /api/dashboard/programs/'+program+'/send';const mock=await open(page,{overrides:{'POST /api/dashboard/programs':json({id:program},201),[path]:[json({error:'temporary'},500),json({sent:true,program_id:program})]}});await choose(page);await create(page);await page.getByRole('button',{name:'Send to my athlete',exact:true}).click();const d=page.locator('#dialog');await d.getByRole('button',{name:'Publish to athlete'}).click();await expect(d.getByRole('status')).toHaveText('temporary');await d.getByRole('button',{name:'Close',exact:true}).click();await page.getByRole('button',{name:'Retry publishing'}).click();await expect(d.locator('input[type="tel"]')).toHaveCount(0);await d.getByRole('button',{name:'Publish to athlete'}).click();await expect(d).not.toBeVisible();expect(mock.calls.filter(x=>x.method==='POST'&&x.path==='/api/dashboard/programs')).toHaveLength(1);assertOfflineSafe(mock)});
test('template library copies independent workouts to another athlete',async({page})=>{await open(page);await choose(page);await create(page);await page.getByRole('button',{name:'Save week as template'}).click();const d=page.locator('#dialog');await d.getByLabel('Template name').fill('Strength block');await d.getByRole('button',{name:'Save template',exact:true}).click();await choose(page,'conn-b');await page.locator('[data-screen=templates]').click();await page.getByRole('button',{name:'Apply to selected week'}).click();await expect(page.locator('#calendarGrid').getByText('Strength A')).toBeVisible();await expect(page.getByText('Existing completed run')).toHaveCount(0);await page.locator('[data-screen=templates]').click();await page.getByRole('button',{name:'Apply to selected week'}).click();await expect(page.getByText('Choose an empty draft week first.')).toBeVisible()});
test('exercise library searches by name and opens a structured exercise',async({page})=>{await open(page);await choose(page);await page.locator('[data-screen=exercises]').click();await page.getByRole('searchbox',{name:'Search exercises'}).fill('romanian');await expect(page.getByText('Romanian deadlift',{exact:true})).toBeVisible();await page.locator('.listrow').filter({has:page.getByText('Romanian deadlift',{exact:true})}).getByRole('button',{name:'Use in workout'}).click();await page.locator('#dialog').getByRole('button',{name:'Continue'}).click();await expect(page.locator('#dialog').getByText('Romanian deadlift',{exact:true})).toBeVisible();await expect(page.locator('#dialog').getByLabel('Sets',{exact:true})).toBeVisible()});
test('pacer cannot see coach workspace',async({page})=>{await open(page,{type:'pacer'});await expect(page.getByText('This workspace is available to approved coaches.',{exact:false})).toBeVisible();await expect(page.locator('#studio')).toBeHidden()});
test('language switches to Arabic',async({page})=>{await open(page);await choose(page);await page.locator('#lang').click();await expect(page.locator('html')).toHaveAttribute('dir','rtl');await expect(page.getByRole('heading',{name:'تقويم التدريب'})).toBeVisible()});


test('signed out visitor goes straight to the single sign-in form',async({page})=>{await open(page,{signedIn:false});await expect(page).toHaveURL(/\/dashboard\.html#loginForm$/);await expect(page.locator('#loginForm')).toBeVisible();await expect(page.locator('#registerForm')).toBeHidden();await expect(page.locator('#gate')).toHaveCount(0)});
test('expired session goes straight to sign-in',async({page})=>{await open(page,{overrides:{'GET /api/me/access':json({error:'unauthorized'},401)}});await expect(page).toHaveURL(/\/dashboard\.html#loginForm$/);await expect(page.locator('#loginForm')).toBeVisible();expect(await page.evaluate(()=>localStorage.getItem('mzactive-provider-session')||sessionStorage.getItem('mzactive-provider-session'))).toBeNull()});
test('network or API failure does not force a second login',async({page})=>{await open(page,{overrides:{'GET /api/dashboard':json({error:'unavailable'},503)}});await expect(page.locator('#gateMessage')).toContainText('Your workspace could not load.');await expect(page.locator('#gateAction')).toHaveText('Try again');await expect(page).toHaveURL(/\/coach-studio\.html$/);expect(await page.evaluate(()=>sessionStorage.getItem('mzactive-provider-session'))).toBeTruthy()});

test('workout library creates reusable sessions without an athlete and assigns independent copies',async({page})=>{
 await open(page);await expect(page.locator('#studio')).toBeVisible();
 await page.locator('[data-screen=sessions]').click();await page.getByRole('button',{name:'Create workout'}).click();
 const d=page.locator('#dialog');await d.locator('details').filter({hasText:'Workout details (optional)'}).evaluate(x=>x.open=true);await d.getByLabel('Workout name').fill('Reusable Strength');
 await d.locator('details').filter({hasText:'Exercise library'}).evaluate(x=>x.open=true);await d.getByLabel('Add exercise').fill('goblet');await d.getByRole('button',{name:/Goblet squat/}).click();
 await d.getByLabel('Sets',{exact:true}).fill('3');await d.getByLabel('Reps',{exact:true}).fill('10');await d.getByRole('button',{name:'Save workout'}).click();
 await expect(page.getByText('Reusable Strength',{exact:true})).toBeVisible();
 await page.locator('[data-screen=calendar]').click();await choose(page);
 await page.locator('#calendarGrid .day').first().getByRole('button',{name:'From library',exact:true}).click();
 await d.getByRole('button',{name:'Add to calendar'}).click();await expect(page.locator('#calendarGrid').getByText('Reusable Strength')).toBeVisible();
 await page.locator('[data-screen=sessions]').click();await page.getByRole('button',{name:'Edit',exact:true}).click();
 await d.locator('details').filter({hasText:'Workout details (optional)'}).evaluate(x=>x.open=true);await d.getByLabel('Workout name').fill('Revised Strength');await d.getByRole('button',{name:'Save workout'}).click();
 await expect(page.getByText('Revised Strength',{exact:true})).toBeVisible();
 await page.locator('[data-screen=calendar]').click();await expect(page.locator('#calendarGrid').getByText('Reusable Strength')).toBeVisible();
});
test('coach creates custom bilingual exercise and uses it in a workout',async({page})=>{
 await open(page);await expect(page.locator('#studio')).toBeVisible();await page.locator('[data-screen=exercises]').click();
 const d=page.locator('#dialog');await page.getByRole('button',{name:'Create exercise'}).click();
 await d.getByLabel('English name').fill('MZA band walk');await d.getByLabel('Arabic name').fill('مشي بالمطاط');await d.getByLabel('Target muscles').fill('Glutes');await d.getByLabel('Equipment').fill('Band');await d.getByRole('button',{name:'Save exercise'}).click();
 await page.getByRole('searchbox',{name:'Search exercises'}).fill('MZA band walk');await expect(page.getByText('MZA band walk',{exact:true})).toBeVisible();
 await page.locator('[data-screen=sessions]').click();await page.getByRole('button',{name:'Create workout'}).click();
 await d.locator('details').filter({hasText:'Workout details (optional)'}).evaluate(x=>x.open=true);await d.getByLabel('Workout name').fill('Custom drill');await d.locator('details').filter({hasText:'Exercise library'}).evaluate(x=>x.open=true);await d.getByLabel('Add exercise').fill('MZA band walk');await d.getByRole('button',{name:/MZA band walk/}).click();
 await expect(d.getByText('MZA band walk',{exact:true})).toBeVisible();await d.getByRole('button',{name:'Save workout'}).click();await expect(page.getByText('Custom drill',{exact:true})).toBeVisible();
});
test('calendar library drawer applies reusable program to an empty week',async({page})=>{
 await open(page);await choose(page);await create(page);
 await page.getByRole('button',{name:'Save week as template'}).click();
 const d=page.locator('#dialog');await d.getByLabel('Template name').fill('Week from library');await d.getByRole('button',{name:'Save template',exact:true}).click();
 await choose(page,'conn-b');await page.getByRole('button',{name:'Add from library',exact:true}).click();
 await expect(d).toHaveClass(/library-drawer/);await d.getByRole('button',{name:'Apply to week'}).click();
 await expect(page.locator('#calendarGrid').getByText('Strength A')).toBeVisible();
});

test('account library persists across browser storage clearing, revisions prevent stale edits',async({page})=>{
 const existing={id:'server-workout',title:'Server session',sport:'strength',km:'',minutes:'',notes:'Warm up well',exercises:[]};
 const mock=await open(page,{libraryItems:[{kind:'workout',id:existing.id,revision:1,item:existing}]});
 await expect(page.locator('#studio')).toBeVisible();await page.locator('[data-screen=sessions]').click();
 await expect(page.getByText('Saved to your MZA account.')).toBeVisible();
 await expect(page.getByText('Server session',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Edit',exact:true}).click();const d=page.locator('#dialog');
 await d.locator('details').filter({hasText:'Workout details (optional)'}).evaluate(x=>x.open=true);await d.getByLabel('Workout name').fill('Updated server workout');await d.getByRole('button',{name:'Save workout'}).click();
 await expect(d).toBeHidden();await expect(page.getByText('Updated server workout',{exact:true})).toBeVisible();
 expect(mock.libraryItems[0].revision).toBe(2);
 await page.evaluate(()=>localStorage.removeItem('mza-studio-v2-workouts:e2e-coach'));
 await page.reload();await expect(page.locator('#studio')).toBeVisible();await page.locator('[data-screen=sessions]').click();await expect(page.getByText('Updated server workout',{exact:true})).toBeVisible();
 mock.libraryItems[0].revision=3;
 await page.getByRole('button',{name:'Edit',exact:true}).click();await d.locator('details').filter({hasText:'Workout details (optional)'}).evaluate(x=>x.open=true);await d.getByLabel('Workout name').fill('Do not overwrite');await d.getByRole('button',{name:'Save workout'}).click();
 await expect(d.getByRole('alert')).toContainText('Account save not confirmed');expect(mock.libraryItems[0].item.title).toBe('Updated server workout');assertOfflineSafe(mock);
});
test('account mode imports local library without overwriting existing server items',async({page})=>{
 const local={id:'local-workout',title:'Old browser workout',sport:'strength',km:'',minutes:'',notes:'Easy',exercises:[]};
 await page.addInitScript(item=>localStorage.setItem('mza-studio-v2-workouts:e2e-coach',JSON.stringify([item])),local);
 const mock=await open(page,{libraryItems:[]});
 await expect(page.locator('#studio')).toBeVisible();await page.locator('[data-screen=sessions]').click();
 await expect(page.getByText('Old browser workout',{exact:true})).toHaveCount(0);
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Import browser library'}).click();
 await expect(page.getByText('Old browser workout',{exact:true})).toBeVisible();
 expect(mock.libraryItems[0].item.title).toBe(local.title);expect(mock.libraryItems[0].revision).toBe(1);assertOfflineSafe(mock);
});

test('coach with no athletes creates a private week and saves it as a reusable program',async({page})=>{
 const mock=await open(page,{athleteConnections:[]});await expect(page.locator('#studio')).toBeVisible();
 await expect(page.getByText('Your private planning calendar')).toBeVisible();await create(page);
 await expect(page.getByRole('button',{name:'Send to my athlete',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Save week as template'}).click();const d=page.locator('#dialog');await d.getByLabel('Template name').fill('Private program');await d.getByRole('button',{name:'Save template',exact:true}).click();await expect(d).toBeHidden();
 await page.locator('[data-screen=templates]').click();await expect(page.getByText('Private program',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Create program'}).click();await expect(page.locator('#calendarGrid')).toBeVisible();
 expect(mock.calls.filter(c=>c.method==='POST'&&c.path.includes('/api/dashboard/programs'))).toHaveLength(0);assertOfflineSafe(mock);
});
test('coaching requests are accepted in the new workspace',async({page})=>{
 const pending={...connection('pending-connection',second,'New athlete'),status:'pending'};
 const mock=await open(page,{athleteConnections:[pending],overrides:{'PATCH /api/connections/pending-connection':(ctx,state)=>{state.connections[0].status=ctx.body.status;return json({updated:true,status:ctx.body.status})}}});
 await expect(page.locator('#studio')).toBeVisible();await page.locator('[data-screen=athletes]').click();await expect(page.getByText('New athlete',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Accept',exact:true}).click();await expect(page.getByRole('button',{name:'Open calendar'})).toBeVisible();await page.getByRole('button',{name:'Open calendar'}).click();await expect(page.locator('#athleteSelect')).toHaveValue('pending-connection');await expect(page).toHaveURL(/\/coach-studio\.html$/);assertOfflineSafe(mock);
});
test('create team and view join code without using old dashboard',async({page})=>{
 const mock=await open(page,{athleteConnections:[],overrides:{'POST /api/dashboard/teams':json({id:'new-team',name:'Run group',join_code:'ABCDEFGH'},201)}});
 await expect(page.locator('#studio')).toBeVisible();await page.locator('[data-screen=athletes]').click();await page.getByRole('button',{name:'Create team',exact:true}).click();
 const d=page.locator('#dialog');await d.getByLabel('Team name').fill('Run group');await d.getByRole('button',{name:'Create team',exact:true}).click();await expect(page.getByText('Run group',{exact:true})).toBeVisible();await expect(page.getByText('Join code: ABCDEFGH')).toBeVisible();assertOfflineSafe(mock);
});
test('my profile is clean and editable without opening legacy dashboard',async({page})=>{
 const profileData={id:'coach-profile',display_name:'Coach Alex',city:'Doha',country:'Qatar',bio:'Running coach',specialties:['Running'],languages:['English'],social_links:[],public_fields:['bio'],program_durations:[1],experience_years:5,updated_at:'2026-11-25T07:00:00Z'};
 const mock=await open(page,{profileData,overrides:{'PUT /api/me/profile':(ctx,state)=>{state.profile={...state.profile,...ctx.body};return json({status:'approved'})}}});
 await expect(page.locator('#studio')).toBeVisible();await page.locator('#classic').click();await expect(page.getByRole('heading',{name:'My profile'})).toBeVisible();await expect(page.getByRole('heading',{name:'Coach Alex'})).toBeVisible();
 await page.getByRole('button',{name:'Edit profile'}).click();const d=page.locator('#dialog');await d.getByLabel('Biography').fill('New coaching biography');await d.getByLabel('Specialties (one per line)').fill('Running\nHandball\nKarate');await d.getByRole('button',{name:'Save profile'}).click();await expect(page.getByText('New coaching biography',{exact:true})).toBeVisible();await expect(page).toHaveURL(/\/coach-studio\.html$/);
 const call=mock.calls.find(c=>c.method==='PUT'&&c.path==='/api/me/profile');expect(call.body.specialties).toEqual(['Running','Handball','Karate']);expect(call.body.public_fields).toEqual(['bio']);assertOfflineSafe(mock);
});
test('coach messages stay inside the new workspace',async({page})=>{
 const mock=await open(page);await expect(page.locator('#studio')).toBeVisible();await page.locator('[data-screen=athletes]').click();await page.locator('.listrow').filter({has:page.getByText('Alex Runner',{exact:true})}).getByRole('button',{name:'Messages'}).click();const d=page.locator('#dialog');await d.getByLabel('Message',{exact:true}).fill('Test coaching message');await d.getByRole('button',{name:'Send message'}).click();await expect(d.getByRole('status')).toHaveText('Message sent.');assertOfflineSafe(mock);
});

test('private draft sends an independent copy to a chosen athlete only after confirmation',async({page})=>{
 const mock=await open(page,{overrides:{'POST /api/dashboard/programs':json({id:program},201),['POST /api/dashboard/programs/'+program+'/send']:json({sent:true,program_id:program})}});
 await choose(page,'');await create(page);await page.getByRole('button',{name:'Send to my athlete',exact:true}).click();
 const d=page.locator('#dialog');await d.locator('#programRecipient').selectOption('conn-b');await d.getByRole('button',{name:'Review and send'}).click();
 await expect(page.locator('#athleteSelect')).toHaveValue('conn-b');expect(mock.calls.filter(c=>c.method==='POST'&&c.path.includes('/api/dashboard/programs'))).toHaveLength(0);
 await d.getByRole('button',{name:'Publish to athlete'}).click();await expect(d).toBeHidden();
 expect(mock.calls.filter(c=>c.method==='POST'&&c.path.endsWith('/send'))[0].body.athlete_user_id).toBe(second);
 await choose(page,'');await expect(page.locator('#calendarGrid').getByText('Strength A')).toBeVisible();assertOfflineSafe(mock)
});
test('sending a private draft never overwrites an existing athlete draft',async({page})=>{
 const mock=await open(page);await choose(page,'conn-b');await create(page);await choose(page,'');await create(page);
 await page.getByRole('button',{name:'Send to my athlete',exact:true}).click();const d=page.locator('#dialog');
 await d.locator('#programRecipient').selectOption('conn-b');await d.getByRole('button',{name:'Review and send'}).click();
 await expect(d.getByRole('status')).toContainText('already has a draft');expect(mock.calls.filter(c=>c.method==='POST'&&c.path.includes('/api/dashboard/programs'))).toHaveLength(0);
 await d.getByRole('button',{name:'Close',exact:true}).click();await choose(page,'conn-b');await expect(page.locator('#calendarGrid').getByText('Strength A')).toHaveCount(1);assertOfflineSafe(mock)
});

test('YouTube demo is validated and preserved in the assigned workout',async({page})=>{
 const mock=await open(page,{overrides:{'POST /api/dashboard/programs':json({id:program},201),['POST /api/dashboard/programs/'+program+'/send']:json({sent:true,program_id:program})}});
 await choose(page);await create(page);await page.locator('#calendarGrid').getByText('Strength A').click();
 const d=page.locator('#dialog'),v=d.getByLabel('YouTube demonstration (optional)');await d.locator('details').filter({hasText:'Exercise library'}).evaluate(x=>x.open=true);await v.fill('https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ');await expect.poll(()=>v.evaluate(x=>x.validity.valid)).toBe(false);
 await v.fill('https://youtu.be/dQw4w9WgXcQ');await expect(d.getByRole('link',{name:/Preview video/})).toHaveAttribute('href','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
 await d.getByRole('button',{name:'Save workout'}).click();await page.getByRole('button',{name:'Send to my athlete',exact:true}).click();
 await d.getByRole('button',{name:'Publish to athlete'}).click();await expect(d).toBeHidden();
 const created=mock.calls.find(c=>c.method==='POST'&&c.path==='/api/dashboard/programs');expect(created.body.weeks[0].sessions[0].details).toContain('https://www.youtube.com/watch?v=dQw4w9WgXcQ');assertOfflineSafe(mock)
});

test('quick write requires only the coaching text and preserves it on publish',async({page})=>{
 const mock=await open(page,{overrides:{'POST /api/dashboard/programs':json({id:program},201),['POST /api/dashboard/programs/'+program+'/send']:json({sent:true,program_id:program})}});
 await choose(page);
 await page.locator('#calendarGrid .day').first().getByRole('button',{name:'+ Workout',exact:true}).click();
 const d=page.locator('#dialog'),text='  Warm-up: 3 km easy.\n\nMain: 2 × 3 km.\nتهدئة: كيلومتر واحد.  \n';
 await expect(d.getByLabel('Workout name')).toBeHidden();await expect(d.getByLabel('Add exercise')).toBeHidden();
 const video=d.getByLabel('Workout video link (optional)');
 await video.fill('https://youtu.be/dQw4w9WgXcQ');
 await expect(d.getByRole('link',{name:'Preview workout video'})).toHaveAttribute('href','https://www.youtube.com/watch?v=dQw4w9WgXcQ');
 await d.getByLabel('Coach instructions').fill(text);await d.getByRole('button',{name:'Save workout'}).click();
 await expect(page.locator('#calendarGrid').getByText('Warm-up: 3 km easy.',{exact:true})).toBeVisible();
 await page.locator('#calendarGrid').getByText('Warm-up: 3 km easy.',{exact:true}).click();
 await expect(d.getByLabel('Coach instructions')).toHaveValue(text);await d.getByRole('button',{name:'Close',exact:true}).click();
 await page.getByRole('button',{name:'Send to my athlete',exact:true}).click();
 await d.getByRole('button',{name:'Publish to athlete'}).click();await expect(d).toBeHidden();
 const created=mock.calls.find(c=>c.method==='POST'&&c.path==='/api/dashboard/programs');expect(created.body.weeks[0].sessions[0].details.endsWith(text)).toBe(true);
 expect(created.body.weeks[0].sessions[0].details).toContain('"workoutVideoId":"dQw4w9WgXcQ"');assertOfflineSafe(mock);
});

test('copying a published workout link opens the authenticated athlete route',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}));
 const mock=await open(page);await choose(page);
 await page.getByText('Existing completed run',{exact:true}).click();
 const d=page.locator('#dialog');
 await d.getByRole('button',{name:'Copy athlete workout link'}).click();
 await expect(d.getByLabel('Athlete workout link',{exact:true})).toHaveValue(new URL('/athlete-studio.html?workout='+program,page.url()).href);
 assertOfflineSafe(mock);
});

test('weekly summary separates private plans and actual athlete records',async({page})=>{
 await open(page);await expect(page.locator('#studio')).toBeVisible();const summary=page.locator('.weekly-summary');await expect(summary).toContainText('Draft workouts');
 await choose(page);await expect(summary).toContainText('1 / 1');await expect(summary).toContainText('5 km');await expect(summary).toContainText('30 min');
 await expect(summary.locator('.weekly-tile').filter({hasText:'Logged distance'})).toContainText('1 of 1 workouts');
 await expect(summary.locator('.weekly-tile').filter({hasText:'Planned distance'})).toContainText('0 of 1 workouts');
 await page.getByRole('button',{name:'Next week'}).click();await expect(summary).toContainText('0 / 0');await expect(summary).not.toContainText('5 km');
 await page.getByRole('button',{name:'Today',exact:true}).click();await expect(summary).toContainText('5 km');
 await choose(page,'conn-b');await expect(summary).toContainText('0 / 0');await expect(summary).not.toContainText('5 km');
 await page.locator('[data-screen=progress]').click();await expect(summary).toBeVisible();
 await page.locator('#lang').click();await expect(summary).toContainText('المسافة المسجلة');
});

test('a coach moves a draft on mobile and repeats the week without sending', async ({page}) => {
 const mock=await open(page); await choose(page);
 const grid=page.locator('#calendarGrid'), days=grid.locator('.day'), dlg=page.locator('#dialog');
 const card=()=>grid.locator('button.workout').filter({hasText:'Easy progression'});
 await days.nth(0).getByRole('button',{name:'+ Workout',exact:true}).click();
 await dlg.getByLabel('Coach instructions').fill('Easy progression');
 await dlg.getByRole('button',{name:'Save workout',exact:true}).click();
 await expect(days.nth(0).getByText('Easy progression')).toBeVisible();
 await card().click();
 await dlg.getByLabel('Workout day').selectOption({index:2});
 await dlg.getByRole('button',{name:'Save workout',exact:true}).click();
 await expect(days.nth(0).getByText('Easy progression')).toHaveCount(0);
 await expect(days.nth(2).getByText('Easy progression')).toBeVisible();
 await page.getByRole('button',{name:'Repeat draft week',exact:true}).click();
 await dlg.getByRole('button',{name:'Create draft copy',exact:true}).click();
 await expect(page.getByText('Week copied as a draft. Nothing was sent.')).toBeVisible();
 await expect(days.nth(2).getByText('Easy progression')).toBeVisible();
 await page.getByRole('button',{name:'Previous week'}).click();
 await expect(days.nth(2).getByText('Easy progression')).toBeVisible();
 expect(mock.calls.filter(c=>c.method==='POST'&&c.path.includes('/api/dashboard/programs'))).toHaveLength(0);
 await page.locator('#lang').click();
 await expect(page.locator('html')).toHaveAttribute('dir','rtl');
 await expect(page.getByRole('button',{name:'تكرار مسودة الأسبوع',exact:true})).toBeVisible();
 assertOfflineSafe(mock);
});

test('mobile coach sets a program deadline and returns to its athlete week', async ({page}) => {
 const mock=await open(page); await choose(page);
 await page.getByRole('button',{name:'Next week'}).click();
 await page.getByRole('button',{name:'Set deadline',exact:true}).click();
 const dlg=page.locator('#dialog');
 await dlg.getByLabel('Send by',{exact:true}).fill(localDate());
 await dlg.getByRole('button',{name:'Save deadline',exact:true}).click();
 await expect(dlg).toBeHidden();
 await page.reload(); await choose(page);
 await page.locator('[data-screen=athletes]').click();
 const queue=page.locator('#programDeadlines');
 await expect(queue.getByRole('heading',{name:'Programs to send (1)'})).toBeVisible();
 await expect(queue.getByText('Alex Runner',{exact:true})).toBeVisible();
 await expect(queue.getByText('Sam Athlete',{exact:true})).toHaveCount(0);
 await queue.getByRole('button',{name:'Open calendar',exact:true}).click();
 await expect(page.locator('#athleteSelect')).toHaveValue('conn-a');
 await expect(page.getByRole('button',{name:'Edit deadline',exact:true})).toBeVisible();
 await page.locator('#lang').click();
 await expect(page.locator('html')).toHaveAttribute('dir','rtl');
 await expect(page.getByRole('button',{name:'تعديل الموعد',exact:true})).toBeVisible();
 expect(mock.calls.filter(c=>c.method==='POST'&&c.path.includes('/api/dashboard/programs'))).toHaveLength(0);
 assertOfflineSafe(mock);
});

test('official library exercise carries its demonstration into the assigned workout',async({page})=>{
 const mock=await open(page,{overrides:{'POST /api/dashboard/programs':json({id:program},201),['POST /api/dashboard/programs/'+program+'/send']:json({sent:true,program_id:program})}});
 await choose(page); await create(page); await page.locator('#calendarGrid').getByText('Strength A').click();
 const d=page.locator('#dialog'); await d.locator('details').filter({hasText:'Exercise library'}).evaluate(x=>x.open=true);
 const link='https://www.youtube.com/watch?v=nfX7IFK9UNI';
 await expect(d.getByRole('link',{name:/Preview video/})).toHaveAttribute('href',link);
 await d.getByRole('button',{name:'Close',exact:true}).click();
 await page.getByRole('button',{name:'Send to my athlete',exact:true}).click();

 await d.getByRole('button',{name:'Publish to athlete'}).click();
 await expect(d).toBeHidden();
 const data=mock.calls.find(c=>c.method==='POST'&&c.path==='/api/dashboard/programs');
 const details=data.body.weeks[0].sessions[0].details;
 expect(details).toContain('Goblet squat'); expect(details).toContain('sets: 3'); expect(details).toContain(link);
 assertOfflineSafe(mock);
});

test('Isak starts a sport-specific editable draft without overwriting notes or sending', async ({page})=>{
 const mock=await open(page);await choose(page);
 await page.getByRole('button',{name:'Build with Isak'}).click();
 const d=page.locator('#dialog');
 await d.getByRole('button',{name:'Open workout builder'}).click();
 const notes=d.getByLabel('Coach instructions');
 await notes.fill('My own instructions');
 await d.getByLabel('Starter sport').selectOption('swim');
 await d.getByRole('button',{name:'Add editable outline'}).click();
 await expect(notes).toHaveValue('My own instructions');
 await notes.clear();
 await d.getByRole('button',{name:'Add editable outline'}).click();
 await expect(notes).toHaveValue(/Main set: meters, effort and rest/);
 await d.getByRole('button',{name:'Save workout'}).click();
 await expect(d.getByText('Fill in the workout outline before saving.')).toBeVisible();
 await notes.fill('Pool technique\nMain set: 6 × 50 m relaxed; 30 s rest');
 await d.getByRole('button',{name:'Save workout'}).click();
 await expect(page.locator('#calendarGrid').getByText('Pool technique',{exact:true})).toBeVisible();
 expect(mock.calls.filter(c=>c.method!=='GET')).toHaveLength(0);
 await page.reload();await choose(page);
 await expect(page.locator('#calendarGrid').getByText('Pool technique',{exact:true})).toBeVisible();
 await page.locator('#classic').click();
 await expect(page.getByRole('link',{name:'Change profile photo'})).toHaveAttribute('href','/coach-profile-builder.html#photoFile');
 assertOfflineSafe(mock);
});

test('Arabic Isak starter is editable and a storage failure keeps the editor open',async({page})=>{
 const mock=await open(page);await choose(page);
 await page.locator('#lang').click();
 await page.getByRole('button',{name:'ابنِ حصة مع Isak'}).click();
 const d=page.locator('#dialog');
 await d.getByRole('button',{name:'افتح محرر الحصة'}).click();
 await d.getByLabel('رياضة الحصة').selectOption('run');
 await d.getByRole('button',{name:'أضف هيكلاً قابلاً للتعديل'}).click();
 const notes=d.getByLabel('تعليمات المدرب');
 await expect(notes).toHaveValue(/المسافة أو الوقت/);
 await notes.fill('جري سهل مع تعليمات المدرب');
 await page.evaluate(()=>{
  const save=Storage.prototype.setItem;
  Storage.prototype.setItem=function(key,value){if(key.startsWith('mza-studio-v2-draft:'))throw Error('storage_full');return save.call(this,key,value)};
 });
 await d.getByRole('button',{name:'حفظ الحصة'}).click();
 await expect(d.getByText('تعذّر على المتصفح حفظ الحصة. تعديلاتك ما زالت هنا.')).toBeVisible();
 await expect(notes).toHaveValue('جري سهل مع تعليمات المدرب');
 expect(mock.calls.filter(c=>c.method!=='GET')).toHaveLength(0);
 assertOfflineSafe(mock);
});
test('Coach Studio shares the selected training week as a real PDF without a delivery request',async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'canShare',{configurable:true,value:({files})=>files?.length===1&&files[0].type==='application/pdf'});
  Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{
   const f=data.files[0], buf=await f.arrayBuffer(), text=new TextDecoder().decode(buf);
   window.shareEvidence={keys:Object.keys(data),name:f.name,type:f.type,pdf:text.startsWith('%PDF-1.4'),closed:text.trimEnd().endsWith('%%EOF'),size:f.size};
  }});
 });
 const mock=await open(page);
 await expect(page.locator('#studio')).toBeVisible();
 await expect(page.getByRole('button',{name:'WhatsApp PDF',exact:true})).toHaveCount(0);
 await choose(page,'conn-b');
 await expect(page.getByRole('button',{name:'WhatsApp PDF',exact:true})).toBeDisabled();
 await choose(page);await create(page);
 await page.getByRole('button',{name:'WhatsApp PDF',exact:true}).click();
 const d=page.locator('#dialog');
 await expect(d.getByText(/Alex Runner/)).toBeVisible();
 await expect(d.getByLabel('Include')).toHaveValue('published');
 await d.getByLabel('Include').selectOption('draft');
 await d.getByRole('button',{name:'Share PDF via WhatsApp'}).click();
 await expect(d.getByRole('status')).toContainText('cannot confirm delivery');
 const sent=await page.evaluate(()=>window.shareEvidence);
 expect(sent).toEqual({keys:['files'],name:expect.stringMatching(/^MZA-Training-Week-\d{4}-\d\d-\d\d\.pdf$/),type:'application/pdf',pdf:true,closed:true,size:expect.any(Number)});
 expect(sent.size).toBeGreaterThan(3000);
 expect(mock.calls.filter(c=>c.method==='POST'&&(/\/send/.test(c.path)||c.path==='/api/dashboard/programs'))).toHaveLength(0);
 assertOfflineSafe(mock);
});
test('unsupported share uses a downloadable Arabic PDF rather than opening a text chat',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false}));
 const mock=await open(page);await choose(page);await page.locator('#lang').click();
 await page.getByRole('button',{name:'ملف PDF للواتساب'}).click();
 const d=page.locator('#dialog');
 await expect(d.getByRole('button',{name:'مشاركة PDF عبر واتساب'})).toBeDisabled();
 await expect(d.getByRole('status')).toContainText('مشاركة الملفات غير متاحة');
 const [downloaded]=await Promise.all([page.waitForEvent('download'),d.getByRole('button',{name:'تنزيل PDF'}).click()]);
 expect(downloaded.suggestedFilename()).toMatch(/\.pdf$/);
 await expect(d.getByRole('status')).toContainText('أرفق ملف PDF كمستند');
 assertOfflineSafe(mock);
});

test('Private Planning sends a PDF to an athlete without any MZActive account or connection',async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'canShare',{configurable:true,value:({files})=>files?.length===1&&files[0].type==='application/pdf'});
  Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.privatePdf={type:data.files[0].type,keys:Object.keys(data),signature:await data.files[0].slice(0,8).text()};}});
 });
 const mock=await open(page,{athleteConnections:[]});
 await expect(page.locator('#athleteSelect option')).toHaveCount(1);
 await create(page);
 await page.getByRole('button',{name:'WhatsApp PDF',exact:true}).click();
 const d=page.locator('#dialog');
 await d.getByText('More PDF options',{exact:true}).click();
 await expect(d.getByText(/recipient does not need an MZActive account/i)).toBeVisible();
 await d.getByLabel('Athlete name (optional)').fill('Private client (synthetic)');
 await d.getByRole('button',{name:'Share PDF via WhatsApp'}).click();
 await expect(d.getByRole('status')).toContainText('cannot confirm delivery');
 expect(await page.evaluate(()=>window.privatePdf)).toEqual({type:'application/pdf',keys:['files'],signature:'%PDF-1.4'});
 expect(mock.calls.filter(c=>c.method==='POST'&&c.path.startsWith('/api/dashboard/programs'))).toHaveLength(0);
 assertOfflineSafe(mock);
});

test('PDF history preserves exact private-plan bytes, keeps changed versions, and isolates coach accounts',async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
  Object.defineProperty(navigator,'share',{configurable:true,value:async ({files})=>{
   window.shareHash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await files[0].arrayBuffer()))];
  }});
 });
 const mock=await open(page,{athleteConnections:[]});
 await expect(page.locator('#athleteSelect option')).toHaveCount(1);
 const d=page.locator('#dialog'), history=page.getByRole('button',{name:'PDF history',exact:true});
 const close=()=>d.getByRole('button',{name:'Close',exact:true}).click();
 const name=()=>d.getByLabel('Athlete name (optional)').fill('Private client');
 const pdf=async()=>{await page.getByRole('button',{name:'WhatsApp PDF',exact:true}).click();await d.getByText('More PDF options',{exact:true}).click();};
 await create(page);await pdf();await name();
 await d.getByRole('button',{name:'Save a copy',exact:true}).click();
 await expect(d.getByText('Exact copy saved in PDF history on this device.')).toBeVisible();
 await d.getByRole('button',{name:'Share PDF via WhatsApp'}).click();
 await expect(d.getByRole('status')).toContainText('cannot confirm delivery');
 await expect.poll(()=>page.evaluate(async()=> (await window.MZACoachPdfHistory.list('e2e-coach'))[0]?.sharedAt||0)).toBeGreaterThan(0);
 const shareHash=await page.evaluate(()=>window.shareHash);
 await close();await history.click();
 await expect(d.getByRole('heading',{name:'Private client'})).toHaveCount(1);
 await expect(d.getByText('Send not confirmed')).toBeVisible();
 await expect(d.getByText(/Handed to share menu/)).toBeVisible();
 await d.getByRole('button',{name:'Mark as sent',exact:true}).click();
 await expect(d.getByText(/Coach-marked sent/)).toBeVisible();
 await page.reload();await history.click();
 await expect(d.getByText(/Coach-marked sent/)).toBeVisible();
 const replay=await page.evaluate(async()=>{
  const [row]=await window.MZACoachPdfHistory.list('e2e-coach');
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',await row.pdf.arrayBuffer()))];
 });
 expect(replay).toEqual(shareHash);
 const [download]=await Promise.all([page.waitForEvent('download'),d.getByRole('button',{name:'Download exact PDF'}).click()]);
 expect(download.suggestedFilename()).toMatch(/\.pdf$/);
 await expect(d.getByText(/Download started/)).toBeVisible();
 await d.getByRole('button',{name:'Undo sent mark'}).click();
 await expect(d.getByText('Send not confirmed')).toBeVisible();
 await close();
 const day2=page.locator('#calendarGrid .day').nth(1);
 await day2.getByRole('button',{name:'+ Workout',exact:true}).click();
 await d.getByLabel('Coach instructions').fill('Easy recovery spin with a longer warmup');
 await d.getByRole('button',{name:'Save workout'}).click();
 await expect(d).toBeHidden();
 await pdf();await name();
 await d.getByRole('button',{name:'Save a copy',exact:true}).click();
 await expect(d.getByText('Exact copy saved in PDF history on this device.')).toBeVisible();
 await close();await history.click();
 await expect(d.getByRole('heading',{name:'Private client'})).toHaveCount(2);
 expect(mock.calls.filter(c=>c.method!=='GET')).toHaveLength(0);assertOfflineSafe(mock);
 const other=await open(page,{athleteConnections:[],overrides:{'GET /api/me/access':json({account_type:'provider',user:{id:'e2e-coach-2'}})}});
 await history.click();
 await expect(d.getByText('No PDF copies saved on this device yet.')).toBeVisible();
 await expect(d.getByRole('heading',{name:'Private client'})).toHaveCount(0);
 expect(other.calls.filter(c=>c.method!=='GET')).toHaveLength(0);assertOfflineSafe(other);
});

test('PDF history failure does not block downloading the private PDF',async({page})=>{
 await page.addInitScript(()=>{
  Object.defineProperty(indexedDB,'open',{value:()=>{throw Error('denied');}});
  Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});
 });
 const mock=await open(page,{athleteConnections:[]});
 await expect(page.locator('#athleteSelect option')).toHaveCount(1);
 await create(page);
 await page.getByRole('button',{name:'WhatsApp PDF',exact:true}).click();
 const d=page.locator('#dialog');
 await d.getByText('More PDF options',{exact:true}).click();
 const [download]=await Promise.all([page.waitForEvent('download'),d.getByRole('button',{name:'Download PDF',exact:true}).click()]);
 expect(download.suggestedFilename()).toMatch(/\.pdf$/);
 await expect(d.getByText(/could not save a history copy/)).toBeVisible();
 expect(mock.calls.filter(c=>c.method!=='GET')).toHaveLength(0);assertOfflineSafe(mock);
});

test('private PDF opens selected saved WhatsApp contact by name without sending anything',async({page})=>{
 const country='974', testNumber=country+'00000125', international='+'+testNumber, expectedChat='https://wa.me/'+testNumber;
 await page.addInitScript(()=>{
  Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>false});
  window.open=(url,target)=>{
   window.openedChat={url,target};
   return {opener:window,location:{replace:url=>{window.openedChat.chat=url;}}};
  };
 });
 const mock=await open(page,{athleteConnections:[]});
 await expect(page.locator('#athleteSelect option')).toHaveCount(1);
 const d=page.locator('#dialog');
 const pdf=()=>page.getByRole('button',{name:'WhatsApp PDF',exact:true}).click();
 const phone=d.getByLabel('WhatsApp phone number'), saved=d.getByLabel('Saved WhatsApp contacts');
 const label=d.getByLabel('Athlete contact name');
 const save=d.getByRole('button',{name:'Add athlete',exact:true});
 const send=d.getByRole('button',{name:'Open WhatsApp & download PDF'});
 await create(page);
 for(let index=1;index<6;index++){
  await page.locator('#calendarGrid .day').nth(index).getByRole('button',{name:'+ Workout',exact:true}).click();
  await d.getByLabel('Coach instructions').fill('Easy session '+index);
  await d.getByRole('button',{name:'Save workout'}).click();
  await expect(d).toBeHidden();
 }
 await pdf();
 await expect(d.getByText(/6 workouts in the file/)).toBeVisible();
 await expect(d.getByRole('button',{name:'Share PDF via WhatsApp'})).toBeHidden();
 await expect(send).toBeDisabled();
 await phone.fill('202 555 0125');await save.click();
 await expect(d.getByText(/international number starting with/)).toBeVisible();
 await phone.fill('+'+country+' 0000-0125');await label.fill('Synthetic training contact');await save.click();
 await expect(d.getByText('Contact saved on this browser.')).toBeVisible();
 await expect(saved).toHaveValue(international);
 await d.getByText('Add or edit an athlete',{exact:true}).click();
 await label.fill('Renamed training contact');await d.getByRole('button',{name:'Update athlete contact'}).click();
 await expect(saved.locator('option')).toHaveCount(2);
 await expect(saved.locator('option').last()).toHaveText(/Renamed training contact.*0125/);
 await page.setViewportSize({width:390,height:844});
 await page.reload();await pdf();
 await expect(d.getByText(/6 workouts in the file/)).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
 await expect(saved).toHaveValue('');
 await expect(phone).toHaveValue('');
 await expect(send).toBeDisabled();
 await saved.selectOption(international);
 await expect(d.getByLabel('Athlete name (optional)')).toHaveValue('Renamed training contact');
 const [download]=await Promise.all([page.waitForEvent('download'),send.click()]);
 expect(download.suggestedFilename()).not.toContain(testNumber);
 expect(await page.evaluate(()=>window.openedChat)).toEqual({url:'about:blank',target:'_blank',chat:expectedChat});
 await expect(d.getByText(/Attach the PDF as a document and press Send/)).toBeVisible();
 await expect.poll(()=>page.evaluate(async()=> (await window.MZACoachPdfHistory.list('e2e-coach'))[0]?.downloadedAt||0)).toBeGreaterThan(0);
 expect(await page.evaluate(async(number)=>{
  const [row]=await window.MZACoachPdfHistory.list('e2e-coach');
  return [row.recipient,row.sentAt||null,JSON.stringify(row).includes(number)];
 },testNumber)).toEqual(['Renamed training contact',null,false]);
 await page.evaluate(()=>window.open=()=>null);
 const [fallbackDownload]=await Promise.all([page.waitForEvent('download'),send.click()]);
 expect(fallbackDownload.suggestedFilename()).toMatch(/pdf$/);
 await expect(d.getByRole('link',{name:'Open the WhatsApp chat'})).toHaveAttribute('href',expectedChat);
 await d.getByText('Add or edit an athlete',{exact:true}).click();
 await phone.fill('+'+country+'00000126');
 await expect(d.getByRole('link',{name:'Open the WhatsApp chat'})).toBeHidden();
 await saved.selectOption(international);
 await d.getByText('Add or edit an athlete',{exact:true}).click();
 await d.getByRole('button',{name:'Remove saved contact'}).click();
 await expect(saved.locator('option')).toHaveCount(1);
 await expect(send).toBeDisabled();
 expect(mock.calls.filter(c=>c.method!=='GET')).toHaveLength(0);assertOfflineSafe(mock);
});
