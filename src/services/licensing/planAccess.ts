import type { PlanLimits, UserEntitlement } from '../../types/faiza.ts';

export type StudioFeatureKey =
  | 'news_card_template'
  | 'news_card_ai'
  | 'news_card_hd_export'
  | 'poster_template'
  | 'poster_ai'
  | 'poster_hd_export'
  | 'logo_template'
  | 'logo_ai_generate'
  | 'logo_multi_reference'
  | 'logo_hd_export'
  | 'logo_svg_export'
  | 'photo_tools';

export interface StudioPlanPreset {
  code: string;
  name: string;
  nameBn: string;
  description: string;
  priceCents: number;
  priceBdt: number;
  badge: string;
  color: string;
  displayOrder: number;
  lifetimeAvailable: boolean;
  durationDays: number | null;
  durationLabel: string;
  durationLabelBn: string;
  billingGroup: 'FREE' | 'PASS' | 'SUBSCRIPTION' | 'LIFETIME';
  limits: PlanLimits;
  features: Array<{ key: string; label: string; enabled: boolean }>;
}

/**
 * Single source of truth for FAIZA AI subscription plans, duration passes,
 * pricing (BDT + USD), and per-studio feature access rules.
 *
 * Existing FREE, PLUS, and PRO codes remain backward-compatible with issued licenses.
 */
