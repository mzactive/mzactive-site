(() => {
  const apiBase = window.MZACTIVE_API_BASE || '';
  const profile = document.getElementById('profileCard');
  const featuredMedia = {
    '98bc08e0-8687-41c2-9652-3c1d5be1eb66': {
      portrait: 'assets/pacers/mubarak/portrait.jpg',
      race: 'assets/pacers/mubarak/race.jpg',
      whatsapp: '97430077278'
    }
  };
  const id = new URLSearchParams(location.search).get('id') || '';
  const translate = (en, ar) => document.documentElement.lang === 'ar' ? ar : en;
  const element = (tag, content, className) => {
    const node = document.createElement(tag);
    if (content) node.textContent = content;
    if (className) node.className = className;
    return node;
  };
  const authored = (tag, content, className) => {
    const node = element(tag, content, className);
    node.dir = 'auto';
    node.dataset.userContent = '';
    return node;
  };
  const panel = (en, ar, className = '') => {
    const section = element('section', '', ('pacer-panel ' + className).trim());
    section.append(element('h2', translate(en, ar)));
    return section;
  };

  function socialLinks(values) {
    const links = element('div', '', 'pacer-socials');
    for (const value of Array.isArray(values) ? values : []) {
      let url;
      try { url = new URL(value); } catch { continue; }
      if (url.protocol !== 'https:' || url.username || url.password) continue;
      const host = url.hostname.replace(/^www\./, '');
      const brand = Object.entries({
        'instagram.com': 'Instagram', 'garmin.com': 'Garmin',
        'strava.com': 'Strava', 'linkedin.com': 'LinkedIn'
      }).find(([domain]) => host === domain || host.endsWith('.' + domain));
      const link = authored('a', brand?.[1] || host);
      link.href = url.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      links.append(link);
    }
    return links;
  }

  function renderPacer(pacer) {
    const hero = element('article', '', 'pacer-hero');
    const media = Object.hasOwn(featuredMedia, pacer.id) ? featuredMedia[pacer.id] : null;
    const frame = element('div', '', 'pacer-race-frame');
    const fallback = () => element('div', (pacer.display_name || 'MZ').slice(0,2).toUpperCase(), 'pacer-photo-fallback');
    const brand = element('div', '', 'pacer-race-brand');
    const logo = element('img'); logo.src = 'assets/brand/mzactive-logo.webp'; logo.alt = 'MZActive';
    brand.append(logo, element('span', translate('PACER','مرافق')));
    frame.append(brand);
    if (pacer.has_photo || pacer.has_profile_photo || media) {
      const photo = element('img', '', 'pacer-photo');
      photo.alt = pacer.display_name;
      const useFeaturedPortrait = () => {
        photo.classList.add('pacer-photo-featured');
        photo.src = media.portrait;
      };
      photo.addEventListener('error', () => {
        if (media && !photo.classList.contains('pacer-photo-featured')) useFeaturedPortrait();
        else photo.replaceWith(fallback());
      });
      if (pacer.has_photo || pacer.has_profile_photo) {
        photo.src = apiBase + '/api/pacers/' + encodeURIComponent(pacer.id) + '/photo?v='
          + encodeURIComponent(pacer.photo_updated_at || '');
      } else useFeaturedPortrait();
      frame.prepend(photo);
    } else frame.prepend(fallback());
    hero.append(frame);

    const identity = element('div', '', 'pacer-identity');
    identity.append(element('p', translate('GLOBAL PACER NETWORK', 'الشبكة العالمية لمرافقي الجري'), 'pacer-role'));
    identity.append(authored('h1', pacer.display_name));
    identity.append(element('p', translate('Race pacing · Endurance running', 'مرافقة السباقات · جري التحمل'), 'pacer-subtitle'));
    if (pacer.verified) {
      identity.append(element('span', translate('✓ Verified Pacer', '✓ مرافق موثّق'), 'pacer-verified'));
    }
    if (pacer.city || pacer.country) {
      identity.append(authored('p', [pacer.city, pacer.country].filter(Boolean).join(' · '), 'pacer-location'));
    }
    const facts = element('dl', '', 'pacer-facts');
    const pace = Object.entries(pacer.paces || {}).map(([distance, value]) => distance + ': ' + value).join(' · ');
    for (const [value, en, ar] of [
      [pacer.experience, 'Experience', 'الخبرة'],
      [pacer.distances?.join(' · '), 'Distances', 'المسافات'],
      [pace, 'Pacing', 'الوتيرة'],
      [pacer.availability, 'Availability', 'التوفر'],
      [pacer.languages?.join(' · '), 'Languages', 'اللغات']
    ]) {
      if (!value) continue;
      const fact = element('div');
      fact.append(element('dt', translate(en, ar)), authored('dd', value));
      facts.append(fact);
    }
    if (facts.childElementCount) identity.append(facts);
    hero.append(identity);

    const content = element('div', '', 'pacer-content');
    const socials = socialLinks(pacer.social_links);
    {
      const about = panel('About the Pacer', 'نبذة عن المرافق');
      const place = [pacer.city, pacer.country].filter(Boolean).join('، ');
      const intro = place ? translate('Running pacer based in ' + place + '.', 'مرافق جري في ' + place + '.') : translate('Running pacer on MZActive.', 'مرافق جري على منصة إم زد أكتيف.');
      about.append(authored('p', pacer.bio || intro));
      if (socials.childElementCount) about.append(socials);
      content.append(about);
    }
    const achievements = (pacer.achievements || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (achievements.length) {
      const highlights = panel('Key Achievements', 'أبرز الإنجازات');
      const list = element('ul');
      for (const achievement of achievements) list.append(authored('li', achievement));
      highlights.append(list);
      content.append(highlights);
    }

    const booking = element('div', '', 'pacer-booking');
    const book = element('a', translate('Book Your Pacer', 'احجز مرافقك'));
    book.href = 'pacer.html?provider=' + encodeURIComponent(pacer.id) + '#request';
    const share = element('button', translate('Share Profile', 'مشاركة الملف'));
    share.id = 'shareBtn';
    share.type = 'button';
    const feedback = element('small');
    feedback.setAttribute('role', 'status');
    share.addEventListener('click', async () => {
      try {
        if (navigator.share) await navigator.share({ title: pacer.display_name, url: location.href });
        else {
          await navigator.clipboard.writeText(location.href);
          feedback.textContent = translate('Link copied.', 'تم نسخ الرابط.');
        }
      } catch (error) {
        if (error.name !== 'AbortError') {
          feedback.textContent = translate('Could not share this profile.', 'تعذرت مشاركة الملف.');
        }
      }
    });
    booking.append(book);
    if (media?.whatsapp) {
      const contact = element('a', translate('Contact on WhatsApp', 'تواصل عبر واتساب'), 'pacer-whatsapp');
      contact.href = 'https://wa.me/' + media.whatsapp;
      contact.target = '_blank';
      contact.rel = 'noopener noreferrer';
      booking.append(contact);
    }
    booking.append(share);
    const note = element('small', translate('Subject to availability and confirmation.', 'يخضع الطلب للتوفر والتأكيد.'), 'pacer-booking-note');
    identity.append(booking, note, feedback);
    profile.replaceChildren(hero);
    const distances = panel('Find your distance', 'اختر مسافة سباقك', 'pacer-distance-panel');
    const distanceGrid = element('div', '', 'pacer-distance-grid');
    for (const [label, km, ar] of [['5K','5 km','٥ كم'],['10K','10 km','١٠ كم'],['HALF','21.1 km','٢١٫١ كم'],['MARATHON','42.2 km','٤٢٫٢ كم']]) {
      const tile = element('div', '', 'pacer-distance-tile');
      tile.append(element('strong', translate(label, label === 'HALF' ? 'نصف ماراثون' : label === 'MARATHON' ? 'ماراثون' : label)), element('span', translate(km, ar)));
      distanceGrid.append(tile);
    }
    distances.append(distanceGrid, element('p', translate('Race distance and target pace are subject to your pacer’s availability and confirmation.', 'تخضع مسافة السباق والوتيرة المستهدفة لتوفر المرافق وتأكيده.'), 'pacer-distance-note'));
    profile.append(distances);
    const promise = panel('Every second counts.', 'كل ثانية تصنع الفارق.', 'pacer-promise');
    promise.append(element('p', translate('Your race. Your rhythm. Your next finish line.', 'سباقك. وتيرتك. خط النهاية القادم.')));
    const nextBook = element('a', translate('Book Your Pacer', 'احجز مرافقك'), 'pacer-primary-link');
    nextBook.href = book.href;
    promise.append(nextBook);
    profile.append(promise, content);
    if (Array.isArray(pacer.galleryPhotos) && pacer.galleryPhotos.length) {
      const gallery = panel('Race Gallery', 'صور السباقات', 'pacer-gallery-panel');
      const grid = element('div', '', 'pacer-gallery-grid');
      grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px';
      for (const row of pacer.galleryPhotos) {
        if (!Number.isInteger(Number(row.slot)) || Number(row.slot)<1 || Number(row.slot)>6) continue;
        const imageUrl=apiBase+'/api/pacers/'+encodeURIComponent(pacer.id)+'/gallery/'+Number(row.slot)+'?v='+encodeURIComponent(row.updated_at||'');
        const link=element('a');link.href=imageUrl;link.target='_blank';link.rel='noopener noreferrer';
        const image=element('img');image.src=imageUrl;image.loading='lazy';image.alt=translate('Race photo '+row.slot,'صورة السباق '+row.slot);image.style.cssText='width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px';
        image.addEventListener('error',()=>{link.remove();if(!grid.childElementCount)gallery.remove();},{once:true});
        link.append(image);grid.append(link);
      }
      if(grid.childElementCount){gallery.append(grid);profile.append(gallery);}
    } else if (media) {
      const gallery = panel('Race Gallery', 'صور السباقات', 'pacer-race-photo');
      const racePhoto = element('img');
      racePhoto.alt = translate(pacer.display_name + ' running during a race', pacer.display_name + ' أثناء السباق');
      racePhoto.width = 908;
      racePhoto.height = 1600;
      racePhoto.loading = 'lazy';
      racePhoto.addEventListener('error', () => gallery.remove(), { once: true });
      racePhoto.src = media.race;
      const fullPhoto = element('a');
      fullPhoto.href = media.race;
      fullPhoto.target = '_blank';
      fullPhoto.rel = 'noopener noreferrer';
      fullPhoto.setAttribute('aria-label', translate('Open full race photo', 'عرض صورة السباق بالحجم الكامل'));
      fullPhoto.append(racePhoto);
      gallery.append(fullPhoto);
      content.append(gallery);
    }
  }

  let pacer;
  let message;
  function render() {
    if (pacer) renderPacer(pacer);
    else if (message) profile.replaceChildren(element('p', translate(...message)));
  }
  document.addEventListener('mzactive:language-change', render);

  (async () => {
    try {
      if (id) {
        const response = await fetch(apiBase + '/api/pacers/' + encodeURIComponent(id));
        if (response.ok) {
          pacer = (await response.json()).pacer;
          if(pacer){try{const galleryResponse=await fetch(apiBase+'/api/pacers/'+encodeURIComponent(id)+'/gallery');if(galleryResponse.ok)pacer.galleryPhotos=(await galleryResponse.json()).photos||[];}catch{}}
        }
        else if (response.status !== 404) throw new Error('Pacer profile fetch failed');
      }
      message = ['Pacer profile unavailable.', 'ملف مرافق الجري غير متاح.'];
    } catch {
      message = ['Could not load this profile.', 'تعذر تحميل الملف.'];
    } finally {
      profile.setAttribute('aria-busy', 'false');
      render();
    }
  })();
})();
