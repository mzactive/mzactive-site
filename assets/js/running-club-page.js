(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  const raw = new URLSearchParams(location.search).get('id') || '';
  const id = uuid.test(raw) ? raw.toLowerCase() : '';
  const t = (en, ar) => window.MZActiveLanguage.get() === 'ar' ? ar : en;
  const el = (tag, value) => Object.assign(document.createElement(tag), { textContent: value || '' });
  let data;
  let status = 'loading';
  let copied = '';

  function format(value, meet) {
    const date = new Date(value);
    if (!value || !Number.isFinite(date.getTime())) return '';
    return new Intl.DateTimeFormat(t('en-QA', 'ar-QA'), {
      timeZone: 'Asia/Qatar', dateStyle: 'medium', ...(meet ? { timeStyle: 'short' } : {}),
    }).format(date) + (meet ? t(' · Doha time', ' · بتوقيت الدوحة') : '');
  }

  function renderList(target, items, meet) {
    $(target).replaceChildren(...items.map(item => {
      const row = el('li');
      if (uuid.test(item.id || '')) row.id = (meet ? 'runs-' : 'updates-') + item.id;
      row.append(el('h3', item.title || t(meet ? 'Club run' : 'Club announcement', meet ? 'خرجة النادي' : 'إعلان النادي')));
      const iso = meet ? item.starts_at : item.published_at;
      const date = format(iso, meet);
      if (date) row.append(Object.assign(el('time', date), { dateTime: iso }));
      if (meet) {
        const place = el('p', item.location);
        place.className = 'qcp-meeting';
        row.append(place);
      }
      row.append(el('p', meet ? item.description : item.summary));
      return row;
    }));
  }

  function applyLanguage() {
    const ar = window.MZActiveLanguage.get() === 'ar';
    document.querySelectorAll('[data-en][data-ar]').forEach(node => { node.textContent = node.dataset[ar ? 'ar' : 'en']; });
    const language = $('qcp-language');
    language.textContent = t('العربية', 'English');
    language.lang = t('ar', 'en');
    $('qcp-status').textContent = status === 'missing'
      ? t('This club page is unavailable or no longer public.', 'هذه الصفحة غير متاحة أو لم تعد عامة.')
      : status === 'error'
        ? t('Couldn’t open the club page. Refresh to try again.', 'تعذّر فتح صفحة النادي. حدّث الصفحة للمحاولة مجددًا.')
        : t('Loading club…', 'جارٍ تحميل النادي…');
    if (copied) $('qcp-link-status').textContent = copied === 'done' ? t('Club link copied.', 'نُسخ رابط النادي.') : t('Copy this link to share the club.', 'انسخ الرابط لمشاركة صفحة النادي.');
    if (!data) return;
    renderList('qcp-runs', data.events, true);
    renderList('qcp-updates', data.posts, false);
  }

  async function load() {
    if (!id) { status = 'missing'; applyLanguage(); return; }
    try {
      const response = await fetch(window.MZACTIVE_API_BASE + '/api/community/qatar-running/clubs/' + id, {
        credentials: 'omit', cache: 'no-store',
      });
      if (response.status === 404) { status = 'missing'; applyLanguage(); return; }
      if (!response.ok) throw new Error('club_unavailable');
      const result = await response.json();
      if (result.club?.id !== id || !Array.isArray(result.events) || !Array.isArray(result.posts)) throw new Error('invalid_club');
      data = result;
      const { club } = data;
      $('qcp-name').textContent = club.name;
      $('qcp-location').textContent = club.location;
      $('qcp-description').textContent = club.description;
      $('qcp-rules').textContent = club.rules || '';
      $('qcp-rules-panel').hidden = !club.rules;
      document.title = club.name + ' | MZActive';
      const cover = $('qcp-cover');
      if (club.has_cover) {
        cover.addEventListener('error', () => { cover.hidden = true; }, { once: true });
        cover.addEventListener('load', () => { cover.hidden = false; }, { once: true });
        cover.src = window.MZACTIVE_API_BASE + '/api/communities/' + id + '/cover';
      }
      $('qcp-community').href = 'community.html?community=' + id + '&club-view=events#communityDetail';
      $('qcp-no-runs').hidden = data.events.length > 0;
      $('qcp-no-updates').hidden = data.posts.length > 0;
      applyLanguage();
      $('qcp-status').hidden = true;
      $('qcp-content').hidden = false;
      const fragment = location.hash.slice(1);
      if (fragment) requestAnimationFrame(() => $(fragment)?.scrollIntoView());
    } catch {
      status = 'error'; applyLanguage();
    }
  }

  $('qcp-language').addEventListener('click', () => window.MZActiveLanguage.set(t('ar', 'en'), { manual: true }));
  document.addEventListener('mzactive:language-change', applyLanguage);
  $('qcp-share').addEventListener('click', async () => {
    const url = new URL('running-club.html?id=' + id, location.href).href;
    try { await navigator.clipboard.writeText(url); copied = 'done'; }
    catch {
      const field = $('qcp-link');
      field.value = url;
      field.hidden = false;
      field.select();
      field.focus();
      copied = 'fallback';
    }
    applyLanguage();
  });
  applyLanguage();
  load();
})();
