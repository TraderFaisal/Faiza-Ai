export interface QuickQuoteEntry {
  id: string;
  category: 'Islamic' | 'Motivation' | 'Life' | 'Youth' | 'Discipline' | 'Business' | 'English';
  text: string;
  arabic?: string;
  author: string;
  highlightWords: string[];
}

export const QUICK_QUOTE_BANK: QuickQuoteEntry[] = [
  // Islamic
  {
    id: 'qq-isl-1',
    category: 'Islamic',
    text: 'নিশ্চয়ই প্রতিটি কষ্টের সাথেই রয়েছে স্বস্তি ও সহজতা।',
    arabic: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا',
    author: 'সূরা আল-ইনশিরাহ • ৫',
    highlightWords: ['স্বস্তি ও সহজতা'],
  },
  {
    id: 'qq-isl-2',
    category: 'Islamic',
    text: 'জেনে রেখো, আল্লাহর স্মরণেই অন্তরসমূহ প্রকৃত প্রশান্তি লাভ করে।',
    arabic: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
    author: 'সূরা আর-রা‘দ • ২৮',
    highlightWords: ['আল্লাহর স্মরণেই', 'প্রশান্তি'],
  },
  {
    id: 'qq-isl-3',
    category: 'Islamic',
    text: 'হাসিমুখে তোমার ভাইয়ের সাথে সাক্ষাৎ করাও একটি উত্তম সদকা।',
    author: 'জামে তিরমিযী',
    highlightWords: ['হাসিমুখে', 'সদকা'],
  },
  {
    id: 'qq-isl-4',
    category: 'Islamic',
    text: 'ধৈর্য হারিও না—আল্লাহর পরিকল্পনা সর্বদা আমাদের পরিকল্পনার চেয়ে উত্তম।',
    author: 'ইসলামিক রিমাইন্ডার',
    highlightWords: ['ধৈর্য হারিও না', 'উত্তম'],
  },
  {
    id: 'qq-isl-5',
    category: 'Islamic',
    text: 'পবিত্র জুম্মার দিনে বেশি বেশি দরূদ পাঠ করুন—রহমত ও বরকত নেমে আসবে।',
    arabic: 'جُمُعَةٌ مُبَارَكَةٌ',
    author: 'জুম্মা মোবারক',
    highlightWords: ['দরূদ পাঠ', 'রহমত ও বরকত'],
  },
  {
    id: 'qq-isl-6',
    category: 'Islamic',
    text: 'তোমাদের মধ্যে সেই ব্যক্তি সর্বোত্তম যার চরিত্র সবচেয়ে সুন্দর।',
    author: 'সহীহ বুখারী',
    highlightWords: ['সর্বোত্তম', 'চরিত্র'],
  },
  {
    id: 'qq-isl-7',
    category: 'Islamic',
    text: 'পিতা-মাতার প্রতি সদ্ব্যবহারই দুনিয়া ও আখিরাতের বড় বরকতের দরজা।',
    author: 'ইসলামিক উপদেশ',
    highlightWords: ['পিতা-মাতার', 'বরকতের দরজা'],
  },
  {
    id: 'qq-isl-8',
    category: 'Islamic',
    text: 'তওবার দরজা কখনো বন্ধ হয় না—নতুন করে শুরু করার সাহস রাখো।',
    author: 'আত্মশুদ্ধি বার্তা',
    highlightWords: ['তওবার দরজা', 'সাহস রাখো'],
  },
  // Motivation
  {
    id: 'qq-mot-1',
    category: 'Motivation',
    text: 'সফলতা ভাগ্যের উপহার নয়; এটি প্রতিদিন করা ছোট ছোট পরিশ্রমের সমষ্টি।',
    author: 'সাফল্যের সূত্র',
    highlightWords: ['পরিশ্রমের সমষ্টি'],
  },
  {
    id: 'qq-mot-2',
    category: 'Motivation',
    text: 'অন্যের সাথে তুলনা থামাও; নিজের গতকালের চেয়ে একটু ভালো হওয়াই আসল জয়।',
    author: 'আত্মবিশ্বাস',
    highlightWords: ['আসল জয়'],
  },
  {
    id: 'qq-mot-3',
    category: 'Motivation',
    text: 'স্বপ্ন দেখো বড় করে, শুরু করো আজকের ছোট পদক্ষেপ থেকে।',
    author: 'গ্রোথ মাইন্ডসেট',
    highlightWords: ['বড় করে', 'ছোট পদক্ষেপ'],
  },
  {
    id: 'qq-mot-4',
    category: 'Motivation',
    text: 'যেখানে আশা শেষ মনে হয়, সেখান থেকেই নতুন গল্পের শুরু।',
    author: 'নতুন সকাল',
    highlightWords: ['নতুন গল্পের'],
  },
  // Life
  {
    id: 'qq-life-1',
    category: 'Life',
    text: 'সবাই তোমাকে ভালোবাসার কথা বলবে, কিন্তু কঠিন সময়ে সত্যিটা কেবল কাজই প্রমাণ করবে।',
    author: 'বাস্তবতার মুখোমুখি',
    highlightWords: ['কাজই প্রমাণ করবে'],
  },
  {
    id: 'qq-life-2',
    category: 'Life',
    text: 'কম কথা, গভীর চিন্তা এবং শান্ত মন—সুন্দর জীবনের সহজ সমীকরণ।',
    author: 'জীবন দর্শন',
    highlightWords: ['শান্ত মন'],
  },
  {
    id: 'qq-life-3',
    category: 'Life',
    text: 'সময় কাউকে অপেক্ষা করায় না; তাই প্রতিটি মুহূর্তকে অর্থবহ করে তোলো।',
    author: 'সময়ের মূল্য',
    highlightWords: ['অর্থবহ'],
  },
  {
    id: 'qq-life-4',
    category: 'Life',
    text: 'ধীরে হাঁটো, কিন্তু ভুল পথে কখনো দৌড়িও না।',
    author: 'প্রজ্ঞার কথা',
    highlightWords: ['ভুল পথে'],
  },
  // Youth
  {
    id: 'qq-y-1',
    category: 'Youth',
    text: 'তরুণ বন্ধু! তোমার সময়ের প্রতিটি ঘণ্টা হয় ভবিষ্যৎ গড়ছে, নয়তো নষ্ট করছে।',
    author: 'তারুণ্যের বার্তা',
    highlightWords: ['ভবিষ্যৎ গড়ছে'],
  },
  {
    id: 'qq-y-2',
    category: 'Youth',
    text: 'অজুহাত নয়, প্রস্তুতি নাও—তোমার দক্ষতাই আগামী পৃথিবীতে পরিচয় গড়ে দেবে।',
    author: 'যুব উন্নয়ন',
    highlightWords: ['প্রস্তুতি নাও', 'দক্ষতাই'],
  },
  {
    id: 'qq-y-3',
    category: 'Youth',
    text: 'প্রতিদিন অন্তত ২০ পৃষ্ঠা বই পড়ো—তোমার চিন্তাশক্তি সবার থেকে এগিয়ে থাকবে।',
    author: 'পাঠাভ্যাস',
    highlightWords: ['২০ পৃষ্ঠা বই'],
  },
  // Discipline
  {
    id: 'qq-d-1',
    category: 'Discipline',
    text: 'অনুপ্রেরণা আসে আর যায়, কিন্তু শৃঙ্খলা তোমাকে শেষ পর্যন্ত টিকিয়ে রাখে।',
    author: 'শৃঙ্খলা ও মনন',
    highlightWords: ['শৃঙ্খলা'],
  },
  {
    id: 'qq-d-2',
    category: 'Discipline',
    text: 'প্রতিদিন ১% উন্নতি করো। এক বছর পর তুমি নিজেকেই চিনতে পারবে না।',
    author: 'দৈনিক অভ্যাস',
    highlightWords: ['১% উন্নতি'],
  },
  {
    id: 'qq-d-3',
    category: 'Discipline',
    text: 'নীরবে পরিশ্রম করো, ফলাফলই তোমার হয়ে কথা বলবে।',
    author: 'ফোকাস মোড',
    highlightWords: ['নীরবে পরিশ্রম'],
  },
  // Business
  {
    id: 'qq-b-1',
    category: 'Business',
    text: 'গ্রাহকের সমস্যার সমাধানই সবচেয়ে টেকসই ব্যবসার ভিত্তি।',
    author: 'বিজনেস স্ট্র্যাটেজি',
    highlightWords: ['সমস্যার সমাধানই'],
  },
  {
    id: 'qq-b-2',
    category: 'Business',
    text: 'গুণগত মান কখনো আপস করো না—বিশ্বাসই ব্র্যান্ডের সবচেয়ে বড় পুঁজি।',
    author: 'ব্র্যান্ড ভ্যালু',
    highlightWords: ['বিশ্বাসই'],
  },
  // English
  {
    id: 'qq-en-1',
    category: 'English',
    text: 'WORK IN SILENCE. LET YOUR RESULTS MAKE THE NOISE.',
    author: 'Mindset Studio',
    highlightWords: ['RESULTS'],
  },
  {
    id: 'qq-en-2',
    category: 'English',
    text: 'DISCIPLINE BEATS MOTIVATION WHEN MOTIVATION FADES.',
    author: 'Daily Standard',
    highlightWords: ['DISCIPLINE'],
  },
  {
    id: 'qq-en-3',
    category: 'English',
    text: 'PROTECT YOUR PEACE. NOT EVERY ARGUMENT DESERVES YOUR ENERGY.',
    author: 'Clarity Notes',
    highlightWords: ['PEACE'],
  },
  {
    id: 'qq-en-4',
    category: 'English',
    text: 'SMALL CONSISTENT STEPS CREATE EXTRAORDINARY RESULTS.',
    author: 'Growth Mindset',
    highlightWords: ['CONSISTENT'],
  },
];

export const QUOTE_BANK_CATEGORIES: Array<QuickQuoteEntry['category'] | 'All'> = [
  'All',
  'Islamic',
  'Motivation',
  'Life',
  'Youth',
  'Discipline',
  'Business',
  'English',
];