export const STUDIO_PLAN_CATALOG: StudioPlanPreset[] = [
  {
    code: 'FREE',
    name: 'FAIZA Free',
    nameBn: 'ফ্রি স্টার্টার',
    description: 'Try essential AI chat plus a curated starter selection of News Card, Poster, and Logo Studio templates.',
    priceCents: 0,
    priceBdt: 0,
    badge: 'Starter',
    color: '#8E9BB2',
    displayOrder: 1,
    lifetimeAvailable: true,
    durationDays: null,
    durationLabel: 'Forever Free',
    durationLabelBn: 'সর্বদা ফ্রি',
    billingGroup: 'FREE',
    limits: {
      dailyMessages: 40,
      dailyVoiceMinutes: 10,
      maxMemories: 25,
      allowedModelTier: 'FAST',
      voiceLiveAccess: false,
      youtubeCommands: false,
      advancedTools: false,
      experimentalFeatures: false,
      priorityProcessing: false,
      customPersonality: false,
      durationDays: null,
      priceBdt: 0,
      billingGroup: 'FREE',
      newsCardMaxTemplates: 6,
      posterMaxTemplates: 8,
      logoMaxTemplates: 2,
      logoDailyGenerations: 1,
      logoMultiReference: false,
      logoVariationsMax: 1,
      aiDesignAccess: false,
      photoToolsAccess: false,
      hdExport: false,
      watermarkFree: false,
      svgExport: false,
      captionPremiumAccess: false,
      captionAiDaily: 5,
      motionV2Presets: 10,
      alertAiAccess: false,
      agenticAccess: false,
      deviceResetDays: 15,
    },
    features: [
      { key: 'basic_chat', label: 'AI Chat (FAST · 40/day) & Voice (10m/day)', enabled: true },
      { key: 'news_starter', label: 'News Card Studio: 6 starter / 250 templates', enabled: true },
      { key: 'poster_starter', label: 'Poster Studio: 8 starter / 272 templates', enabled: true },
      { key: 'caption_starter', label: 'Caption Studio: 2,565+ free · ৳5 Golden unlocks', enabled: true },
      { key: 'motion_starter', label: 'Motion Studio V2: 10 starter / 100 presets', enabled: true },
      { key: 'logo_starter', label: 'Logo Studio: 2 templates & 1 AI logo/day', enabled: true },
      { key: 'utilities_free', label: 'Islamic, Doctor, Business & Retro Games', enabled: true },
      { key: 'memory_free', label: 'Memory (25) · Device reset 1×/15d', enabled: true },
    ],
  },
  {
    code: 'PASS_1D',
    name: '1-Day Creator Pass',
    nameBn: '১ দিনের পাস',
    description: 'Quick 24-hour unlock for urgent campaigns, breaking news cards, Alerts AI, and instant HD exports.',
    priceCents: 25,
    priceBdt: 29,
    badge: '1 Day Pass',
    color: '#38BDF8',
    displayOrder: 2,
    lifetimeAvailable: false,
    durationDays: 1,
    durationLabel: '1 Day',
    durationLabelBn: '১ দিন',
    billingGroup: 'PASS',
    limits: {
      dailyMessages: 120,
      dailyVoiceMinutes: 30,
      maxMemories: 60,
      allowedModelTier: 'SMART',
      voiceLiveAccess: false,
      youtubeCommands: true,
      advancedTools: true,
      experimentalFeatures: false,
      priorityProcessing: false,
      customPersonality: false,
      durationDays: 1,
      priceBdt: 29,
      billingGroup: 'PASS',
      newsCardMaxTemplates: 40,
      posterMaxTemplates: 40,
      logoMaxTemplates: 6,
      logoDailyGenerations: 5,
      logoMultiReference: false,
      logoVariationsMax: 2,
      aiDesignAccess: true,
      photoToolsAccess: true,
      hdExport: true,
      watermarkFree: true,
      svgExport: false,
      captionPremiumAccess: false,
      captionAiDaily: 20,
      motionV2Presets: 25,
      alertAiAccess: true,
      agenticAccess: false,
      deviceResetDays: 15,
    },
    features: [
      { key: 'duration_1d', label: '24h SMART AI (120 msg) & Voice (30m/day)', enabled: true },
      { key: 'news_40', label: 'News Card Studio: 40/250 templates + AI Plan', enabled: true },
      { key: 'poster_40', label: 'Poster Studio: 40/272 templates + AI Design', enabled: true },
      { key: 'caption_1d', label: 'Caption Studio: 20 AI/day (৳5 Golden buy)', enabled: true },
      { key: 'motion_25', label: 'Motion Studio V2: 25 presets + FFmpeg captions', enabled: true },
      { key: 'logo_5', label: 'Logo Studio (6 tpl, 5 AI/d) & Photo/Design Lab', enabled: true },
      { key: 'alerts_1d', label: 'Alerts AI Summary, YouTube & HD PNG Export', enabled: true },
      { key: 'utilities_1d', label: 'Business, Doctor, Islamic, Games · 1×/15d reset', enabled: true },
    ],
  },
  {
    code: 'PASS_7D',
    name: '7-Day Creator Pass',
    nameBn: '৭ দিনের প্ল্যান',
    description: 'Ideal for weekly creators — unlocks ALL Golden Premium captions, Live Voice, Multi-Agent Hub & more.',
    priceCents: 85,
    priceBdt: 99,
    badge: '7 Days',
    color: '#22D3EE',
    displayOrder: 3,
    lifetimeAvailable: false,
    durationDays: 7,
    durationLabel: '7 Days',
    durationLabelBn: '৭ দিন',
    billingGroup: 'PASS',
    limits: {
      dailyMessages: 220,
      dailyVoiceMinutes: 60,
      maxMemories: 120,
      allowedModelTier: 'SMART',
      voiceLiveAccess: true,
      youtubeCommands: true,
      advancedTools: true,
      experimentalFeatures: false,
      priorityProcessing: false,
      customPersonality: true,
      durationDays: 7,
      priceBdt: 99,
      billingGroup: 'PASS',
      newsCardMaxTemplates: 60,
      posterMaxTemplates: 60,
      logoMaxTemplates: 12,
      logoDailyGenerations: 10,
      logoMultiReference: true,
      logoVariationsMax: 3,
      aiDesignAccess: true,
      photoToolsAccess: true,
      hdExport: true,
      watermarkFree: true,
      svgExport: false,
      captionPremiumAccess: true,
      captionAiDaily: 40,
      motionV2Presets: 45,
      alertAiAccess: true,
      agenticAccess: true,
      deviceResetDays: 15,
    },
    features: [
      { key: 'duration_7d', label: '7d SMART AI (220 msg) & Live Voice (60m/d)', enabled: true },
      { key: 'news_60', label: 'News Studio: 60/250 & Poster Studio: 60/272', enabled: true },
      { key: 'caption_gold_7d', label: 'ALL Golden Premium Captions + 40 AI/day', enabled: true },
      { key: 'motion_45', label: 'Motion Studio V2: 45 presets + auto captions', enabled: true },
      { key: 'logo_10', label: 'Logo Studio: Multi-ref & 10 AI/d + Photo Lab', enabled: true },
      { key: 'agents_7d', label: 'Multi-Agent Hub, AI Browser & Deep Research', enabled: true },
      { key: 'alerts_7d', label: 'Alerts AI, Custom Personality & YouTube Ctrl', enabled: true },
      { key: 'hd_export', label: 'Watermark-free HD PNG · Memory 120 · Reset 15d', enabled: true },
    ],
  },
  {
    code: 'PASS_15D',
    name: '15-Day Creator Plan',
    nameBn: '১৫ দিনের প্ল্যান',
    description: 'Half-month power pack with SVG vector export, 80+ studio templates, Golden Captions & 70 Motion presets.',
    priceCents: 150,
    priceBdt: 179,
    badge: '15 Days',
    color: '#2DD4BF',
    displayOrder: 4,
    lifetimeAvailable: false,
    durationDays: 15,
    durationLabel: '15 Days',
    durationLabelBn: '১৫ দিন',
    billingGroup: 'PASS',
    limits: {
      dailyMessages: 320,
      dailyVoiceMinutes: 100,
      maxMemories: 180,
      allowedModelTier: 'SMART',
      voiceLiveAccess: true,
      youtubeCommands: true,
      advancedTools: true,
      experimentalFeatures: false,
      priorityProcessing: false,
      customPersonality: true,
      durationDays: 15,
      priceBdt: 179,
      billingGroup: 'PASS',
      newsCardMaxTemplates: 80,
      posterMaxTemplates: 80,
      logoMaxTemplates: 20,
      logoDailyGenerations: 15,
      logoMultiReference: true,
      logoVariationsMax: 4,
      aiDesignAccess: true,
      photoToolsAccess: true,
      hdExport: true,
      watermarkFree: true,
      svgExport: true,
      captionPremiumAccess: true,
      captionAiDaily: 70,
      motionV2Presets: 70,
      alertAiAccess: true,
      agenticAccess: true,
      deviceResetDays: 15,
    },
    features: [
      { key: 'duration_15d', label: '15d SMART AI (320 msg) & Live Voice (100m/d)', enabled: true },
      { key: 'news_80', label: 'News Studio: 80/250 & Poster Studio: 80/272', enabled: true },
      { key: 'caption_gold_15d', label: 'ALL Golden Premium Captions + 70 AI/day', enabled: true },
      { key: 'motion_70', label: 'Motion Studio V2: 70 presets + timeline FX', enabled: true },
      { key: 'logo_15', label: 'Logo Studio: 20 tpl, Multi-ref & 15 AI/day', enabled: true },
      { key: 'agents_15d', label: 'Agents, AI Browser, Ultron & Deep Research', enabled: true },
      { key: 'svg_hd', label: 'HD PNG + SVG vector export (watermark-free)', enabled: true },
      { key: 'alerts_15d', label: 'Alerts AI, Vision, Memory 180 · Reset 15d', enabled: true },
    ],
  },
  {
    code: 'PLAN_30D',
    name: '30-Day Pro Studio',
    nameBn: '৩০ দিনের প্ল্যান',
    description: 'Most popular monthly plan unlocking ALL 250 News, ALL 272 Posters, ALL 100 Motion V2 & Golden Captions.',
    priceCents: 250,
    priceBdt: 299,
    badge: 'Popular · 30d',
    color: '#60A5FA',
    displayOrder: 5,
    lifetimeAvailable: false,
    durationDays: 30,
    durationLabel: '30 Days',
    durationLabelBn: '৩০ দিন',
    billingGroup: 'SUBSCRIPTION',
    limits: {
      dailyMessages: 500,
      dailyVoiceMinutes: 180,
      maxMemories: 350,
      allowedModelTier: 'SMART',
      voiceLiveAccess: true,
      youtubeCommands: true,
      advancedTools: true,
      experimentalFeatures: false,
      priorityProcessing: true,
      customPersonality: true,
      durationDays: 30,
      priceBdt: 299,
      billingGroup: 'SUBSCRIPTION',
      newsCardMaxTemplates: 9999,
      posterMaxTemplates: 9999,
      logoMaxTemplates: 9999,
      logoDailyGenerations: 25,
      logoMultiReference: true,
      logoVariationsMax: 4,
      aiDesignAccess: true,
      photoToolsAccess: true,
      hdExport: true,
      watermarkFree: true,
      svgExport: true,
      captionPremiumAccess: true,
      captionAiDaily: 120,
      motionV2Presets: 100,
      alertAiAccess: true,
      agenticAccess: true,
      deviceResetDays: 15,
    },
    features: [
      { key: 'duration_30d', label: '30d SMART AI (500 msg) · Priority speed', enabled: true },
      { key: 'news_all', label: 'News Studio: ALL 250 templates (incl. V3 PRO)', enabled: true },
      { key: 'poster_all', label: 'Poster Studio: ALL 272 templates (incl. V3 PRO)', enabled: true },
      { key: 'caption_all_30d', label: 'ALL Golden Premium Captions + 120 AI/day', enabled: true },
      { key: 'motion_all_30d', label: 'Motion Studio V2: ALL 100 presets & captions', enabled: true },
      { key: 'logo_25', label: 'Logo Studio: All tpl & 25 AI/d + Photo Lab', enabled: true },
      { key: 'agents_30d', label: 'Agents, Browser, Ultron, Research & Alerts AI', enabled: true },
      { key: 'svg_hd', label: 'HD / 2K / SVG Export · Memory 350 · Reset 15d', enabled: true },
    ],
  },
  {
    code: 'PLAN_60D',
    name: '2-Month Studio Plan',
    nameBn: '২ মাসের প্ল্যান',
    description: 'Save more with 60 days of DEEP reasoning AI, unrestricted studios, Golden Captions & 100 Motion presets.',
    priceCents: 460,
    priceBdt: 549,
    badge: 'Save · 2 Mo',
    color: '#818CF8',
    displayOrder: 6,
    lifetimeAvailable: false,
    durationDays: 60,
    durationLabel: '2 Months',
    durationLabelBn: '২ মাস',
    billingGroup: 'SUBSCRIPTION',
    limits: {
      dailyMessages: 750,
      dailyVoiceMinutes: 260,
      maxMemories: 600,
      allowedModelTier: 'DEEP',
      voiceLiveAccess: true,
      youtubeCommands: true,
      advancedTools: true,
      experimentalFeatures: false,
      priorityProcessing: true,
      customPersonality: true,
      durationDays: 60,
      priceBdt: 549,
      billingGroup: 'SUBSCRIPTION',
      newsCardMaxTemplates: 9999,
      posterMaxTemplates: 9999,
      logoMaxTemplates: 9999,
      logoDailyGenerations: 35,
      logoMultiReference: true,
      logoVariationsMax: 4,
      aiDesignAccess: true,
      photoToolsAccess: true,
      hdExport: true,
      watermarkFree: true,
      svgExport: true,
      captionPremiumAccess: true,
      captionAiDaily: 200,
      motionV2Presets: 100,
      alertAiAccess: true,
      agenticAccess: true,
      deviceResetDays: 15,
    },
    features: [
      { key: 'duration_60d', label: '60d DEEP AI tier (750 msg) · Live Voice 260m', enabled: true },
      { key: 'all_studios_60d', label: 'ALL 250 News + 272 Poster + 100 Motion V2', enabled: true },
      { key: 'caption_all_60d', label: 'ALL Golden Premium Captions + 200 AI/day', enabled: true },
      { key: 'logo_35', label: 'Logo Studio: 35 AI/d + Multi-ref & Photo Lab', enabled: true },
      { key: 'agents_60d', label: 'Agents, Browser, Ultron, Research & Alerts AI', enabled: true },
      { key: 'tools_60d', label: 'Business, Doctor, Islamic, Vision & YouTube', enabled: true },
      { key: 'svg_hd', label: 'HD / 2K / SVG Export · Memory 600 · Reset 15d', enabled: true },
    ],
  },
  {
    code: 'PLAN_180D',
    name: '6-Month Agency Plan',
    nameBn: '৬ মাসের প্ল্যান',
    description: 'Half-year production suite for agencies, newsrooms, and power creators with early-access labs.',
    priceCents: 1090,
    priceBdt: 1299,
    badge: 'Agency · 6 Mo',
    color: '#A78BFA',
    displayOrder: 7,
    lifetimeAvailable: false,
    durationDays: 180,
    durationLabel: '6 Months',
    durationLabelBn: '৬ মাস',
    billingGroup: 'SUBSCRIPTION',
    limits: {
      dailyMessages: 1500,
      dailyVoiceMinutes: 480,
      maxMemories: 1500,
      allowedModelTier: 'DEEP',
      voiceLiveAccess: true,
      youtubeCommands: true,
      advancedTools: true,
      experimentalFeatures: true,
      priorityProcessing: true,
      customPersonality: true,
      durationDays: 180,
      priceBdt: 1299,
      billingGroup: 'SUBSCRIPTION',
      newsCardMaxTemplates: 9999,
      posterMaxTemplates: 9999,
      logoMaxTemplates: 9999,
      logoDailyGenerations: 50,
      logoMultiReference: true,
      logoVariationsMax: 4,
      aiDesignAccess: true,
      photoToolsAccess: true,
      hdExport: true,
      watermarkFree: true,
      svgExport: true,
      captionPremiumAccess: true,
      captionAiDaily: 400,
      motionV2Presets: 100,
      alertAiAccess: true,
      agenticAccess: true,
      deviceResetDays: 15,
    },
    features: [
      { key: 'duration_180d', label: '180d DEEP AI (1,500 msg) · Live Voice 480m', enabled: true },
      { key: 'all_studios', label: 'ALL 250 News + 272 Poster + 100 Motion V2', enabled: true },
      { key: 'caption_all_180d', label: 'ALL Golden Premium Captions + 400 AI/day', enabled: true },
      { key: 'logo_50', label: 'Logo Studio: 50 AI/d + Multi-ref & Photo Lab', enabled: true },
      { key: 'agents_180d', label: 'Full Agents, Browser, Ultron, Research & Alerts', enabled: true },
      { key: 'svg_hd', label: 'HD / 2K / SVG Export · Memory 1,500', enabled: true },
      { key: 'early_labs', label: 'Priority queue, Early Labs & 1×/15d Reset', enabled: true },
    ],
  },
  {
    code: 'PLAN_365D',
    name: '1-Year Ultimate Plan',
    nameBn: '১ বছরের প্ল্যান',
    description: 'Best value annual pass with unlimited access across every FAIZA AI studio, module & lab all year long.',
    priceCents: 1850,
    priceBdt: 2199,
    badge: 'Best Value · 1Y',
    color: '#F59E0B',
    displayOrder: 8,
    lifetimeAvailable: false,
    durationDays: 365,
    durationLabel: '1 Year',
    durationLabelBn: '১ বছর',
    billingGroup: 'SUBSCRIPTION',
    limits: {
      dailyMessages: 999999,
      dailyVoiceMinutes: 999999,
      maxMemories: 999999,
      allowedModelTier: 'DEEP',
      voiceLiveAccess: true,
      youtubeCommands: true,
      advancedTools: true,
      experimentalFeatures: true,
      priorityProcessing: true,
      customPersonality: true,
      durationDays: 365,
      priceBdt: 2199,
      billingGroup: 'SUBSCRIPTION',
      newsCardMaxTemplates: 9999,
      posterMaxTemplates: 9999,
      logoMaxTemplates: 9999,
      logoDailyGenerations: 100,
      logoMultiReference: true,
      logoVariationsMax: 4,
      aiDesignAccess: true,
      photoToolsAccess: true,
      hdExport: true,
      watermarkFree: true,
      svgExport: true,
      captionPremiumAccess: true,
      captionAiDaily: 999,
      motionV2Presets: 100,
      alertAiAccess: true,
      agenticAccess: true,
      deviceResetDays: 15,
    },
    features: [
      { key: 'duration_365d', label: '365d Unlimited DEEP AI & Live Voice', enabled: true },
      { key: 'unlimited_studios', label: 'ALL 250 News + 272 Poster + 100 Motion V2', enabled: true },
      { key: 'caption_all_365d', label: 'ALL Golden Premium Captions + Unlimited AI', enabled: true },
      { key: 'logo_100', label: 'Logo Studio: 100 AI/d + Multi-ref & Photo Lab', enabled: true },
      { key: 'agents_365d', label: 'Full Agents, Browser, Ultron, Research & Alerts', enabled: true },
      { key: 'svg_hd', label: 'Unlimited Memory · HD / 2K / SVG Export', enabled: true },
      { key: 'early_labs', label: 'VIP Priority, Early Labs & 1×/15d Reset', enabled: true },
    ],
  },
  {
    code: 'PLUS',
    name: 'FAIZA Plus',
    nameBn: 'লাইফটাইম প্লাস',
    description: 'One-time payment lifetime upgrade with live voice, full studios, Golden Captions & Motion V2.',
    priceCents: 2900,
    priceBdt: 3490,
    badge: 'Lifetime Plus',
    color: '#77DDF7',
    displayOrder: 9,
    lifetimeAvailable: true,
    durationDays: null,
    durationLabel: 'Lifetime',
    durationLabelBn: 'লাইফটাইম',
    billingGroup: 'LIFETIME',
    limits: {
      dailyMessages: 500,
      dailyVoiceMinutes: 180,
      maxMemories: 300,
      allowedModelTier: 'SMART',
      voiceLiveAccess: true,
      youtubeCommands: true,
      advancedTools: true,
      experimentalFeatures: false,
      priorityProcessing: false,
      customPersonality: true,
      durationDays: null,
      priceBdt: 3490,
      billingGroup: 'LIFETIME',
      newsCardMaxTemplates: 9999,
      posterMaxTemplates: 9999,
      logoMaxTemplates: 9999,
      logoDailyGenerations: 25,
      logoMultiReference: true,
      logoVariationsMax: 4,
      aiDesignAccess: true,
      photoToolsAccess: true,
      hdExport: true,
      watermarkFree: true,
      svgExport: true,
      captionPremiumAccess: true,
      captionAiDaily: 150,
      motionV2Presets: 100,
      alertAiAccess: true,
      agenticAccess: true,
      deviceResetDays: 15,
    },
    features: [
      { key: 'lifetime_access', label: 'One-time payment · Lifetime SMART AI (500/d)', enabled: true },
      { key: 'all_studios_plus', label: 'ALL 250 News + 272 Poster + 100 Motion V2', enabled: true },
      { key: 'caption_all_plus', label: 'ALL Golden Premium Captions + 150 AI/day', enabled: true },
      { key: 'logo_plus', label: 'Logo Studio (25 AI/d) + Photo & Design Lab', enabled: true },
      { key: 'agents_plus', label: 'Agents, Browser, Ultron, Research & Alerts AI', enabled: true },
      { key: 'voice_conversation', label: 'Live Voice (180m/d) & Custom Personality', enabled: true },
      { key: 'youtube_commands', label: 'YouTube, Vision, Memory 300 & HD/SVG Export', enabled: true },
      { key: 'reset_plus', label: 'Games, Islamic, Doctor, Business · 15d Reset', enabled: true },
    ],
  },
  {
    code: 'PRO',
    name: 'FAIZA Pro',
    nameBn: 'লাইফটাইম প্রো',
    description: 'Flagship lifetime JARVIS edition with unlimited DEEP AI, every studio, Golden Captions, priority & labs.',
    priceCents: 7900,
    priceBdt: 9490,
    badge: 'Lifetime Pro',
    color: '#B78CFF',
    displayOrder: 10,
    lifetimeAvailable: true,
    durationDays: null,
    durationLabel: 'Lifetime',
    durationLabelBn: 'লাইফটাইম',
    billingGroup: 'LIFETIME',
    limits: {
      dailyMessages: 999999,
      dailyVoiceMinutes: 999999,
      maxMemories: 999999,
      allowedModelTier: 'DEEP',
      voiceLiveAccess: true,
      youtubeCommands: true,
      advancedTools: true,
      experimentalFeatures: true,
      priorityProcessing: true,
      customPersonality: true,
      durationDays: null,
      priceBdt: 9490,
      billingGroup: 'LIFETIME',
      newsCardMaxTemplates: 9999,
      posterMaxTemplates: 9999,
      logoMaxTemplates: 9999,
      logoDailyGenerations: 100,
      logoMultiReference: true,
      logoVariationsMax: 4,
      aiDesignAccess: true,
      photoToolsAccess: true,
      hdExport: true,
      watermarkFree: true,
      svgExport: true,
      captionPremiumAccess: true,
      captionAiDaily: 999,
      motionV2Presets: 100,
      alertAiAccess: true,
      agenticAccess: true,
      deviceResetDays: 15,
    },
    features: [
      { key: 'all_plus', label: 'Everything in PLUS · Unlimited Forever', enabled: true },
      { key: 'highest_tier', label: 'Unlimited DEEP AI & Live Voice', enabled: true },
      { key: 'unlimited_studios_pro', label: 'ALL 250 News + 272 Poster + 100 Motion V2', enabled: true },
      { key: 'caption_all_pro', label: 'ALL Golden Premium Captions + Unlimited AI', enabled: true },
      { key: 'logo_pro', label: 'Logo Studio (100 AI/d) + Multi-ref & Photo Lab', enabled: true },
      { key: 'agents_pro', label: 'Full Agents, Browser, Ultron, Research & Alerts', enabled: true },
      { key: 'advanced_memory', label: 'Unlimited Memory · HD / 2K / SVG Export', enabled: true },
      { key: 'priority_processing', label: 'VIP Priority, Early Labs & 1×/15d Reset', enabled: true },
    ],
  },
];

