export type RetroBackgroundMode = 'solid' | 'gradient2' | 'gradient3' | 'radial';

export type RetroFontId =
  | 'vt323'
  | 'press-start'
  | 'pixel-operator'
  | 'pixelify'
  | 'noto-bengali'
  | 'caveat';

export type RetroTextAlign = 'left' | 'center' | 'right';

export type RetroImagePlacement = 'center' | 'signature' | 'statusbar' | 'custom';

export type RetroImageBlend = 'retro-mono' | 'multiply' | 'normal';

export type RetroClockFormat = '12h' | '24h';

export type RetroExportFormat = 'png' | 'jpeg';

export type RetroExportScope = 'screen' | 'framed';

export type RetroExportPreset = 'standard' | 'high' | 'wallpaper' | 'custom';

export type RetroLayerId = 'background' | 'effects' | 'statusbar' | 'image' | 'message' | 'footer';

export interface RetroBackgroundConfig {
  mode: RetroBackgroundMode;
  color1: string;
  color2: string;
  color3: string;
  angle: number; // 0..360
  brightness: number; // 40..160 (%)
  themeId: string;
}

export interface RetroTextConfig {
  content: string;
  fontId: RetroFontId;
  align: RetroTextAlign;
  fontSize: number; // px relative to screen width
  lineHeight: number; // 1.0..2.2
  letterSpacing: number; // -2..8 px
  offsetX: number; // -120..120 px
  offsetY: number; // -140..140 px
  color: string;
  bold: boolean;
  pixelEffect: boolean;
  visible: boolean;
}

export interface RetroFooterConfig {
  signature: string;
  signatureFontId: RetroFontId;
  signatureSize: number; // px
  signatureOffsetX: number; // -100..100
  signatureOffsetY: number; // -40..40
  signatureColor: string;
  signatureVisible: boolean;
  menuLabel: string;
  backLabel: string;
  showSoftkeys: boolean;
  visible: boolean;
}

export interface RetroStatusBarConfig {
  visible: boolean;
  showSignal: boolean;
  signalStrength: number; // 0..4
  showNetwork: boolean;
  networkLabel: string; // e.g. '2G', 'E', '3G', '4G'
  showMessage: boolean;
  showBattery: boolean;
  batteryPercent: number; // 0..100
  showBatteryPercent: boolean;
  showClock: boolean;
  clockFormat: RetroClockFormat;
  clockValue: string; // HH:mm in 24h source
  useLiveClock: boolean;
  iconColor: string;
  scale: number; // 0.7..1.4
}

export interface RetroUploadedImage {
  dataUrl: string;
  name: string;
  placement: RetroImagePlacement;
  size: number; // px (24..260)
  offsetX: number; // -160..160
  offsetY: number; // -200..200
  rotation: number; // -180..180 deg
  opacity: number; // 0.1..1.0
  blendMode: RetroImageBlend;
  visible: boolean;
}

export interface RetroEffectsConfig {
  visible: boolean;
  borderRadius: number; // 0..72 px
  screenWidth: number; // 260..540 px
  screenHeight: number; // 280..620 px
  padding: number; // 12..56 px
  textShadow: number; // 0..6
  pixelGrid: number; // 0..100
  screenTexture: number; // 0..100
  scanlines: number; // 0..100
  noise: number; // 0..100
  brightness: number; // 50..150 (%)
  contrast: number; // 60..160 (%)
  screenGlow: number; // 0..100
  vintageDistortion: number; // 0..100 (barrel pillow curvature)
  blackBackdrop: boolean;
  backdropColor: string;
  perspectiveX: number; // -20..20 deg
  perspectiveY: number; // -20..20 deg
}

export interface RetroSmsDesign {
  name: string;
  background: RetroBackgroundConfig;
  text: RetroTextConfig;
  footer: RetroFooterConfig;
  statusBar: RetroStatusBarConfig;
  image: RetroUploadedImage | null;
  effects: RetroEffectsConfig;
}

export interface RetroThemePreset {
  id: string;
  name: string;
  background: Omit<RetroBackgroundConfig, 'themeId'>;
  textColor: string;
  accentHex: string;
  description: string;
}

export interface RetroTemplatePreset {
  id: string;
  name: string;
  category: string;
  patch: Partial<{
    name: string;
    background: Partial<RetroBackgroundConfig>;
    text: Partial<RetroTextConfig>;
    footer: Partial<RetroFooterConfig>;
    statusBar: Partial<RetroStatusBarConfig>;
    effects: Partial<RetroEffectsConfig>;
  }>;
}

export interface SavedRetroDesign {
  id: string;
  name: string;
  savedAt: string;
  design: RetroSmsDesign;
}

export interface RetroExportSettings {
  format: RetroExportFormat;
  scope: RetroExportScope;
  preset: RetroExportPreset;
  customWidth: number;
  customHeight: number;
  jpgQuality: number;
}
