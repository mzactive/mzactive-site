(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const language = window.MZActiveLanguage;
  const tr = (en, ar) => language.get() === 'ar' ? ar : en;
  const editor = $('editor');
  const control = name => editor.elements.namedItem(name);
  const demo = new URLSearchParams(location.search).get('demo') === '1';
  const demoKey = 'mza-coach-builder-review-v1';
  const textFields = ['display_name', 'city', 'country', 'coaching_mode', 'bio', 'qualifications'];
  const coachTypes = ['coach', 'bodybuilding_coach'];
  const lists = {
    specialties: { split: /[,،]/, count: 12, length: 60 },
    languages: { split: /[,،]/, count: 8, length: 40 },
    services: { split: /\r?\n/, count: 12, length: 120 },
  };

  const copy = {
    loading: ['Opening your coach profile…', 'جارٍ فتح ملفك التدريبي…'],
    signIn: ['Sign in with your MZActive coach account to continue.', 'سجّل الدخول بحسابك التدريبي على MZActive للمتابعة.'],
    coachOnly: ['This builder requires a coach profile. Open your account to manage your current profile.', 'يتطلب هذا المنشئ ملف مدرب. افتح حسابك لإدارة ملفك الحالي.'],
    removed: ['This coach profile is unavailable. Open your account for details.', 'ملف المدرب غير متاح. افتح حسابك للاطلاع على التفاصيل.'],
    loadFailed: ['Could not load your coach profile. Please retry.', 'تعذر تحميل ملفك التدريبي. يرجى إعادة المحاولة.'],
    save: ['Saving profile…', 'جارٍ حفظ الملف…'],
    saved: ['Profile saved.', 'تم حفظ الملف.'],
    draft: ['Draft saved. Submit it from your account when it is ready for review.', 'تم حفظ المسودة. أرسلها من حسابك عندما تصبح جاهزة للمراجعة.'],
    pending: ['Profile saved and pending review.', 'تم حفظ الملف وهو قيد المراجعة.'],
    stale: ['Your account or profile changed. Reload before saving again.', 'تغيّر حسابك أو ملفك. أعد تحميل الصفحة قبل الحفظ مجدداً.'],
    failed: ['Could not confirm the save. Your edits are still here.', 'تعذر تأكيد الحفظ. ما زالت تعديلاتك هنا.'],
    fillReady: ['MZActive drafted your bio from your coaching details. Edit it or save your profile to keep it.', 'صاغت MZActive نبذتك من بياناتك التدريبية. يمكنك تعديلها أو حفظ الملف للاحتفاظ بها.'],
    polishBusy: ['MZActive AI is choosing a draft…', 'يختار ذكاء MZActive صياغة للنبذة…'],
    polishReady: ['AI draft ready. Review it and save to keep it.', 'اقتراح الذكاء الاصطناعي جاهز. راجعه ثم احفظه.'],
    polishFallback: ['The factual draft is ready. AI polish was unavailable.', 'المسودة المبنية على بياناتك جاهزة. تعذر تحسينها بالذكاء الاصطناعي.'],
    fillKept: ['Your written bio is already in place.', 'نبذتك المكتوبة موجودة بالفعل.'],
    paused: ['Profile updates are temporarily paused. Your edits are still here.', 'تحديثات الملفات متوقفة مؤقتاً. ما زالت تعديلاتك هنا.'],
    photoFailed: ['Details saved. The photo could not be uploaded. Save again to retry.', 'تم حفظ البيانات. تعذر رفع الصورة. احفظ مجدداً لإعادة المحاولة.'],
    photoLoading: ['Preparing photo…', 'جارٍ تجهيز الصورة…'],
    photoReady: ['Photo ready. Save to upload it.', 'الصورة جاهزة. احفظ الملف لرفعها.'],
    badPhoto: ['Could not open that image. Try a JPG or PNG copy of the photo.', 'تعذر فتح الصورة. جرّب نسخة من الصورة بصيغة JPG أو PNG.'],
    photoTooLarge: ['Choose a photo up to 20 MB.', 'اختر صورة بحجم لا يتجاوز ٢٠ ميغابايت.'],
    photoOnlySaved: ['Profile photo updated.', 'تم تحديث صورة الملف.'],
    privatePhotoSaved: ['Photo saved. Your profile is not public yet.', 'تم حفظ الصورة. ملفك غير منشور بعد.'],
    photoOnlyFailed: ['Could not save the photo. You can try again.', 'تعذر حفظ الصورة. يمكنك المحاولة مرة أخرى.'],
    durations: ['Choose at least one program length.', 'اختر مدة واحدة على الأقل للبرامج.'],
    name: ['Enter your name.', 'أدخل اسمك.'],
    preparing: ['Preparing PNG…', 'جارٍ تجهيز صورة PNG…'],
    exportReady: ['Your PNG is ready.', 'صورة PNG جاهزة.'],
    exportFailed: ['Could not create a PNG. Please try again.', 'تعذر إنشاء صورة PNG. يرجى المحاولة مجدداً.'],
    bookingLive: ['Athletes can request a session from your public profile.', 'يمكن للرياضيين طلب جلسة من ملفك العام.'],
    bookingUnavailable: ['Booking becomes available when your profile appears in the directory.', 'يتاح الحجز عند ظهور ملفك في الدليل.'],
    copied: ['Booking link copied.', 'تم نسخ رابط الحجز.'],
    bookingUnknown: ['Could not check public booking availability.', 'تعذر التحقق من توفر الحجز العام.'],
    booked: ['Demo request saved in this browser.', 'تم حفظ الطلب التجريبي في هذا المتصفح.'],
    demoFailed: ['This browser could not save the review data.', 'تعذر حفظ بيانات المراجعة في هذا المتصفح.'],
  };

  let profile;
  let generatedBio = '';
  let session = '';
  let photo;
  let photoUrl;
  let photoFile;
  let exportUrl;
  let preparingPhoto = false;
  let saving = false;
  let exporting = false;
  const messages = new Map();

  function say(id, key) {
    messages.set(id, key);
    paintStatus(id, key);
  }

  function paintStatus(id, key) {
    $(id).textContent = Array.isArray(key) ? tr(...key) : key ? tr(...copy[key]) : '';
  }

  function error(code, status) {
    return Object.assign(new Error(code), { status });
  }

  async function api(path, options = {}) {
    if (session !== window.MZActiveAuth.token()) throw error('profile_changed', 409);
    const headers = new Headers(options.headers);
    headers.set('authorization', 'Bearer ' + session);
    const response = await fetch(window.MZACTIVE_API_BASE + path, {
      ...options, headers, cache: 'no-store',
    });
    if (session !== window.MZActiveAuth.token()) throw error('profile_changed', 409);
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw error(payload.error || 'request_failed', response.status);
    }
    return response;
  }

  function sample() {
    return {
      id: 'review-coach', provider_type: 'coach', status: 'approved',
      display_name: tr('Nour Amari', 'نور العماري'),
      city: tr('Doha', 'الدوحة'), country: tr('Qatar', 'قطر'),
      specialties: [tr('Distance running', 'جري المسافات الطويلة'), tr('Marathon preparation', 'التحضير للماراثون')],
      languages: [tr('Arabic', 'العربية'), tr('English', 'الإنجليزية')],
      experience_years: 8, indicative_rate_qar: 200, coaching_mode: 'both', program_durations: [1, 3],
      bio: tr('I coach runners from their first 10K through their next marathon, with practical pacing and weekly feedback.',
        'أدرّب العدّائين من أول سباق ١٠ كيلومترات حتى الماراثون، مع إرشادات لضبط الوتيرة ومتابعة أسبوعية.'),
      qualifications: tr('Certified running coach · Marathon finisher', 'مدرب جري معتمد · مشارك في سباقات الماراثون'),
      services: [tr('Personal training plan', 'خطة تدريب شخصية'), tr('Race preparation session', 'جلسة للتحضير للسباق')],
      submission_state: 'submitted', public_fields: [], social_links: [],
    };
  }

  function readDemo() {
    try {
      return JSON.parse(localStorage.getItem(demoKey)) || {};
    } catch {
      return {};
    }
  }

  async function ownProfile() {
    return (await (await api('/api/me/profile')).json()).profile;
  }

  function setPhoto(url, image) {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = url;
    photo = image;
    $('previewPhoto').src = url;
    $('previewPhoto').hidden = false;
    $('initials').hidden = true;
  }

  async function showPhoto(source, onReady = () => true) {
    const url = typeof source === 'string' ? source : URL.createObjectURL(source);
    try {
      const image = await loadImage(url);
      if (onReady()) setPhoto(url, image);
      else URL.revokeObjectURL(url);
    } catch (failure) {
      URL.revokeObjectURL(url);
      throw failure;
    }
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = src;
    });
  }

  function fill(p) {
    for (const key of textFields) control(key).value = p[key] ?? '';
    for (const key of Object.keys(lists)) {
      control(key).value = (p[key] || []).join(key === 'services' ? '\n' : ', ');
    }
    for (const key of ['experience_years', 'indicative_rate_qar']) control(key).value = p[key] ?? '';
    for (const box of control('program_durations')) box.checked = (p.program_durations || []).includes(Number(box.value));
    $('durations').hidden = p.provider_type !== 'coach';
    generatedBio = '';
  }

  function draft() {
    const data = Object.fromEntries(textFields.map(key => [key, control(key).value.trim()]));
    for (const [key, rule] of Object.entries(lists)) {
      data[key] = control(key).value.split(rule.split).map(item => item.trim()).filter(Boolean);
    }
    data.experience_years = Number(control('experience_years').value);
    data.indicative_rate_qar = control('indicative_rate_qar').value === '' ? null : Number(control('indicative_rate_qar').value);
    data.program_durations = Array.from(control('program_durations')).filter(box => box.checked).map(box => Number(box.value));
    return data;
  }

  function program(months) {
    const option = Array.from(control('program_durations')).find(box => Number(box.value) === months);
    return option?.nextElementSibling.textContent || '';
  }

  function facts(data) {
    const mode = control('coaching_mode').selectedOptions[0];
    const fmt = new Intl.NumberFormat(language.get());
    return [
      [tr('Coaching format', 'طريقة التدريب'), mode.value ? mode.textContent : ''],
      [tr('Years of experience', 'سنوات الخبرة'), data.experience_years ? fmt.format(data.experience_years) : ''],
      [tr('Languages', 'اللغات'), data.languages.join(' · ')],
      [tr('Program lengths', 'مدد البرامج'), data.program_durations.map(program).join(' · ')],
      [tr('Session rate', 'سعر الحصة'), data.indicative_rate_qar !== null ? tr(`${fmt.format(data.indicative_rate_qar)} QAR`, `${fmt.format(data.indicative_rate_qar)} ر.ق`) : ''],
    ].filter(([, value]) => value);
  }

  const initials = name => name.split(/\s+/u).filter(Boolean).slice(0, 2).map(part => Array.from(part)[0]).join('').toUpperCase();

  function fillProfile(announce = false) {
    const field = control('bio');
    const current = window.MZActiveCoachCopy.savedBio(field.value);
    if (!current || field.value === generatedBio) {
      generatedBio = window.MZActiveCoachCopy.overview({ ...draft(), provider_type: profile.provider_type }, language.get());
      field.value = generatedBio;
      if (announce) say('fillProfileStatus', 'fillReady');
    } else if (announce) say('fillProfileStatus', 'fillKept');
  }

  $('fillProfile').addEventListener('click', () => {
    if (!profile || saving) return;
    fillProfile(true);
    render();
  });

  $('polishProfile').addEventListener('click', async () => {
    if (!profile || demo || saving) return;
    const button = $('polishProfile');
    const field = control('bio');
    const originalDraft = field.value;
    if (window.MZActiveCoachCopy.savedBio(originalDraft) && originalDraft !== generatedBio) {
      say('fillProfileStatus', 'fillKept');
      return;
    }
    const locale = language.get();
    const data = { ...draft(), provider_type: profile.provider_type };
    const options = window.MZActiveCoachCopy.editorialOptions(data, locale);
    const prompt = tr(
      'Select the clearest professional coaching bio from the numbered options. Return only the option number.',
      'اختر أوضح نبذة تدريبية احترافية من الخيارات المرقمة. أعد رقم الخيار فقط.'
    ) + '\n' + options.map((option, index) => (index + 1) + '. ' + option).join('\n');
    button.disabled = true;
    say('fillProfileStatus', 'polishBusy');
    try {
      const response = await api('/api/dashboard/assistant', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ task: 'help', prompt })
      });
      const selected = String((await response.json()).draft || '').trim();
      const match = /^(?:Option\s+)?([12])[.)]?$/i.exec(selected);
      if (!match || !options[Number(match[1]) - 1]) throw Error('invalid_polish');
      if (field.value !== originalDraft || language.get() !== locale) return;
      generatedBio = options[Number(match[1]) - 1];
      field.value = generatedBio;
      say('fillProfileStatus', 'polishReady');
    } catch {
      if (field.value === originalDraft && language.get() === locale) {
        fillProfile();
        say('fillProfileStatus', 'polishFallback');
      }
    } finally {
      button.disabled = false;
      render();
    }
  });

  function render() {
    if (!profile) return;
    const data = draft();
    $('previewName').textContent = data.display_name || tr('Your name', 'اسمك');
    $('initials').textContent = initials(data.display_name) || 'MZ';
    $('previewSpecialties').textContent = data.specialties.join(' · ');
    $('previewLocation').textContent = [data.city, data.country].filter(Boolean).join(' · ');
    $('previewFacts').replaceChildren(...facts(data).map(([label, value]) => {
      const item = document.createElement('div');
      const title = document.createElement('dt');
      const detail = document.createElement('dd');
      title.textContent = label;
      detail.textContent = value;
      detail.dir = 'auto';
      item.append(title, detail);
      return item;
    }));
    for (const [id, value] of [['about', data.bio], ['qualifications', data.qualifications]]) {
      $(id).hidden = !value;
      $(id).querySelector('p').textContent = value;
    }
    $('services').hidden = !data.services.length;
    $('services').querySelector('ul').replaceChildren(...data.services.map(service => {
      const li = document.createElement('li');
      li.dir = 'auto';
      li.textContent = service;
      return li;
    }));
    $('demoBook').disabled = !data.program_durations.length;
  }

  function localize() {
    document.title = tr('Coach Profile Builder | MZActive', 'منشئ الملف الاحترافي للمدرب | MZActive');
    document.querySelectorAll('[data-en]').forEach(node => {
      node.textContent = node.dataset[language.get()];
    });
    document.querySelectorAll('[data-label-en]').forEach(node => {
      node.setAttribute('aria-label', tr(node.dataset.labelEn, node.dataset.labelAr));
    });
    $('language').textContent = tr('العربية', 'English');
    $('language').lang = tr('ar', 'en');
    for (const [id, key] of messages) paintStatus(id, key);
    if (generatedBio && control('bio').value === generatedBio) fillProfile();
    render();
  }

  async function availability(current) {
    const link = $('publicProfile');
    link.hidden = true;
    $('bookingLink').hidden = true;
    $('bookingFallback').hidden = true;
    if (demo) return;
    if (current.status !== 'approved') {
      say('bookingStatus', 'bookingUnavailable');
      return;
    }
    const id = encodeURIComponent(current.id);
    try {
      await api('/api/providers/' + id);
      if (current !== profile) return;
      link.href = 'coach.html?id=' + id;
      link.hidden = false;
      $('bookingUrl').value = new URL(link.href + '&contact=coaching', location.href).href;
      $('bookingLink').hidden = false;
      say('bookingStatus', 'bookingLive');
    } catch (failure) {
      if (current === profile) say('bookingStatus', failure.status === 404 ? 'bookingUnavailable' : 'bookingUnknown');
    }
  }

  async function start() {
    $('retry').hidden = true;
    $('signIn').hidden = true;
    say('gateStatus', 'loading');
    try {
      let saved = {};
      if (demo) {
        saved = readDemo();
        profile = saved.profile || sample();
      } else {
        session = window.MZActiveAuth.token();
        if (!session) throw error('unauthorized', 401);
        profile = await ownProfile();
        if (!coachTypes.includes(profile?.provider_type)) throw error('coach_only', 403);
        if (profile.review_note === 'Removed by owner') throw error('removed', 403);
      }
      fill(profile);
      $('polishProfile').hidden = demo || profile.status !== 'approved';
      if (!demo && !window.MZActiveCoachCopy.savedBio(control('bio').value)) fillProfile(true);
      if (demo) {
        $('account').hidden = true;
        $('advanced').hidden = true;
        $('demoNotice').hidden = false;
        $('demoBook').hidden = false;
        if (saved.booking) say('bookingStatus', 'booked');
      }
      render();
      if (saved.photo || (!demo && profile.has_profile_photo)) {
        preparingPhoto = true;
        updateBusy();
        try {
          const source = demo ? saved.photo : await (await api('/api/me/profile/photo')).blob();
          await showPhoto(source);
        } catch {
          say('saveStatus', ['Could not load the saved photo.', 'تعذر تحميل الصورة المحفوظة.']);
        } finally {
          preparingPhoto = false;
          updateBusy();
        }
      }
      $('gate').hidden = true;
      $('workspace').hidden = false;
      void availability(profile);
    } catch (failure) {
      profile = null;
      const status = failure.status === 401 ? 'signIn' : failure.message === 'coach_only' ? 'coachOnly'
        : failure.message === 'removed' ? 'removed' : 'loadFailed';
      say('gateStatus', status);
      $('signIn').hidden = status !== 'signIn';
      $('retry').hidden = status !== 'loadFailed';
    }
  }

  function updateBusy() {
    $('fields').disabled = saving;
    $('save').disabled = saving || preparingPhoto;
    $('savePhoto').disabled = saving || preparingPhoto || !photoFile;
    $('export').disabled = exporting || preparingPhoto || saving;
  }

  function toBlob(canvas, type, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(error('image_encoding_failed')), type, quality);
    });
  }

  function readDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  $('photoFile').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file || preparingPhoto) return;
    preparingPhoto = true;
    event.target.disabled = true;
    updateBusy();
    say('saveStatus', 'photoLoading');
    try {
      const processed = await window.MZActiveProfilePhoto.prepare(file);
      await showPhoto(processed);
      photoFile = processed;
      say('saveStatus', 'photoReady');
    } catch (failure) {
      say('saveStatus', failure.message === 'photo_too_large' ? 'photoTooLarge' : 'badPhoto');
    } finally {
      event.target.value = '';
      event.target.disabled = false;
      preparingPhoto = false;
      updateBusy();
    }
  });

  function validation(data) {
    if (!data.display_name) return 'name';
    if (profile.provider_type === 'coach' && !data.program_durations.length) return 'durations';
    for (const [key, { count, length }] of Object.entries(lists)) {
      if (data[key].length > count || data[key].some(item => item.length > length)) {
        return [`Check ${key}: up to ${count} entries, ${length} characters each.`,
          `تحقق من حقل ${{ specialties:'التخصصات', languages:'اللغات', services:'الخدمات' }[key]}: الحد الأقصى ${count} عناصر، و${length} حرفاً لكل عنصر.`];
      }
    }
    return '';
  }

  async function saveLive(data) {
    const payload = {
      ...data,
      expected_updated_at: profile.updated_at,
      provider_type: profile.provider_type,
      action: profile.submission_state === 'draft' ? 'draft' : 'submit',
      whatsapp_number: /^\d{9,15}$/.test(profile.whatsapp_number || '') ? '+' + profile.whatsapp_number : profile.whatsapp_number || '',
      whatsapp_public: Boolean(profile.whatsapp_public),
      public_fields: profile.public_fields,
      social_links: profile.social_links,
    };
    const saved = await (await api('/api/me/profile', {
      method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
    })).json();
    profile = { ...profile, ...data, updated_at: saved.updated_at,
      status: saved.status === 'approved' ? 'approved' : 'pending' };
    if (photoFile) {
      try {
        await saveSelectedPhoto();
      } catch (failure) {
        return failure.status === 409 || failure.status === 401 ? 'stale' : 'photoFailed';
      }
    }
    if (profile.status === 'approved') return 'saved';
    return saved.submission_state === 'draft' ? 'draft' : 'pending';
  }

  async function saveSelectedPhoto() {
    if (demo) {
      localStorage.setItem(demoKey, JSON.stringify({ ...readDemo(), photo: await readDataUrl(photoFile) }));
    } else {
      const result = await (await api('/api/me/profile/photo?expected_updated_at=' + encodeURIComponent(profile.updated_at), {
        method: 'PUT', headers: { 'content-type': photoFile.type }, body: photoFile,
      })).json();
      if (!result.photo_uploaded) throw error('photo_upload_failed');
      profile = { ...profile, updated_at: result.updated_at, has_profile_photo: true,
        status: result.status === 'pending_review' ? 'pending' : result.status || profile.status };
    }
    photoFile = null;
  }

  $('savePhoto').addEventListener('click', async () => {
    if (!profile || !photoFile || saving || preparingPhoto) return;
    saving = true;
    updateBusy();
    say('saveStatus', 'save');
    try {
      await saveSelectedPhoto();
      say('saveStatus', demo || profile.status === 'approved' ? 'photoOnlySaved' : 'privatePhotoSaved');
      void availability(profile);
    } catch (failure) {
      say('saveStatus', failure.status === 409 || failure.status === 401 ? 'stale' : 'photoOnlyFailed');
    } finally {
      saving = false;
      updateBusy();
    }
  });

  editor.addEventListener('submit', async event => {
    event.preventDefault();
    if (saving || preparingPhoto || !profile) return;
    const data = draft();
    const issue = validation(data);
    if (issue) {
      say('saveStatus', issue);
      if (issue === 'durations') control('program_durations')[0].focus();
      if (issue === 'name') control('display_name').focus();
      return;
    }
    saving = true;
    updateBusy();
    say('saveStatus', 'save');
    try {
      if (demo) {
        const existing = readDemo();
        const record = { ...existing, profile: { ...profile, ...data } };
        if (photoFile) record.photo = await readDataUrl(photoFile);
        localStorage.setItem(demoKey, JSON.stringify(record));
        profile = record.profile;
        photoFile = null;
        say('saveStatus', 'saved');
      } else {
        const status = await saveLive(data);
        if (status === 'saved' || status === 'pending' || status === 'draft') generatedBio = '';
        say('saveStatus', status);
        if (status !== 'stale') void availability(profile);
      }
    } catch (failure) {
      say('saveStatus', demo ? 'demoFailed' : failure.status === 409 || failure.status === 401 ? 'stale'
        : failure.status === 503 ? 'paused' : 'failed');
    } finally {
      saving = false;
      updateBusy();
    }
  });

  function cover(ctx, image, x, y, w, h) {
    const scale = Math.max(w / image.naturalWidth, h / image.naturalHeight);
    const sw = w / scale;
    const sh = h / scale;
    ctx.drawImage(image, (image.naturalWidth - sw) / 2, (image.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
  }

  function wrap(ctx, value, width, limit) {
    const lines = [];
    let line = '';
    for (const word of value.split(/\s+/u).filter(Boolean)) {
      const next = line ? line + ' ' + word : word;
      if (ctx.measureText(next).width <= width) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = '';
      for (const char of word) {
        if (line && ctx.measureText(line + char).width > width) {
          lines.push(line);
          line = '';
        }
        line += char;
      }
    }
    if (line) lines.push(line);
    if (lines.length > limit) {
      let last = lines[limit - 1];
      while (last && ctx.measureText(last + '…').width > width) last = Array.from(last).slice(0, -1).join('');
      return [...lines.slice(0, limit - 1), last + '…'];
    }
    return lines;
  }

  async function exportCard(data) {
    const logo = $('brand');
    if (!logo.complete || !logo.naturalWidth) throw error('logo_unavailable');
    await document.fonts?.ready;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    const rtl = language.get() === 'ar';
    const gold = '#e8c779';
    const pale = '#c4d6d1';
    const white = '#f4f5ed';
    const gradient = ctx.createLinearGradient(0, 0, 1080, 1080);
    gradient.addColorStop(0, '#0b2125');
    gradient.addColorStop(1, '#194143');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1080, 1080);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2;
    ctx.strokeRect(26, 26, 1028, 1028);
    ctx.drawImage(logo, rtl ? 830 : 66, 55, 184, 184 * logo.naturalHeight / logo.naturalWidth);
    ctx.direction = rtl ? 'rtl' : 'ltr';
    ctx.textAlign = rtl ? 'right' : 'left';
    ctx.textBaseline = 'top';

    function block(value, x, y, width, size, step, limit, color, weight = 400) {
      ctx.font = `${weight} ${size}px system-ui, sans-serif`;
      ctx.fillStyle = color;
      const lines = wrap(ctx, value, width, limit);
      lines.forEach((line, index) => ctx.fillText(line, x, y + index * step));
      return y + lines.length * step;
    }

    const imageX = rtl ? 66 : 714;
    const start = rtl ? 1014 : 66;
    const opposite = rtl ? 520 : 560;
    const name = data.display_name || tr('Your name', 'اسمك');
    ctx.fillStyle = '#244e4d';
    ctx.fillRect(imageX, 188, 300, 336);
    if (photo) cover(ctx, photo, imageX, 188, 300, 336);
    else {
      ctx.save();
      ctx.textAlign = 'center';
      block(initials(name) || 'MZ', imageX + 150, 321, 284, 66, 72, 1, gold, 700);
      ctx.restore();
    }
    block(tr('MZActive coach', 'مدرب MZActive'), start, 201, 600, 28, 38, 1, gold, 700);
    let y = block(name, start, 252, 600, 68, 79, 2, white, 750);
    y = block(data.specialties.join(' · '), start, y + 12, 600, 29, 36, 2, white);
    block([data.city, data.country].filter(Boolean).join(' · '), start, y + 5, 600, 24, 30, 1, pale);
    ctx.strokeStyle = '#65837b';
    ctx.beginPath();
    ctx.moveTo(66, 554);
    ctx.lineTo(1014, 554);
    ctx.stroke();

    const details = facts(data);
    details.forEach(([label, value], index) => {
      const x = index % 2 ? opposite : start;
      const rowY = 577 + Math.floor(index / 2) * 58;
      block(`${label} · ${value}`, x, rowY, 450, 23, 25, 2, pale);
    });
    const bodyY = 594 + Math.ceil(details.length / 2) * 58;
    if (data.bio) {
      block(tr('About', 'نبذة عن المدرب'), start, bodyY, 450, 24, 32, 1, gold, 700);
      block(data.bio, start, bodyY + 36, 450, 24, 30, 7, white);
    }
    let rightY = bodyY;
    if (data.qualifications) {
      rightY = block(tr('Qualifications and achievements', 'المؤهلات والإنجازات'), opposite, rightY, 450, 24, 30, 2, gold, 700);
      rightY = block(data.qualifications, opposite, rightY + 6, 450, 22, 27, 3, white) + 12;
    }
    if (data.services.length) {
      rightY = block(tr('Services', 'الخدمات'), opposite, rightY, 450, 24, 30, 1, gold, 700);
      block(data.services.join(' · '), opposite, rightY + 6, 450, 22, 27, 3, white);
    }
    return toBlob(canvas, 'image/png');
  }

  $('export').addEventListener('click', async () => {
    if (exporting || preparingPhoto || saving) return;
    exporting = true;
    updateBusy();
    say('exportStatus', 'preparing');
    const link = $('download');
    link.hidden = true;
    try {
      const png = await exportCard(draft());
      if (exportUrl) URL.revokeObjectURL(exportUrl);
      exportUrl = URL.createObjectURL(png);
      link.href = exportUrl;
      link.hidden = false;
      say('exportStatus', 'exportReady');
      link.click();
    } catch {
      say('exportStatus', 'exportFailed');
    } finally {
      exporting = false;
      updateBusy();
    }
  });

  $('bookingLink').addEventListener('click', async () => {
    const input = $('bookingUrl');
    try {
      await navigator.clipboard.writeText(input.value);
      say('bookingStatus', 'copied');
    } catch {
      $('bookingFallback').hidden = false;
      input.focus();
      input.select();
    }
  });

  $('demoBook').addEventListener('click', () => {
    if (!demo) return;
    const form = $('bookForm');
    form.elements.duration.replaceChildren(...draft().program_durations.map(value => new Option(program(value), value)));
    $('booking').showModal();
  });
  $('closeBooking').onclick = () => $('booking').close();
  $('bookForm').addEventListener('submit', event => {
    event.preventDefault();
    if (!demo) return;
    try {
      const booking = Object.fromEntries(new FormData(event.currentTarget));
      localStorage.setItem(demoKey, JSON.stringify({ ...readDemo(), booking }));
      $('booking').close();
      event.currentTarget.reset();
      say('demoBookingError', '');
      say('bookingStatus', 'booked');
    } catch {
      say('demoBookingError', 'demoFailed');
    }
  });
  $('retry').onclick = start;
  $('language').onclick = () => language.set(tr('ar', 'en'), { manual: true });
  document.addEventListener('mzactive:language-change', localize);
  editor.addEventListener('input', event => {
    if (event.target !== control('bio') && generatedBio && control('bio').value === generatedBio) fillProfile();
    render();
  });
  localize();
  void start();
})();
