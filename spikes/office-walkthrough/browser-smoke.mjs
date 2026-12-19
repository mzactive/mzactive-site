// Optional local Chromium smoke. Uses only this directory and a throwaway browser profile.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {createHash} from "node:crypto";
import {spawn} from "node:child_process";
import {mkdtemp,readFile,rm,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {setTimeout as sleep} from "node:timers/promises";
import {once} from "node:events";
const types={"index.html":"text/html","walk.mjs":"text/javascript","navigation.mjs":"text/javascript"};
const server=createServer(async(req,res)=>{
 const file=req.url==="/"?"index.html":req.url?.slice(1);
 if(!Object.hasOwn(types,file)){res.writeHead(404);res.end();return;}
 try{const bytes=await readFile(new URL(file,import.meta.url));res.writeHead(200,{"Content-Type":types[file]});res.end(bytes);}
 catch{res.writeHead(404);res.end();}
});
const profile=await mkdtemp(join(tmpdir(),"mza-spatial-smoke-"));
let child,ws;
try{
 server.listen(0,"127.0.0.1");await once(server,"listening");
 const entry="http://127.0.0.1:"+server.address().port+"/";
 child=spawn(process.env.CHROMIUM||"chromium",["--headless=new","--no-sandbox","--no-first-run","--no-default-browser-check","--disable-background-networking","--disable-dev-shm-usage","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1100,750","--remote-debugging-port=0","--user-data-dir="+profile,"about:blank"],{stdio:["ignore","ignore","pipe"]});
 const childErr=[];
 let port;
 child.stderr.on("data",x=>{childErr.push(String(x));const m=childErr.join("").match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/);if(m)port=Number(m[1]);});
 async function check(fn,ms=8000){
   for(let i=0;i<ms;i+=100){const result=await fn();if(result)return result;await sleep(100);}
   throw Error("Browser did not reach expected state");
 }
 await check(()=>port||null);
 const [target]=await (await fetch("http://127.0.0.1:"+port+"/json/list")).json();
 ws=new WebSocket(target.webSocketDebuggerUrl);await once(ws,"open");
 let next=0;const responses=new Map();
 ws.addEventListener("message",({data})=>{const msg=JSON.parse(data);const callback=responses.get(msg.id);if(callback){responses.delete(msg.id);callback(msg);}});
 async function cdp(method,params={}){
   const id=++next;
   const response=new Promise(resolve=>responses.set(id,resolve));
   ws.send(JSON.stringify({id,method,params}));
   const m=await response;
   if(m.error)throw Error(m.error.message);
   return m.result;
 }
 async function query(expression){
   const r=await cdp("Runtime.evaluate",{expression,returnByValue:true});
   if(r.exceptionDetails)throw Error(r.exceptionDetails.text);
   return r.result.value;
 }
 await cdp("Page.enable");
 await cdp("Page.navigate",{url:entry});
 await check(()=>query("document.querySelector('canvas')?.dataset.rendering==='webgl'"));
 assert.equal(await query("document.querySelector('canvas').dataset.location"),"CEO mezzanine");
 const startPng=(await cdp("Page.captureScreenshot",{format:"png"})).data;
 await query("document.querySelector('#guide').click()");
 await check(()=>query("document.querySelector('canvas')?.dataset.location==='Stairs'"),16000);
 await check(()=>query("document.querySelector('#message')?.textContent.startsWith('Arrived at Nora')"),22000);
 assert.equal(await query("document.querySelector('canvas').dataset.location"),"Nora desk");
 const arrivedPng=(await cdp("Page.captureScreenshot",{format:"png"})).data;
 const sha=data=>createHash("sha256").update(data).digest("hex");
 assert.notEqual(sha(startPng),sha(arrivedPng),"the actual camera view changes along the route");
 if(process.env.WALK_SCREENSHOT_DIR){
   await writeFile(join(process.env.WALK_SCREENSHOT_DIR,"ceo-mezzanine.png"),Buffer.from(startPng,"base64"));
   await writeFile(join(process.env.WALK_SCREENSHOT_DIR,"nora-arrival.png"),Buffer.from(arrivedPng,"base64"));
 }
 await query("document.querySelector('#reset').click()");
 assert.equal(await query("document.querySelector('canvas').dataset.location"),"CEO mezzanine");
 const startOutput=await query("document.querySelector('#position').textContent");
 await query("document.querySelector('[data-move=forward]').click()");
 await check(async()=>await query("document.querySelector('#position').textContent")!==startOutput);
 console.log("Chromium WebGL: entry rendered, guided stairs, arrived at Nora, view differed, reset and no-keyboard step passed.");
}finally{
 ws?.close();
 if(child&&child.exitCode===null){child.kill();await Promise.race([once(child,"exit"),sleep(1000)]);}
 server.close();
 await rm(profile,{recursive:true,force:true});
}
