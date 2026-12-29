import type {
  MotionAspectRatio,
  MotionCaptionAnimation,
  MotionCaptionStyle,
  MotionCaptionTemplate,
  MotionColorGradeId,
  MotionGraphicItem,
  MotionGraphicType,
  MotionProject,
  MotionTemplateCategory,
  MotionVideoEffects,
  MotionWordTiming,
} from '../../types/motionStudio.ts';

export const MOTION_ANIMATION_OPTIONS: Array<{
  id: MotionCaptionAnimation;
  label: string;
  shortDesc: string;
}> = [
  { id: 'kinetic_word', label: 'Kinetic Word', shortDesc: 'Dynamic word-by-word pop' },
  { id: 'pop_up', label: 'Pop Up', shortDesc: 'Crisp scale-in entrance' },
  { id: 'bounce', label: 'Bounce', shortDesc: 'Playful spring bounce' },
  { id: 'zoom_in', label: 'Zoom In', shortDesc: 'Smooth forward zoom' },
  { id: 'zoom_out', label: 'Zoom Out', shortDesc: 'Dramatic pull-back' },
  { id: 'shake', label: 'Shake', shortDesc: 'High-energy impact jitter' },
  { id: 'glow', label: 'Glow', shortDesc: 'Soft luminous pulse' },
  { id: 'neon', label: 'Neon', shortDesc: 'Electric cyan/emerald edge' },
  { id: 'gradient', label: 'Gradient', shortDesc: 'Flowing dual-tone ink' },
  { id: 'text_3d', label: '3D Extrude', shortDesc: 'Layered depth shadow' },
  { id: 'typewriter', label: 'Typewriter', shortDesc: 'Character reveal cursor' },
  { id: 'karaoke', label: 'Karaoke', shortDesc: 'Active word highlight sweep' },
  { id: 'slide_in', label: 'Slide In', shortDesc: 'Sleek vertical glide' },
  { id: 'elastic', label: 'Elastic', shortDesc: 'Overshoot snap settle' },
  { id: 'rotate', label: 'Rotate', shortDesc: 'Subtle tilt swing' },
  { id: 'emphasis', label: 'Emphasis', shortDesc: 'Keyword scale highlight' },
  { id: 'dynamic_scale', label: 'Dynamic Scale', shortDesc: 'Rhythmic beat scaling' },
  { id: 'viral_punch', label: 'Viral Punch', shortDesc: 'Bold creator punch-in' },
];

export const MOTION_TEMPLATE_CATEGORIES: Array<{ id: MotionTemplateCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All Templates' },
  { id: 'viral_reels', label: 'Viral Reels' },
  { id: 'tiktok', label: 'TikTok Style' },
  { id: 'youtube_shorts', label: 'YouTube Shorts' },
  { id: 'podcast', label: 'Podcast' },
  { id: 'cinematic', label: 'Cinematic' },
  { id: 'gaming', label: 'Gaming' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'neon', label: 'Neon' },
  { id: 'luxury', label: 'Luxury' },
  { id: 'bangla_creator', label: 'Bangla Creator' },
  { id: 'business', label: 'Business Pro' },
  { id: 'animated_gradient', label: 'Gradient' },
];

export const MOTION_FONTS: Array<{ id: string; label: string }> = [
  { id: 'Outfit', label: 'Outfit Display' },
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans' },
  { id: 'Noto Sans Bengali', label: 'Noto Sans Bengali (বাংলা)' },
  { id: 'JetBrains Mono', label: 'JetBrains Mono' },
  { id: 'Impact', label: 'Impact Bold' },
  { id: 'Georgia', label: 'Georgia Serif' },
];

const BASE_STYLE: MotionCaptionStyle = {
  fontFamily: 'Outfit',
  fontSize: 54,
  fontWeight: 800,
  color: '#FFFFFF',
  highlightColor: '#00F5A0',
  gradientColors: null,
  strokeColor: '#000000',
  strokeWidth: 4,
  shadowColor: 'rgba(0,0,0,0.85)',
  shadowBlur: 14,
  glowColor: '#00F5A0',
  glowIntensity: 0,
  backgroundColor: '#05070B',
  backgroundOpacity: 0,
  borderColor: 'rgba(255,255,255,0.2)',
  borderWidth: 0,
  borderRadius: 14,
  animation: 'karaoke',
  positionX: 50,
  positionY: 78,
  lineSpacing: 1.2,
  uppercase: true,
  maxWordsPerLine: 4,
  animationDurationSec: 0.24,
};

