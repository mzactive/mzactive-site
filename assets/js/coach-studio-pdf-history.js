/* Device-local PDF snapshots. No credentials, phone fields, uploads or URLs. */
(()=>{'use strict';
const database='mza-coach-pdf-history', table='snapshots';
function withStore(mode,work){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(database,1);
  request.onupgradeneeded=()=>{request.result.createObjectStore(table,{keyPath:['owner','id']});};
  request.onerror=()=>reject(request.error);
  request.onblocked=()=>reject(Error('history_blocked'));
  request.onsuccess=()=>{
   const db=request.result;
   if(!db.objectStoreNames.contains(table)){db.close();reject(Error('history_unavailable'));return;}
   const transaction=db.transaction(table,mode);
   transaction.oncomplete=()=>{db.close();resolve(result);};
   transaction.onabort=()=>{db.close();reject(transaction.error||Error('history_aborted'));};
   let result;
   try{work(transaction.objectStore(table),value=>{result=value;});}catch(e){transaction.abort();reject(e);}
  };
 });
}
async function save(owner,{file,recipient,week,weekEnd,version},action){
 if(!owner||!file||file.type!=='application/pdf')throw Error('history_invalid');
 const hex=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 const hash=await hex(await file.arrayBuffer());
 const id=await hex(new TextEncoder().encode(JSON.stringify([hash,file.name,recipient,week,version])));
 return withStore('readwrite',(store,done)=>{
  const request=store.get([owner,id]);
  request.onsuccess=()=>{
   const now=Date.now();
   const record=request.result||{owner,id,pdf:file,filename:file.name,recipient,week,weekEnd,version,savedAt:now};
   if(action==='share')record.sharedAt=now;
   if(action==='download')record.downloadedAt=now;
   store.put(record);
   done(id);
  };
 });
}
function list(owner){
 if(!owner)return Promise.reject(Error('history_invalid'));
 return withStore('readonly',(store,done)=>{
  const request=store.getAll(IDBKeyRange.bound([owner,''],[owner,'\uffff']));
  request.onsuccess=()=>done(request.result.sort((a,b)=>b.savedAt-a.savedAt));
 });
}
function revise(owner,id,patch){
 if(!owner)return Promise.reject(Error('history_invalid'));
 return withStore('readwrite',store=>{
  const request=store.get([owner,id]);
  request.onsuccess=()=>{if(request.result)store.put({...request.result,...patch});};
 });
}
function remove(owner,id){
 if(!owner)return Promise.reject(Error('history_invalid'));
 return withStore('readwrite',store=>{store.delete([owner,id]);});
}
const mark=(owner,id,sent)=>revise(owner,id,{sentAt:sent?Date.now():null});
const downloaded=(owner,id)=>revise(owner,id,{downloadedAt:Date.now()});
window.MZACoachPdfHistory={save,list,mark,downloaded,remove};
})();
