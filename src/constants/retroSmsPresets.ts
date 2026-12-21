import type {
  RetroBackgroundConfig,
  RetroFontId,
  RetroSmsDesign,
  RetroTemplatePreset,
  RetroThemePreset,
} from '../types/retroSms.ts';

export interface RetroFontOption {
  id: RetroFontId;
  label: string;
  family: string;
  hint: string;
}

export const RETRO_FONT_OPTIONS: RetroFontOption[] = [
  {
    id: 'pixelify',
    label: 'Pixelify + Bengali',
    family: "'Pixelify Sans', 'Noto Sans Bengali', sans-serif",
    hint: 'Chunky retro pixels with clean Bengali shaping',
  },
  {
    id: 'vt323',
    label: 'VT323 Terminal',
    family: "'VT323', 'Noto Sans Bengali', monospace",
    hint: 'Tall vintage Nokia / CRT terminal feel',
  },
  {
    id: 'press-start',
    label: 'Press Start 2P',
    family: "'Press Start 2P', 'Noto Sans Bengali', monospace",
    hint: 'Classic 8-bit bitmap display',
  },
  {
    id: 'pixel-operator',
    label: 'Silkscreen Pixel',
    family: "'Silkscreen', 'Noto Sans Bengali', monospace",
    hint: 'Sharp Pixel Operator-style LCD glyphs',
  },
  {
    id: 'noto-bengali',
    label: 'Noto Sans Bengali',
    family: "'Noto Sans Bengali', 'Plus Jakarta Sans', sans-serif",
    hint: 'Maximum Bengali legibility and bold conjuncts',
  },
  {
    id: 'caveat',
    label: 'Hand Signature',
    family: "'Caveat', 'Noto Sans Bengali', cursive",
    hint: 'Soft handwritten style for bottom signatures',
  },
];

export function getRetroFontFamily(fontId: RetroFontId): string {
  return (
    RETRO_FONT_OPTIONS.find((f) => f.id === fontId)?.family ||
    "'Pixelify Sans', 'Noto Sans Bengali', sans-serif"
  );
}

export const RETRO_THEME_PRESETS: RetroThemePreset[] = [
  {
    id: 'nokia-orange',
    name: 'Classic Nokia Orange',
    description: 'Warm amber-orange backlit LCD from the reference screen',
    accentHex: '#FF9800',
    textColor: '#0B0702',
    background: {
      mode: 'radial',
      color1: '#FFC91C',
      color2: '#FF9500',
      color3: '#E46A00',
      angle: 180,
      brightness: 100,
    },
  },
  {
    id: 'amber-gold',
    name: 'Amber Gold',
    description: 'Rich honey-gold phosphor glow',
    accentHex: '#F59E0B',
    textColor: '#140C00',
    background: {
      mode: 'radial',
      color1: '#FFE066',
      color2: '#F5A623',
      color3: '#B45309',
      angle: 165,
      brightness: 100,
    },
  },
  {
    id: 'vintage-green',
    name: 'Vintage Green',
    description: 'Authentic Nokia 3310 olive-lime LCD',
    accentHex: '#86B300',
    textColor: '#111A06',
    background: {
      mode: 'radial',
      color1: '#B8D470',
      color2: '#9AB855',
      color3: '#748F3A',
      angle: 180,
      brightness: 100,
    },
  },
  {
    id: 'neon-green',
    name: 'Neon Green',
    description: 'High-contrast emerald retro matrix screen',
    accentHex: '#22C55E',
    textColor: '#031208',
    background: {
      mode: 'gradient2',
      color1: '#6EFF9A',
      color2: '#16C65A',
      color3: '#059669',
      angle: 160,
      brightness: 98,
    },
  },
  {
    id: 'retro-yellow',
    name: 'Retro Yellow',
    description: 'Sunny warm canary LCD panel',
    accentHex: '#EAB308',
    textColor: '#121000',
    background: {
      mode: 'radial',
      color1: '#FFF066',
      color2: '#F7C927',
      color3: '#C89200',
      angle: 180,
      brightness: 100,
    },
  },
  {
    id: 'dark-amber',
    name: 'Dark Amber',
    description: 'Deep burnt copper phosphor screen',
    accentHex: '#D97706',
    textColor: '#FFE0A3',
    background: {
      mode: 'gradient3',
      color1: '#451A03',
      color2: '#2B1002',
      color3: '#140700',
      angle: 145,
      brightness: 105,
    },
  },
  {
    id: 'blood-orange',
    name: 'Blood Orange',
    description: 'Bold sunset crimson-tangerine backlight',
    accentHex: '#F97316',
    textColor: '#0D0400',
    background: {
      mode: 'radial',
      color1: '#FF9B26',
      color2: '#F9530B',
      color3: '#B91C1C',
      angle: 180,
      brightness: 100,
    },
  },
  {
    id: 'classic-mono',
    name: 'Classic Monochrome',
    description: 'Silver-gray backlit monochrome display',
    accentHex: '#9CA3AF',
    textColor: '#111317',
    background: {
      mode: 'radial',
      color1: '#E5E7EB',
      color2: '#CBD5E1',
      color3: '#94A3B8',
      angle: 180,
      brightness: 100,
    },
  },
];