export const MOTION_CAPTION_TEMPLATES: MotionCaptionTemplate[] = [
  {
    id: 'viral_emerald',
    name: 'FAIZA Viral Emerald',
    category: 'viral_reels',
    description: 'High-contrast punchy reels style with emerald active word highlight.',
    sampleText: 'MAKE IT VIRAL',
    previewBg: 'linear-gradient(135deg, #071A14 0%, #0A0F18 100%)',
    style: { ...BASE_STYLE, highlightColor: '#00F5A0', animation: 'viral_punch', strokeWidth: 5, glowIntensity: 10 },
  },
  {
    id: 'viral_hormozi',
    name: 'Bold Creator Gold',
    category: 'viral_reels',
    description: 'Classic high-retention creator captions with bright gold emphasis.',
    sampleText: 'WATCH TILL END',
    previewBg: 'linear-gradient(135deg, #1E1706 0%, #090C12 100%)',
    style: { ...BASE_STYLE, fontFamily: 'Impact', fontSize: 60, highlightColor: '#FFD60A', animation: 'kinetic_word', strokeWidth: 6 },
  },
  {
    id: 'tiktok_bounce',
    name: 'TikTok Elastic Pop',
    category: 'tiktok',
    description: 'Springy word-by-word captions designed for vertical feeds.',
    sampleText: 'WAIT FOR IT',
    previewBg: 'linear-gradient(135deg, #071822 0%, #160A1F 100%)',
    style: { ...BASE_STYLE, highlightColor: '#00D9FF', glowColor: '#00D9FF', glowIntensity: 12, animation: 'bounce', maxWordsPerLine: 3 },
  },
  {
    id: 'tiktok_box',
    name: 'TikTok Pill Highlight',
    category: 'tiktok',
    description: 'Clean white text with high-contrast dark backdrop box.',
    sampleText: '3 PRO TIPS',
    previewBg: 'linear-gradient(135deg, #111827 0%, #090D14 100%)',
    style: { ...BASE_STYLE, uppercase: false, fontWeight: 700, backgroundColor: '#05070B', backgroundOpacity: 0.78, strokeWidth: 0, highlightColor: '#00F5A0', animation: 'pop_up' },
  },
  {
    id: 'yt_shorts_punch',
    name: 'Shorts Impact Red',
    category: 'youtube_shorts',
    description: 'Crisp YouTube Shorts captions with energetic red highlight.',
    sampleText: 'BIG REVEAL',
    previewBg: 'linear-gradient(135deg, #210B0E 0%, #080A0F 100%)',
    style: { ...BASE_STYLE, fontSize: 58, highlightColor: '#FF4655', glowColor: '#FF4655', glowIntensity: 8, animation: 'emphasis' },
  },
  {
    id: 'podcast_clean',
    name: 'Podcast Studio Cyan',
    category: 'podcast',
    description: 'Editorial interview subtitles with soft dark card backing.',
    sampleText: 'Here is the real insight',
    previewBg: 'linear-gradient(135deg, #0A1420 0%, #060911 100%)',
    style: { ...BASE_STYLE, fontFamily: 'Plus Jakarta Sans', fontSize: 44, fontWeight: 600, uppercase: false, strokeWidth: 1, backgroundColor: '#090D14', backgroundOpacity: 0.72, highlightColor: '#00D9FF', animation: 'karaoke', maxWordsPerLine: 6 },
  },
  {
    id: 'cinematic_film',
    name: 'Cinema Letterbox',
    category: 'cinematic',
    description: 'Refined film subtitles with subtle shadow and balanced serif feel.',
    sampleText: 'Every frame tells a story',
    previewBg: 'linear-gradient(135deg, #121216 0%, #050507 100%)',
    style: { ...BASE_STYLE, fontFamily: 'Georgia', fontSize: 42, fontWeight: 600, uppercase: false, strokeWidth: 0, shadowBlur: 18, color: '#F5F3EE', highlightColor: '#FDE68A', animation: 'slide_in', maxWordsPerLine: 7, positionY: 84 },
  },
  {
    id: 'gaming_shake',
    name: 'Esports Surge',
    category: 'gaming',
    description: 'Aggressive 3D gaming captions with neon violet edge and shake.',
    sampleText: 'CLUTCH PLAY!',
    previewBg: 'linear-gradient(135deg, #180D2B 0%, #05070B 100%)',
    style: { ...BASE_STYLE, fontSize: 60, color: '#FFFFFF', highlightColor: '#A855F7', glowColor: '#A855F7', glowIntensity: 20, strokeWidth: 5, animation: 'text_3d' },
  },
  {
    id: 'minimal_mono',
    name: 'Minimal Mono',
    category: 'minimal',
    description: 'Ultra-clean editorial captions with generous breathing room.',
    sampleText: 'keep it simple',
    previewBg: 'linear-gradient(135deg, #151921 0%, #0B0E14 100%)',
    style: { ...BASE_STYLE, fontFamily: 'Plus Jakarta Sans', fontSize: 40, fontWeight: 600, uppercase: false, strokeWidth: 0, shadowBlur: 10, highlightColor: '#FFFFFF', backgroundColor: '#05070B', backgroundOpacity: 0.42, animation: 'typewriter', maxWordsPerLine: 6 },
  },
  {
    id: 'neon_pulse',
    name: 'Neon Cyber Glow',
    category: 'neon',
    description: 'Dual cyan-emerald luminous typography for tech & AI videos.',
    sampleText: 'FUTURE READY',
    previewBg: 'linear-gradient(135deg, #041E22 0%, #09131F 100%)',
    style: { ...BASE_STYLE, color: '#E6FFF9', highlightColor: '#00F5A0', glowColor: '#00D9FF', glowIntensity: 26, strokeColor: '#003845', strokeWidth: 3, animation: 'neon' },
  },
  {
    id: 'luxury_champagne',
    name: 'Luxury Champagne',
    category: 'luxury',
    description: 'Warm metallic gold aesthetic for brand showcases and ads.',
    sampleText: 'Crafted with Precision',
    previewBg: 'linear-gradient(135deg, #1C160E 0%, #090807 100%)',
    style: { ...BASE_STYLE, fontFamily: 'Georgia', fontSize: 46, fontWeight: 700, uppercase: false, color: '#FBF4E4', highlightColor: '#E8C47C', gradientColors: ['#FBF4E4', '#D4A853'], strokeWidth: 1, shadowBlur: 16, animation: 'glow' },
  },
  {
    id: 'bangla_creator',
    name: 'Bangla Creator Pro',
    category: 'bangla_creator',
    description: 'Optimized spacing and Noto Sans Bengali shaping for Bangla creators.',
    sampleText: 'আজকের সেরা টিপস!',
    previewBg: 'linear-gradient(135deg, #071F19 0%, #101624 100%)',
    style: { ...BASE_STYLE, fontFamily: 'Noto Sans Bengali', fontSize: 50, fontWeight: 700, uppercase: false, lineSpacing: 1.38, highlightColor: '#00F5A0', strokeWidth: 4, backgroundColor: '#05070B', backgroundOpacity: 0.45, animation: 'karaoke', maxWordsPerLine: 4 },
  },
  {
    id: 'bangla_story',
    name: 'Bangla Cinema Gold',
    category: 'bangla_creator',
    description: 'Warm storytelling Bangla subtitles with crisp readability.',
    sampleText: 'একটা নতুন শুরু',
    previewBg: 'linear-gradient(135deg, #1B1308 0%, #090A10 100%)',
    style: { ...BASE_STYLE, fontFamily: 'Noto Sans Bengali', fontSize: 46, fontWeight: 700, uppercase: false, lineSpacing: 1.4, highlightColor: '#FFB547', strokeWidth: 3, shadowBlur: 16, animation: 'slide_in', maxWordsPerLine: 5 },
  },
  {
    id: 'business_exec',
    name: 'Executive Clean',
    category: 'business',
    description: 'Authoritative corporate look with subtle border and high legibility.',
    sampleText: 'Q4 Growth Strategy',
    previewBg: 'linear-gradient(135deg, #0D1526 0%, #070A12 100%)',
    style: { ...BASE_STYLE, fontFamily: 'Plus Jakarta Sans', fontSize: 42, fontWeight: 700, uppercase: false, strokeWidth: 0, backgroundColor: '#0B1220', backgroundOpacity: 0.85, borderColor: 'rgba(82,123,255,0.45)', borderWidth: 1, highlightColor: '#527BFF', animation: 'slide_in', maxWordsPerLine: 6 },
  },
  {
    id: 'gradient_aurora',
    name: 'Aurora Gradient',
    category: 'animated_gradient',
    description: 'Vibrant emerald-to-violet gradient kinetic text animation.',
    sampleText: 'LEVEL UP NOW',
    previewBg: 'linear-gradient(135deg, #06211A 0%, #1B0E2E 100%)',
    style: { ...BASE_STYLE, fontSize: 58, gradientColors: ['#00F5A0', '#9B72FF'], highlightColor: '#00D9FF', strokeWidth: 3, glowColor: '#9B72FF', glowIntensity: 14, animation: 'gradient' },
  },
  {
    id: 'gradient_solar',
    name: 'Solar Flare Gradient',
    category: 'animated_gradient',
    description: 'High-energy amber-to-crimson gradient captions for hooks.',
    sampleText: 'STOP SCROLLING',
    previewBg: 'linear-gradient(135deg, #241307 0%, #240A11 100%)',
    style: { ...BASE_STYLE, fontSize: 58, gradientColors: ['#FFB547', '#FF4655'], highlightColor: '#FFFFFF', strokeWidth: 4, animation: 'elastic' },
  },
];

