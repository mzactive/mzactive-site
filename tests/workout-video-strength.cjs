'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/js/workout-video.js'),'utf8');
class El{
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.attrs={};}
 append(...nodes){this.children.push(...nodes);}
 setAttribute(k,v){this.attrs[k]=v;}
}
const descend=n=>[n,...n.children.flatMap(descend)];
const values=tree=>tree.filter(n=>n.attrs['data-dose-field']).map(n=>[n.attrs['data-dose-field'],n.children[0].textContent,n.children[1].children[0].textContent]);
function render(lang,exercise,notes='',legacy=false){
 const document={documentElement:{lang},createElement:t=>new El(t),createTextNode:text=>Object.assign(new El('#text'),{textContent:text})};
 const window={};vm.runInNewContext(source,{window,document,URL});
 const out=new El('root'),labels={exercises:'Exercises',legacy:'Legacy',demonstration:'Watch',forExercise:name=>'Watch '+name};
 window.MZAWorkoutVideo.appendAthleteWorkout(out,exercise+(notes?'\n'+notes:''),legacy?undefined:exercise.length,labels);
 return descend(out);
}
test('preserves strength values, text and safe demonstration',()=>{
 const r=render('en','Goblet squat — sets: 3 · reps: 8-10 · weight: 16 kg · rest: 90 sec — Controlled lowering\nhttps://youtu.be/nfX7IFK9UNI','Coach note');
 assert.deepEqual(values(r),[['sets','Sets','3'],['reps','Reps','8-10'],['load','Load','16 kg'],['rest','Rest','90 sec']]);
 assert.equal(r.find(n=>n.tag==='a').href,'https://www.youtube.com/watch?v=nfX7IFK9UNI');
 assert.ok(r.some(n=>n.textContent==='Controlled lowering'));
 assert.ok(r.some(n=>n.textContent==='Coach note'));
});
test('recognizes either source language and omits absent fields',()=>{
 assert.deepEqual(values(render('en','جلسة — مجموعات: 4 · تكرارات: 6')),[['sets','Sets','4'],['reps','Reps','6']]);
 assert.deepEqual(values(render('ar','Deadlift — weight: 22 kg · rest: 45 sec')),[['load','الوزن','22 كغ'],['rest','الراحة','45 ث']]);
});
test('running, unknown/ambiguous and legacy dose text stay intact',()=>{
 for(const s of ['distance: 2 km · pace: 4:10 /km','sets: 3 · free text','sets: 3 · sets: 5','3 sets × 8 reps']){
  const r=render('en','Workout — '+s);assert.deepEqual(values(r),[]);assert.ok(r.some(n=>n.textContent===s));
 }
 const r=render('en','Legacy — sets: 2 · reps: 3','',true);assert.deepEqual(values(r),[]);
 assert.ok(r.some(n=>n.textContent==='Legacy — sets: 2 · reps: 3'));
});
