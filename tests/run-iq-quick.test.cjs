'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../run-iq.html'),'utf8');
const quick=html.slice(html.indexOf('  const quickCopy={'),html.indexOf('  function option(id'));
assert.ok(quick.includes('quickPaceForm'));
function harness({arabic=false,result,hash=''}={}){
 const nodes=new Map(),calls=[];
 const get=id=>{if(!nodes.has(id))nodes.set(id,{nodeId:id,value:'',handlers:{},addEventListener(k,f){this.handlers[k]=f;},focus(){this.focused=true;}});return nodes.get(id);};
 const sandbox={$:get,ar:()=>arabic,location:{hash},window:{addEventListener(){}},
  apiCall:async(url,{body})=>{calls.push([url,JSON.parse(body)]);return typeof result==='function'?result():result;}};
 vm.runInNewContext(quick+';globalThis.renderQuick=renderQuick',sandbox);sandbox.renderQuick();
 const form=get('quickPaceForm');
 return {get,calls,change:()=>form.handlers.input(),submit:()=>form.handlers.submit({preventDefault(){}})};
}
test('a 50-minute 10K shows actual backend paces without collecting training volume',async()=>{
 const {cleanAssessment,analyzeAssessment}=await import('../backend/run-iq.js');
 let h;h=harness({result:()=>({preview:analyzeAssessment(cleanAssessment(h.calls.at(-1)[1]))})});
 assert.equal(h.get('quickResult').hidden,true);
 h.get('quickDistance').value='10K';h.get('quickTime').value='50:00';
 await h.submit();
 assert.deepEqual(h.calls,[['/api/run-iq/preview',{experience:'beginner',goal:'fitness',recent_distance:'10K',recent_time:'50:00',recent_when:'recent'}]]);
 assert.equal(h.get('quickEasyRange').textContent,'5:55–6:35 min/km');
 assert.equal(h.get('quickLongRange').textContent,'5:35–6:15 min/km');
 assert.equal(h.get('quickResult').focused,true);
 h.get('fullAssessment').open=true;h.get('fullAssessment').handlers.toggle();
 assert.equal(h.get('recentDistance').value,'10K');assert.equal(h.get('recentTime').value,'50:00');
});
test('Arabic numeral entry works, malformed and unsupported results do not become estimates',async()=>{
 const h=harness({arabic:true,result:{preview:{paces:{easy:null,long:null}}}});
 h.get('quickDistance').value='10K';h.get('quickTime').value='٥٠:٧٠';await h.submit();
 assert.equal(h.calls.length,0);assert.equal(h.get('quickTime').focused,true);
 h.get('quickTime').value='۵۰:۰۰';await h.submit();
 assert.equal(h.calls[0][1].recent_time,'50:00');assert.equal(h.get('quickResult').hidden,true);
 assert.match(h.get('quickStatus').textContent,/لا يتوفر تقدير/);
});
test('editing inputs clears stale pending results; direct full assessment anchor still opens',async()=>{
 let resolve;
 const h=harness({hash:'#assessment',result:()=>new Promise(r=>{resolve=r})});
 assert.equal(h.get('fullAssessment').open,true);
 h.get('quickDistance').value='10K';h.get('quickTime').value='50:00';
 const pending=h.submit();assert.equal(h.get('quickPaces').disabled,true);
 h.get('quickTime').value='55:00';h.change();
 resolve({preview:{paces:{easy:[355,395],long:[335,375]}}});await pending;
 assert.equal(h.get('quickResult').hidden,true);assert.equal(h.get('quickPaces').disabled,false);
});