export const DEFAULT_BENGALI_SMS = `সময় না কাটলে
চুপ দিয়ে যা খান
তবুও একজনের
কথা অন্য জনকে
লাগবেন nah`;

export const DEFAULT_RETRO_DESIGN: RetroSmsDesign = {
  name: 'Classic Orange Nokia',
  background: {
    mode: 'radial',
    color1: '#FFC91C',
    color2: '#FF9500',
    color3: '#E46A00',
    angle: 180,
    brightness: 100,
    themeId: 'nokia-orange',
  },
  text: {
    content: DEFAULT_BENGALI_SMS,
    fontId: 'pixelify',
    align: 'center',
    fontSize: 28,
    lineHeight: 1.55,
    letterSpacing: 0.2,
    offsetX: 0,
    offsetY: 0,
    color: '#0B0702',
    bold: true,
    pixelEffect: true,
    visible: true,
  },
  footer: {
    signature: 'Tukutuku',
    signatureFontId: 'pixelify',
    signatureSize: 22,
    signatureOffsetX: 0,
    signatureOffsetY: 0,
    signatureColor: '#0B0702',
    signatureVisible: true,
    menuLabel: 'Menu',
    backLabel: 'Back',
    showSoftkeys: true,
    visible: true,
  },
  statusBar: {
    visible: true,
    showSignal: true,
    signalStrength: 4,
    showNetwork: false,
    networkLabel: '2G',
    showMessage: true,
    showBattery: true,
    batteryPercent: 85,
    showBatteryPercent: false,
    showClock: true,
    clockFormat: '24h',
    clockValue: '10:34',
    useLiveClock: false,
    iconColor: '#0B0702',
    scale: 1,
  },
  image: null,
  effects: {
    visible: true,
    borderRadius: 28,
    screenWidth: 400,
    screenHeight: 400,
    padding: 26,
    textShadow: 1,
    pixelGrid: 12,
    screenTexture: 16,
    scanlines: 8,
    noise: 8,
    brightness: 102,
    contrast: 106,
    screenGlow: 36,
    vintageDistortion: 62,
    blackBackdrop: true,
    backdropColor: '#000000',
    perspectiveX: 0,
    perspectiveY: 0,
  },
};