export const FREE_STUDIO_LIMITS = STUDIO_PLAN_CATALOG[0].limits;

export interface EffectiveStudioAccess {
  planCode: string;
  planName: string;
  isPaid: boolean;
  isAdmin: boolean;
  isLifetime: boolean;
  isExpired: boolean;
  durationDays: number | null;
  expiresAt: string | null;
  daysRemaining: number | null;
  newsCardMaxTemplates: number;
  posterMaxTemplates: number;
  logoMaxTemplates: number;
  logoDailyGenerations: number;
  logoMultiReference: boolean;
  logoVariationsMax: number;
  aiDesignAccess: boolean;
  photoToolsAccess: boolean;
  hdExport: boolean;
  watermarkFree: boolean;
  svgExport: boolean;
  captionPremiumAccess: boolean;
  captionAiDaily: number;
  motionV2Presets: number;
  alertAiAccess: boolean;
  agenticAccess: boolean;
  deviceResetDays: number;
}

export function getPlanPresetByCode(code?: string | null): StudioPlanPreset | undefined {
  if (!code) return undefined;
  const upper = code.toUpperCase();
  return STUDIO_PLAN_CATALOG.find((p) => p.code === upper);
}

export function computeLicenseExpiry(params: {
  activationDate: string | Date;
  isLifetime: boolean;
  durationDays?: number | null;
  nowMs?: number;
}): { expiresAt: string | null; daysRemaining: number | null; isExpired: boolean } {
  const days = typeof params.durationDays === 'number' && params.durationDays > 0 ? params.durationDays : null;
  if (params.isLifetime || !days) {
    return { expiresAt: null, daysRemaining: null, isExpired: false };
  }
  const startMs =
    params.activationDate instanceof Date
      ? params.activationDate.getTime()
      : new Date(params.activationDate).getTime();
  if (!Number.isFinite(startMs)) {
    return { expiresAt: null, daysRemaining: null, isExpired: false };
  }
  const expiryMs = startMs + days * 24 * 60 * 60 * 1000;
  const now = params.nowMs ?? Date.now();
  const remainingMs = expiryMs - now;
  const isExpired = remainingMs <= 0;
  const daysRemaining = isExpired ? 0 : Math.ceil(remainingMs / (24 * 60 * 60 * 1000));
  return {
    expiresAt: new Date(expiryMs).toISOString(),
    daysRemaining,
    isExpired,
  };
}

