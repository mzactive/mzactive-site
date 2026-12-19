const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const read=relative=>fs.readFileSync(path.join(__dirname,"..",relative),"utf8");
const launchJs=read("assets/js/admin-office-launch.js");
const admin=read("assets/js/admin.js");
const openSource=admin.slice(admin.indexOf("  async function open(){"),admin.indexOf("  for(const id of ['setup','login'])"));
function launch(url){
 const metadata={};
 const scope={window:{},location:new URL(url),URLSearchParams,document:{title:"MZ Active Management Portal",
  querySelector(selector){return {setAttribute(name,value){metadata[selector+name]=value;},removeAttribute(){}};}
 }};
 vm.runInNewContext(launchJs,scope);
 return {launch:scope.window.MZAOfficeLaunch,metadata,title:scope.document.title};
}
function openHarness(access){
 const {launch:officeLaunch}=launch("https://mzactive.com/admin.html?app=office");
 const calls=[],notices=[],redirects=[],state={locked:false,stored:false,rendered:false};
 const els={};
 const scope={
  officeLaunch,officeApp:officeLaunch.active, tab:"office",managementPermissions:[],managementIsAdmin:false,dashboard:null,
  window:{MZActiveAuth:{store(){state.stored=true;return "/admin.html";}}},
  location:{assign(value){redirects.push(value);}},document:{body:{classList:{add(){}}}},
  $(id){return els[id]??={hidden:true,replaceChildren(){}};},
  async api(name,options){calls.push([name,options?.method||"GET"]); return access;},
  notice(value){notices.push(value);},lock(){state.locked=true;},
  errorMessage:e=>e.message,t:v=>v,bindPortalShell(){},async render(){state.rendered=true;},
  paintNotificationBadges(){},paintNotificationCenter(){},startNotificationPolling(){},
 };
 vm.runInNewContext(openSource,scope);
 return {scope,state,calls,notices,redirects};
}
test("stable scoped office launch identity and manifest; ordinary admin retains main PWA",()=>{
 const dock=launch("https://mzactive.com/admin.html?app=office");
 const normal=launch("https://mzactive.com/admin.html?tab=office");
 const manifest=JSON.parse(read("office.webmanifest"));
 assert.equal(dock.launch.active,true);assert.equal(normal.launch.active,false);
 assert.equal(normal.title,"MZ Active Management Portal");
 assert.deepEqual(normal.metadata,{});
 assert.equal(dock.title,manifest.name);assert.equal(dock.launch.home,manifest.start_url);
 assert.equal(manifest.scope,"/admin.html");assert.equal(manifest.display,"standalone");
 assert.ok(dock.metadata['link[rel="icon"]href'].endsWith("/office.svg"));
 assert.equal(JSON.stringify(manifest).includes("token"),false);
 assert.match(read("admin.html"),/office-launch\.js\?v=/);
 assert.match(admin,/history\.replaceState\(null,'',officeApp\?officeLaunch\.home/);
 assert.match(admin,/if\(!officeApp\)api\('auth\/setup-status'\)/);
});
test("existing authenticated session opens Office directly without a password or task request",async()=>{
 const f=openHarness({super_admin:true,management:{permissions:[]}});
 // Exercise the exact open() reached by the existing sessionStorage startup gate.
 assert.match(admin,/if\(sessionStorage\.getItem\(key\)\)open\(\)/);
 await f.scope.open();
 assert.deepEqual(f.calls,[["me/access","GET"]]);
 assert.equal(f.scope.tab,"office");
 assert.equal(f.state.rendered,true);
 assert.equal(f.state.stored,false);
 assert.deepEqual(f.redirects,[]);
});
test("owner sign-in retains Dock path; limited sessions get denial without overview fallback",async()=>{
 const form={elements:{email:{value:"fixture@example.invalid"},password:{value:"fixture-password"}},reset(){}};
 const owner=openHarness({super_admin:true,management:{permissions:[]}});
 await owner.scope.sign(form,false);
 assert.deepEqual(owner.calls,[["auth/login","POST"],["me/access","GET"]]);
 assert.equal(owner.state.stored,true);assert.equal(owner.scope.tab,"office");assert.deepEqual(owner.redirects,[]);
 const denied=openHarness({super_admin:false,management:{permissions:["management.view"]}});
 await denied.scope.open();
 assert.deepEqual(denied.calls,[["me/access","GET"]]);assert.equal(denied.state.locked,true);
 assert.equal(denied.state.rendered,false);assert.equal(denied.scope.tab,"office");
 await assert.rejects(()=>denied.scope.sign(form,false),/forbidden/);
 assert.equal(denied.state.stored,false);assert.deepEqual(denied.redirects,[]);
});