export const RETRO_TEMPLATE_PRESETS: RetroTemplatePreset[] = [
  {
    id: 'classic-orange-nokia',
    name: 'Classic Orange Nokia',
    category: 'Reference',
    patch: {
      name: 'Classic Orange Nokia',
      background: { ...RETRO_THEME_PRESETS[0].background, themeId: 'nokia-orange' },
      text: {
        content: DEFAULT_BENGALI_SMS,
        color: '#0B0702',
        fontId: 'pixelify',
        fontSize: 28,
        lineHeight: 1.55,
        bold: true,
        pixelEffect: true,
        align: 'center',
      },
      footer: {
        signature: 'Tukutuku',
        signatureColor: '#0B0702',
        signatureFontId: 'pixelify',
        menuLabel: 'Menu',
        backLabel: 'Back',
        signatureVisible: true,
        showSoftkeys: true,
      },
      statusBar: { iconColor: '#0B0702', clockValue: '10:34', showSignal: true, showMessage: true, showBattery: true },
      effects: { vintageDistortion: 62, blackBackdrop: true, screenGlow: 36, pixelGrid: 12, scanlines: 8 },
    },
  },
  {
    id: 'bengali-sad-sms',
    name: 'Bengali Sad SMS',
    category: 'Mood',
    patch: {
      name: 'Bengali Sad SMS',
      background: { mode: 'radial', color1: '#FFB347', color2: '#E07A00', color3: '#9C4200', angle: 180, brightness: 94, themeId: 'amber-gold' },
      text: {
        content: 'নীরবতা অনেক কথা বলে\nযদি কেউ শুনতে জানে\nসবাই ব্যস্ত নিজের মতো\nকে রাখে কার খবর আর',
        color: '#0A0602',
        fontId: 'noto-bengali',
        fontSize: 24,
        lineHeight: 1.72,
        bold: true,
        align: 'center',
      },
      footer: { signature: 'Broken Heart', signatureColor: '#0A0602', signatureFontId: 'caveat', menuLabel: 'Menu', backLabel: 'Back' },
      statusBar: { iconColor: '#0A0602', clockValue: '02:17', signalStrength: 2 },
      effects: { screenGlow: 28, scanlines: 18, noise: 16, vintageDistortion: 55 },
    },
  },
  {
    id: 'love-message',
    name: 'Love Message',
    category: 'Romantic',
    patch: {
      name: 'Love Message',
      background: { mode: 'gradient2', color1: '#FFD54F', color2: '#FF7043', color3: '#E64A19', angle: 150, brightness: 102, themeId: 'blood-orange' },
      text: {
        content: 'তোমার হাসিতেই\nআমার সকাল শুরু\nতুমি পাশে থাকলে\nপৃথিবীটা সুন্দর লাগে',
        color: '#170602',
        fontId: 'noto-bengali',
        fontSize: 25,
        lineHeight: 1.7,
        bold: true,
        align: 'center',
      },
      footer: { signature: 'Yours Forever', signatureColor: '#170602', signatureFontId: 'caveat', menuLabel: 'Read', backLabel: 'Save' },
      statusBar: { iconColor: '#170602', clockValue: '21:14', showMessage: true, signalStrength: 4 },
      effects: { screenGlow: 42, vintageDistortion: 50, scanlines: 6 },
    },
  },
  {
    id: 'attitude-sms',
    name: 'Attitude SMS',
    category: 'Bold',
    patch: {
      name: 'Attitude SMS',
      background: { mode: 'radial', color1: '#FF9800', color2: '#F4511E', color3: '#9E1B0B', angle: 180, brightness: 100, themeId: 'blood-orange' },
      text: {
        content: 'সময় না কাটলে কাটা\nচামুচ দিয়ে চা খান\nতবুও একজনের\nকথা অন্য জনকে\nলাগাবেন nah',
        color: '#090400',
        fontId: 'pixelify',
        fontSize: 27,
        lineHeight: 1.56,
        bold: true,
        pixelEffect: true,
        align: 'center',
      },
      footer: { signature: 'No Excuses', signatureColor: '#090400', signatureFontId: 'pixel-operator', menuLabel: 'Menu', backLabel: 'Back' },
      statusBar: { iconColor: '#090400', clockValue: '11:11', batteryPercent: 100 },
      effects: { contrast: 115, screenGlow: 40, vintageDistortion: 64 },
    },
  },
  {
    id: 'fsl-trader-signature',
    name: 'FSL Trader Signature',
    category: 'Creator',
    patch: {
      name: 'FSL Trader Signature',
      background: { mode: 'gradient3', color1: '#451A03', color2: '#1C0A00', color3: '#090400', angle: 160, brightness: 108, themeId: 'dark-amber' },
      text: {
        content: 'PATIENCE PAYS\nDISCIPLINE WINS\n\nFollow the chart.\nRespect the risk.',
        color: '#FFBF47',
        fontId: 'vt323',
        fontSize: 31,
        lineHeight: 1.32,
        letterSpacing: 1,
        bold: false,
        align: 'center',
      },
      footer: { signature: 'FSL TRADER', signatureColor: '#FFA000', signatureFontId: 'pixel-operator', signatureSize: 18, menuLabel: 'Trades', backLabel: 'Exit' },
      statusBar: { iconColor: '#FFBF47', clockValue: '09:30', showNetwork: true, networkLabel: '4G', showBatteryPercent: true },
      effects: { screenGlow: 45, scanlines: 24, pixelGrid: 18, vintageDistortion: 44 },
    },
  },
  {
    id: 'faiza-ai-retro',
    name: 'FAIZA AI Retro',
    category: 'Brand',
    patch: {
      name: 'FAIZA AI Retro',
      background: { mode: 'radial', color1: '#FFC933', color2: '#FF8A00', color3: '#CC5500', angle: 180, brightness: 100, themeId: 'nokia-orange' },
      text: {
        content: 'HELLO HUMAN.\nFAIZA AI ONLINE.\n\nDeveloped by\nFaisal Ahmed',
        color: '#0A0600',
        fontId: 'pixel-operator',
        fontSize: 22,
        lineHeight: 1.6,
        letterSpacing: 0.4,
        bold: true,
        align: 'center',
      },
      footer: { signature: 'FAIZA AI', signatureColor: '#0A0600', signatureFontId: 'pixel-operator', signatureSize: 16, menuLabel: 'Chat', backLabel: 'Sleep' },
      statusBar: { iconColor: '#0A0600', clockValue: '20:26', showNetwork: true, networkLabel: 'AI', signalStrength: 4 },
      effects: { scanlines: 14, pixelGrid: 20, screenGlow: 34, vintageDistortion: 58 },
    },
  },
  {
    id: 'vintage-green',
    name: 'Vintage Green',
    category: 'Classic',
    patch: {
      name: 'Vintage Green',
      background: { ...RETRO_THEME_PRESETS[2].background, themeId: 'vintage-green' },
      text: {
        content: '1 New Message\n\nCall me when\nyou are free!\n- Old Friend',
        color: '#111A06',
        fontId: 'vt323',
        fontSize: 32,
        lineHeight: 1.32,
        bold: false,
        align: 'center',
      },
      footer: { signature: 'Nokia 3310', signatureColor: '#111A06', signatureFontId: 'pixel-operator', signatureSize: 15, menuLabel: 'Options', backLabel: 'Clear' },
      statusBar: { iconColor: '#111A06', clockValue: '16:45', signalStrength: 3, showMessage: true },
      effects: { pixelGrid: 28, screenTexture: 22, scanlines: 12, screenGlow: 20, vintageDistortion: 46 },
    },
  },
  {
    id: 'black-and-amber',
    name: 'Black & Amber',
    category: 'Dark',
    patch: {
      name: 'Black & Amber',
      background: { ...RETRO_THEME_PRESETS[5].background, themeId: 'dark-amber' },
      text: {
        content: 'রাত যত গভীর হয়\nস্বপ্ন তত স্পষ্ট হয়।\n\nKeep building.',
        color: '#FFB833',
        fontId: 'pixelify',
        fontSize: 25,
        lineHeight: 1.62,
        bold: true,
        align: 'center',
      },
      footer: { signature: 'Faisal Ahmed', signatureColor: '#FFA000', signatureFontId: 'vt323', signatureSize: 24, menuLabel: 'Menu', backLabel: 'Lock' },
      statusBar: { iconColor: '#FFB833', clockValue: '03:14', showBatteryPercent: true, batteryPercent: 42 },
      effects: { scanlines: 20, pixelGrid: 18, noise: 12, screenGlow: 42, vintageDistortion: 48 },
    },
  },
  {
    id: 'minimal-pixel',
    name: 'Minimal Pixel',
    category: 'Minimal',
    patch: {
      name: 'Minimal Pixel',
      background: { ...RETRO_THEME_PRESETS[7].background, themeId: 'classic-mono' },
      text: {
        content: 'Less noise.\nMore focus.',
        color: '#111317',
        fontId: 'press-start',
        fontSize: 18,
        lineHeight: 1.9,
        letterSpacing: 0.6,
        bold: false,
        align: 'center',
      },
      footer: { signature: 'Studio', signatureColor: '#111317', signatureFontId: 'pixel-operator', signatureSize: 14, menuLabel: 'Menu', backLabel: 'Back' },
      statusBar: { iconColor: '#111317', clockValue: '08:00', showMessage: false, signalStrength: 4 },
      effects: { pixelGrid: 16, scanlines: 6, screenGlow: 14, vintageDistortion: 26, borderRadius: 20 },
    },
  },
  {
    id: 'custom-blank-screen',
    name: 'Custom Blank Screen',
    category: 'Blank',
    patch: {
      name: 'Untitled Design',
      background: { ...RETRO_THEME_PRESETS[0].background, themeId: 'nokia-orange' },
      text: {
        content: 'Write your message here...',
        color: '#0B0702',
        fontId: 'pixelify',
        fontSize: 26,
        lineHeight: 1.6,
        bold: true,
        align: 'center',
      },
      footer: { signature: 'Your Name', signatureColor: '#0B0702', signatureFontId: 'pixelify', menuLabel: 'Menu', backLabel: 'Back' },
      statusBar: { iconColor: '#0B0702', clockValue: '12:00', showMessage: true, signalStrength: 4, batteryPercent: 100 },
      effects: { vintageDistortion: 55, screenGlow: 30, pixelGrid: 10, scanlines: 6 },
    },
  },
];