export const MOTION_COLOR_GRADES: Array<{
  id: MotionColorGradeId;
  label: string;
  filterCss: string;
  tint?: string;
}> = [
  { id: 'original', label: 'Original', filterCss: '' },
  { id: 'cinema_teal', label: 'Cinema Teal', filterCss: 'contrast(1.12) saturate(1.18) sepia(0.08) hue-rotate(-8deg)', tint: 'rgba(0,180,216,0.08)' },
  { id: 'emerald_cyber', label: 'FAIZA Emerald', filterCss: 'contrast(1.15) saturate(1.22) brightness(0.96)', tint: 'rgba(0,245,160,0.09)' },
  { id: 'warm_golden', label: 'Golden Hour', filterCss: 'sepia(0.24) saturate(1.25) brightness(1.04)', tint: 'rgba(255,181,71,0.09)' },
  { id: 'noir_bw', label: 'Noir B&W', filterCss: 'grayscale(1) contrast(1.28) brightness(0.98)' },
  { id: 'vivid_reels', label: 'Vivid Reels', filterCss: 'contrast(1.1) saturate(1.38) brightness(1.03)' },
  { id: 'pastel_soft', label: 'Pastel Soft', filterCss: 'contrast(0.92) saturate(0.9) brightness(1.08)', tint: 'rgba(155,114,255,0.08)' },
  { id: 'cool_slate', label: 'Cool Slate', filterCss: 'contrast(1.08) saturate(0.85) hue-rotate(8deg)', tint: 'rgba(82,123,255,0.08)' },
];

