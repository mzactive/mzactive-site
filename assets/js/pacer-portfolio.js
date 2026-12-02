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


  function openPacerBooking(pacer) {
    const old = document.getElementById('pacerQuickBooking');
    if (old) { if (!old.open) old.showModal(); return; }
    const dialog = element('dialog'); dialog.id = 'pacerQuickBooking';
    dialog.style.cssText='box-sizing:border-box;width:min(460px,calc(100% - 32px));max-height:88dvh;overflow:auto;border:1px solid #537671;border-radius:20px;padding:20px;background:#103538;color:#f0f5f3;box-shadow:0 16px 60px #0005;';
    dialog.dir=document.documentElement.dir||'ltr';
    const title=element('h2',translate('Book your pacer','احجز مرافقك'));title.id='pacerQuickBookingTitle';
    dialog.setAttribute('aria-labelledby',title.id);title.style.cssText='font-size:22px;margin:0 0 8px;color:inherit;';
    const form=element('form');form.style.cssText='display:grid;gap:12px;';
    function field(en,ar,type,auto) {
      const label=element('label',translate(en,ar));label.style.cssText='display:grid;gap:5px;font-size:14px;font-weight:600;';
      const input=element(type==='textarea'?'textarea':'input');
      if(type!=='textarea')input.type=type;else input.rows=2;
      input.required=true;if(auto)input.autocomplete=auto;
      input.style.cssText='box-sizing:border-box;width:100%;min-height:44px;padding:10px;border:1px solid #c9d3d0;border-radius:10px;background:#fff;color:#14322e;font-size:16px;';
      label.append(input);form.append(label);return input;
    }
    const name=field('Your name','اسمك','text','name'),phone=field('Phone number','رقم الهاتف','tel','tel');
    const email=field('Email for booking updates (optional)','البريد الإلكتروني لتحديثات الحجز (اختياري)','email','email');email.required=false;
    const distance=field('Distance (e.g. 10K)','المسافة (مثلاً 10 كم)','text');distance.setAttribute('list','pacerBookingDistances');const options=element('datalist');options.id='pacerBookingDistances';for(const d of ['5K','10K','Half Marathon','Marathon'])options.append(new Option(d,d));form.append(options);
    const date=field('Race or session date','تاريخ السباق أو الجلسة','date');const now=new Date();date.min=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
    const goal=field('Target pace or notes (optional)','الوتيرة المستهدفة أو ملاحظات (اختياري)','textarea');goal.required=false;
    const consent=element('input');consent.type='checkbox';consent.required=true;
    const consentLabel=element('label');consentLabel.style.cssText='display:flex;align-items:center;gap:8px;font-size:12px;';
    const privacy=element('a',translate('Privacy notice','إشعار الخصوصية'));privacy.href='privacy.html';privacy.target='_blank';privacy.rel='noopener';
    consentLabel.append(consent,element('span',translate('I agree to store my request.','أوافق على حفظ بيانات طلبي.')),privacy);
    const submit=element('button',translate('Send request','إرسال الطلب'));submit.type='submit';submit.style.cssText='min-height:46px;border:0;border-radius:12px;background:#e7c570;color:#132f2d;font-weight:800;cursor:pointer;';
    const close=element('button','×');close.id='pacerQuickBookingClose';close.type='button';close.setAttribute('aria-label',translate('Close booking','إغلاق الحجز'));close.title=translate('Close booking','إغلاق الحجز');close.style.cssText='flex:none;display:grid;place-items:center;width:44px;height:44px;min-height:44px;padding:0;border:1px solid #668781;border-radius:50%;background:#091d21;color:#fff;font-size:26px;line-height:1;cursor:pointer;';
    const heading=element('div');heading.style.cssText='position:sticky;top:-20px;z-index:2;display:flex;justify-content:space-between;align-items:center;gap:12px;background:#103538;padding:4px 0 10px;';heading.append(title,close);
    const status=element('p');status.setAttribute('role','status');status.style.cssText='font-size:13px;margin:0;';
    form.append(consentLabel,submit);
    dialog.append(heading,authored('p',pacer.display_name),form,status);document.body.append(dialog);
    const backdrop=element('style');backdrop.textContent='#pacerQuickBooking::backdrop{background:#0a232999}#pacerQuickBooking #pacerQuickBookingClose{background:#091d21!important;color:#fff!important;border:1px solid #668781!important;box-shadow:none!important}#pacerQuickBooking #pacerQuickBookingClose:focus-visible{outline:2px solid #e9c779;outline-offset:2px}';dialog.append(backdrop);
    close.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',e=>{if(e.target!==dialog||submit.disabled)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();});
    dialog.addEventListener('cancel',e=>{if(submit.disabled)e.preventDefault();});
    dialog.addEventListener('close',()=>dialog.remove(),{once:true});
    form.addEventListener('input',e=>e.target.setCustomValidity?.(''));
    form.addEventListener('submit',async e=>{
      e.preventDefault();if(submit.disabled)return;
      if(!/\p{L}/u.test(name.value.trim())){name.setCustomValidity(translate('Enter your name.','أدخل اسمك.'));name.reportValidity();return;}
      const mobile=phone.value.trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)&15)),digits=mobile.replace(/\D/g,'');
      if(!/^\+?[\d\s()-]+$/.test(mobile)||!/^[0-9]{7,15}$/.test(digits)){phone.setCustomValidity(translate('Enter a valid phone number.','أدخل رقم هاتف صالحاً.'));phone.reportValidity();return;}
      if(!distance.value.trim()){distance.setCustomValidity(translate('Enter a distance.','أدخل المسافة.'));distance.reportValidity();return;}
      submit.disabled=true;close.disabled=true;status.textContent=translate('Sending…','جارٍ الإرسال…');
      try {
        const response=await fetch(apiBase+'/api/pacer/requests',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({provider_id:pacer.id,customer_name:name.value.trim(),customer_phone:(mobile.startsWith('+')?'+':'')+digits,customer_email:email.value.trim(),event_name:'MZ Active pacing request',date:date.value,distance:distance.value.trim(),target_pace:'',target_time:'',location:pacer.city||'To be agreed',message:goal.value.trim(),consent:consent.checked})});
        const data=await response.json();if(!response.ok||!data.request_id)throw Error('request_failed');
        form.hidden=true;form.style.display='none';
        status.textContent=translate('Request sent. This is not a confirmed booking. We will contact you.','تم إرسال الطلب. الحجز غير مؤكد بعد. سنتواصل معك.');
      } catch { status.textContent=translate('Could not confirm delivery. Please try again.','تعذر تأكيد الإرسال. يرجى المحاولة مرة أخرى.'); }
      finally {submit.disabled=false;close.disabled=false;}
    });
    dialog.showModal();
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
    book.href = '#book';
    book.addEventListener('click', e => { e.preventDefault(); openPacerBooking(pacer); });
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
    nextBook.addEventListener('click', e => { e.preventDefault(); openPacerBooking(pacer); });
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
      if(pacer && new URLSearchParams(location.search).get('contact')==='booking') openPacerBooking(pacer);
    }
  })();
})();
