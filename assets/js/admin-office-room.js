(() => {
  "use strict";
  const PHOTO="/assets/brand/mz-ai-office-mezzanine.webp";
  // Artwork anchors, normalized to its uncropped width and height.
  const zones=[
    ["isak",["Isak · Management","إيساك · الإدارة"],56.5,29.5,15,15],
    ["nora",["Nora · Operations","نورا · العمليات"],52.5,62.5,17,29],
    ["sara",["Sara · Sales","سارة · المبيعات"],22,64,14,28],
    ["mika",["Mika · Product","ميكا · المنتج"],77,60.5,16,29],
    ["ghanem",["Ghanem · Coaches","غانم · المدربون"],31.5,35,13,14],
    ["meeting",["Meeting room","غرفة الاجتماعات"],86.5,28,17,20],
  ];
  function mount(root, api, language, officeSummary){
    const t=(en,ar)=>language==="ar"?ar:en;
    const el=(name,label,cls)=>{const n=document.createElement(name);if(label!=null)n.textContent=label;if(cls)n.className=cls;return n;};
    const stage=el("section",null,"office-room-stage");
    stage.setAttribute("aria-label",t("Private office floor","المكتب الخاص"));
    const canvas=el("div",null,"office-room-canvas");
    const img=el("img");
    img.alt=t("View from the glass CEO mezzanine across the MZ AI Office desks.","إطلالة من الطابق العلوي الزجاجي للإدارة على مكاتب MZ AI Office.");
    img.className="office-room-photo";img.width=1586;img.height=992;
    canvas.append(img);
    const unavailable=el("p",t("Room image unavailable.","صورة المكتب غير متاحة."),"office-room-error");
    unavailable.setAttribute("role","status");unavailable.hidden=true;
    const buttons=new Map();
    const panel=el("aside",null,"office-room-panel");panel.id="office-room-panel";panel.hidden=true;
    panel.setAttribute("aria-labelledby","office-room-detail-title");
    const heading=el("h2");heading.id="office-room-detail-title";heading.tabIndex=-1;
    const close=el("button",t("Close desk details","إغلاق تفاصيل المكتب"),"office-room-close");close.type="button";
    const head=el("div",null,"office-room-panel-head");
    head.append(heading,close);
    const content=el("div",null,"office-room-panel-content");
    panel.append(head,content);
    let abort=null,cancelDesk=null,selected=null,disposed=false;
    function reset(focus){
      abort?.abort();abort=null;cancelDesk?.();cancelDesk=null;
      const previous=selected;
      selected=null;panel.hidden=true;content.replaceChildren();
      for(const b of buttons.values())b.setAttribute("aria-expanded","false");
      if(focus&&previous)buttons.get(previous)?.focus();
    }
    function fixedMessage(en,ar){content.append(el("p",t(en,ar)));}
    function countRows(rows){
      const list=el("dl",null,"office-room-counts"), nf=new Intl.NumberFormat(language==="ar"?"ar-QA":"en");
      for(const [label,value] of rows)list.append(el("dt",label),el("dd",Number.isSafeInteger(value)&&value>=0?nf.format(value):t("Unavailable","غير متاح")));
      content.append(list);
    }
    async function show(id,label){
      if(disposed)return;
      if(id===selected){reset(true);return;}
      reset(false);
      selected=id;buttons.get(id).setAttribute("aria-expanded","true");
      heading.textContent=label;panel.hidden=false;heading.focus();
      if(id==="nora"){cancelDesk=officeSummary.mountDesk(content,api,language);return;}
      if(id==="meeting"){fixedMessage("No connected meeting record.","لا يوجد سجل اجتماع مرتبط.");return;}
      const current=new AbortController();abort=current;
      const pending=el("p",t("Checking recorded information…","جارٍ التحقق من البيانات المسجّلة…"));
      pending.setAttribute("role","status");content.append(pending);
      try{
        const summary=await api(id==="ghanem"?"admin/coach-intake-assignments":"admin/office-summary",{signal:current.signal});
        if(disposed||current.signal.aborted||selected!==id)return;
        content.replaceChildren();
        if(id==="isak")officeSummary.render(content,summary,language);
        if(id==="ghanem"){
          if(summary?.desk!=="coaches"||summary?.assignee!=="ghanem"||!Number.isSafeInteger(summary.total)||summary.total<0||!Array.isArray(summary.assignments))throw Error("unexpected_desk");
          countRows([[t("Recorded assignments","المهام المسندة المسجّلة"),summary.total]]);
          if(summary.total===0){fixedMessage("No assignments recorded yet.","لا توجد مهام مسندة مسجّلة بعد.");return;}
          fixedMessage("New coach signups and first submitted applications are routed directly here. Assignment does not approve or publish a profile.","تُسند تسجيلات المدربين الجديدة وأول الطلبات المقدّمة إلى هنا مباشرة. لا يعني الإسناد الموافقة على الملف أو نشره.");
          const rows=el("ul",null,"office-room-coach-assignments");
          const fmt=new Intl.DateTimeFormat(language==="ar"?"ar-QA":"en-GB",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Qatar"});
          const decisions={
            pending:t("Profile review pending","مراجعة الملف قيد الانتظار"),
            approved:t("Profile marked approved","الملف معتمد في السجل"),
            rejected:t("Profile marked rejected","الملف مرفوض في السجل")
          };
          for(const record of summary.assignments.slice(0,30)){
            const date=Date.parse(record?.assigned_at);
            if(!Number.isFinite(date)||record.status!=="queued"||!["coach_signup","coach_application"].includes(record.source))continue;
            const source=record.source==="coach_signup"?t("Coach signup","تسجيل مدرب"):t("First submitted application","أول طلب مقدّم");
            const decision=Object.hasOwn(decisions,record.profile_decision)?decisions[record.profile_decision]:t("Profile decision unavailable","حالة قرار الملف غير متاحة");
            rows.append(el("li",[source,t("Queued for Ghanem","مُسند لغانم وقيد الانتظار"),decision,fmt.format(new Date(date))].join(" · ")));
          }
          content.append(rows);
          return;
        }
        if(id==="sara"){
          fixedMessage("Booking signals, not sales or revenue.","مؤشرات الحجز، لا مبيعات ولا إيرادات.");
          countRows([[t("Open booking requests","طلبات الحجز المفتوحة"),summary?.sales?.open_requests],
            [t("Booking requests in the last 30 days","طلبات الحجز في آخر ٣٠ يوماً"),summary?.sales?.requests_30d]]);
        }
        if(id==="mika"){
          fixedMessage("Run IQ events, not unique people. Last 30 days.","أحداث Run IQ، وليست أعداد أشخاص فريدين. آخر ٣٠ يوماً.");
          countRows([[t("Assessment starts","مرات بدء التقييم"),summary?.product?.starts_30d],
            [t("Assessment completions","مرات إكمال التقييم"),summary?.product?.completed_30d]]);
        }
      }catch{
        if(!disposed&&!current.signal.aborted&&selected===id){
          content.replaceChildren();
          fixedMessage("Desk details unavailable.","تفاصيل المكتب غير متاحة.");
        }
      }
    }
    for(const [id,labels,x,y,w,h] of zones){
      const label=t(...labels), pin=el("button",null,"office-room-pin");
      pin.type="button";pin.setAttribute("aria-label",label);pin.setAttribute("aria-controls",panel.id);
      pin.setAttribute("aria-expanded","false");
      pin.style.setProperty("--pin-x",x+"%");pin.style.setProperty("--pin-y",y+"%");
      pin.style.setProperty("--pin-w",w+"%");pin.style.setProperty("--pin-h",h+"%");
      const tip=el("span",label,"office-room-tip");tip.setAttribute("aria-hidden","true");pin.append(tip);
      pin.onclick=()=>void show(id,label);
      buttons.set(id,pin);canvas.append(pin);
    }
    img.addEventListener("error",()=>{
      if(disposed)return;
      unavailable.hidden=false;
      canvas.classList.add("office-room-art-missing");
    });
    img.src=PHOTO;
    close.onclick=()=>reset(true);
    stage.addEventListener("keydown",event=>{
      if(event.key==="Escape"&&selected){event.preventDefault();reset(true);}
    });
    stage.append(canvas,unavailable,panel);
    root.append(stage);
    return ()=>{disposed=true;reset(false);};
  }
  window.MZAOfficeRoom=Object.freeze({mount});
})();