export const MOTION_GRAPHIC_PRESETS: Array<{
  type: MotionGraphicType;
  label: string;
  defaultText: string;
  defaultSubtext?: string;
  accentColor: string;
  secondaryColor: string;
  x: number;
  y: number;
  durationSec: number;
}> = [
  { type: 'lower_third', label: 'Lower Third', defaultText: 'Faisal Ahmed', defaultSubtext: 'Creator · FAIZA AI', accentColor: '#00F5A0', secondaryColor: '#00D9FF', x: 50, y: 78, durationSec: 4 },
  { type: 'name_tag', label: 'Name Tag', defaultText: 'Guest Speaker', accentColor: '#00D9FF', secondaryColor: '#527BFF', x: 26, y: 20, durationSec: 3.5 },
  { type: 'subscribe', label: 'Subscribe CTA', defaultText: 'SUBSCRIBE', defaultSubtext: 'Hit the bell icon', accentColor: '#FF4655', secondaryColor: '#FFFFFF', x: 50, y: 84, durationSec: 3.5 },
  { type: 'follow', label: 'Follow Badge', defaultText: 'FOLLOW', defaultSubtext: '@faiza.ai', accentColor: '#9B72FF', secondaryColor: '#00D9FF', x: 50, y: 82, durationSec: 3.5 },
  { type: 'animated_text', label: 'Title Overlay', defaultText: 'KEY TAKEAWAY', accentColor: '#00F5A0', secondaryColor: '#FFFFFF', x: 50, y: 24, durationSec: 3 },
  { type: 'callout', label: 'Callout Box', defaultText: 'PRO TIP', defaultSubtext: 'Save this for later', accentColor: '#FFB547', secondaryColor: '#090D14', x: 50, y: 28, durationSec: 3 },
  { type: 'arrow', label: 'Animated Arrow', defaultText: 'LOOK HERE', accentColor: '#00F5A0', secondaryColor: '#00D9FF', x: 64, y: 48, durationSec: 2.5 },
  { type: 'highlight_box', label: 'Highlight Frame', defaultText: 'FOCUS', accentColor: '#00D9FF', secondaryColor: '#00F5A0', x: 50, y: 50, durationSec: 2.5 },
  { type: 'sticker', label: 'Fire Sticker', defaultText: '🔥', accentColor: '#FFB547', secondaryColor: '#FF4655', x: 80, y: 25, durationSec: 2.5 },
  { type: 'shape', label: 'Glow Shape', defaultText: '', accentColor: '#00F5A0', secondaryColor: '#9B72FF', x: 50, y: 50, durationSec: 3 },
  { type: 'logo', label: 'FAIZA Watermark', defaultText: 'FAIZA', accentColor: '#00F5A0', secondaryColor: '#00D9FF', x: 85, y: 12, durationSec: 6 },
  { type: 'intro', label: 'Intro Slate', defaultText: 'FAIZA MOTION', defaultSubtext: 'Present by Faisal Ahmed', accentColor: '#00F5A0', secondaryColor: '#9B72FF', x: 50, y: 50, durationSec: 2.5 },
  { type: 'outro', label: 'Outro Card', defaultText: 'THANKS FOR WATCHING', defaultSubtext: 'Like · Share · Follow', accentColor: '#00D9FF', secondaryColor: '#00F5A0', x: 50, y: 50, durationSec: 3 },
  { type: 'bg_overlay', label: 'Aurora Overlay', defaultText: '', accentColor: '#00F5A0', secondaryColor: '#9B72FF', x: 50, y: 50, durationSec: 5 },
];