export function buildScreenBackgroundCss(bg: RetroBackgroundConfig): string {
  const c1 = bg.color1 || '#FFC91C';
  const c2 = bg.color2 || '#FF9500';
  const c3 = bg.color3 || '#E46A00';
  const angle = Number.isFinite(bg.angle) ? bg.angle : 180;

  switch (bg.mode) {
    case 'solid':
      return c2 || c1;
    case 'gradient2':
      return `linear-gradient(${angle}deg, ${c1} 0%, ${c2} 100%)`;
    case 'gradient3':
      return `linear-gradient(${angle}deg, ${c1} 0%, ${c2} 52%, ${c3} 100%)`;
    case 'radial':
    default:
      return `radial-gradient(ellipse 76% 74% at 50% 50%, ${c1} 0%, ${c2} 58%, ${c3} 100%)`;
  }
}

export function formatRetroClock(clockValue: string, format: '12h' | '24h'): string {
  const cleaned = (clockValue || '10:34').trim();
  const match = cleaned.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return cleaned.slice(0, 8);
  const h = Math.min(23, Math.max(0, Number(match[1])));
  const m = Math.min(59, Math.max(0, Number(match[2])));
  const mm = String(m).padStart(2, '0');
  if (format === '24h') {
    return `${String(h).padStart(2, '0')}:${mm}`;
  }
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm} ${suffix}`;
}

export function getBatteryBars(percent: number): number {
  const p = Math.max(0, Math.min(100, percent));
  if (p <= 8) return 0;
  if (p <= 30) return 1;
  if (p <= 55) return 2;
  if (p <= 80) return 3;
  return 4;
}

export function applyTemplateToDesign(
  current: RetroSmsDesign,
  template: RetroTemplatePreset
): RetroSmsDesign {
  return {
    ...current,
    name: template.patch.name ?? current.name,
    background: { ...current.background, ...(template.patch.background || {}) },
    text: { ...current.text, ...(template.patch.text || {}) },
    footer: { ...current.footer, ...(template.patch.footer || {}) },
    statusBar: { ...current.statusBar, ...(template.patch.statusBar || {}) },
    effects: { ...current.effects, ...(template.patch.effects || {}) },
  };
}

export function cloneDesign(design: RetroSmsDesign): RetroSmsDesign {
  return {
    name: design.name,
    background: { ...design.background },
    text: { ...design.text },
    footer: { ...design.footer },
    statusBar: { ...design.statusBar },
    image: design.image ? { ...design.image } : null,
    effects: { ...design.effects },
  };
}

/**
 * Generates an authentic barrel-curved pillow SVG path in objectBoundingBox (0..1) coordinates
 * matching the classic curved orange Nokia LCD screen shape.
 */
export function buildBarrelClipPathD(distortionPercent: number): string {
  const d = Math.max(0, Math.min(100, distortionPercent)) / 100;
  // Subtle inset at corners while edges bow outward to 0/1
  const insetX = Number((0.055 * d).toFixed(4));
  const insetY = Number((0.042 * d).toFixed(4));
  const topCtrlY = Number((-0.024 * d).toFixed(4));
  const bottomCtrlY = Number((1 + 0.024 * d).toFixed(4));
  const leftCtrlX = Number((-0.028 * d).toFixed(4));
  const rightCtrlX = Number((1 + 0.028 * d).toFixed(4));

  return [
    `M ${insetX} ${insetY}`,
    `Q 0.5 ${topCtrlY} ${1 - insetX} ${insetY}`,
    `Q ${rightCtrlX} 0.5 ${1 - insetX} ${1 - insetY}`,
    `Q 0.5 ${bottomCtrlY} ${insetX} ${1 - insetY}`,
    `Q ${leftCtrlX} 0.5 ${insetX} ${insetY}`,
    'Z',
  ].join(' ');
}