export function getEffectiveStudioAccess(
  entitlement?: UserEntitlement | null,
  isAdmin = false
): EffectiveStudioAccess {
  if (isAdmin) {
    return {
      planCode: entitlement?.effectivePlanCode || 'ADMIN',
      planName: 'Admin Full Access',
      isPaid: true,
      isAdmin: true,
      isLifetime: true,
      isExpired: false,
      durationDays: null,
      expiresAt: null,
      daysRemaining: null,
      newsCardMaxTemplates: 9999,
      posterMaxTemplates: 9999,
      logoMaxTemplates: 9999,
      logoDailyGenerations: 9999,
      logoMultiReference: true,
      logoVariationsMax: 4,
      aiDesignAccess: true,
      photoToolsAccess: true,
      hdExport: true,
      watermarkFree: true,
      svgExport: true,
      captionPremiumAccess: true,
      captionAiDaily: 999,
      motionV2Presets: 100,
      alertAiAccess: true,
      agenticAccess: true,
      deviceResetDays: 15,
    };
  }

  const code = (entitlement?.effectivePlanCode || 'FREE').toUpperCase();
  const preset = getPlanPresetByCode(code) || STUDIO_PLAN_CATALOG[0];
  const rawLimits = entitlement?.limits;

  const isExpired = Boolean(entitlement?.isExpired);
  const resolvedLimits: PlanLimits = isExpired
    ? FREE_STUDIO_LIMITS
    : {
        ...preset.limits,
        ...(rawLimits || {}),
      };

  const isPaid = !isExpired && code !== 'FREE';
  const durationDays =
    typeof resolvedLimits.durationDays === 'number' && resolvedLimits.durationDays > 0
      ? resolvedLimits.durationDays
      : preset.durationDays;

  return {
    planCode: isExpired ? 'FREE' : code,
    planName: isExpired ? 'FAIZA Free (Expired)' : entitlement?.effectivePlanName || preset.name,
    isPaid,
    isAdmin: false,
    isLifetime: Boolean(entitlement?.isLifetime) && !durationDays,
    isExpired,
    durationDays: durationDays ?? null,
    expiresAt: entitlement?.expiresAt ?? null,
    daysRemaining: entitlement?.daysRemaining ?? null,
    newsCardMaxTemplates: resolvedLimits.newsCardMaxTemplates ?? (isPaid ? 9999 : 6),
    posterMaxTemplates: resolvedLimits.posterMaxTemplates ?? (isPaid ? 9999 : 8),
    logoMaxTemplates: resolvedLimits.logoMaxTemplates ?? (isPaid ? 9999 : 2),
    logoDailyGenerations: resolvedLimits.logoDailyGenerations ?? (isPaid ? 25 : 1),
    logoMultiReference: resolvedLimits.logoMultiReference ?? isPaid,
    logoVariationsMax: resolvedLimits.logoVariationsMax ?? (isPaid ? 4 : 1),
    aiDesignAccess: resolvedLimits.aiDesignAccess ?? isPaid,
    photoToolsAccess: resolvedLimits.photoToolsAccess ?? (resolvedLimits.advancedTools || isPaid),
    hdExport: resolvedLimits.hdExport ?? isPaid,
    watermarkFree: resolvedLimits.watermarkFree ?? isPaid,
    svgExport: resolvedLimits.svgExport ?? (isPaid && (durationDays === null || durationDays >= 15)),
    captionPremiumAccess:
      resolvedLimits.captionPremiumAccess ?? (isPaid && code !== 'PASS_1D'),
    captionAiDaily: resolvedLimits.captionAiDaily ?? (isPaid ? 40 : 5),
    motionV2Presets: resolvedLimits.motionV2Presets ?? (isPaid ? 45 : 10),
    alertAiAccess: resolvedLimits.alertAiAccess ?? isPaid,
    agenticAccess: resolvedLimits.agenticAccess ?? (isPaid && code !== 'PASS_1D'),
    deviceResetDays: resolvedLimits.deviceResetDays ?? 15,
  };
}

