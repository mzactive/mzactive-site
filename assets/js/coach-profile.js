(() => {
  const $ = selector => document.getElementById(String(selector).replace(/^#/, ''));
  const q = selector => document.querySelector(selector);
  const ready = callback => {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', callback, { once: true });
    else callback();
  };
  const fetchWithTimeout = async (url, options = {}, timeoutMs = 8000) => {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      return await fetch(url, { ...options, ...(controller ? { signal: controller.signal } : {}) });
    } finally {
      if (timer) clearTimeout(timer);
    }
  };
  const whenIdle = callback => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(callback, { timeout: 1200 });
    else setTimeout(callback, 0);
  };
  const id = new URLSearchParams(location.search).get('id') || '';
  const apiBase = window.MZACTIVE_API_BASE;
  const endpoint = `${apiBase}/api/providers/${encodeURIComponent(id)}`;
  const language = window.MZActiveLanguage;
  const tokenKey = 'mzactive-provider-session';
  const t = (en, ar) => language.get() === 'ar' ? ar : en;
  let profile = null;
  let failure = 0;
  let ownerToken = '';
  let ownerData = null;
  let privatePhotoPreview = '';
  let privateCoverPreview = '';
  let analyticsData = null;
  let communityPosts = null;
  let communityEvents = null;
  let coachBlogs = [];

  function node(tag, text, className) {
    const item = document.createElement(tag);
    if (text !== undefined && text !== null) item.textContent = text;
    if (className) item.className = className;
    return item;
  }
  function safeProfileUrl(raw) {
    try {
      const url = new URL(raw);
      return url.protocol === 'https:' && !url.username && !url.password ? url : null;
    } catch { return null; }
  }
  function initials(name) {
    return String(name || '').trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toLocaleUpperCase();
  }
  function roleName(p) {
    const category = language.get() === 'ar' ? p.professional_category?.ar : p.professional_category?.en;
    if (category) return category;
    if (p.provider_type === 'pacer') return t('Pacer','مرافق جري');
    return t('Sports Coach','مدرب رياضي');
  }
  function updateStaticLabels() {
    document.querySelectorAll('[data-en][data-ar]').forEach(el => {
      if (el.closest('[data-user-content]')) return;
      el.textContent = el.dataset[language.get()];
    });
  }
  function setUnavailable() {
    q('.profile-page').hidden = true;
    q('.profile-page').setAttribute('aria-busy', 'false');
    q('.load-notice').hidden = true;
    $('#unavailable').hidden = false;
    $('#unavailableMessage').textContent = failure === 404
      ? t('This profile is unavailable or is not publicly approved.','هذا الملف غير متاح أو لم تتم الموافقة على نشره.')
      : t('We could not load this profile. Please try again later.','تعذر تحميل هذا الملف. يرجى المحاولة لاحقاً.');
  }
  function addFact(root, label, value) {
    if (value === undefined || value === null || value === '') return;
    const row = node('div');
    const term = node('dt', label);
    const detail = node('dd', String(value));
    row.append(term, detail);
    root.append(row);
  }
  function renderProfile() {
    updateStaticLabels();
    if (!profile) {
      q('.load-notice').hidden = false;
      q('.load-notice').textContent = failure
        ? t('Could not load this coach profile.','تعذر تحميل ملف المدرب.')
        : t('Loading coach profile…','جارٍ تحميل ملف المدرب…');
      return;
    }
    const p = profile;
    const publicCoach = !p.viewer?.owner && ['coach', 'bodybuilding_coach'].includes(p.provider_type || 'coach');
    q('.load-notice').hidden = true;
    q('.profile-page').hidden = false;
    q('.profile-page').setAttribute('aria-busy', 'false');
    document.title = `${p.display_name} | MZ Active`;
    $('#name').textContent = p.display_name || '';
    const posterRole = $('#posterRole'), posterName = $('#posterName'), posterSpecialty = $('#posterSpecialty');
    if (posterRole) posterRole.textContent = ({coach:t('COACH','مدرب'),bodybuilding_coach:t('COACH','مدرب'),pacer:t('PACER','مرافق'),physiotherapist:t('PHYSIOTHERAPIST','أخصائي علاج طبيعي'),sports_massage_therapist:t('MASSAGE SPECIALIST','مختص تدليك رياضي'),nutritionist:t('NUTRITIONIST','أخصائي تغذية')}[p.provider_type] || roleName(p));
    if (posterName) posterName.textContent = p.display_name || '';
    if (posterSpecialty) posterSpecialty.textContent = roleName(p);
    const posterBio = $('#posterBio'), posterCredentials = $('#posterCredentials');
    const savedBio = window.MZActiveCoachCopy.savedBio(p.bio);
    const visibleBio = savedBio || (publicCoach
      ? window.MZActiveCoachCopy.overview(p, language.get(), roleName(p)) : '');
    if (posterBio) {
      posterBio.textContent = visibleBio;
      posterBio.hidden = !visibleBio;
    }
    if (posterCredentials) {
      const entries = [
        Number(p.experience_years) > 0 ? p.experience_years + t(' years of experience', ' سنوات خبرة') : '',
        String(p.qualifications || '').trim(),
        p.credentials?.certificate_name,
        ...(p.achievements || []).map(achievement => achievement?.title).filter(Boolean).slice(0, 3)
      ].filter(Boolean);
      posterCredentials.replaceChildren(...[...new Set(entries)].map(value => node('li', value)));
      posterCredentials.hidden = !posterCredentials.children.length;
    }
    const details=$('#posterDetails');
    if(details){
      details.replaceChildren();
      addFact(details, t('Location', 'الموقع'), [p.city, p.country].filter(Boolean).join(t(', ', '، ')));
      if (!publicCoach) {
      addFact(details,t('Languages','اللغات'),(p.languages||[]).join(' · '));
      addFact(details,t('Session format','نوع الجلسة'),({online:t('Online','عن بُعد'),'in-person':t('In person','حضوري'),both:t('Online & in person','عن بُعد وحضوري')}[p.coaching_mode]||''));
      addFact(details,t('Program lengths','مدد البرامج'),(p.program_durations||[]).map(m=>m+t(' mo',' شهر')).join(' · '));
      addFact(details,t('Services','الخدمات'),(p.services||[]).join(' · '));
      }

      details.hidden=!details.children.length;
    }
    const posterLinks=$('#posterLinks');
    if(posterLinks){posterLinks.replaceChildren();for(const raw of p.social_links||[]){const url=safeProfileUrl(raw);if(!url)continue;const link=node('a',url.hostname.replace(/^www\./,'')+' ↗');link.href=url.href;link.target='_blank';link.rel='noopener noreferrer nofollow';posterLinks.append(link)}}
    const back = q('.back-to-coaches');
    if (back && ['physiotherapist','sports_massage_therapist','nutritionist'].includes(p.provider_type)) {back.href='specialists.html?type='+encodeURIComponent(p.provider_type);back.textContent=t('← All specialists','جميع المختصين ←');back.dataset.en='← All specialists';back.dataset.ar='جميع المختصين ←';}
    $('#headline').textContent = [roleName(p), ...(p.specialties || []).slice(0, 2)].filter(Boolean).join(' · ');
    $('#location').textContent = [p.city, p.country].filter(Boolean).join(t(', ',', '));
    $('#tagline').textContent = p.bio || '';
    $('#tagline').hidden = true;
    $('#verified').hidden = !(p.verified === true);
    $('#photoVerified').hidden = true;
    $('#coachType').textContent = roleName(p);

    const cover = $('#coverPhoto');
    const coverWrap = q('.cover-wrap');
    const sport = [p.provider_type, p.sport, p.sports, ...(p.specialties || [])].flat().filter(Boolean).join(' ').toLowerCase();
    const coverOptions = [
      [/physio|علاج طبيعي/, 'physiotherapy-640w'],
      [/massage|تدليك/, 'sports-massage-640w'],
      [/nutrition|تغذية/, 'sports-nutrition-640w'],
      [/triathlon|ترايثلون|ثلاثي/, 'triathlon-960w'],
      [/running|endurance|marathon|track|جري|تحمل|ماراثون/, 'running-960w'],
      [/swim|سباحة/, 'swimming-960w'],
      [/cycl|دراج/, 'cycling-960w'],
      [/hyrox|هايروكس/, 'hyrox-960w'],
      [/crossfit|كروس/, 'crossfit-960w'],
      [/boxing|kickboxing|ملاكمة/, 'boxing-960w'],
      [/bodybuilding|strength|fitness|كمال الأجسام|لياقة/, 'bodybuilding-960w'],
      [/football|basketball|handball|team.sport|كرة/, 'team-sports-960w']
    ];
    const defaultCover = 'assets/images/responsive/sports/' + (coverOptions.find(([pattern]) => pattern.test(sport))?.[1] || 'running-960w') + '.webp';
    const hasCustomCover = Boolean(p.has_cover || privateCoverPreview);
    coverWrap?.classList.remove('no-personal-cover');
    coverWrap?.classList.toggle('automatic-cover', !hasCustomCover);
    if (cover) {
      cover.onerror = () => {
        coverWrap?.classList.add('automatic-cover');
        cover.onerror = () => {
          cover.onerror = null;
          cover.removeAttribute('src');
          coverWrap?.classList.add('no-personal-cover');
        };
        cover.src = defaultCover;
      };
      cover.closest('picture')?.querySelectorAll('source').forEach(source => source.remove());
      if (privateCoverPreview) cover.src = privateCoverPreview;
      else if (p.has_cover) cover.src = `${endpoint}/cover?v=${encodeURIComponent(p.cover_updated_at || '')}`;
      else cover.src = defaultCover;
    }
    const avatarFallback = $('#avatarFallback');
    avatarFallback.textContent = initials(p.display_name);
    const portrait = $('#portrait');
    portrait.hidden = true;
    if (privatePhotoPreview) {
      portrait.hidden = false;
      portrait.src = privatePhotoPreview;
      avatarFallback.hidden = true;
    } else if (p.has_profile_photo && (!Array.isArray(p.public_fields) || p.public_fields.includes('profile_photo'))) {
      portrait.alt = t(`${p.display_name} profile photo`, `صورة الملف الشخصي لـ ${p.display_name}`);
      portrait.onerror = () => { portrait.hidden = true; avatarFallback.hidden = false; };
      portrait.onload = () => { avatarFallback.hidden = true; portrait.hidden = false; };
      portrait.src = `${endpoint}/photo?v=${encodeURIComponent(p.profile_photo_updated_at || '')}`;
    } else {
      avatarFallback.hidden = false;
      portrait.removeAttribute('src');
    }

    const canContact = !p.viewer?.owner && Boolean(contactSessions[p.provider_type || 'coach']);
    $('#book').hidden = !canContact;
    $('#connectCoach').hidden = !canContact;
    if ($('#coachContact').open) paintContactCopy();
    const bio = $('#bio');
    bio.textContent = visibleBio;
    bio.hidden = !visibleBio;
    $('#bioEmpty').hidden = Boolean(visibleBio);

    const facts = $('#facts');
    facts.replaceChildren();
    addFact(facts, t('Location','الموقع'), [p.city,p.country].filter(Boolean).join(t(', ','، ')));
    addFact(facts, t('Languages','اللغات'), (p.languages || []).join(' · '));
    addFact(facts, t('Experience','الخبرة'), Number(p.experience_years) > 0 ? `${p.experience_years}${t(' years',' سنوات')}` : '');
    addFact(facts, t('Coaching mode','أسلوب التدريب'), ({online:t('Online','عن بُعد'),'in-person':t('In person','حضوري'),both:t('Online & in person','عن بُعد وحضوري')}[p.coaching_mode] || ''));
    addFact(facts, t('Program lengths','مدد البرامج'), (p.program_durations || []).map(months => `${months}${t(' mo',' شهر')}`).join(' · '));
    const qualifications = String(p.qualifications || '').trim();
    if (qualifications) addFact(facts, t('Qualifications','المؤهلات'), qualifications);
    if (p.credentials) {
      const parts = [p.credentials.certificate_name, p.credentials.certificate_issuer, p.credentials.license_issuer,
        p.credentials.license_number_masked, p.credentials.license_expires_on].filter(Boolean);
      addFact(facts, t('Verified credentials','مؤهلات موثقة'), parts.join(' · '));
    }
    $('#credentialsEmpty').hidden = facts.children.length > 0;
    renderAchievements();
    renderCommunityEvents();
    renderCommunityPosts();
    renderAnalytics();

    const specialties = $('#specialties');
    specialties.replaceChildren();
    for (const specialty of p.specialties || []) specialties.append(node('span', specialty, 'service-chip'));
    const services = $('#services');
    services.replaceChildren();
    for (const service of p.services || []) services.append(node('span', service, 'service-chip'));
    $('#servicesEmpty').hidden = Boolean((p.services || []).length);

    const socialRoot = $('#socialLinks');
    socialRoot.replaceChildren();
    for (const raw of p.social_links || []) {
      const url = safeProfileUrl(raw);
      if (!url) continue;
      const anchor = node('a', `${url.hostname.replace(/^www\./, '')} ↗`, 'social-link');
      anchor.href = url.href;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer nofollow';
      socialRoot.append(anchor);
    }
    $('#socialEmpty').hidden = socialRoot.children.length > 0;

    const gallery = $('#gallery');
    gallery.replaceChildren();
    for (const slot of p.gallery_slots || []) {
      if (![1, 2, 3].includes(Number(slot))) continue;
      const image = node('img');
      image.alt = t(`Training gallery photo ${slot} from ${p.display_name}`, `صورة تدريب ${slot} من ${p.display_name}`);
      image.loading = 'lazy';
      image.decoding = 'async';
      image.src = `${endpoint}/gallery/${slot}`;
      image.addEventListener('error', () => image.remove(), { once: true });
      gallery.append(image);
    }
    $('#gallerySection').hidden = gallery.children.length === 0;

    renderProfileStats(p);
    renderCoachPrograms(p);
    paintFollow(p);
    const number = String(p.whatsapp_number || '').replace(/\D/g, '');
    const social = (p.social_links || []).find(value => safeProfileUrl(value));
    $('#contact')?.remove();
    $('#share')?.setAttribute('aria-label', t('Share coach profile','مشاركة ملف المدرب'));

    document.dispatchEvent(new CustomEvent('mzactive:coach-profile-rendered', { detail: { id: p.id } }));
    if (p.viewer?.owner) exposeOwnerTools(p);
    else if (p.viewer?.can_message) buildViewerActions(p);
    q('.profile-layout')?.classList.add('public-layout');
    const layout=q('.profile-layout');if(layout&&!layout.dataset.activePanel)layout.dataset.activePanel='overview';
    if (p.viewer?.owner) q('.profile-heading')?.classList.add('owner-preview');
    const heading = q('.profile-heading');
    heading?.classList.toggle('public-heading', !(p.viewer?.owner));
    heading?.classList.toggle('coach-editorial', publicCoach);
    const whatsapp = $('#portfolioWhatsApp');
    whatsapp.hidden = !publicCoach || !/^\d{8,15}$/.test(number);
    if (!whatsapp.hidden) whatsapp.href = 'https://wa.me/' + number;

  }

  function actionButton(label, className, id) {
    const button = node('button', undefined, `button ${className}`);
    button.type = 'button';
    if (id) button.id = id;
    const glyph = node('span', '▧');
    glyph.setAttribute('aria-hidden', 'true');
    button.append(glyph, node('span', label));
    return button;
  }
  function buildOwnerControls(p) {
    const actions = q('.profile-actions');
    if (!actions || $('#editProfile')) return;
    const edit = node('a', undefined, 'button button-gold');
    edit.id = 'editProfile';
    edit.href = 'providers.html?edit=1#provider-portal';
    const editGlyph = node('span', '✎');
    editGlyph.setAttribute('aria-hidden', 'true');
    edit.append(editGlyph, node('span', t('Edit profile','تعديل الملف')));
    const changePhoto = actionButton(t('Change photo','تغيير الصورة'), 'button-light', 'changePhoto');
    const photoInput = node('input');
    photoInput.id = 'photoInput';
    photoInput.type = 'file';
    photoInput.accept = 'image/*,.heic,.heif';
    photoInput.hidden = true;
    actions.append(edit, changePhoto, photoInput);
    const cover = q('.cover-wrap');
    if (cover && !$('#changeCover')) {
      const changeCover = actionButton(t('Edit cover','تعديل الغلاف'), 'cover-edit', 'changeCover');
      const coverInput = node('input');
      coverInput.id = 'coverInput';
      coverInput.type = 'file';
      coverInput.accept = 'image/jpeg,image/png,image/webp';
      coverInput.hidden = true;
      cover.append(changeCover, coverInput);
    }
    const socialTabs = $('#profileSocialTabs');
    if (socialTabs && !socialTabs.querySelector('[data-social-tab="community"]')) {
      const communityTab = node('button', t('Community','المجتمع'), 'social-tab');
      communityTab.type = 'button';
      communityTab.dataset.socialTab = 'community';
      communityTab.setAttribute('role', 'tab');
      communityTab.setAttribute('aria-selected', 'false');
      socialTabs.append(communityTab);
      communityTab.addEventListener('click', () => {
        for (const tab of socialTabs.querySelectorAll('.social-tab')) tab.setAttribute('aria-selected', String(tab === communityTab));
        document.querySelectorAll('[data-social-panel]').forEach(panel => { panel.hidden = panel.dataset.socialPanel !== 'community'; });
      });
    }
    const tabs = $('#profileTabs');
    if (tabs && !tabs.querySelector('[data-owner-tab]')) {
      for (const [href, en, ar] of [
        ['coach-studio.html','Training Programs','البرامج التدريبية'],
        ['coach-studio.html?view=athletes','My Athletes','رياضيّاي'],
        ['#bookings','Bookings','الحجوزات'],
        ['#analytics','Analytics','التحليلات'],
      ]) {
        const link = node('a', t(en,ar));
        link.href = href;
        link.dataset.ownerTab = 'true';
        tabs.append(link);
      }
    }
    const main = q('.main-column');
    if (main && !$('#bookings')) {
      const bookings = node('section', undefined, 'surface');
      bookings.id = 'bookings';
      const heading = node('div', undefined, 'section-heading');
      const headingCopy = node('div');
      const eyebrow = node('p', t('BOOKINGS','الحجوزات'), 'eyebrow');
      headingCopy.append(eyebrow, node('h2', t('Session requests','طلبات الجلسات')));
      heading.append(headingCopy);
      const copy = node('p', t('Athletes send requests through the existing form. Your private booking inbox is shown here after sign-in; no payment is collected here.','يرسل الرياضيون الطلبات عبر النموذج الحالي. يظهر صندوق حجوزاتك الخاص هنا بعد تسجيل الدخول؛ لا يتم تحصيل أي دفع هنا.'), 'integration-copy');
      const inbox = node('div', undefined, 'cards');
      inbox.id = 'bookingInbox';
      inbox.dataset.userContent = 'true';
      bookings.append(heading, copy, inbox);
      const analytics = node('section', undefined, 'surface');
      analytics.id = 'analytics';
      const analyticsHeading = node('div', undefined, 'section-heading');
      const analyticsCopy = node('div');
      analyticsCopy.append(node('p', t('ANALYTICS','التحليلات'), 'eyebrow'), node('h2', t('Profile insights','إحصاءات الملف')));
      analyticsHeading.append(analyticsCopy);
      const metrics = node('div', undefined, 'metric-grid');
      metrics.id = 'ownerMetrics';
      analytics.append(analyticsHeading, metrics);
      main.append(bookings, analytics);
    }
    const rail = $('#ownerRail');
    if (rail && rail.children.length === 0) {
      rail.hidden = false;
      const create = node('section', undefined, 'create-card');
      create.append(node('h2', t('Create','إنشاء')));
      for (const [href, en, ar] of [
        ['dashboard.html#coachBlogForm','Write an article','اكتب مقالاً'],
        ['providers.html?edit=1#provider-portal','Manage profile photos','إدارة صور الملف'],
        ['coach-studio.html?view=athletes','Group session','جلسة جماعية'],
        ['coach-studio.html','Training program','برنامج تدريبي'],
      ]) {
        const link = node('a', t(en,ar));
        link.href = href;
        create.append(link);
      }
      const glance = node('section', undefined, 'surface glance-card');
      const glanceHeading = node('div', undefined, 'section-heading');
      glanceHeading.append(node('h2', t('Coach at a glance','لمحة عن المدرب')));
      const snapshot = node('div', undefined, 'snapshot-empty');
      snapshot.id = 'coachSnapshot';
      const metrics = node('div', undefined, 'metric-grid');
      metrics.id = 'snapshotMetrics';
      glance.append(glanceHeading, snapshot, metrics);
      const upcoming = node('section', undefined, 'surface upcoming-card');
      const upcomingHeading = node('div', undefined, 'section-heading');
      upcomingHeading.append(node('h2', t('Upcoming sessions','الجلسات القادمة')));
      const upcomingList = node('div', undefined, 'upcoming-list');
      upcomingList.id = 'upcomingSessions';
      upcoming.append(upcomingHeading, upcomingList);
      rail.append(create, glance, upcoming);
    }
    // Keep authenticated owner tools out of the actual public profile layout.
    const privateTools = node('details', undefined, 'owner-private-tools');
    privateTools.open = location.hash === '#bookings';
    privateTools.id = 'ownerPrivateTools';
    privateTools.append(node('summary', t('Additional private management tools','أدوات الإدارة الخاصة الإضافية')));
    if (tabs) privateTools.append(tabs);
    for (const item of [rail, $('#bookings'), $('#analytics')]) if (item) privateTools.append(item);
    q('.profile-layout').after(privateTools);
    $('#book').hidden = true;
    changePhoto.addEventListener('click', () => photoInput.click());
    photoInput.addEventListener('change', event => uploadPhoto(event.target.files?.[0]));
    changeCover.addEventListener('click', () => $('#coverInput').click());
    $('#coverInput')?.addEventListener('change', event => uploadCover(event.target.files?.[0]));
  }

  function buildViewerActions(p) {
    const actions = q('.profile-actions');
    if (!actions || $('#followCoach')) return;
    const publicFollow = $('#followPublic');
    if (publicFollow) publicFollow.hidden = true;
    const token = tokenFromStorage();
    if (!token) return;
    const follow = node('button', t(p.is_following ? 'Following' : 'Follow', p.is_following ? 'متابَع' : 'متابعة'), 'button button-light');
    follow.id = 'followCoach';
    follow.type = 'button';
    actions.append(follow);
    follow.addEventListener('click', async () => {
      follow.disabled = true;
      try {
        const result = await api(`/api/coaches/${encodeURIComponent(p.id)}/follow`, token, { method: p.is_following ? 'DELETE' : 'POST', body: {} });
        p.is_following = result.following;
        p.follower_count = result.follower_count;
        follow.textContent = t(result.following ? 'Following' : 'Follow', result.following ? 'متابَع' : 'متابعة');
      } finally { follow.disabled = false; }
    });
  }
  function renderAchievements() {
    const root = $('#achievementsList');
    if (!root || !profile) return;
    root.replaceChildren();
    const items = profile.achievements || [];
    for (const item of items) {
      const card = node('div', undefined, 'service-chip');
      card.append(node('strong', item.title));
      if (item.awarded_year) card.append(node('span', ` · ${item.awarded_year}`));
      if (item.details) card.append(node('span', ` — ${item.details}`));
      root.append(card);
    }
    $('#achievementsEmpty').hidden = items.length > 0;
  }
  function formatEventDate(value) {
    if (!value) return '';
    try {
      return new Intl.DateTimeFormat(language.get() === 'ar' ? 'ar-QA' : 'en-QA',
        { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
    } catch { return String(value); }
  }
  function renderCommunityEvents() {
    const root = $('#coachCommunityEvents');
    if (!root) return;
    root.replaceChildren();
    const events = communityEvents || [];
    const token = tokenFromStorage();
    for (const event of events) {
      const card = node('article', undefined, 'card');
      card.append(node('strong', event.title || event.body.slice(0, 80)));
      card.append(node('p', event.body));
      card.append(node('small', [formatEventDate(event.starts_at), event.location || event.online_details,
        event.capacity ? `${t('Capacity', 'السعة')}: ${event.capacity}` : '',
        `${t('Going', 'مشارك')}: ${event.going || 0}`].filter(Boolean).join(' · ')));
      const actions = node('div', undefined, 'inline-actions');
      if (event.community_id) {
        const link = node('a', t('Open community', 'افتح المجتمع'), 'button button-light');
        link.href = `community.html?community=${encodeURIComponent(event.community_id)}`;
        actions.append(link);
      }
      const going = node('button', event.rsvp === 'going' ? t('Going ✓', 'مشارك ✓') : t('RSVP', 'سجّل حضورك'), 'button button-light');
      going.type = 'button';
      going.addEventListener('click', async () => {
        if (!token) { window.location.href = event.community_id ? `community.html?community=${encodeURIComponent(event.community_id)}` : 'community.html#upcoming'; return; }
        try {
          const method = event.rsvp === 'going' ? 'DELETE' : 'POST';
          const response = await fetchWithTimeout(`${apiBase}/api/community/posts/${encodeURIComponent(event.id)}/rsvp`, {
            method,
            headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
            body: method === 'POST' ? JSON.stringify({ response: 'going' }) : undefined,
          });
          if (!response.ok) throw new Error('rsvp_failed');
          event.rsvp = method === 'POST' ? 'going' : '';
          renderCommunityEvents();
        } catch { /* keep the public profile usable */ }
      });
      actions.append(going);
      card.append(actions);
      root.append(card);
    }
    const empty = $('#coachEventsEmpty');
    if (empty) empty.hidden = events.length > 0;
  }
  function renderCommunityPosts() {
    const root = $('#coachPosts');
    if (!root) return;
    root.replaceChildren();
    const posts = communityPosts || [];
    for (const post of posts) {
      const card = node('article', undefined, 'card');
      const kind = ({ event: t('Event','فعالية'), group_session: t('Group session','جلسة جماعية'), challenge: t('Challenge','تحدٍ') })[post.kind] || t('Post','منشور');
      card.append(node('strong', kind), node('p', post.body));
      if (post.photos?.length) {
        const image = node('img');
        image.src = `${apiBase}/api/community/posts/${encodeURIComponent(post.id)}/photos/${post.photos[0]}`;
        image.alt = t('Community photo','صورة المجتمع');
        image.loading = 'lazy';
        card.append(image);
      }
      card.append(node('small', [post.likes ? `${post.likes} ${t('likes','إعجاب')}` : '', post.comments ? `${post.comments} ${t('comments','تعليق')}` : ''].filter(Boolean).join(' · ')));
      root.append(card);
    }
    $('#coachPostsEmpty').hidden = posts.length > 0;
  }
  async function loadCommunityPosts() {
    communityPosts = [];
    communityEvents = [];
    renderCommunityEvents();
    renderCommunityPosts();
    try {
      const communityData = await fetchWithTimeout(`${apiBase}/api/providers/${encodeURIComponent(id)}/community`, { headers: { accept: 'application/json' } });
      if (communityData.ok) {
        const payload = await communityData.json();
        communityEvents = payload.events || [];
        communityPosts = payload.posts || [];
        renderCommunityEvents();
        renderCommunityPosts();
        return;
      }
    } catch { /* fall back to the legacy public feed */ }
    try {
      const data = await fetchWithTimeout(`${apiBase}/api/community/posts?coach_id=${encodeURIComponent(id)}`, { headers: { accept: 'application/json' } });
      if (data.ok) communityPosts = (await data.json()).posts || [];
    } catch { /* keep the public profile usable when the feed is unavailable */ }
    renderCommunityEvents();
    renderCommunityPosts();
  }
  function metricTile(value, label) {
    const tile = node('div', undefined, 'metric');
    tile.append(node('strong', String(value)), node('span', label));
    return tile;
  }
  function renderAnalytics() {
    const root = $('#ownerMetrics');
    if (!root || !analyticsData) return;
    const a = analyticsData;
    root.replaceChildren();
    for (const [value, label] of [
      [a.followers, t('Followers','المتابعون')], [a.profile_views, t('Profile views','مشاهدات الملف')],
      [a.posts, t('Posts','المنشورات')], [a.post_likes, t('Likes','الإعجابات')],
      [a.post_comments, t('Comments','التعليقات')], [a.booking_requests, t('Booking requests','طلبات الحجز')],
      [a.accepted_bookings, t('Confirmed','مؤكدة')],
    ]) root.append(metricTile(value, label));
    root.hidden = false;
    if ($('analyticsUnavailable')) $('#analyticsUnavailable').hidden = true;
  }
  function renderBookingInbox() {
    const root = $('#bookingInbox');
    if (!root) return;
    root.replaceChildren();
    const bookings = ownerData?.bookings || [];
    const label = code => ({ received: t('Received','تم الاستلام'), reviewing: t('Under review','قيد المراجعة'), accepted: t('Confirmed','مؤكد'), declined: t('Declined','مرفوض'), cancelled: t('Cancelled','ملغى') })[code] || code;
    const transitions = { received: ['reviewing','accepted','declined','cancelled'], reviewing: ['accepted','declined','cancelled'], accepted: ['cancelled'] };
    if (!bookings.length) { root.append(node('p', t('No booking requests yet.','لا توجد طلبات حجز بعد.'), 'empty-copy')); return; }
    for (const booking of bookings) {
      const card = node('article', undefined, 'card');
      card.append(node('strong', booking.customer_name), node('p', [label(booking.status), booking.city, booking.session_type, booking.program_duration_months ? `${booking.program_duration_months}${t(' mo',' شهر')}` : ''].filter(Boolean).join(' · ')));
      card.append(node('small', booking.goal_summary || ''));
      if (booking.customer_phone) {
        const phone = node('a', booking.customer_phone, 'text-link');
        phone.href = 'tel:' + booking.customer_phone.replace(/[^+0-9]/g, '');
        card.append(phone);
      }
      for (const status of transitions[booking.status] || []) {
        const action = node('button', label(status));
        action.type = 'button';
        action.addEventListener('click', async () => {
          action.disabled = true;
          try {
            await api(`/api/dashboard/bookings/${encodeURIComponent(booking.id)}`, ownerToken, { method: 'PATCH', body: { status } });
            ownerData.bookings = (ownerData.bookings || []).map(item => item.id === booking.id ? { ...item, status } : item);
            renderBookingInbox();
          } catch { action.disabled = false; }
        });
        card.append(action);
      }
      root.append(card);
    }
  }
  async function api(path, token, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (token) headers.authorization = `Bearer ${token}`;
    const binary = options.body instanceof Blob || options.body instanceof ArrayBuffer || options.body instanceof Uint8Array;
    const body = options.body !== undefined && !binary ? JSON.stringify(options.body) : options.body;
    if (body !== undefined && !binary) headers['content-type'] = 'application/json';
    const response = await fetch(`${apiBase}${path}`, { ...options, body, headers });
    let data = {};
    try { data = await response.json(); } catch { /* some API responses are binary */ }
    if (!response.ok) throw Object.assign(new Error(data.error || 'request_failed'), { status: response.status });
    return data;
  }
  function renderOwnerSummary(data) {
    if (data.role !== 'provider') return;
    const teams = Array.isArray(data.teams) ? data.teams : [];
    const programs = Array.isArray(data.programs) ? data.programs : [];
    const athletes = new Set(teams.flatMap(team => (team.members || []).map(member => member.user_id).filter(Boolean)));
    const sessions = teams.flatMap(team => team.sessions || []);
    const target = $('#snapshotMetrics');
    target.replaceChildren();
    for (const [value, label] of [
      [athletes.size, t('Athletes','رياضيون')],
      [programs.length, t('Programs','برامج')],
      [teams.length, t('Teams','فرق')]
    ]) {
      const tile = node('div', undefined, 'metric');
      tile.append(node('strong', String(value)), node('span', label));
      target.append(tile);
    }
    const ownMetricRoot = $('#ownerMetrics');
    ownMetricRoot.replaceChildren();
    for (const [value, label] of [
      [athletes.size, t('Assigned athletes','رياضيون مرتبطون')],
      [programs.length, t('Saved programs','برامج محفوظة')],
      [sessions.length, t('Team sessions','جلسات الفريق')]
    ]) {
      const tile = node('div', undefined, 'metric');
      tile.append(node('strong', String(value)), node('span', label));
      ownMetricRoot.append(tile);
    }
    ownMetricRoot.hidden = false;
    renderUpcomingSessions(sessions);
  }
  async function exposeOwnerTools(p) {
    const token = tokenFromStorage();
    if (!token || ownerToken === token) return;
    try {
      const me = await api('/api/me/profile', token);
      // Double confirmation: the server marked this profile as owned by the
      // session, and the authenticated profile endpoint agrees. No query
      // parameter or client-side ID comparison can enable private controls.
      if (me.profile?.id !== p.id) return;
      ownerToken = token;
      buildOwnerControls(p);
      const data = await api('/api/dashboard', token);
      ownerData = data;
      renderOwnerSummary(ownerData);
      await loadPrivateData(token);
    } catch {
      // The public profile remains usable if the private dashboard is unavailable.
    }
  }
  async function loadPrivateData(token) {
    try {
      const [analytics, bookings] = await Promise.all([
        api('/api/dashboard/analytics', token), api('/api/dashboard/bookings', token),
      ]);
      analyticsData = analytics.analytics;
      ownerData = { ...(ownerData || {}), bookings: bookings.bookings || [] };
      renderAnalytics();
      renderBookingInbox();
      if (location.hash === '#bookings') $('#bookings')?.scrollIntoView();
    } catch {
      // Public profile details remain visible when private analytics are unavailable.
    }
  }
  function renderUpcomingSessions(sessions) {
    const now = Date.now();
    const future = sessions.filter(session => session.status === 'scheduled' && Date.parse(session.starts_at) >= now)
      .sort((a,b) => Date.parse(a.starts_at) - Date.parse(b.starts_at)).slice(0,3);
    const root = $('#upcomingSessions');
    root.replaceChildren();
    if (!future.length) {
      root.append(node('p', t('No upcoming team sessions are listed in the coach workspace.','لا توجد جلسات فريق قادمة مدرجة في مساحة المدرب.'), 'empty-copy'));
      return;
    }
    for (const session of future) {
      const item = node('div', undefined, 'upcoming-item');
      const title = node('strong', session.title || t('Training session','جلسة تدريبية'));
      const date = new Date(session.starts_at);
      const dateText = Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(language.get() === 'ar' ? 'ar' : 'en', { weekday:'short', day:'numeric', month:'short', hour:'numeric', minute:'2-digit' }).format(date) : '';
      item.append(title, node('span', [dateText,session.location].filter(Boolean).join(' · ')));
      root.append(item);
    }
  }
  async function uploadPhoto(file) {
    const output = $('#photoStatus');
    if (!file) return;
    $('#changePhoto').disabled = true;
    output.textContent = t('Uploading photo…','جارٍ تحميل الصورة…');
    try {
      const photo = await window.MZActiveProfilePhoto.prepare(file);
      const result = await api('/api/me/profile/photo', ownerToken, { method:'PUT', headers:{ 'content-type':photo.type }, body:photo });
      const awaitingReview = result.status === 'pending_review';
      output.textContent = awaitingReview
        ? t('Photo saved for review. The current API returns the profile to pending review before it can appear publicly again.','تم حفظ الصورة للمراجعة. يعيد الخادم الحالي الملف إلى حالة انتظار المراجعة قبل ظهوره للعامة مجدداً.')
        : t('Profile photo updated.','تم تحديث صورة الملف.');
      if (awaitingReview) {
        $('#verified').hidden = true;
        $('#photoVerified').hidden = true;
      }
      const image = $('#portrait');
      if (privatePhotoPreview) URL.revokeObjectURL(privatePhotoPreview);
      privatePhotoPreview = URL.createObjectURL(photo);
      image.onerror = () => { image.hidden = true; $('#avatarFallback').hidden = false; };
      image.src = privatePhotoPreview;
      image.hidden = false;
      $('#avatarFallback').hidden = true;
    } catch (err) {
      output.textContent = err.message === 'photo_too_large'
        ? t('Choose a photo up to 20 MB. Your existing photo was kept.','اختر صورة بحجم لا يتجاوز ٢٠ ميغابايت. تم الاحتفاظ بصورتك الحالية.')
        : err.message === 'invalid_photo'
          ? t('Choose a valid JPG, PNG or WebP photo. Your existing photo was kept.','اختر صورة JPG أو PNG أو WebP صالحة. تم الاحتفاظ بصورتك الحالية.')
          : err.message === 'unauthorized'
            ? t('Please sign in again through the coach portal.','يرجى تسجيل الدخول مجدداً عبر بوابة المدرب.')
            : t('The profile photo could not be saved. Your existing photo was kept.','تعذر حفظ صورة الملف. تم الاحتفاظ بصورتك الحالية.');
    } finally {
      $('#changePhoto').disabled = false;
      $('#photoInput').value = '';
    }
  }
  async function uploadCover(file) {
    const output = $('#photoStatus');
    if (!file) return;
    if (!['image/jpeg','image/png','image/webp'].includes(file.type)) {
      output.textContent = t('Choose a JPG, PNG or WebP cover. Your existing cover was kept.','اختر صورة غلاف JPG أو PNG أو WebP. تم الاحتفاظ بصورة الغلاف الحالية.');
      return;
    }
    if (file.size > 1_000_000) {
      output.textContent = t('The cover is larger than 1 MB. Choose a smaller image; your existing cover was kept.','حجم صورة الغلاف أكبر من ١ ميغابايت. اختر صورة أصغر؛ تم الاحتفاظ بصورة الغلاف الحالية.');
      return;
    }
    $('#changeCover').disabled = true;
    output.textContent = t('Uploading cover…','جارٍ تحميل صورة الغلاف…');
    try {
      const result = await api('/api/me/profile/cover', ownerToken, { method: 'PUT', headers: { 'content-type': file.type }, body: file });
      if (privateCoverPreview) URL.revokeObjectURL(privateCoverPreview);
      privateCoverPreview = URL.createObjectURL(file);
      $('#coverPhoto').src = privateCoverPreview;
      profile.has_cover = true;
      q('.cover-wrap')?.classList.remove('no-personal-cover', 'automatic-cover');
      profile.cover_updated_at = result.updated_at;
      output.textContent = result.status === 'approved'
        ? t('Cover photo published.','تم نشر صورة الغلاف.')
        : t('Cover photo saved and sent for review.','تم حفظ صورة الغلاف وإرسالها للمراجعة.');
    } catch (err) {
      output.textContent = err.message === 'photo_too_large'
        ? t('The cover is larger than 1 MB. Your existing cover was kept.','حجم صورة الغلاف أكبر من ١ ميغابايت. تم الاحتفاظ بصورة الغلاف الحالية.')
        : err.message === 'invalid_photo'
          ? t('Choose a valid JPG, PNG or WebP cover. Your existing cover was kept.','اختر صورة غلاف JPG أو PNG أو WebP صالحة. تم الاحتفاظ بصورة الغلاف الحالية.')
          : t('The cover photo could not be saved. Your existing cover was kept.','تعذر حفظ صورة الغلاف. تم الاحتفاظ بصورة الغلاف الحالية.');
    } finally {
      $('#changeCover').disabled = false;
      $('#coverInput').value = '';
    }
  }
  function renderProfileStats(p) {
    const root = $('#profileStats');
    if (!root) return;
    root.replaceChildren();
    const add = (value, label) => {
      if (value === undefined || value === null || value === '' || Number(value) === 0) return;
      const cell = node('div');
      cell.append(node('b', String(value)), node('span', label));
      root.append(cell);
    };
    add(p.follower_count, t('Followers','متابعون'));
    add(Number(p.experience_years) > 0 ? p.experience_years : null, t('Years experience','سنوات خبرة'));
    add((p.program_durations || []).length, t('Program durations','مدد البرامج'));
    root.hidden = root.children.length === 0;
  }
  function renderCoachPrograms(p) {
    const root = $('#coachPrograms');
    if (!root) return;
    root.replaceChildren();
    const add = (title, value) => {
      if (!value) return;
      const card = node('article', undefined, 'card');
      card.append(node('strong', title), node('p', String(value)));
      root.append(card);
    };
    add(t('Program lengths','مدد البرامج'), (p.program_durations || []).map(m => `${m}${t(' month',' شهر')}`).join(' · '));
    add(t('Coaching mode','أسلوب التدريب'), ({ online:t('Online','عن بُعد'), 'in-person':t('In person','حضوري'), both:t('Online & in person','عن بُعد وحضوري') })[p.coaching_mode]);
    add(t('Services offered','الخدمات المقدمة'), (p.services || []).join(' · '));
    $('#coachProgramsEmpty').hidden = root.children.length > 0;
  }
  function renderCoachBlogs() {
    const root = $('#coachBlogs');
    if (!root) return;
    root.replaceChildren();
    for (const post of coachBlogs) {
      const card = node('article', undefined, 'card');
      card.append(node('strong', post.title));
      if (post.summary) card.append(node('p', post.summary));
      const link = node('a', t('Read article ↗','اقرأ المقال ↗'), 'text-link');
      link.href = `blog.html?slug=${encodeURIComponent(String(post.slug || post.id || ''))}`;
      card.append(link);
      root.append(card);
    }
    $('#coachBlogsEmpty').hidden = root.children.length > 0;
  }
  async function loadCoachBlogs() {
    try {
      const response = await fetchWithTimeout(`${apiBase}/api/blog/posts?provider=${encodeURIComponent(id)}`, { headers:{ accept:'application/json' } });
      if (response.ok) coachBlogs = (await response.json()).posts || [];
    } catch { /* keep the profile usable when the blog feed is unavailable */ }
    renderCoachBlogs();
  }
  function paintFollow(p) {
    const button = $('#followPublic');
    if (!button) return;
    button.hidden = Boolean(p.viewer?.owner) || Boolean(p.viewer?.can_message && tokenFromStorage());
    const label = button.querySelector('span');
    if (label) label.textContent = p.is_following ? t('Following','متابَع') : t('Follow','متابعة');
    button.setAttribute('aria-pressed', p.is_following ? 'true' : 'false');
  }
  function tokenFromStorage() {
    return sessionStorage.getItem(tokenKey) || localStorage.getItem(tokenKey) || '';
  }
  function mountSocialTabs() {
    const tabs = $('#profileSocialTabs');
    if (!tabs || tabs.dataset.mounted) return;
    tabs.dataset.mounted = 'true';
    for (const button of tabs.querySelectorAll('.social-tab')) {
      button.addEventListener('click', () => {
        const key = button.dataset.socialTab;
        const layout=q('.profile-layout');if(layout)layout.dataset.activePanel=key;
        for (const tab of tabs.querySelectorAll('.social-tab')) tab.setAttribute('aria-selected', String(tab === button));
        document.querySelectorAll('[data-social-panel]').forEach(panel => { panel.hidden = key === 'overview' ? panel.dataset.socialPanel !== 'about' : panel.dataset.socialPanel !== key; });
        q('.profile-layout')?.scrollIntoView({ behavior:'smooth', block:'start' });
        q('.profile-layout')?.classList.toggle('focused-section', !['overview','about'].includes(key));
      });
    }
  }

  const contactSessions = {
    coach: 'training',
    bodybuilding_coach: 'training',
    nutritionist: 'nutrition',
    physiotherapist: 'assessment',
    sports_massage_therapist: 'massage',
  };
  let contactKind = 'coaching';
  let contactResult = '';

  function paintContactCopy() {
    const coaching = contactKind === 'coaching';
    $('#contactTitle').textContent = coaching
      ? t(`Request coaching from ${profile.display_name}`, `اطلب التدريب من ${profile.display_name}`)
      : t(`Message ${profile.display_name}`, `راسل ${profile.display_name}`);
    $('#contactMessageLabel').textContent = coaching
      ? t('What would you like to work on?', 'ما هدفك من التدريب؟')
      : t('Your message', 'رسالتك');
    $('#contactSubmit').textContent = coaching ? t('Send request', 'إرسال الطلب') : t('Send message', 'إرسال الرسالة');
    for (const option of $('#contactDuration').options) {
      const months = Number(option.value);
      option.textContent = months === 1 ? t('1 month', 'شهر واحد')
        : months === 2 ? t('2 months', 'شهران') : t('3 months', 'ثلاثة أشهر');
    }
    const statuses = {
      sending: t('Sending…', 'جارٍ الإرسال…'),
      coaching: t('Request sent. The coach can contact you using the number you provided.', 'تم إرسال الطلب. يمكن للمدرب التواصل معك عبر الرقم الذي أدخلته.'),
      message: t('Message sent privately. The coach can reply using the number you provided.', 'تم إرسال رسالتك بشكل خاص. يمكن للمدرب الرد عبر الرقم الذي أدخلته.'),
      limit: t('Too many requests. Please try again later.', 'تم تجاوز عدد الطلبات المسموح به. يرجى المحاولة لاحقاً.'),
      unavailable: t('This provider is currently unavailable.', 'مقدم الخدمة غير متاح حالياً.'),
      failed: t('We could not confirm delivery. Your details are still here.', 'تعذر تأكيد الإرسال. ما زالت بياناتك في النموذج.'),
    };
    $('#contactStatus').textContent = statuses[contactResult] || '';
  }

  function openContact(kind) {
    if (!profile || profile.viewer?.owner || !contactSessions[profile.provider_type || 'coach']) return;
    const dialog = $('#coachContact');
    const form = $('#coachContactForm');
    if ($('#contactSubmit').disabled) return;
    if ($('#contactFields').hidden) form.reset();
    contactKind = kind;
    contactResult = '';
    $('#contactFields').hidden = false;
    const type = profile.provider_type || 'coach';
    const durations = type === 'coach' ? (profile.program_durations || []).filter(months => [1, 2, 3].includes(months)) : [];
    $('#contactDuration').replaceChildren(...durations.map(months => new Option(String(months), String(months))));
    $('#contactDurationLabel').hidden = kind === 'message' || durations.length < 2;
    const needsService = ['nutritionist', 'physiotherapist', 'sports_massage_therapist'].includes(type);
    const services = needsService && profile.services?.length ? profile.services : [roleName(profile)];
    $('#contactService').replaceChildren(...services.map(service => new Option(service, service)));
    $('#contactServiceLabel').hidden = !needsService || services.length < 2;
    paintContactCopy();
    if (!dialog.open) dialog.showModal();
    form.elements.customer_name.focus();
  }

  async function submitContact(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = $('#contactSubmit');
    if (button.disabled) return;
    const fields = form.elements;
    const name = fields.customer_name.value.trim();
    const note = fields.goal_summary.value.trim();
    if (!/\p{L}/u.test(name) || !note) {
      const field = !/\p{L}/u.test(name) ? fields.customer_name : fields.goal_summary;
      field.setCustomValidity(field === fields.customer_name ? t('Enter your name.', 'أدخل اسمك.') : t('Enter a message.', 'أدخل رسالة.'));
      field.reportValidity();
      return;
    }
    const phone = fields.customer_phone;
    const mobile = phone.value.trim().replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15));
    const digits = mobile.replace(/\D/g, '');
    if (!/^\+?[\d\s()-]+$/.test(mobile) || !/^[0-9]{7,15}$/.test(digits)) {
      phone.setCustomValidity(t('Enter a valid phone number.', 'أدخل رقم هاتف صالحاً.'));
      phone.reportValidity();
      return;
    }
    const type = profile.provider_type || 'coach';
    const body = {
      provider_id: profile.id,
      customer_name: name,
      customer_phone: (mobile.startsWith('+') ? '+' : '') + digits,
      city: 'To be agreed',
      session_type: contactSessions[type],
      service_name: ['nutritionist', 'physiotherapist', 'sports_massage_therapist'].includes(type) ? fields.service_name.value : '',
      program_duration_months: Number(fields.program_duration_months.value) || null,
      goal_summary: contactKind === 'message' ? `Private message · رسالة خاصة: ${note}` : note,
      consent: fields.consent.checked,
    };
    button.disabled = true;
    contactResult = 'sending';
    paintContactCopy();
    try {
      const token = profile.viewer?.authenticated ? tokenFromStorage() : '';
      const response = await fetchWithTimeout(`${apiBase}/api/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body),
      });
      if (response.ok && (await response.json()).request_id) {
        contactResult = contactKind;
        $('#contactFields').hidden = true;
        form.reset();
        $('#contactClose').focus();
      } else {
        contactResult = response.status === 429 ? 'limit' : response.status === 404 ? 'unavailable' : 'failed';
      }
    } catch {
      contactResult = 'failed';
    } finally {
      button.disabled = false;
      paintContactCopy();
    }
  }

  ready(() => {
    $('#book').addEventListener('click', event => {
      event.preventDefault();
      openContact('coaching');
    });
    $('#connectCoach').addEventListener('click', () => openContact('message'));
    $('#contactClose').addEventListener('click', () => $('#coachContact').close());
    const contactForm = $('#coachContactForm');
    contactForm.addEventListener('submit', submitContact);
    contactForm.addEventListener('input', event => event.target.setCustomValidity?.(''));
    $('#followPublic')?.addEventListener('click', async () => {
      if (!profile) return;
      if (!profile.viewer?.authenticated || !tokenFromStorage()) {
        location.href = 'dashboard.html#loginForm';
        return;
      }
      const button = $('#followPublic');
      button.disabled = true;
      try {
        const result = await api(`/api/coaches/${encodeURIComponent(id)}/follow`, tokenFromStorage(), { method: profile.is_following ? 'DELETE' : 'POST', body: {} });
        profile.is_following = result.following;
        profile.follower_count = result.follower_count;
        paintFollow(profile);
        renderProfileStats(profile);
      } catch {
        $('#shared').textContent = t('Sign in to follow this coach.','سجّل الدخول لمتابعة هذا المدرب.');
      } finally { button.disabled = false; }
    });
    $('#share')?.addEventListener('click', async () => {
      const url = new URL('coach.html', location.href);
      url.searchParams.set('id', id);
      const status = $('#shared');
      try {
        if (navigator.share) await navigator.share({ title:document.title, url:url.href });
        else if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(url.href);
          status.textContent = t('Profile link copied.','تم نسخ رابط الملف.');
        } else status.textContent = url.href;
      } catch (err) {
        if (err.name !== 'AbortError') status.textContent = url.href;
      }
    });
    document.addEventListener('mzactive:language-change', () => {
      renderProfile();
      if (ownerData) renderOwnerSummary(ownerData);
      if (ownerData?.bookings) renderBookingInbox();
    });
    load();
  });

  async function load() {
    if (!/^[\w-]{36}$/.test(id)) { failure = 404; setUnavailable(); return; }
    try {
      const token = tokenFromStorage();
      let response = await fetchWithTimeout(endpoint, { headers:{ accept:'application/json', ...(token ? { authorization: 'Bearer '+token } : {}) }, cache:'no-store' });
      if (token && response.status === 401) response = await fetchWithTimeout(endpoint, {headers:{accept:'application/json'},cache:'no-store'});
      if (!response.ok) { failure = response.status; setUnavailable(); return; }
      const payload = await response.json();
      profile = payload.provider || null;
      if (!profile) { failure = 404; setUnavailable(); return; }
      renderProfile();
      mountSocialTabs();
      const intent = new URLSearchParams(location.search).get('contact');
      if (intent === 'coaching' || intent === 'message') openContact(intent);
      document.querySelectorAll('[data-social-panel]').forEach(panel => {panel.hidden = panel.dataset.socialPanel !== 'about';});
      whenIdle(loadCommunityPosts);
      whenIdle(loadCoachBlogs);
    } catch {
      failure = 503;
      setUnavailable();
    }
  }
})();
