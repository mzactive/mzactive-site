const LANGUAGE_KEYS = ["en", "ar"];
const LIMITS = { community_post: 600, website_promo: 200, ad_headline: 80, ad_copy: 260 };
const CAMPAIGNS = {
  coaches: {
    href: "/coaches.html",
    en: {
      community_post: "What are you training for next? Pick one goal for the coming month, then compare sports coaches by specialty and location. Send a session request when you find someone who fits.",
      website_promo: "Find a sports coach for your next goal. Browse profiles and request a session.",
      ad_headline: "Find your next sports coach",
      ad_copy: "Explore coaches by sport and location on MZActive. Open a profile and request a session when you are ready.",
    },
    ar: {
      community_post: "ما الهدف الذي تستعد له؟ اختر هدفاً واحداً للشهر المقبل، ثم قارن بين المدربين حسب التخصص والموقع. عندما تجد المدرب المناسب، يمكنك إرسال طلب جلسة.",
      website_promo: "اعثر على مدرب رياضي يساعدك في هدفك المقبل. تصفّح الملفات وأرسل طلب جلسة.",
      ad_headline: "اعثر على مدربك الرياضي",
      ad_copy: "استكشف المدربين حسب الرياضة والموقع على MZActive. افتح ملف المدرب وأرسل طلب جلسة عندما تكون مستعداً.",
    },
  },
  community: {
    href: "/community.html",
    en: {
      community_post: "What is one training habit you want to keep this week? Share it with the MZActive community and check back after your next session.",
      website_promo: "Make your next training goal a conversation. Explore the MZActive community.",
      ad_headline: "Explore the MZActive community",
      ad_copy: "Discover sports conversations and activities on MZActive. Sign in to take part and share a training goal.",
    },
    ar: {
      community_post: "ما العادة التدريبية التي تريد المواظبة عليها هذا الأسبوع؟ شاركها مع مجتمع MZActive، ثم عُد بعد حصتك المقبلة وأخبرنا كيف سارت.",
      website_promo: "شارك هدفك التدريبي مع الآخرين. اكتشف مجتمع MZActive.",
      ad_headline: "اكتشف مجتمع MZActive",
      ad_copy: "استكشف النقاشات والأنشطة الرياضية على MZActive. سجّل الدخول للمشاركة ومشاركة هدفك التدريبي.",
    },
  },
};

export async function momoContentDraft(env, topic, prompt, reserve, text, templateOnly = false) {
  const campaign = Object.hasOwn(CAMPAIGNS, topic) ? CAMPAIGNS[topic] : CAMPAIGNS.coaches;
  if (templateOnly || !env.AI?.run || !(await reserve(env, "owner"))) return { ...campaign, source: "template" };
  const system = `Write a MZActive editorial draft in English and Modern Standard Arabic. Return only JSON with keys en and ar. In each put these string fields with maximum lengths: ${JSON.stringify(LIMITS)}. Use the existing ${campaign.href} page as the call-to-action destination. The post is for the website community; the promotion is for the website; the ad is copy for review. Use only messaging comparable to these examples: ${JSON.stringify(campaign)}. Do not invent people, discounts, availability, rankings, outcomes, dates, prices or booking confirmations. Avoid URLs in the copy. Do not request payments, assign budgets, or claim publication.`;
  try {
    const result = await env.AI.run("@cf/meta/llama-3.1-8b-instruct-fast", {
      messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
      max_tokens: 850,
      temperature: 0.2,
    });
    const data = JSON.parse(String(result?.response || "").trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi, ""));
    const draft = {};
    for (const language of LANGUAGE_KEYS) {
      draft[language] = {};
      for (const [key, max] of Object.entries(LIMITS)) {
        const value = text(data?.[language]?.[key], max);
        if (!value) return { ...campaign, source: "template" };
        draft[language][key] = value;
      }
    }
    return { ...draft, href: campaign.href, source: "ai_draft" };
  } catch {
    return { ...campaign, source: "template" };
  }
}
