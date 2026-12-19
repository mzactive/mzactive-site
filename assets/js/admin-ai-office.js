(() => {
  "use strict";
  const messages = {
    pending: ["Pending", "قيد الانتظار"], running: ["In progress", "قيد التنفيذ"],
    completed: ["Completed", "مكتمل"], failed: ["Failed", "فشل"],
    disabled: ["Disabled", "معطّل"], sent: ["Accepted by email provider", "قبله مزوّد البريد"],
  };
  const desks = {
    operations:["Operations","العمليات"], monitoring:["Monitoring","المراقبة"],
    analytics:["Analytics","التحليل"], marketing:["Marketing","التسويق"],
    growth:["Growth","النمو"], community:["Community","المجتمع"], support:["Support","الدعم"],
  };
  function render(root, data, language) {
    const ar = language === "ar";
    const t = (en, arabic) => ar ? arabic : en;
    const unavailable = t("Unavailable", "غير متاح");
    const noRecord = t("No record yet", "لا يوجد سجل بعد");
    const fmt = new Intl.DateTimeFormat(ar ? "ar-QA" : "en-GB", {dateStyle:"medium", timeStyle:"short", timeZone:"Asia/Qatar"});
    const nf = new Intl.NumberFormat(ar ? "ar-QA" : "en-GB");
    const time = value => typeof value === "string" && Number.isFinite(Date.parse(value)) ? fmt.format(new Date(value)) : unavailable;
    const count = value => Number.isSafeInteger(value) && value >= 0 ? nf.format(value) : unavailable;
    const status = value => Object.hasOwn(messages,value) ? t(...messages[value]) : unavailable;
    const desk = value => Object.hasOwn(desks,value) ? t(...desks[value]) : unavailable;
    const el = (tag, text, cls) => {
      const n = document.createElement(tag);
      if (text != null) n.textContent = text;
      if (cls) n.className = cls;
      return n;
    };
    function section(parent, title, explainer, rows, persona) {
      const block = el("section", null, "command-panel");
      block.append(el("h3", title), el("p", explainer));
      const list = el("dl", null, "ai-list");
      for (const [label, value] of rows) {
        const row = el("div", null, "action-row");
        row.append(el("dt", label), el("dd", value));
        list.append(row);
      }
      block.append(list);
      if (persona) {
        const detail = el("details");
        detail.append(el("summary", t("Desk details", "تفاصيل المكتب")),
          el("p", persona + " · " + t("Display name only", "اسم للعرض فقط")));
        block.append(detail);
      }
      parent.append(block);
    }
    const s = data?.isak;
    const run = s?.analysis?.latest, report = s?.report?.latest;
    root.append(el("p", t(
      "Opening this office does not start a task, send email, or change company records.",
      "فتح المكتب لا يبدأ مهمة ولا يرسل بريداً ولا يغيّر سجلات الشركة."
    )));
    root.append(el("p", t("Snapshot time (Doha): ", "وقت اللقطة (الدوحة): ") + time(data?.generated_at)));
    section(root, t("Isak · management overview", "إيساك · نظرة إدارية"),
      t("Recorded activity from existing Isak services. This does not represent a live staff of AI workers.",
        "نشاط مسجّل من خدمات إيساك الحالية. لا تمثل هذه البيانات فريق وكلاء يعمل الآن."), [
      [t("Last recorded scheduled analysis", "آخر تحليل مجدول مسجّل"), run ? desk(run.desk) + " · " + status(run.status) + " · " + time(run.at) : s?.analysis ? noRecord : unavailable],
      [t("Completed analysis drafts awaiting approval", "مسودات التحليل المكتملة بانتظار الموافقة"), count(s?.analysis?.waiting_approval)],
      [t("Latest daily report", "آخر تقرير يومي"), report ? time(report.at) : s?.report ? noRecord : unavailable],
      [t("Latest report email", "بريد آخر تقرير"), report ? status(report.email_status) : s?.report ? noRecord : unavailable],
      [t("Admin email service", "خدمة بريد الإدارة"), s?.email_configured === true ? t("Configured", "مهيّأة") : s?.email_configured === false ? t("Not configured", "غير مهيّأة") : unavailable],
    ]);
    const departments = el("div", null, "overview-grid");
    root.append(departments);
    section(departments, t("Sales", "المبيعات"),
      t("Booking interest only; these are not sales or revenue.", "مؤشرات الاهتمام بالحجز فقط، وليست مبيعات أو إيرادات."), [
      [t("Open booking requests", "طلبات الحجز المفتوحة"), count(data?.sales?.open_requests)],
      [t("Booking requests in the last 30 days", "طلبات الحجز في آخر ٣٠ يوماً"), count(data?.sales?.requests_30d)],
    ],t("Sara","سارة"));
    section(departments, t("Operations", "العمليات"),
      t("Current queue counts from existing platform records.", "أعداد الحالات القائمة من سجلات المنصة الحالية."), [
      [t("Submitted profiles pending review", "الملفات المقدّمة بانتظار المراجعة"), count(data?.operations?.submitted_profiles_pending)],
      [t("Admin emails pending", "رسائل الإدارة قيد الانتظار"), count(data?.operations?.admin_emails_pending)],
      [t("Admin emails failed", "رسائل الإدارة التي فشل إرسالها"), count(data?.operations?.admin_emails_failed)],
    ],t("Nora","نورا"));
    section(departments, t("Product", "المنتج"),
      t("Run IQ events in the last 30 days, not unique people.", "أحداث Run IQ في آخر ٣٠ يوماً، وليست أعداد أشخاص فريدين."), [
      [t("Assessment starts", "مرات بدء التقييم"), count(data?.product?.starts_30d)],
      [t("Assessment completions", "مرات إكمال التقييم"), count(data?.product?.completed_30d)],
    ],t("Mika","ميكا"));
    section(departments, t("Coach Success", "مسؤول المدربين"),
      t("No connected tasks.", "لا توجد مهام مرتبطة."), [],t("Ghanem","غانم"));
  }

  function mountDesk(root, api, language, { maxWait=30000, interval=1000, voice=false }={}) {
    const t=(en,ar)=>language==="ar"?ar:en;
    const el=(tag,content)=>{const n=document.createElement(tag);if(content)n.textContent=content;return n;};
    const panel=el("section");panel.className="command-panel";
    const status=el("p");status.setAttribute("role","status");
    const result=el("p");
    const run=el("button",t("Ask Isak: Review operations","اطلب من إيساك: مراجعة العمليات"));
    const check=el("button",t("Check task status","تحقّق من حالة المهمة"));
    run.type=check.type="button";
    panel.append(el("h3",t("Isak → Operations","إيساك ← العمليات")),
      el("p",t("One read-only check of open bookings and pending profile reviews. Sends no messages.",
        "مراجعة للقراءة فقط لطلبات الحجز المفتوحة والملفات بانتظار المراجعة. لا ترسل رسائل.")),run,check,status,result);
    root.prepend(panel);
    const preset="isak.operations_review.v1", path="admin/office-desk";
    const counts=new Intl.NumberFormat(language==="ar"?"ar-QA":"en-GB");
    const valid=n=>Number.isSafeInteger(n)&&n>=0;
    let controller=null, timer=null, deadline=null, disposed=false, postUncertain=false, mustSeeTask=false;
    const controls=(canRun,canCheck)=>{run.disabled=!canRun;check.disabled=!canCheck;};
    const clear=()=>{clearTimeout(timer);clearTimeout(deadline);controller?.abort();controller=null;};
    const stop=()=>{disposed=true;clear();controls(false,false);result.textContent="";};
    const current=c=>!disposed&&controller===c&&!c.signal.aborted;
    function start(send=false){
      if(disposed||controller||send&&run.disabled)return;
      clear();
      const c=new AbortController();controller=c;
      controls(false,false);
      status.textContent=send?t("Submitting request…","جارٍ تقديم الطلب…"):t("Checking status…","جارٍ التحقق من الحالة…");
      if(send){postUncertain=true;mustSeeTask=true;result.textContent="";}
      deadline=setTimeout(()=>{
        if(!current(c))return;
        clear();controls(false,true);
        status.textContent=t("Status not confirmed. Check again without sending another request.",
          "لم تتأكد حالة المهمة. تحقّق مجدداً من دون إرسال طلب آخر.");
      },maxWait);
      function fail(error){
        if(!current(c))return;
        clear();
        if(["unauthorized","forbidden"].includes(error?.message)){
          stop();status.textContent=t("Office access ended.","انتهت صلاحية الوصول إلى المكتب.");return;
        }
        controls(false,true);
        status.textContent=t("Status unavailable. Check again without resending.",
          "حالة المهمة غير متاحة. تحقّق مجدداً من دون إعادة الإرسال.");
      }
      async function poll(){
        try{
          const payload=await api(path,{signal:c.signal});
          if(!current(c))return;
          const task=payload?.task;
          if(!task){
            clear();controls(!postUncertain&&!mustSeeTask,true);result.textContent="";
            status.textContent=mustSeeTask?t("Request status not confirmed.","لم تتأكد حالة الطلب."):t("No recorded task yet.","لا توجد مهمة مسجّلة بعد.");return;
          }
          if(task.preset!==preset)throw Error("unexpected_desk");
          const active=["queued","running"].includes(task.status);
          const labels={queued:t("Queued","في قائمة الانتظار"),running:t("Running","قيد التنفيذ"),
            completed:t("Completed","مكتملة"),blocked:t("Blocked","تعذّر التنفيذ")};
          if(!Object.hasOwn(labels,task.status))throw Error("unexpected_status");
          status.textContent=labels[task.status];
          const {open_booking_requests:bookings,pending_administrator_reviews:reviews}=task.result||{};
          result.textContent=task.status==="completed"
            ? valid(bookings)&&valid(reviews)
              ? t("Open bookings: ","طلبات الحجز المفتوحة: ")+counts.format(bookings)+" · "+t("Pending profile reviews: ","الملفات بانتظار المراجعة: ")+counts.format(reviews)
              : t("Results unavailable.","النتائج غير متاحة.")
            : "";
          if(active){postUncertain=false;timer=setTimeout(poll,interval);}
          else {clear();controls(!postUncertain,true);}
        }catch(error){fail(error);}
      }
      if(!send){void poll();return;}
      (async()=>{
        try{
          await api(path,{method:"POST",body:{preset},signal:c.signal});
          if(!current(c))return;
          postUncertain=false;
        }catch(error){
          if(!current(c))return;
          if(error?.message!=="review_already_active_or_recent"){fail(error);return;}
          postUncertain=false;
        }
        if(current(c))void poll();
      })();
    }
    run.onclick=()=>start(true);
    check.onclick=()=>start();
    start();
    const stopVoice=voice?window.MZAOfficeNoraVoice?.mount(panel,api,language):null;
    return ()=>{stopVoice?.();stop();};
  }
  window.MZAOfficeSummary = Object.freeze({render,mountDesk});
})();
