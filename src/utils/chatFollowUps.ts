export interface ContextualFollowUp {
  id: string;
  label: string;
  prompt: string;
}

export type FollowUpMode = 'default' | 'business' | 'islamic' | 'savage';

function hasBanglaScript(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text);
}

/**
 * Generates up to 3 concise, context-aware next-step prompts based on
 * FAIZA's latest response and the active personality mood.
 */
export function getContextualFollowUps(params: {
  lastAssistantText: string;
  mode: FollowUpMode;
  hasCodeBlock?: boolean;
  hasGrounding?: boolean;
}): ContextualFollowUp[] {
  const raw = (params.lastAssistantText || '').trim();
  if (!raw || raw.length < 18) return [];

  const lower = raw.toLowerCase();
  const isBangla = hasBanglaScript(raw);
  const hasCode =
    Boolean(params.hasCodeBlock) ||
    /```[\s\S]*?```/.test(raw) ||
    /\b(function |const |import |class |SELECT |npm |gradle)\b/.test(raw);
  const hasGrounding = Boolean(params.hasGrounding);

  if (params.mode === 'savage') {
    if (hasCode) {
      return isBangla
        ? [
            { id: 'sav-fix', label: '🔥 ফিক্স করে দে', prompt: 'এটার একদম ক্লিন ফিক্সড কোডটা দে, কোনো অজুহাত ছাড়া।' },
            { id: 'sav-why', label: '🧠 কেন ভাঙল?', prompt: 'সংক্ষেপে বল আসল বাগটা কোথায় ছিল আর কীভাবে এড়াব?' },
            { id: 'sav-roast-harder', label: '😈 আরও রোস্ট কর', prompt: 'আমার এই ভুল নিয়ে আরেকটা তীক্ষ্ণ রোস্ট দে!' },
          ]
        : [
            { id: 'sav-fix', label: '🔥 Drop clean fix', prompt: 'Give me the exact clean fix for this without the lecture.' },
            { id: 'sav-why', label: '🧠 Why did it break?', prompt: 'Explain the root cause concisely so I do not repeat it.' },
            { id: 'sav-roast-harder', label: '😈 Harder roast', prompt: 'Hit me with one sharper comeback on that mistake.' },
          ];
    }

    return isBangla
      ? [
          { id: 'sav-comeback', label: '😈 পাল্টা জবাব দে', prompt: 'এই কথার ওপর একটা দারুণ পাল্টা রোস্ট বা জবাব দে তো!' },
          { id: 'sav-real', label: '⚡ আসল সত্যি কী?', prompt: 'মজা বাদ দিয়ে এবার সোজা আসল সমাধানটা বল।' },
          { id: 'sav-bangla-street', label: '🔥 খাঁটি আড্ডা স্টাইল', prompt: 'এটা আরও খাঁটি ঢাকার আড্ডার স্টাইলে ছোট করে বল।' },
        ]
      : [
          { id: 'sav-comeback', label: '😈 Hit back harder', prompt: 'Give me a sharper, wittier comeback to that.' },
          { id: 'sav-real', label: '⚡ Give real fix', prompt: 'Okay, pause the roast and give me the smartest practical step.' },
          { id: 'sav-oneliner', label: '🔥 One-liner version', prompt: 'Turn that into one lethal one-liner.' },
        ];
  }

  if (params.mode === 'islamic') {
    const mentionsPrayer = /(namaz|salah|prayer|wudu|ফজর|যোহর|আসর|মাগরিব|এশা|নামাজ|ওযু)/.test(lower);
    if (mentionsPrayer) {
      return isBangla
        ? [
            { id: 'isl-dua', label: '🤲 সম্পর্কিত দোয়া', prompt: 'এই বিষয়ের সাথে সম্পর্কিত সহিহ মাসনুন দোয়া ও অর্থ দিন।' },
            { id: 'isl-daleel', label: '📖 কুরআন-হাদিস রেফারেন্স', prompt: 'কুরআন ও সহিহ হাদিস থেকে সংক্ষিপ্ত দলিল উল্লেখ করুন।' },
            { id: 'isl-steps', label: '🕌 সহজ আমল গাইড', prompt: 'দৈনন্দিন জীবনে সহজভাবে আমল করার ধাপগুলো গুছিয়ে দিন।' },
          ]
        : [
            { id: 'isl-dua', label: '🤲 Related authentic dua', prompt: 'Share an authentic Masnoon dua related to this with meaning.' },
            { id: 'isl-daleel', label: '📖 Quran & Hadith source', prompt: 'Provide the concise Quran and authentic Hadith references for this.' },
            { id: 'isl-steps', label: '🕌 Daily practice steps', prompt: 'Summarize practical daily sunnah steps I can follow.' },
          ];
    }

    return isBangla
      ? [
          { id: 'isl-ref', label: '📖 সহিহ দলিল দিন', prompt: 'উত্তরের মূল কুরআন বা সহিহ হাদিস রেফারেন্সগুলো সংক্ষেপে দিন।' },
          { id: 'isl-dua', label: '🤲 একটি দোয়া বলুন', prompt: 'এই অবস্থার জন্য একটি উপকারী দোয়া ও বাংলা অর্থ দিন।' },
          { id: 'isl-summary', label: '✨ মূল শিক্ষা সংক্ষেপে', prompt: 'পুরো বিষয়টির ৩টি মূল শিক্ষা বুলেট পয়েন্টে দিন।' },
        ]
      : [
          { id: 'isl-ref', label: '📖 Cite sources briefly', prompt: 'List the primary Quran or authentic Hadith references concisely.' },
          { id: 'isl-dua', label: '🤲 Share a fitting dua', prompt: 'Share a relevant authentic dua with transliteration and meaning.' },
          { id: 'isl-summary', label: '✨ 3 key takeaways', prompt: 'Distill the 3 main spiritual takeaways concisely.' },
        ];
  }

  if (params.mode === 'business') {
    return isBangla
      ? [
          { id: 'biz-plan', label: '📊 ৭ দিনের অ্যাকশন প্ল্যান', prompt: 'এটার ওপর ভিত্তি করে বাস্তবসম্মত ৭ দিনের অ্যাকশন প্ল্যান তৈরি করো।' },
          { id: 'biz-risk', label: '⚖️ ঝুঁকি ও মার্জিন বিশ্লেষণ', prompt: 'মূল আর্থিক ঝুঁকি, খরচ এবং লাভের মার্জিন বিশ্লেষণ করো।' },
          { id: 'biz-pitch', label: '💼 ক্লায়েন্ট মেসেজ ড্রাফট', prompt: 'এটা নিয়ে ক্লায়েন্ট বা পার্টনারের জন্য একটি প্রফেশনাল মেসেজ লিখে দাও।' },
        ]
      : [
          { id: 'biz-plan', label: '📊 7-day execution plan', prompt: 'Turn this into a concrete 7-day execution checklist with priorities.' },
          { id: 'biz-risk', label: '⚖️ Risk & margin check', prompt: 'Break down the key financial risks, unit economics, and margin levers.' },
          { id: 'biz-pitch', label: '💼 Draft outreach note', prompt: 'Draft a crisp client or stakeholder message based on this.' },
        ];
  }

  if (hasCode) {
    return isBangla
      ? [
          { id: 'dev-edge', label: '🧪 এজ-কেস চেক করো', prompt: 'এই কোডে কী কী এজ-কেস বা সম্ভাব্য বাগ থাকতে পারে পরীক্ষা করো।' },
          { id: 'dev-test', label: '✅ ইউনিট টেস্ট লিখো', prompt: 'এই লজিকের জন্য ক্লিন ইউনিট টেস্ট লিখে দাও।' },
          { id: 'dev-simplify', label: '⚡ সহজ ব্যাখ্যা দাও', prompt: 'ধাপে ধাপে সহজ ভাষায় বুঝিয়ে দাও কোডটা কীভাবে কাজ করছে।' },
        ]
      : [
          { id: 'dev-edge', label: '🧪 Check edge cases', prompt: 'Audit this code for potential edge cases, bugs, or failure paths.' },
          { id: 'dev-test', label: '✅ Add unit tests', prompt: 'Write clean unit tests covering the core behavior and edge cases.' },
          { id: 'dev-simplify', label: '⚡ Explain step-by-step', prompt: 'Walk through how this works step by step concisely.' },
        ];
  }

  if (hasGrounding) {
    return isBangla
      ? [
          { id: 'web-compare', label: '🔍 মূল তথ্য তুলনা', prompt: 'উৎসগুলোর মূল পয়েন্টগুলো ছোট টেবিল বা বুলেটে তুলনা করো।' },
          { id: 'web-verify', label: '📌 পরবর্তী করণীয়', prompt: 'এই তথ্যের ওপর ভিত্তি করে আমার পরবর্তী সেরা পদক্ষেপ কী হওয়া উচিত?' },
          { id: 'web-tldr', label: '⚡ ৩ লাইনে সারাংশ', prompt: 'পুরো উত্তরটি মাত্র ৩টি স্পষ্ট লাইনে সারসংক্ষেপ করো।' },
        ]
      : [
          { id: 'web-compare', label: '🔍 Compare key facts', prompt: 'Compare the key facts from those sources in a compact table.' },
          { id: 'web-next', label: '📌 Best next action', prompt: 'Based on this, what is the smartest next action to take?' },
          { id: 'web-tldr', label: '⚡ 3-line TL;DR', prompt: 'Summarize the core answer into 3 crisp bullet points.' },
        ];
  }

  return isBangla
    ? [
        { id: 'gen-deep', label: '🔎 আরও গভীরে যাও', prompt: 'এই বিষয়টি আরেকটু বাস্তব উদাহরণসহ বিস্তারিত ব্যাখ্যা করো।' },
        { id: 'gen-steps', label: '✅ ধাপে ধাপে তালিকা', prompt: 'এটাকে সহজ ধাপে ধাপে চেকলিস্ট আকারে সাজিয়ে দাও।' },
        { id: 'gen-short', label: '⚡ ছোট সারসংক্ষেপ', prompt: 'পুরো উত্তরটি একদম ছোট ও স্পষ্টভাবে সারসংক্ষেপ করো।' },
      ]
    : [
        { id: 'gen-deep', label: '🔎 Go deeper with examples', prompt: 'Expand on this with concrete real-world examples.' },
        { id: 'gen-steps', label: '✅ Turn into checklist', prompt: 'Turn this into a clear, actionable step-by-step checklist.' },
        { id: 'gen-short', label: '⚡ Shorter TL;DR', prompt: 'Condense the key points into a fast 3-bullet summary.' },
      ];
}
