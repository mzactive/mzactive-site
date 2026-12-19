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
    function section(parent, title, explainer, rows) {
      const block = el("section", null, "command-panel");
      block.append(el("h3", title), el("p", explainer));
      const list = el("dl", null, "ai-list");
      for (const [label, value] of rows) {
        const row = el("div", null, "action-row");
        row.append(el("dt", label), el("dd", value));
        list.append(row);
      }
      block.append(list); parent.append(block);
    }
    const s = data?.isak;
    const run = s?.analysis?.latest, report = s?.report?.latest;
    root.append(el("p", t(
      "A read-only company overview. Opening it does not run Isak, send email, or make changes.",
      "نظرة عامة على الشركة للقراءة فقط. فتحها لا يشغّل إيساك ولا يرسل بريداً ولا يجري أي تغييرات."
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
    ]);
    section(departments, t("Operations", "العمليات"),
      t("Current queue counts from existing platform records.", "أعداد الحالات القائمة من سجلات المنصة الحالية."), [
      [t("Submitted profiles pending review", "الملفات المقدّمة بانتظار المراجعة"), count(data?.operations?.submitted_profiles_pending)],
      [t("Admin emails pending", "رسائل الإدارة قيد الانتظار"), count(data?.operations?.admin_emails_pending)],
      [t("Admin emails failed", "رسائل الإدارة التي فشل إرسالها"), count(data?.operations?.admin_emails_failed)],
    ]);
    section(departments, t("Product", "المنتج"),
      t("Run IQ events in the last 30 days, not unique people.", "أحداث Run IQ في آخر ٣٠ يوماً، وليست أعداد أشخاص فريدين."), [
      [t("Assessment starts", "مرات بدء التقييم"), count(data?.product?.starts_30d)],
      [t("Assessment completions", "مرات إكمال التقييم"), count(data?.product?.completed_30d)],
    ]);
  }
  window.MZAOfficeSummary = Object.freeze({render});
})();
