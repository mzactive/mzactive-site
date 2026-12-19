(() => {
  "use strict";
  const PRESET="isak.operations_review.v1", EVENT="mza:office-speech";
  const valid=n=>Number.isSafeInteger(n)&&n>=0;
  const textFor=(task, language)=>{
    const ar=language==="ar";
    const t=(en,a)=>ar?a:en;
    if(!task||task.preset!==PRESET)return {text:t("No completed Operations result is available.","لا توجد نتيجة مكتملة للعمليات.")};
    if(["queued","running"].includes(task.status))return {text:t("The Operations review is not complete yet.","مراجعة العمليات لم تكتمل بعد.")};
    if(task.status==="blocked")return {text:t("The Operations review was blocked. No result is available.","تعذّر تنفيذ مراجعة العمليات. لا توجد نتيجة متاحة.")};
    const {open_booking_requests:bookings,pending_administrator_reviews:reviews}=task.result||{};
    if(task.status!=="completed"||!valid(bookings)||!valid(reviews)||!Number.isFinite(Date.parse(task.finished_at)))
      return {text:t("The verified Operations result is unavailable.","نتيجة العمليات المؤكدة غير متاحة.")};
    const fmt=new Intl.NumberFormat(ar?"ar-QA":"en-GB");
    return {spoken:true,text:t(
      "The Operations review is complete. Open booking requests: "+fmt.format(bookings)+". Profiles pending admin review: "+fmt.format(reviews)+".",
      "اكتملت مراجعة العمليات. عدد طلبات الحجز المفتوحة: "+fmt.format(bookings)+". عدد الملفات بانتظار مراجعة الإدارة: "+fmt.format(reviews)+"."
    )};
  };
  function mount(root,api,language){
    const ar=language==="ar", locale=ar?"ar-QA":"en-GB", family=ar?"ar":"en";
    const t=(en,a)=>ar?a:en;
    const el=(name,text)=>{const n=document.createElement(name);if(text)n.textContent=text;return n;};
    const panel=el("section");panel.className="office-nora-voice";
    const button=el("button",t("Hear Nora","استمع إلى نورا"));
    const stop=el("button",t("Stop audio","إيقاف الصوت"));
    const replay=el("button",t("Play verified result","شغّل النتيجة المؤكدة"));
    button.type=stop.type=replay.type="button";
    replay.hidden=stop.hidden=true;
    const text=el("p");text.setAttribute("role","status");text.setAttribute("aria-live","polite");
    const status=el("p");status.setAttribute("role","status");
    panel.append(button,stop,replay,text,status);root.append(panel);
    const synth=window.speechSynthesis;
    let disposed=false, pending=null, timeout=null, current=null, confirmed=null;
    const resetRequest=()=>{clearTimeout(timeout);pending?.abort();pending=null;button.disabled=false;};
    function emit(phase, nativeEvent){
      root.dispatchEvent(new CustomEvent(EVENT,{detail:{
        speaker:"nora",phase,locale,source:phase==="cancel-request"?"app":"browser",
        reducedMotion:window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches===true,
        charIndex:Number.isInteger(nativeEvent?.charIndex)?nativeEvent.charIndex:null,
        charLength:Number.isInteger(nativeEvent?.charLength)?nativeEvent.charLength:null,
        elapsedTime:Number.isFinite(nativeEvent?.elapsedTime)?nativeEvent.elapsedTime:null,
        boundaryName:nativeEvent?.name==="word"||nativeEvent?.name==="sentence"?nativeEvent.name:null,
        viseme:null, // Web Speech does not report phoneme/viseme shapes supplied by a realistic rig.
      }}));
    }
    function silence(){
      if(!current)return;
      current=null;
      try{synth.cancel();}catch{ /* cancellation is best effort with the native engine */ }
      stop.hidden=true;emit("cancel-request");
    }
    function offerReplay(message){
      status.textContent=message;
      replay.hidden=!confirmed||Date.now()-confirmed.at>30000;
    }
    function play(){
      replay.hidden=true;
      if(disposed||!confirmed||Date.now()-confirmed.at>30000){
        status.textContent=t("Check again to hear a fresh result.","تحقّق مجدداً لسماع أحدث نتيجة.");return;
      }
      silence();
      let voices=[];
      try{voices=synth?.getVoices()||[];}catch{ /* not supported */ }
      const available=voices.filter(v=>v.localService===true&&typeof v.lang==="string"&&v.lang.toLowerCase().split(/[-_]/)[0]===family);
      const voice=available.find(v=>v.lang.toLowerCase()===locale.toLowerCase())||available[0];
      if(!voice||typeof window.SpeechSynthesisUtterance!=="function"){
        status.textContent=t("No matching on-device voice is available. You can read the result above.",
          "لا يتوفر صوت محلي مناسب على الجهاز. يمكنك قراءة النتيجة أعلاه.");return;
      }
      const u=new window.SpeechSynthesisUtterance(confirmed.text);
      current=u;u.voice=voice;u.lang=voice.lang;
      stop.hidden=false;
      u.onstart=e=>{if(current!==u||disposed)return;replay.hidden=true;status.textContent=t("Nora is reading the result.","نورا تقرأ النتيجة.");emit("start",e);};
      u.onboundary=e=>{if(current===u&&!disposed)emit("boundary",e);};
      u.onend=e=>{if(current!==u||disposed)return;current=null;stop.hidden=true;status.textContent="";emit("end",e);};
      u.onerror=()=>{if(current!==u||disposed)return;current=null;stop.hidden=true;emit("error");
        offerReplay(t("Audio did not play. Read the result or try Play.","لم يُشغّل الصوت. اقرأ النتيجة أو اضغط تشغيل."));};
      replay.hidden=false;
      try{synth.speak(u);}catch{u.onerror();}
    }
    async function ask(){
      if(disposed||pending)return;
      silence();confirmed=null;replay.hidden=true;button.disabled=true;text.textContent="";
      status.textContent=t("Checking the latest Operations result…","جارٍ التحقق من أحدث نتيجة للعمليات…");
      const request=new AbortController();pending=request;
      timeout=setTimeout(()=>{
        if(pending!==request||disposed)return;
        resetRequest();status.textContent=t("Result check timed out. Try again.","انتهت مهلة التحقق من النتيجة. حاول مجدداً.");
      },12000);
      try{
        const data=await api("admin/office-desk",{signal:request.signal});
        if(disposed||pending!==request||request.signal.aborted)return;
        const result=textFor(data?.task,language);text.textContent=result.text;status.textContent="";
        if(result.spoken){confirmed={text:result.text,at:Date.now()};play();}
      }catch{
        if(!disposed&&pending===request&&!request.signal.aborted)status.textContent=t("The verified result is unavailable.","النتيجة المؤكدة غير متاحة.");
      }finally{if(pending===request)resetRequest();}
    }
    button.onclick=()=>void ask();
    replay.onclick=()=>play();
    stop.onclick=()=>{silence();status.textContent="";};
    return ()=>{disposed=true;resetRequest();silence();confirmed=null;button.disabled=true;replay.hidden=true;};
  }
  window.MZAOfficeNoraVoice=Object.freeze({mount});
})();