export function isNewsTemplateUnlocked(
  index: number,
  entitlement?: UserEntitlement | null,
  isAdmin = false
): boolean {
  if (isAdmin) return true;
  const access = getEffectiveStudioAccess(entitlement, isAdmin);
  return index < access.newsCardMaxTemplates;
}

export function isPosterTemplateUnlocked(
  index: number,
  entitlement?: UserEntitlement | null,
  isAdmin = false
): boolean {
  if (isAdmin) return true;
  const access = getEffectiveStudioAccess(entitlement, isAdmin);
  return index < access.posterMaxTemplates;
}

export function isLogoTemplateUnlocked(
  index: number,
  entitlement?: UserEntitlement | null,
  isAdmin = false
): boolean {
  if (isAdmin) return true;
  const access = getEffectiveStudioAccess(entitlement, isAdmin);
  return index < access.logoMaxTemplates;
}

export function canUseStudioFeature(
  feature: StudioFeatureKey,
  entitlement?: UserEntitlement | null,
  isAdmin = false,
  templateIndex = 0
): boolean {
  if (isAdmin) return true;
  const access = getEffectiveStudioAccess(entitlement, isAdmin);
  switch (feature) {
    case 'news_card_template':
      return templateIndex < access.newsCardMaxTemplates;
    case 'news_card_ai':
    case 'poster_ai':
      return access.aiDesignAccess;
    case 'news_card_hd_export':
    case 'poster_hd_export':
    case 'logo_hd_export':
      return access.hdExport;
    case 'poster_template':
      return templateIndex < access.posterMaxTemplates;
    case 'logo_template':
      return templateIndex < access.logoMaxTemplates;
    case 'logo_ai_generate':
      return access.logoDailyGenerations > 0;
    case 'logo_multi_reference':
      return access.logoMultiReference;
    case 'logo_svg_export':
      return access.svgExport;
    case 'photo_tools':
      return access.photoToolsAccess;
    default:
      return false;
  }
}

