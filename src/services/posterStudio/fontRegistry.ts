import type { PosterFontDef, SavedCustomFont } from '../../types/posterStudio.ts';

export const BUILT_IN_FONTS: PosterFontDef[] = [
  // Bengali Google Fonts (loaded in index.html for accurate cross-platform shaping & export)
  {
    id: 'bn-noto-sans',
    family: 'Noto Sans Bengali',
    displayName: 'Noto Sans Bengali',
    script: 'bengali',
    category: 'sans',
    weights: [400, 500, 600, 700, 800],
    sampleText: 'জ্ঞানের আলোয় জীবন হোক সুন্দর ও আলোকিত।',
    cssFallback: "'Noto Sans Bengali', sans-serif",
  },
  {
    id: 'bn-noto-serif',
    family: 'Noto Serif Bengali',
    displayName: 'Noto Serif Bengali',
    script: 'bengali',
    category: 'serif',
    weights: [400, 500, 600, 700, 800],
    sampleText: 'সত্য ও ন্যায়ের পথেই চিরস্থায়ী প্রশান্তি।',
    cssFallback: "'Noto Serif Bengali', serif",
  },
  {
    id: 'bn-hind-siliguri',
    family: 'Hind Siliguri',
    displayName: 'Hind Siliguri',
    script: 'bengali',
    category: 'sans',
    weights: [400, 500, 600, 700],
    sampleText: 'ধৈর্য ও প্রচেষ্টার ফল সর্বদা মধুর হয়।',
    cssFallback: "'Hind Siliguri', 'Noto Sans Bengali', sans-serif",
  },
  {
    id: 'bn-tiro-bangla',
    family: 'Tiro Bangla',
    displayName: 'Tiro Bangla (Editorial)',
    script: 'bengali',
    category: 'serif',
    weights: [400],
    sampleText: 'একটি সুন্দর কথা হৃদয় বদলে দিতে পারে।',
    cssFallback: "'Tiro Bangla', 'Noto Serif Bengali', serif",
  },
  {
    id: 'bn-anek-bangla',
    family: 'Anek Bangla',
    displayName: 'Anek Bangla (Bold Display)',
    script: 'bengali',
    category: 'display',
    weights: [400, 500, 600, 700, 800],
    sampleText: 'সময়কে মূল্য দাও, জীবন তোমাকে মূল্য দেবে।',
    cssFallback: "'Anek Bangla', 'Noto Sans Bengali', sans-serif",
  },
  {
    id: 'bn-baloo-da-2',
    family: 'Baloo Da 2',
    displayName: 'Baloo Da 2 (Rounded)',
    script: 'bengali',
    category: 'display',
    weights: [400, 500, 600, 700, 800],
    sampleText: 'সততা সবচেয়ে বড় শক্তি ও অলংকার।',
    cssFallback: "'Baloo Da 2', 'Noto Sans Bengali', sans-serif",
  },
  {
    id: 'bn-mina',
    family: 'Mina',
    displayName: 'Mina (Modern Clean)',
    script: 'bengali',
    category: 'sans',
    weights: [400, 700],
    sampleText: 'ছোট ছোট ভালো কাজ বড় পরিবর্তন আনে।',
    cssFallback: "'Mina', 'Noto Sans Bengali', sans-serif",
  },
  {
    id: 'bn-atma',
    family: 'Atma',
    displayName: 'Atma (Expressive)',
    script: 'bengali',
    category: 'handwritten',
    weights: [400, 500, 600, 700],
    sampleText: 'আশা কখনো ছেড়ো না, নতুন সকাল আসছেই।',
    cssFallback: "'Atma', 'Noto Sans Bengali', cursive",
  },
  {
    id: 'bn-galada',
    family: 'Galada',
    displayName: 'Galada (Calligraphic)',
    script: 'bengali',
    category: 'handwritten',
    weights: [400],
    sampleText: 'হৃদয়ের শান্তি আল্লাহর স্মরণেই নিহিত।',
    cssFallback: "'Galada', 'Noto Serif Bengali', cursive",
  },
  // System / Classic Bangla Font Families (uses local OS font if installed, cleanly falls back to Google Bengali)
  {
    id: 'bn-solaiman',
    family: 'SolaimanLipi',
    displayName: 'SolaimanLipi (System / Upload)',
    script: 'bengali',
    category: 'serif',
    weights: [400, 700],
    sampleText: 'সততা, শৃঙ্খলা এবং নৈতিকতা।',
    cssFallback: "'SolaimanLipi', 'Noto Serif Bengali', serif",
    isSystemFallback: true,
    note: 'Uses local SolaimanLipi if installed, or upload .ttf/.otf for exact rendering.',
  },
  {
    id: 'bn-kalpurush',
    family: 'Kalpurush',
    displayName: 'Kalpurush (System / Upload)',
    script: 'bengali',
    category: 'serif',
    weights: [400, 700],
    sampleText: 'নিজের মনকে জয় করাই প্রকৃত বিজয়।',
    cssFallback: "'Kalpurush', 'Tiro Bangla', 'Noto Serif Bengali', serif",
    isSystemFallback: true,
    note: 'Uses local Kalpurush if installed, or upload .ttf/.otf for exact rendering.',
  },
  {
    id: 'bn-siyam-rupali',
    family: 'Siyam Rupali',
    displayName: 'Siyam Rupali (System / Upload)',
    script: 'bengali',
    category: 'sans',
    weights: [400, 700],
    sampleText: 'প্রতিটি দিন নতুন এক সুযোগ।',
    cssFallback: "'Siyam Rupali', 'Hind Siliguri', 'Noto Sans Bengali', sans-serif",
    isSystemFallback: true,
    note: 'Uses local Siyam Rupali if installed, or upload .ttf/.otf for exact rendering.',
  },
  {
    id: 'bn-adorsho-lipi',
    family: 'AdorshoLipi',
    displayName: 'AdorshoLipi (System / Upload)',
    script: 'bengali',
    category: 'serif',
    weights: [400, 700],
    sampleText: 'শিক্ষাই জাতির মেরুদণ্ড।',
    cssFallback: "'AdorshoLipi', 'Noto Serif Bengali', serif",
    isSystemFallback: true,
    note: 'Uses local AdorshoLipi if installed, or upload .ttf/.otf for exact rendering.',
  },
  // Arabic Fonts
  {
    id: 'ar-amiri',
    family: 'Amiri',
    displayName: 'Amiri (Classical Arabic)',
    script: 'arabic',
    category: 'arabic',
    weights: [400, 700],
    sampleText: 'إِنَّ مَعَ الْعُسْرِ يُسْرًا',
    cssFallback: "'Amiri', 'Noto Naskh Arabic', serif",
  },
  {
    id: 'ar-noto-naskh',
    family: 'Noto Naskh Arabic',
    displayName: 'Noto Naskh Arabic',
    script: 'arabic',
    category: 'arabic',
    weights: [400, 500, 600, 700],
    sampleText: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    cssFallback: "'Noto Naskh Arabic', serif",
  },
  {
    id: 'ar-cairo',
    family: 'Cairo',
    displayName: 'Cairo (Modern Arabic)',
    script: 'arabic',
    category: 'arabic',
    weights: [400, 600, 700, 800],
    sampleText: 'الصَّبْرُ مِفْتَاحُ الْفَرَجِ',
    cssFallback: "'Cairo', 'Noto Naskh Arabic', sans-serif",
  },
  // English & Display Fonts
  {
    id: 'en-playfair',
    family: 'Playfair Display',
    displayName: 'Playfair Display',
    script: 'english',
    category: 'serif',
    weights: [500, 600, 700, 800],
    sampleText: 'Character is destiny.',
    cssFallback: "'Playfair Display', Georgia, serif",
  },
  {
    id: 'en-cormorant',
    family: 'Cormorant Garamond',
    displayName: 'Cormorant Garamond',
    script: 'english',
    category: 'serif',
    weights: [500, 600, 700],
    sampleText: 'Silence speaks volumes.',
    cssFallback: "'Cormorant Garamond', Georgia, serif",
  },
  {
    id: 'en-oswald',
    family: 'Oswald',
    displayName: 'Oswald (Condensed Display)',
    script: 'display',
    category: 'display',
    weights: [500, 600, 700],
    sampleText: 'DISCIPLINE OVER MOTIVATION',
    cssFallback: "'Oswald', sans-serif",
  },
  {
    id: 'en-outfit',
    family: 'Outfit',
    displayName: 'Outfit (Geometric Sans)',
    script: 'english',
    category: 'sans',
    weights: [400, 500, 600, 700],
    sampleText: 'Build quietly, let results speak.',
    cssFallback: "'Outfit', sans-serif",
  },
  {
    id: 'en-jakarta',
    family: 'Plus Jakarta Sans',
    displayName: 'Plus Jakarta Sans',
    script: 'english',
    category: 'sans',
    weights: [400, 500, 600],
    sampleText: 'Clarity creates confidence.',
    cssFallback: "'Plus Jakarta Sans', sans-serif",
  },
  {
    id: 'en-caveat',
    family: 'Caveat',
    displayName: 'Caveat (Handwritten)',
    script: 'handwritten',
    category: 'handwritten',
    weights: [500, 600, 700],
    sampleText: 'Every sunrise is a fresh start.',
    cssFallback: "'Caveat', cursive",
  },
];

