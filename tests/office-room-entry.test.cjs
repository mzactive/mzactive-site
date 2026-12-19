const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const path=require("node:path");
const read=relative=>fs.readFileSync(path.join(__dirname,"..",relative),"utf8");

function room(language="en",failQueue=false){
 const calls=[],stops=[], elements=[];
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.handlers={};this.css={};this.textContent="";this.classList={add:x=>this.className=(this.className||"")+" "+x};this.style={setProperty:(k,v)=>this.css[k]=v};elements.push(this);}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  addEventListener(type,callback){this.handlers[type]=callback;}
  setAttribute(key,value){this.attrs[key]=value;}
  focus(){this.focused=true;}
 }
 const scope={window:{},document:{createElement:x=>new Element(x)},AbortController};
 vm.runInNewContext(read("assets/js/admin-office-room.js"),scope);
 const root=new Element("main");
 const summary={mountDesk(){calls.push(["desk-selected"]);return()=>stops.push("desk");},render(){calls.push(["isak-summary"]);}};
 const dispose=scope.window.MZAOfficeRoom.mount(root,async(route,options)=>{
   calls.push([route,options?.signal]);
   if(route==="admin/coach-intake-assignments"){
     if(failQueue)throw Error("forbidden");
     return {desk:"coaches",assignee:"ghanem",total:1,assignments:[{source:"coach_application",status:"queued",profile_decision:"pending",assigned_at:"2026-12-19T10:00:00.000Z",email:"private@example.invalid"}]};
   }
   return {sales:{open_requests:0,requests_30d:3},product:{starts_30d:5,completed_30d:1}};
 },language,summary);
 const stage=root.children[0],canvas=stage.children[0],panel=stage.children[2];
 return {calls,stops,elements,dispose,stage,canvas,panel,pins:canvas.children.slice(1)};
}
const drain=()=>new Promise(r=>setImmediate(r));
test("Dock primary data-free room uses the approved uncropped artwork and clickable stage coordinates",()=>{
 const r=room();
 assert.deepEqual(r.calls,[]);
 assert.equal(r.canvas.children[0].src,"/assets/brand/mz-ai-office-mezzanine.webp");
 assert.equal(r.canvas.children[0].width,1586);
 assert.equal(r.canvas.children[0].height,992);
 assert.equal(r.panel.hidden,true);
 assert.equal(r.pins.length,6);
 assert.deepEqual(r.pins.map(p=>[p.css["--pin-x"],p.css["--pin-y"]]),[["56.5%","29.5%"],["52.5%","62.5%"],["22%","64%"],["77%","60.5%"],["31.5%","35%"],["86.5%","28%"]]);
 assert.equal(r.pins.every(p=>p.type==="button"&&p.attrs["aria-label"]&&p.attrs["aria-expanded"]==="false"),true);
 const admin=read("assets/js/admin.js"), css=read("assets/css/admin-office-room.css");
 assert.match(admin,/if\(tab==='office'&&officeApp\)return;\s*if\(tab==='office'\)\{/);
 assert.match(admin,/officeApp\?window\.MZAOfficeRoom\.mount\(root,api,lang\.get\(\),window\.MZAOfficeSummary\):window\.MZAOfficeSummary\.mountDesk/);
 assert.match(css,/:focus-visible/);
 assert.match(css,/aspect-ratio:1586\/992/);
 assert.match(css,/html\[data-office-dock\] body:has\(\.office-room-stage\)/);
 r.dispose();
});
test("selection alone loads demand data; Nora desk only mounts on selection and aborts on exit",async()=>{
 const r=room();
 r.pins[2].onclick();
 assert.deepEqual(r.calls.map(c=>c[0]),["admin/office-summary"]);
 await drain();
 assert.equal(r.panel.hidden,false);
 assert.ok(r.elements.some(e=>e.textContent===0||e.textContent==="0"));
 r.pins[1].onclick();
 assert.equal(r.calls[0][1].aborted,true);
 assert.equal(r.calls[1][0],"desk-selected");
 r.stage.handlers.keydown({key:"Escape",preventDefault(){}});
 assert.equal(r.panel.hidden,true);
 assert.equal(r.pins[1].focused,true);
 assert.deepEqual(r.stops,["desk"]);
 r.pins[4].onclick();r.pins[5].onclick();
 assert.equal(r.calls.length,3);
 assert.ok(r.elements.some(e=>e.textContent==="No connected meeting record."));
 r.dispose();
});
test("Arabic controls remain semantic; failed artwork does not invent a room or show dashboard panels",()=>{
 const r=room("ar");
 assert.equal(r.pins[1].attrs["aria-label"],"نورا · العمليات");
 r.canvas.children[0].handlers.error();
 assert.equal(r.stage.children[1].hidden,false);
 assert.match(r.canvas.className,/office-room-art-missing/);
 assert.deepEqual(r.calls,[]);
 r.dispose();
});

test("Ghanem hotspot reads only persisted assignment history on selection and clears when closed",async()=>{
 const r=room();
 assert.equal(r.calls.length,0);
 r.pins[4].onclick();
 await drain();
 assert.deepEqual(r.calls.map(x=>x[0]),["admin/coach-intake-assignments"]);
 assert.ok(r.elements.some(e=>e.textContent.includes("Queued for Ghanem")));
 assert.ok(r.elements.some(e=>e.textContent.includes("Profile review pending")));
 assert.ok(r.elements.every(e=>!e.textContent.includes("private@example.invalid")));
 r.stage.handlers.keydown({key:"Escape",preventDefault(){}});
 assert.equal(r.panel.hidden,true);
 assert.equal(r.calls[0][1].aborted,true);
 r.dispose();
 const denied=room("ar",true);
 denied.pins[4].onclick();
 await drain();
 assert.ok(denied.elements.some(e=>e.textContent==="تفاصيل المكتب غير متاحة."));
 assert.ok(denied.elements.every(e=>!e.textContent.includes("مُسند لغانم")));
 denied.dispose();
});

test("room has no visible idle dot or desk border; labels remain available by mouse and keyboard",()=>{
 const css=read("assets/css/admin-office-room.css");
 assert.doesNotMatch(css,/\.office-room-pin::before/);
 assert.doesNotMatch(css,/border-color:\s*#e8c88c/);
 assert.match(css,/\.office-room-pin:hover \.office-room-tip/);
 assert.match(css,/\.office-room-pin:focus-visible \.office-room-tip/);
 assert.match(read("admin.html"),/admin-office-room\.css\?v=[a-z0-9-]+/);
});


test("signed-in Dock room fills its window without permanent account chrome",()=>{
 const css=read("assets/css/admin-office-room.css");
 assert.match(css,/html\[data-office-dock\] body:has\(\.office-room-stage\) > header \{[\s\S]*?position:fixed;[\s\S]*?opacity:0/);
 assert.match(css,/> header:is\(:hover,:focus-within,:active\) \{\s*opacity:1/);
 assert.match(css,/\.office-room-stage \{ height:100dvh; display:grid; place-items:center; \}/);
 assert.match(css,/width:max\(100%,calc\(100dvh \* 1\.59879\)\)/);
 assert.match(read("admin.html"),/admin-office-room\.css\?v=20261219-immersive1/);
});