export const DEFAULT_VIDEO_EFFECTS: MotionVideoEffects = {
  colorGrade: 'original',
  brightness: 100,
  contrast: 100,
  saturation: 100,
  blur: 0,
  backgroundBlur: true,
  backgroundBlurStrength: 22,
  smartCropFit: 'contain',
  transition: 'none',
  transitionDurationSec: 0.45,
  vignette: 0.12,
};

export function resolveCanvasDimensions(
  aspectRatio: MotionAspectRatio,
  resolution: '720p' | '1080p' | '1440p' | '4k' = '1080p'
): { width: number; height: number } {
  const shortSide =
    resolution === '720p' ? 720 : resolution === '1440p' ? 1440 : resolution === '4k' ? 2160 : 1080;
  switch (aspectRatio) {
    case '9:16':
      return { width: shortSide, height: Math.round((shortSide * 16) / 9) };
    case '16:9':
      return { width: Math.round((shortSide * 16) / 9), height: shortSide };
    case '4:5':
      return { width: shortSide, height: Math.round((shortSide * 5) / 4) };
    case '1:1':
    default:
      return { width: shortSide, height: shortSide };
  }
}

export function buildWordTimings(text: string, startSec: number, endSec: number): MotionWordTiming[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const total = Math.max(0.25, endSec - startSec);
  const step = total / words.length;
  return words.map((word, idx) => ({
    word,
    startSec: Number((startSec + idx * step).toFixed(3)),
    endSec: Number((startSec + (idx + 1) * step).toFixed(3)),
  }));
}

export function createEmptyMotionProject(title = 'Untitled Motion Project'): MotionProject {
  const now = new Date().toISOString();
  const tpl = MOTION_CAPTION_TEMPLATES[0];
  return {
    id: `ms_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title,
    createdAt: now,
    updatedAt: now,
    aspectRatio: '9:16',
    durationSec: 15,
    captionMode: 'word',
    activeTemplateId: tpl.id,
    captionStyle: { ...tpl.style },
    captions: [],
    graphics: [],
    clips: [
      {
        id: `clip_${Date.now()}`,
        label: 'Main Video',
        sourceStartSec: 0,
        sourceEndSec: 15,
        timelineStartSec: 0,
        volume: 1,
        muted: false,
        speed: 1,
      },
    ],
    audioClips: [],
    effects: { ...DEFAULT_VIDEO_EFFECTS },
    silenceRanges: [],
    skipSilence: false,
    sceneMarkers: [],
    bgmVolume: 0.35,
    videoVolume: 1,
    language: 'auto',
    timelineZoom: 60,
  };
}

export function createGraphicFromPreset(
  type: MotionGraphicType,
  atTimeSec: number,
  maxDurationSec: number
): MotionGraphicItem {
  const preset =
    MOTION_GRAPHIC_PRESETS.find((p) => p.type === type) || MOTION_GRAPHIC_PRESETS[0];
  const endSec = Math.min(Math.max(atTimeSec + 0.8, atTimeSec + preset.durationSec), Math.max(atTimeSec + 1, maxDurationSec));
  return {
    id: `gfx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    type: preset.type,
    label: preset.label,
    text: preset.defaultText,
    subtext: preset.defaultSubtext,
    startSec: Number(atTimeSec.toFixed(2)),
    endSec: Number(endSec.toFixed(2)),
    x: preset.x,
    y: preset.y,
    scale: 1,
    rotation: 0,
    accentColor: preset.accentColor,
    secondaryColor: preset.secondaryColor,
    opacity: 1,
    animation: type === 'subscribe' || type === 'follow' || type === 'sticker' ? 'pop' : 'slide',
  };
}
