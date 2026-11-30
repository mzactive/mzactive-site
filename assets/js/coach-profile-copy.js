(() => {
  const savedBio = value => {
    const bio = String(value || '').trim();
    return /^Profile awaiting completion by the provider\.?$/i.test(bio) ? '' : bio;
  };

  function overview(profile, language, role) {
    const t = (en, ar) => language === 'ar' ? ar : en;
    const format = new Intl.NumberFormat(language);
    const separator = t(', ', '، ');
    const location = [profile.city, profile.country].filter(Boolean).join(separator);
    const specialties = (profile.specialties || []).filter(Boolean).slice(0, 4).join(separator);
    const experience = Number(profile.experience_years);
    const delivery = {
      online: t('Coaching is available online.', 'التدريب متاح عن بُعد.'),
      'in-person': t('Coaching is available in person.', 'التدريب متاح حضوريًا.'),
      both: t('Coaching is available online and in person.', 'التدريب متاح عن بُعد وحضوريًا.')
    };
    const category = role || (profile.provider_type === 'bodybuilding_coach'
      ? t('Bodybuilding coach', 'مدرب كمال أجسام')
      : t('Sports coach', 'مدرب رياضي'));

    return [
      location ? t(category + ' based in ' + location + '.', category + ' في ' + location + '.')
        : t(category + ' on MZActive.', category + ' في MZActive.'),
      specialties ? t('Coaching focus — ' + specialties + '.', 'مجالات التدريب — ' + specialties + '.') : '',
      experience > 0 ? t(
        format.format(experience) + (experience === 1 ? ' year of coaching experience.' : ' years of coaching experience.'),
        'سنوات الخبرة التدريبية ' + format.format(experience) + '.'
      ) : '',
      Object.hasOwn(delivery, profile.coaching_mode) ? delivery[profile.coaching_mode] : ''
    ].filter(Boolean).join(' ');
  }

  function editorialOptions(profile, language) {
    const english = language !== 'ar';
    const summary = overview(profile, language);
    const contact = english
      ? 'Use the session request to share your training goals and ask about availability.'
      : 'اذكر أهدافك التدريبية في طلب الجلسة واسأل عن الأوقات المتاحة.';
    const lines = [summary, summary + ' ' + contact];
    return [...new Set(lines.map(line => line.trim()))];
  }

  window.MZActiveCoachCopy = { savedBio, overview, editorialOptions };
})();
