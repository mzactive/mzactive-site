(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const root = $('qatar-running-clubs');
  if (!root) return;
  const ar = () => window.MZActiveLanguage?.get() === 'ar';
  const t = (en, arabic) => ar() ? arabic : en;
  const text = (tag, value) => Object.assign(document.createElement(tag), { textContent: value || '' });
  const q = $('qrc-query');
  const status = $('qrc-status');
  const more = $('qrc-more');
  let query = '', nextOffset = null, state, requestNumber = 0, started = false, failed = false;
  let runResults = null, runRequest = 0, runStatus = '';

  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  function clubLink(id, view, entity, label) {
    if (!uuid.test(id || '')) return null;
    const link = text('a', label);
    const params = new URLSearchParams({ id });
    const fragment = uuid.test(entity || '') ? view + '-' + entity : view;
    link.href = 'running-club.html?' + params + (view ? '#' + fragment : '');
    return link;
  }

  function clubTime(value) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '';
    const time = new Intl.DateTimeFormat(ar() ? 'ar-QA' : 'en-QA', {
      timeZone: 'Asia/Qatar', dateStyle: 'medium', timeStyle: 'short',
    }).format(date);
    return time + t(' · Doha time', ' · بتوقيت الدوحة');
  }

  function cards(id, items, type) {
    const list = $(id);
    list.replaceChildren(...items.map(item => {
      const card = document.createElement('article');
      if (type !== 'club') card.append(text('small', item.club_name));
      card.append(text('h4', item.title || item.name || t('Club update', 'إعلان النادي')));
      if (type === 'event') {
        card.append(text('p', clubTime(item.starts_at)), text('small', item.location));
      } else if (type === 'club') {
        card.append(text('small', item.location), text('p', item.description));
      } else {
        card.append(text('p', item.summary));
      }
      const link = clubLink(item.club_id || item.id, type === 'event' ? 'runs' : type === 'update' ? 'updates' : '', item.id,
        type === 'event' ? t('View run on club page', 'اعرض الخرجة على صفحة النادي') : t('Open club page', 'افتح صفحة النادي'));
      if (link) card.append(link);
      return card;
    }));
  }

  function render() {
    if (!state) return;
    const events = runResults || state.events;
    cards('qrc-events', events || [], 'event');
    cards('qrc-clubs', state.clubs || [], 'club');
    cards('qrc-updates', state.updates || [], 'update');
    const emptyEvents = $('qrc-no-events');
    emptyEvents.hidden = !Array.isArray(events) || events.length > 0;
    emptyEvents.dataset.en = runResults ? 'No public runs match these filters.' : 'No public club runs are scheduled in the next 30 days.';
    emptyEvents.dataset.ar = runResults ? 'لا توجد خرجات عامة تطابق هذه المرشحات.' : 'لا توجد خرجات عامة للأندية خلال الثلاثين يومًا القادمة.';
    emptyEvents.textContent = t(emptyEvents.dataset.en, emptyEvents.dataset.ar);
    $('qrc-no-clubs').hidden = (state.clubs || []).length > 0;
    $('qrc-updates-section').hidden = !(state.updates || []).length;
    more.hidden = nextOffset === null;
  }

  async function load(offset = 0) {
    started = true;
    failed = false;
    const requestId = ++requestNumber;
    $('qrc-retry').hidden = true;
    more.disabled = true;
    status.textContent = t('Loading club information…', 'جارٍ تحميل معلومات الأندية…');
    try {
      const params = new URLSearchParams();
      if (query) params.set('q', query);
      if (offset) params.set('offset', String(offset));
      const response = await fetch(window.MZACTIVE_API_BASE + '/api/community/qatar-running' + (params.size ? '?' + params : ''), {
        cache: 'no-store', credentials: 'omit',
      });
      if (!response.ok) throw new Error('hub_unavailable');
      const data = await response.json();
      if (!Array.isArray(data.clubs)) throw new Error('invalid_hub');
      if (requestId !== requestNumber) return;
      const merged = offset && state ? [...state.clubs, ...data.clubs] : data.clubs;
      state = { ...state, ...data, clubs: [...new Map(merged.map(club => [club.id, club])).values()] };
      nextOffset = Number.isInteger(data.next_offset) ? data.next_offset : null;
      render();
      status.textContent = '';
    } catch {
      if (requestId !== requestNumber) return;
      failed = true;
      status.textContent = t('Couldn’t load the club information. Please try again.', 'تعذّر تحميل معلومات الأندية. يرجى المحاولة مجددًا.');
      $('qrc-retry').hidden = false;
    } finally {
      if (requestId === requestNumber) more.disabled = false;
    }
  }

  function renderRunStatus() {
    $('qrc-run-status').textContent = runStatus === 'loading'
      ? t('Searching for runs…', 'جارٍ البحث عن خرجات…')
      : runStatus === 'error' ? t('Couldn’t search runs. Please try again.', 'تعذّر البحث عن خرجات. يرجى المحاولة مجددًا.') : '';
  }

  $('qrc-run-search').addEventListener('submit', async event => {
    event.preventDefault();
    const request = ++runRequest;
    const params = new URLSearchParams({ view: 'runs' });
    const day = $('qrc-run-day').value;
    const place = $('qrc-run-place').value.trim();
    if (day) params.set('day', day);
    if (place) params.set('place', place);
    runStatus = 'loading';
    renderRunStatus();
    try {
      const response = await fetch(window.MZACTIVE_API_BASE + '/api/community/qatar-running?' + params,
        { credentials: 'omit', cache: 'no-store' });
      if (!response.ok) throw new Error('run_search_unavailable');
      const result = await response.json();
      if (!Array.isArray(result.events)) throw new Error('invalid_runs');
      if (request !== runRequest) return;
      runResults = result.events;
      runStatus = '';
      render();
    } catch {
      if (request !== runRequest) return;
      runStatus = 'error';
    }
    renderRunStatus();
  });
  $('qrc-run-search').addEventListener('reset', () => {
    runRequest++;
    runResults = null;
    runStatus = '';
    renderRunStatus();
    render();
  });

  $('qrc-search').addEventListener('submit', event => {
    event.preventDefault();
    query = q.value.trim();
    load();
  });
  $('qrc-retry').addEventListener('click', () => load());
  more.addEventListener('click', () => { if (nextOffset !== null) load(nextOffset); });
  $('qrc-organizer').addEventListener('click', () => window.MZActiveCommunity?.startQatarRunningClub());
  $('qrc-share').addEventListener('click', async () => {
    const url = new URL('community.html#qatar-running-clubs', window.location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      $('qrc-share-status').textContent = t('Invitation link copied.', 'نُسخ رابط الدعوة.');
    } catch {
      const field = $('qrc-share-link');
      field.value = url;
      field.hidden = false;
      field.focus();
      field.select();
      $('qrc-share-status').textContent = t('Copy this link to invite a club.', 'انسخ هذا الرابط لدعوة نادٍ.');
    }
  });
  document.addEventListener('mzactive:language-change', () => {
    renderRunStatus();
    if (failed) status.textContent = t('Couldn’t load the club information. Please try again.', 'تعذّر تحميل معلومات الأندية. يرجى المحاولة مجددًا.');
    render();
  });
  window.addEventListener('mzactive:qatar-running-refresh', () => { if (started) load(); });
  window.addEventListener('mzactive:community-refresh', () => { if (started && !query) load(); });

  if (location.hash === '#qatar-running-clubs' || !('IntersectionObserver' in window)) load();
  else {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); if (!started) load(); }
    }, { rootMargin: '250px' });
    observer.observe(root);
  }
})();
