const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = p => fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const source = read('assets/js/admin.js');
function launch(admin, permissions, arabic=false){
  const start=source.indexOf('  function operationsLaunchpad(root){');
  const end=source.indexOf('  function renderDashboard(',start);
  assert.ok(start>=0&&end>start);
  const node=(tag,text,cls)=>({tag,text,cls,children:[],get childElementCount(){return this.children.length},append(...items){this.children.push(...items)},setAttribute(k,v){this[k]=v}});
  const root=node('root'), visited=[];
  const context={root,node,t:(en,ar)=>arabic?ar:en,canAi:()=>admin||permissions.includes('management.ai'),managementIsAdmin:admin,managementPermissions:permissions,navIcon:id=>node('icon',id),go:id=>visited.push(id)};
  const permLine=source.split('\n').find(line=>line.includes('const TAB_PERMISSIONS ='));
  vm.runInNewContext(permLine+'\n'+source.slice(start,end)+'\noperationsLaunchpad(root);',context);
  return {root,visited};
}
function all(n){return [n,...n.children.flatMap(all)]}
test('admin launchpad exposes all eight authorized shortcuts and Momo',()=>{
  const {root,visited}=launch(true,[]);
  const buttons=all(root).filter(n=>n.tag==='button');
  assert.equal(buttons.length,9);
  buttons.forEach(b=>b.onclick());
  assert.deepEqual(visited,['ai','coaches','pacers','athletes','bookings','community','articles','reports','settings']);
});
test('limited role receives only granted shortcuts',()=>{
  const {root,visited}=launch(false,['management.community']);
  const buttons=all(root).filter(n=>n.tag==='button');
  assert.equal(buttons.length,1);
  buttons[0].onclick();
  assert.deepEqual(visited,['community']);
});
test('no grant produces no launchpad',()=>assert.equal(launch(false,[]).root.children.length,0));
test('Arabic AI grant shows Momo without admin settings',()=>{
  const {root,visited}=launch(false,['management.ai'],true);
  const buttons=all(root).filter(n=>n.tag==='button');
  assert.equal(buttons.length,1);
  assert.match(buttons[0].text,/مومو/);
  buttons[0].onclick();assert.deepEqual(visited,['ai']);
});
test('admin source parses and assets share the updated version',()=>{
  new vm.Script(source);
  assert.equal((read('admin.html').match(/20261204-operations-v2/g)||[]).length,2);
  assert.match(source,/coachFilter='all'/);
  assert.match(source,/coach-fullscreen/);
  assert.match(read('assets/css/admin.css'),/operations-shortcuts/);
});