const loadedCustomFamilies = new Set<string>();

export function getFontCssStack(fontFamily: string, customFonts: PosterFontDef[] = []): string {
  const builtIn = BUILT_IN_FONTS.find(
    (f) => f.family.toLowerCase() === fontFamily.toLowerCase()
  );
  if (builtIn) return builtIn.cssFallback;
  const custom = customFonts.find(
    (f) => f.family.toLowerCase() === fontFamily.toLowerCase()
  );
  if (custom) return `'${custom.family}', 'Noto Sans Bengali', sans-serif`;
  return `'${fontFamily}', 'Noto Sans Bengali', sans-serif`;
}

export async function registerCustomFontFace(font: {
  familyName: string;
  format: 'ttf' | 'otf' | 'woff' | 'woff2';
  dataUrl: string;
}): Promise<boolean> {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') return false;
  const cleanName = font.familyName.trim().replace(/['"]/g, '');
  if (!cleanName || loadedCustomFamilies.has(cleanName)) return true;

  try {
    const face = new FontFace(cleanName, `url("${font.dataUrl}")`);
    const loaded = await face.load();
    document.fonts.add(loaded);
    loadedCustomFamilies.add(cleanName);
    return true;
  } catch {
    return false;
  }
}

export function mapSavedFontToDef(saved: SavedCustomFont): PosterFontDef {
  return {
    id: `custom-${saved.id}`,
    family: saved.familyName,
    displayName: `${saved.familyName} (Custom)`,
    script: 'bengali',
    category: 'display',
    weights: [400, 700],
    sampleText: 'বাংলা English العربية — নমুনা টেক্সট',
    cssFallback: `'${saved.familyName}', 'Noto Sans Bengali', sans-serif`,
    isCustom: true,
    customFormat: saved.format,
    dataUrl: saved.dataUrl,
    isFavorite: saved.isFavorite,
  };
}

export function inferFontFormat(fileName: string): 'ttf' | 'otf' | 'woff' | 'woff2' | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.woff2')) return 'woff2';
  if (lower.endsWith('.woff')) return 'woff';
  if (lower.endsWith('.otf')) return 'otf';
  if (lower.endsWith('.ttf')) return 'ttf';
  return null;
}

export function cleanFontFamilyName(fileName: string): string {
  return fileName
    .replace(/\.(ttf|otf|woff2?)$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60) || 'Custom Font';
}
