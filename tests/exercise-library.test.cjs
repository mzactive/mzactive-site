'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const lib=require('../assets/js/exercise-library.js');
test('catalog has unique bilingual exercises and valid categories',()=>{assert.ok(lib.catalog.length>=80);assert.equal(new Set(lib.catalog.map(x=>x.id)).size,lib.catalog.length);for(const x of lib.catalog){assert.ok(x.en&&x.ar&&lib.categories[x.category]&&lib.sport[x.category]);}});
test('English and Arabic search, category and empty results',()=>{assert.ok(lib.search('goblet','strength').some(x=>x.en==='Goblet squat'));assert.ok(lib.search('القرفصاء','strength').length>1);assert.ok(lib.search('دراجة','bike').length>0);assert.equal(lib.search('goblet','swim').length,0);assert.equal(lib.search('not-a-real-exercise').length,0);});
test('prescription preserves explicit values and avoids default dosing',()=>{const x=lib.catalog[0];assert.equal(lib.format(x,{}),'Goblet squat');assert.match(lib.format(x,{sets:'2',reps:'10',weight:'0',notes:'Keep controlled'}),/sets: 2 · reps: 10 · weight: 0 kg — Keep controlled/);assert.match(lib.format(x,{sets:'2',reps:'10'},true),/القرفصاء بالدمبل — مجموعات: 2 · تكرارات: 10/);});
test('custom data can be searched without mutating base catalog',()=>{const x={id:'custom-a',category:'core',en:'My test',ar:'اختبار خاص',muscle:'',equipment:''};assert.deepEqual(lib.search('اختبار','core',[x]),[x]);assert.ok(!lib.catalog.includes(x));});

test('coach shorthand and bilingual alternatives resolve to existing stable exercise IDs',()=>{
  for(const [query,category,id] of [['RDL','strength','mza-5'],['sl rdl','strength','mza-7'],['سكوَات بلغاري','strength','mza-12'],['L.T. intervals','run','mza-47'],['فَتَرَات عَتَبَة اللَّاكتات','run','mza-47'],['HILL REPS','run','mza-49'],['A–SKIP','run','mza-55'],['٩٠/٩٠','mobility','mza-67'],['pushup','strength','mza-22']]){
    assert.equal(lib.search(query,category)[0]?.id,id,query);
  }
  assert.deepEqual(lib.search('RDL','swim'),[]);
});
test('exact names beat incidental metadata and browse order remains unchanged',()=>{
  const metadataOnly={id:'custom',category:'strength',en:'My coaching note',ar:'ملاحظة خاصة',equipment:'Squat rack for Goblet squat'};
  const exercise=lib.catalog.find(x=>x.id==='mza-1');
  const items=[metadataOnly,exercise];
  assert.deepEqual(lib.search('goblet squat','strength',items),[exercise,metadataOnly]);
  assert.deepEqual(lib.search('','strength',items),items);
  assert.deepEqual(lib.search('---','strength',items),[]);
  assert.deepEqual(lib.search('squat dumbbell','strength',items),[exercise]);
  assert.deepEqual(lib.search('squat','strength',[{...metadataOnly,id:'constructor'}]).map(x=>x.id),['constructor']);
});

test('starter demonstrations are exact matches using canonical YouTube IDs',()=>{
  const withVideo=lib.catalog.filter(x=>x.videoId).map(x=>[x.id,x.en,x.videoId]);
  assert.deepEqual(withVideo,[
    ['mza-1','Goblet squat','nfX7IFK9UNI'],
    ['mza-12','Bulgarian split squat','hbw7hdyOpq0'],
    ['mza-22','Push-up','WDIpL0pjun0'],
  ]);
  for(const [id,name,videoId] of withVideo){
    assert.match(videoId,/^[A-Za-z0-9_-]{11}$/);
    assert.equal(lib.search(name,'strength')[0]?.videoId,videoId);
    assert.equal(lib.catalog.find(x=>x.id===id)?.videoId,videoId);
  }
  assert.equal(lib.catalog.find(x=>x.id==='mza-5')?.videoId,undefined);
});

test('starter technique cues are bilingual, plain single lines and use stable exercise IDs',()=>{
 const ids=['mza-1','mza-2','mza-5','mza-8','mza-12','mza-13','mza-16','mza-22','mza-28','mza-36'];
 for(const id of ids){const item=lib.catalog.find(x=>x.id===id);assert.ok(item);assert.match(lib.technique(item),/[a-z]/i);assert.match(lib.technique(item,true),/\p{Script=Arabic}/u);assert.doesNotMatch(lib.technique(item),/[\n\r]|https?:/);assert.doesNotMatch(lib.technique(item,true),/[\n\r]|https?:/);}
 assert.equal(lib.technique({id:'custom-unlisted'}),'');
 assert.equal(lib.technique({id:'constructor'}),'');
 assert.equal(lib.technique(undefined),'');
});