export function getRequiredPlanLabel(feature: StudioFeatureKey): string {
  switch (feature) {
    case 'logo_svg_export':
      return '15-Day Plan or higher';
    case 'logo_multi_reference':
      return '7-Day Plan or higher';
    case 'news_card_template':
    case 'poster_template':
    case 'logo_template':
      return '1-Day Pass or higher';
    case 'news_card_ai':
    case 'poster_ai':
    case 'news_card_hd_export':
    case 'poster_hd_export':
    case 'logo_hd_export':
    case 'photo_tools':
    default:
      return '1-Day Pass (৳29) or higher';
  }
}

export function formatPlanPriceBdt(priceBdt?: number | null, priceCents?: number): string {
  if (typeof priceBdt === 'number') {
    if (priceBdt <= 0) return '৳0';
    return `৳${priceBdt.toLocaleString('en-US')}`;
  }
  if (typeof priceCents === 'number' && priceCents <= 0) return '৳0';
  if (typeof priceCents === 'number') {
    const approxBdt = Math.round((priceCents / 100) * 120);
    return `৳${approxBdt.toLocaleString('en-US')}`;
  }
  return '৳0';
}

export function getRemainingDaysLabel(entitlement?: UserEntitlement | null): string {
  if (!entitlement) return 'Free Starter';
  if (entitlement.isExpired) return 'Expired · Free';
  if (entitlement.isLifetime) return 'Lifetime Active';
  if (typeof entitlement.daysRemaining === 'number') {
    if (entitlement.daysRemaining <= 1) return 'Expires today';
    return `${entitlement.daysRemaining} days left`;
  }
  return entitlement.effectivePlanCode === 'FREE' ? 'Free Starter' : 'Active';
}
