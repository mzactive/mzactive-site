(() => {
  const $ = id => document.getElementById(id);
  const base = window.MZACTIVE_API_BASE;
  const key = 'mzactive-provider-session';
  const language = window.MZActiveLanguage;
  const t = (en, ar) => language.get() === 'ar' ? ar : en;
  const sports = ['running', 'walking', 'cycling', 'swimming', 'strength', 'boxing', 'kickboxing', 'padel', 'football', 'other'];
  let token = '';
  let posts = [];
  let sportsPhotoUrl = '';
  let currentUserId = '';
  let communityState = { id: '', name: '', member: false, can_manage: false };

  function node(tag, text, className) {
    const item = document.createElement(tag);
    if (text !== undefined && text !== null) item.textContent = text;
    if (className) item.className = className;
    return item;
  }

  function updateStaticLabels() {
    document.querySelectorAll('[data-en][data-ar]').forEach(el => {
      if (el.closest('[data-user-content]')) return;
      el.textContent = el.dataset[language.get()];
    });
  }

  function notice(message) {
    const target = $('feedNotice');
    if (target) target.textContent = message;
  }

  function sportsNotice(message) {
    const target = $('sportsNotice');
    if (target) target.textContent = message;
  }

  function formatDate(value) {
    if (!value) return '';
    try { return new Intl.DateTimeFormat(language.get() === 'ar' ? 'ar-QA' : 'en-QA', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)); }
    catch { return String(value); }
  }

  async function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (token) headers.authorization = `Bearer ${token}`;
    const binary = options.body instanceof Blob || options.body instanceof File;
    if (options.body !== undefined && !binary) headers['content-type'] = 'application/json';
    const response = await fetch(`${base}/api${path}`, {
      ...options, headers,
      body: options.body === undefined || binary ? options.body : JSON.stringify(options.body),
      cache: 'no-store',
    });
    let data = {};
    try { data = await response.json(); } catch { /* binary responses are not expected here */ }
    if (!response.ok) throw Object.assign(new Error(data.error || 'request_failed'), { status: response.status });
    return data;
  }

  function currentToken() {
    return localStorage.getItem(key) || sessionStorage.getItem(key) || '';
  }

  async function loadViewer() {
    if (!token) { currentUserId = ''; return; }
    try {
      const data = await api('/me/community');
      currentUserId = data.user_id || '';
    } catch { currentUserId = ''; }
  }

  function kindLabel(kind) {
    return ({ post: t('Update', 'تحديث'), event: t('Event', 'فعالية'), group_session: t('Group session', 'جلسة جماعية'), challenge: t('Challenge', 'تحدٍ') })[kind] || kind;
  }

  function actionButton(label, fn, disabled = false, className = '') {
    const button = node('button', label, className);
    button.type = 'button';
    button.disabled = disabled;
    button.addEventListener('click', fn);
    return button;
  }

  function scopedPostPath(post, suffix = '') {
    const id = encodeURIComponent(post.id);
    if (communityState.id && post.community_id === communityState.id) {
      return `/communities/${encodeURIComponent(communityState.id)}/posts/${id}${suffix}`;
    }
    return `/community/posts/${id}${suffix}`;
  }

  async function toggleLike(post) {
    try {
      // Likes are keyed by post id; the server still checks private-community access.
      const result = await api(`/community/posts/${encodeURIComponent(post.id)}/like`, { method: post.liked ? 'DELETE' : 'POST', body: post.liked ? undefined : {} });
      post.liked = result.liked;
      post.likes = result.likes;
      await loadFeed();
    } catch (error) { notice(error.message); }
  }

  async function sendComment(post, input) {
    const body = input.value.trim();
    if (!body) return;
    try {
      // Comments are keyed by post id; the server still checks private-community access.
      await api(`/community/posts/${encodeURIComponent(post.id)}/comments`, { method: 'POST', body: { body } });
      input.value = '';
      post.comments += 1;
      await loadFeed();
    } catch (error) { notice(error.message); }
  }

  async function deleteComment(post, comment, root) {
    if (!post.community_id) return;
    try {
      await api(scopedPostPath(post, `/comments/${encodeURIComponent(comment.id)}`), { method: 'DELETE' });
      const item = [...root.querySelectorAll('[data-comment-id]')].find(row => row.dataset.commentId === comment.id);
      if (item) item.remove();
      post.comments = Math.max(0, post.comments - 1);
    } catch (error) { notice(error.message); }
  }

  async function setRsvp(post, response) {
    try {
      const path = communityState.id && post.community_id === communityState.id
        ? scopedPostPath(post, '/rsvp')
        : `/community/posts/${encodeURIComponent(post.id)}/rsvp`;
      if (post.rsvp === response) {
        await api(path, { method: 'DELETE' });
        post.rsvp = '';
      } else {
        const result = await api(path, { method: 'POST', body: { response } });
        post.rsvp = result.rsvp;
      }
      await loadFeed();
    } catch (error) { notice(error.message); }
  }

  async function toggleComments(card, post) {
    const existing = card.querySelector('.feed-comments');
    if (existing) { existing.remove(); return; }
    const root = node('div', undefined, 'feed-comments');
    root.dataset.userContent = '';
    root.append(node('p', t('Loading comments…', 'جارٍ تحميل التعليقات…'), 'note'));
    card.append(root);
    try {
      const data = await api(`/community/posts/${encodeURIComponent(post.id)}/comments`);
      root.replaceChildren();
      for (const comment of data.comments || []) {
        const row = node('div', `${comment.author_name || ''}\n${comment.body}\n${formatDate(comment.created_at)}`, 'comment');
        row.dataset.commentId = comment.id;
        if (token && comment.user_id && comment.user_id === currentUserId && post.community_id) {
          row.append(actionButton(t('Delete', 'حذف'), () => deleteComment(post, comment, root), false, 'danger'));
        }
        root.append(row);
      }
      if (!(data.comments || []).length) root.append(node('p', t('No comments yet.', 'لا توجد تعليقات بعد.'), 'note'));
      if (token) {
        const form = node('form', undefined, 'feed-comment'), input = node('input');
        input.type = 'text'; input.maxLength = 1000;
        input.placeholder = t('Write a comment', 'اكتب تعليقاً');
        input.setAttribute('aria-label', t('Write a comment', 'اكتب تعليقاً'));
        form.append(input, node('button', t('Send', 'إرسال')));
        form.addEventListener('submit', async event => { event.preventDefault(); await sendComment(post, input); });
        root.append(form);
      }
    } catch (error) { root.replaceChildren(node('p', error.message, 'note')); }
  }

  async function editPost(post) {
    if (!token) return;
    const body = window.prompt(t('Edit your post', 'عدّل منشورك'), post.body || '');
    if (body === null) return;
    const content = body.trim();
    if (!content) { notice(t('Write a post first.', 'اكتب المنشور أولاً.')); return; }
    try {
      const payload = { body: content, sport: post.sport || '', language: post.language || language.get() };
      if (communityState.id && post.community_id === communityState.id) {
        payload.title = post.title || '';
        await api(scopedPostPath(post), { method: 'PATCH', body: payload });
      } else {
        await api(`/community/posts/${encodeURIComponent(post.id)}`, { method: 'PATCH', body: payload });
      }
      await loadFeed();
    } catch (error) { notice(error.message); }
  }

  async function deletePost(post) {
    if (!token) return;
    if (!window.confirm(t('Delete this post?', 'حذف هذا المنشور؟'))) return;
    try {
      await api(scopedPostPath(post), { method: 'DELETE' });
      await loadFeed();
    } catch (error) { notice(error.message); }
  }

  function reportPost(post) {
    if (!token) return;
    if (!post.community_id) {
      notice(t('Open the community to report this post.', 'افتح المجتمع للإبلاغ عن هذا المنشور.'));
      return;
    }
    if (window.MZActiveCommunity?.reportEntity) window.MZActiveCommunity.reportEntity('post', post.id, post.community_id);
    else notice(t('Reporting is unavailable right now.', 'الإبلاغ غير متاح الآن.'));
  }

  function activityStats(distance, minutes, sport) {
    const d = Number(distance), m = Number(minutes);
    if (!Number.isFinite(d) || !Number.isFinite(m) || d < .01 || d > 1000 || m < .1 || m > 1440) return null;
    const sec = Math.round(m * 60 / d);
    const pace = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') + ' /km';
    return { distance: d.toFixed(2), duration: m.toFixed(1), rate: sport === 'cycling' ? (d * 60 / m).toFixed(1) + ' km/h' : pace };
  }
  function updateActivityEstimate() {
    const s = activityStats($('activityDistance').value, $('activityDuration').value, $('postSport').value);
    $('activityEstimate').textContent = s ? s.distance + ' km · ' + s.duration + ' min · ' + s.rate : '';
  }
  function renderPost(post) {
    const card = node('article', undefined, 'card feed-card');
    card.dataset.userContent = '';
    card.id = 'post-' + post.id;
    const head = node('div', undefined, 'team-head');
    const name = post.author_name || t('MZActive member','عضو MZActive');
    const avatar = node('span', name.trim().slice(0,1).toUpperCase() || 'M', 'feed-avatar'); avatar.setAttribute('aria-hidden','true');
    const identity = node('div',undefined,'feed-identity');
    identity.append(node('strong', name), node('small', [kindLabel(post.kind), formatDate(post.published_at || post.created_at)].filter(Boolean).join(' · ')));
    head.append(avatar,identity);
    card.append(head);
    if (post.title && post.title !== post.body) card.append(node('strong', post.title));
    const body = String(post.body || '');
    const activity = /^\[MZA activity\] ([\d.]+) km \| ([\d.]+) min \| (\d{4}-\d{2}-\d{2})\n([\s\S]*)$/.exec(body);
    const stats = activity && activityStats(activity[1], activity[2], post.sport);
    if (stats) {
      card.append(node('strong', t('Workout', 'تمرين') + ' · ' + activity[3], 'activity-date'));
      const grid = node('div', undefined, 'activity-stat-grid');
      for (const [label, value] of [[t('Distance','المسافة'), stats.distance + ' km'], [t('Time','المدة'), stats.duration + ' min'], [post.sport === 'cycling' ? t('Speed','السرعة') : t('Pace','الوتيرة'), stats.rate]]) {
        const cell = node('div'); cell.append(node('small', label), node('strong', value)); grid.append(cell);
      }
      card.append(grid, node('p', activity[4]));
    } else card.append(node('p', body));
    if (post.photos?.length) {
      const photos = node('div', undefined, 'feed-photos');
      for (const slot of post.photos) {
        const image = node('img');
        image.loading = 'lazy';
        image.alt = t(`Community photo ${slot}`, `صورة المجتمع ${slot}`);
        image.src = `${base}/api/community/posts/${encodeURIComponent(post.id)}/photos/${slot}`;
        photos.append(image);
      }
      card.append(photos);
    }
    const meta = [post.sport, post.location || post.online_details, post.starts_at ? formatDate(post.starts_at) : ''].filter(Boolean).join(' · ');
    if (meta) card.append(node('small', meta));
    if (post.cancelled_at) card.append(node('small', t('Cancelled', 'ملغى')));
    if (post.kind === 'event' || post.kind === 'group_session') card.append(node('small', `${t('Going', 'مشارك')}: ${post.going || 0} · ${t('Interested', 'مهتم')}: ${post.interested || 0}`));
    const actions = node('div', undefined, 'feed-actions');
    actions.append(actionButton(`${post.liked ? '♥' : '♡'} ${t('Kudos', 'تشجيع')} ${post.likes || 0}`, () => toggleLike(post), !token));
    actions.append(actionButton(`${t('Comments', 'التعليقات')} (${post.comments || 0})`, () => toggleComments(card, post)));
    actions.append(actionButton(t('Share', 'مشاركة'), async () => {
      const url = new URL('community.html', location.href);
      url.hash = `post-${encodeURIComponent(post.id)}`;
      try {
        if (navigator.share) await navigator.share({ title: document.title, url: url.href });
        else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url.href); notice(t('Post link copied.', 'تم نسخ رابط المنشور.')); }
        else notice(url.href);
      } catch (error) { if (error.name !== 'AbortError') notice(url.href); }
    }));
    if (post.kind === 'event' || post.kind === 'group_session') {
      actions.append(actionButton(t('Going', 'مشارك'), () => setRsvp(post, 'going'), !token || Boolean(post.cancelled_at)));
      actions.append(actionButton(t('Interested', 'مهتم'), () => setRsvp(post, 'interested'), !token || Boolean(post.cancelled_at)));
    }
    const own = Boolean(token && post.author_user_id && post.author_user_id === currentUserId);
    if (post.community_id && (own || communityState.can_manage)) {
      actions.append(actionButton(t('Edit', 'تعديل'), () => editPost(post), false));
      actions.append(actionButton(t('Delete', 'حذف'), () => deletePost(post), false, 'danger'));
    }
    if (token && post.community_id) actions.append(actionButton(t('Report', 'ابلغ'), () => reportPost(post), false, 'danger'));
    card.append(actions);
    return card;
  }

  function filterScopedPosts(items) {
    const kind = $('feedKind')?.value || '';
    const sport = $('feedSport')?.value || '';
    return (items || []).filter(post => (!kind || post.kind === kind) && (!sport || post.sport === sport));
  }

  const feedBatchSize = 15;
  let visiblePostCount = 0;
  let canPageFeed = false;
  let feedRequest = 0;

  function revealNextFeedBatch() {
    const root = $('feedList');
    const more = $('communityFeedMore');
    const button = $('communityFeedMoreButton');
    const status = $('communityFeedProgress');
    if (!canPageFeed || more.hidden || root.hidden || visiblePostCount >= posts.length) return;
    const cards = posts.slice(visiblePostCount, visiblePostCount + feedBatchSize).map(renderPost);
    root.append(...cards);
    visiblePostCount += cards.length;
    status.hidden = false;
    status.textContent = t(`Showing ${visiblePostCount} of ${posts.length} posts.`, `يُعرض ${visiblePostCount} من أصل ${posts.length} منشوراً.`);
    if (visiblePostCount >= posts.length) {
      if (document.activeElement === button && cards[0]) {
        cards[0].tabIndex = -1;
        cards[0].focus();
      }
      more.hidden = true;
    }
  }

  async function loadFeed() {
    const requestId = ++feedRequest;
    const following = !communityState.id && document.querySelector('[data-feed-tab="following"]')?.getAttribute('aria-selected') === 'true';
    const root = $('feedList');
    root.replaceChildren();
    visiblePostCount = 0;
    canPageFeed = false;
    $('communityFeedMore').hidden = true;
    $('communityFeedProgress').hidden = true;
    $('communityFeedProgress').textContent = '';
    $('feedEmpty').hidden = true;
    if (following && !token) {
      $('feedEmpty').textContent = t('Sign in to see posts from coaches you follow.', 'سجّل الدخول لمشاهدة منشورات المدربين الذين تتابعهم.');
      $('feedEmpty').hidden = false;
      return;
    }
    const params = new URLSearchParams();
    if (following) params.set('scope', 'following');
    if ($('feedKind').value) params.set('kind', $('feedKind').value);
    if ($('feedSport').value) params.set('sport', $('feedSport').value);
    try {
      let data;
      let nextPosts;
      const scoped = Boolean(communityState.id);
      if (scoped) {
        params.set('limit', '60');
        data = await api(`/communities/${encodeURIComponent(communityState.id)}/posts?${params}`);
        nextPosts = filterScopedPosts(data.posts || []);
      } else {
        const query = params.toString();
        data = await api(`/community/posts${query ? '?' + query : ''}`);
        nextPosts = data.posts || [];
      }
      if (requestId !== feedRequest) return;
      posts = nextPosts;
      const currentTab = document.querySelector('[data-feed-tab][aria-selected="true"]')?.dataset.feedTab;
      canPageFeed = !scoped && ['feed', 'following'].includes(currentTab);
      visiblePostCount = canPageFeed ? Math.min(feedBatchSize, posts.length) : posts.length;
      root.replaceChildren(...posts.slice(0, visiblePostCount).map(renderPost));
      $('communityFeedMore').hidden = visiblePostCount >= posts.length;
      $('feedEmpty').textContent = following ? t('No posts from followed coaches yet.', 'لا توجد منشورات من المدربين الذين تتابعهم بعد.') : t('No published community posts yet.', 'لا توجد منشورات مجتمعية منشورة بعد.');
      $('feedEmpty').hidden = posts.length > 0 || document.querySelector('[data-feed-tab="blogs"]')?.getAttribute('aria-selected') === 'true';
    } catch (error) { if (requestId === feedRequest) { notice(error.message); $('feedEmpty').textContent = t('Unable to load feed. Try again.', 'تعذّر تحميل الموجز. حاول مجدداً.'); $('feedEmpty').hidden = false; } }
  }

  function syncComposerFields() {
    const kind = $('postKind').value, timed = ['event', 'group_session'].includes(kind);
    $('postStartsWrap').hidden = !timed;
    $('postEventFields').hidden = !timed;
    $('postStartsAt').required = timed;
    $('activityMetrics').hidden = kind !== 'post';
    if (kind !== 'post') $('activityMetrics').open = false;
  }

  function syncComposerAccess() {
    const form = $('postForm'), prompt = $('signInPrompt'), access = $('postAccessNotice'), label = $('composerCommunityLabel');
    if (!form || !prompt) return;
    if (communityState.id) {
      const allowed = Boolean(communityState.member || communityState.can_manage);
      form.dataset.canCompose = String(Boolean(token && allowed));
      if (!token || !allowed) form.hidden = true;
      if (access) {
        access.hidden = !token || allowed;
        access.textContent = t('Join this community to post, comment and join events.', 'انضم إلى هذا المجتمع للنشر والتعليق وحضور الفعاليات.');
      }
      prompt.hidden = Boolean(token);
      if (label) label.textContent = `${t('Posting to', 'النشر في')}: ${communityState.name || t('this community', 'هذا المجتمع')}`;
    } else {
      form.dataset.canCompose = String(Boolean(token));
      if (!token) form.hidden = true;
      if (access) access.hidden = true;
      prompt.hidden = Boolean(token);
      if (label) label.textContent = '';
    }
  }

  async function createPost(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (form.dataset.canCompose !== 'true') return;
    const body = $('postBody').value.trim();
    if (!body) return;
    const kind = $('postKind').value, timed = ['event', 'group_session'].includes(kind);
    const payload = { kind, body, sport: $('postSport').value, language: language.get() };
    const distance = $('activityDistance').value, duration = $('activityDuration').value, date = $('activityDate').value;
    if (kind === 'post' && $('activityMetrics').open && (distance || duration || date)) {
      const stats = activityStats(distance, duration, payload.sport);
      if (!stats || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !payload.sport) {
        notice(t('Choose a sport, valid distance, duration and activity date.', 'اختر الرياضة والمسافة والمدة والتاريخ الصحيح.')); return;
      }
      payload.body = '[MZA activity] ' + stats.distance + ' km | ' + stats.duration + ' min | ' + date + '\n' + body;
    }
    if (timed) {
      if (!$('postStartsAt').value) { notice(t('Choose a valid start time.', 'اختر وقت بداية صحيحاً.')); return; }
      payload.starts_at = new Date($('postStartsAt').value).toISOString();
      payload.starts_at_local = $('postStartsAt').value;
      payload.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Qatar';
      payload.location = $('postLocation').value;
      if ($('postCapacity').value) payload.capacity = Number($('postCapacity').value);
    }
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const path = communityState.id
        ? `/communities/${encodeURIComponent(communityState.id)}/posts`
        : '/community/posts';
      const result = await api(path, { method: 'POST', body: payload });
      const files = [...($('postPhotos').files || [])].slice(0, 3);
      for (const [index, file] of files.entries()) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1000000) continue;
        await api(`/community/posts/${encodeURIComponent(result.id)}/photos/${index + 1}`, { method: 'PUT', headers: { 'content-type': file.type }, body: file });
      }
      form.reset();
      form.hidden = true;
      $('activityMetrics').open = false;
      updateActivityEstimate();
      syncComposerFields();
      notice(result.status === 'published'
        ? t('Published. Your post is now visible in the community.', 'تم النشر. أصبح منشورك ظاهراً في المجتمع.')
        : t('Submitted. MZ Active will review it before it appears publicly.', 'تم الإرسال. ستراجعه MZ Active قبل ظهوره للعامة.'));
      window.MZActiveCommunity?.refresh();
      await loadFeed();
    } catch (error) { notice(error.message); }
    finally { submit.disabled = false; }
  }

  function clearSportsPhoto() {
    if (sportsPhotoUrl) URL.revokeObjectURL(sportsPhotoUrl);
    sportsPhotoUrl = '';
    const preview = $('sportsPhotoPreview');
    preview.removeAttribute('src');
    preview.hidden = true;
    $('sportsPhotoEmpty').hidden = false;
    $('sportsPhotoRemove').hidden = true;
  }

  async function loadSportsPhoto() {
    if (!token) return;
    try {
      const response = await fetch(`${base}/api/me/sports-profile/photo`, {
        headers: { authorization: `Bearer ${token}` }, cache: 'no-store',
      });
      if (response.status === 404) { clearSportsPhoto(); return; }
      if (!response.ok) throw new Error('photo_unavailable');
      const blob = await response.blob();
      clearSportsPhoto();
      sportsPhotoUrl = URL.createObjectURL(blob);
      const preview = $('sportsPhotoPreview');
      preview.src = sportsPhotoUrl;
      preview.alt = t('Your private profile photo', 'صورتك الخاصة');
      preview.hidden = false;
      $('sportsPhotoEmpty').hidden = true;
      $('sportsPhotoRemove').hidden = false;
    } catch { /* the form stays usable without a preview */ }
  }

  async function uploadSportsPhoto() {
    const input = $('sportsPhoto');
    const file = input.files && input.files[0];
    if (!file) {
      sportsNotice(t('Choose a photo first.', 'اختر صورة أولاً.'));
      return;
    }
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type) || file.size > 1000000) {
      sportsNotice(t('Choose a JPEG, PNG or WebP photo under 1 MB.', 'اختر صورة JPEG أو PNG أو WebP بحجم أقل من 1 ميجابايت.'));
      return;
    }
    const button = $('sportsPhotoUpload');
    button.disabled = true;
    try {
      await api('/me/sports-profile/photo', { method: 'PUT', headers: { 'content-type': file.type }, body: file });
      input.value = '';
      await loadSportsPhoto();
      sportsNotice(t('Private photo saved to your account.', 'تم حفظ الصورة الخاصة في حسابك.'));
    } catch (error) { sportsNotice(error.message); }
    finally { button.disabled = false; }
  }

  async function removeSportsPhoto() {
    if (!confirm(t('Remove your private profile photo?', 'إزالة صورتك الخاصة؟'))) return;
    const button = $('sportsPhotoRemove');
    button.disabled = true;
    try {
      await api('/me/sports-profile/photo', { method: 'DELETE' });
      $('sportsPhoto').value = '';
      clearSportsPhoto();
      sportsNotice(t('Private photo removed.', 'تمت إزالة الصورة الخاصة.'));
    } catch (error) { sportsNotice(error.message); }
    finally { button.disabled = false; }
  }

  async function loadSportsProfile() {
    if (!token) return;
    try {
      const data = await api('/me/sports-profile');
      const p = data.profile || {};
      $('sportsName').value = p.display_name || '';
      $('sportsCity').value = p.city || '';
      $('sportsList').value = (p.sports || []).join(', ');
      $('sportsLevel').value = p.experience_level || '';
      $('sportsGoals').value = p.goals || '';
      $('sportsLanguage').value = p.preferred_language || '';
      $('sportsAvailability').value = p.availability_notes || '';
      $('sportsAge').value = p.age_range || '';
      $('sportsGender').value = p.gender || '';
      $('sportsGarmin').value = p.garmin_public_url || '';
      $('sportsShare').checked = p.share_with_coaches === true;
    } catch { /* the form stays usable */ }
  }

  async function saveSportsProfile(event) {
    event.preventDefault();
    const garmin = $('sportsGarmin').value.trim();
    if (garmin && !/^https:\/\//i.test(garmin)) {
      sportsNotice(t('Use a public HTTPS Garmin URL, or leave it empty.', 'استخدم رابط Garmin عاماً بصيغة HTTPS أو اتركه فارغاً.'));
      return;
    }
    const submit = event.currentTarget.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      await api('/me/sports-profile', {
        method: 'PUT',
        body: {
          display_name: $('sportsName').value, city: $('sportsCity').value,
          sports: $('sportsList').value.split(',').map(item => item.trim()),
          experience_level: $('sportsLevel').value, goals: $('sportsGoals').value,
          preferred_language: $('sportsLanguage').value, availability_notes: $('sportsAvailability').value,
          age_range: $('sportsAge').value, gender: $('sportsGender').value, garmin_public_url: garmin,
          share_with_coaches: $('sportsShare').checked,
        },
      });
      sportsNotice(t('Sports profile saved privately. Coaches only see details you choose to share.', 'تم حفظ الملف الرياضي بشكل خاص. لا يرى المدربون التفاصيل إلا إذا اخترت مشاركتها.'));
    } catch (error) { sportsNotice(error.message); }
    finally { submit.disabled = false; }
  }

  function applySession() {
    token = currentToken();
    $('signInPrompt').hidden = Boolean(token);
    $('sportsForm').hidden = !token;
    if (token) { loadSportsProfile(); loadSportsPhoto(); }
    else clearSportsPhoto();
    syncComposerAccess();
    loadViewer().finally(loadFeed);
  }

  window.addEventListener('mzactive:community-change', event => {
    const detail = event.detail || {};
    communityState = {
      id: detail.id || '', name: detail.name || '',
      member: Boolean(detail.member), can_manage: Boolean(detail.can_manage),
    };
    if (detail.user_id) currentUserId = detail.user_id;
    $('postForm').hidden = true;
    syncComposerAccess();
    loadFeed();
  });
  window.addEventListener('mzactive:community-refresh', () => loadFeed());
  $('postKind').addEventListener('change', syncComposerFields);
  for (const id of ['activityDistance', 'activityDuration', 'postSport']) $(id).addEventListener('input', updateActivityEstimate);
  $('postForm').addEventListener('submit', createPost);
  $('sportsForm').addEventListener('submit', saveSportsProfile);
  $('sportsPhotoUpload').addEventListener('click', uploadSportsPhoto);
  $('sportsPhotoRemove').addEventListener('click', removeSportsPhoto);
  $('communityFeedMoreButton').addEventListener('click', revealNextFeedBatch);
  $('feedKind').addEventListener('change', loadFeed);
  $('feedSport').addEventListener('change', loadFeed);
  document.addEventListener('mzactive:language-change', () => { updateStaticLabels(); loadFeed(); });
  window.addEventListener('storage', event => { if (event.key === key) applySession(); });
  updateStaticLabels();
  syncComposerFields();
  applySession();
})();
