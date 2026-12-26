import { FAIZA_THEME_COLORS } from '../../constants/themes.ts';
import type {
  SensitiveActionDef,
  SettingOptionMeta,
  SettingRegistryEntry,
} from '../../types/appControl.ts';

const THEME_COLOR_ALIAS_EXTRAS: Record<string, string[]> = {
  violet: ['violet', 'purple', 'lavender', 'nebula', 'বেগুনি', 'পার্পল'],
  cyan: ['cyan', 'sky', 'aqua', 'light blue', 'আসমানি', 'সায়ান'],
  rose: ['rose', 'pink', 'sakura', 'গোলাপি', 'পিংক'],
  emerald: ['emerald', 'green', 'mint', 'sobuj', 'সবুজ', 'গ্রিন'],
  amber: ['amber', 'gold', 'yellow', 'sonali', 'holud', 'হলুদ', 'সোনালি'],
  crimson: ['crimson', 'red', 'ruby', 'lal', 'লাল', 'রেড'],
  indigo: ['indigo', 'blue', 'cobalt', 'nil', 'নীল', 'ব্লু'],
  teal: ['teal', 'turquoise', 'টিল'],
  sunset: ['sunset', 'orange', 'coral', 'komola', 'কমলা', 'অরেঞ্জ'],
  platinum: ['platinum', 'silver', 'grey', 'gray', 'monochrome', 'সাদা ধূসর', 'সিলভার'],
  aurora: ['aurora', 'borealis'],
  plasma: ['plasma', 'magenta', 'fuchsia', 'ম্যাজেন্টা'],
  electric_lime: ['lime', 'neon green'],
  midnight_blue: ['midnight', 'navy', 'dark blue'],
  ultron_red: ['ultron red', 'dark red'],
  obsidian_gold: ['obsidian gold', 'dark gold'],
};

const ACCENT_COLOR_OPTIONS: SettingOptionMeta[] = FAIZA_THEME_COLORS.map((c) => ({
  value: c.id,
  label: c.name,
  aliases: Array.from(
    new Set([
      c.id,
      c.id.replace(/_/g, ' '),
      c.name.toLowerCase(),
      ...(THEME_COLOR_ALIAS_EXTRAS[c.id] || []),
    ])
  ),
}));

export const UNIVERSAL_AI_PROVIDER_OPTIONS: SettingOptionMeta[] = [
  { value: 'gemini', label: 'Google Gemini', aliases: ['gemini', 'google gemini', 'জেমিনি'] },
  { value: 'deepseek', label: 'DeepSeek', aliases: ['deepseek', 'deep seek', 'ডিপসিক'] },
  { value: 'freemodel', label: 'FreeModel', aliases: ['freemodel', 'free model', 'ফ্রিমডেল'] },
  { value: 'openrouter', label: 'OpenRouter', aliases: ['openrouter', 'open router', 'ওপেনরাউটার'] },
  { value: 'openai', label: 'OpenAI', aliases: ['openai', 'gpt', 'chatgpt', 'ওপেনএআই'] },
  { value: 'anthropic', label: 'Anthropic Claude', aliases: ['claude', 'anthropic', 'ক্লড'] },
  { value: 'xai', label: 'xAI Grok', aliases: ['grok', 'xai', 'গ্রোক'] },
  { value: 'groq', label: 'Groq', aliases: ['groq', 'গ্রোক ক্লাউড'] },
  { value: 'together', label: 'Together AI', aliases: ['together', 'together ai'] },
  { value: 'cerebras', label: 'Cerebras', aliases: ['cerebras'] },
  { value: 'arena', label: 'Arena.ai', aliases: ['arena', 'arena.ai'] },
];

/**
 * Centralized Universal Settings Registry bound directly to FAIZA's existing
 * UserPreferences state/database store and Universal AI Orchestrator config API.
 */
export const UNIVERSAL_SETTINGS_REGISTRY: SettingRegistryEntry[] = [
  {
    id: 'theme',
    preferenceKey: 'theme',
    displayName: 'Canvas Theme (Dark / Light)',
    bengaliName: 'ডার্ক / লাইট থিম',
    aliases: ['canvas theme', 'dark mode', 'light mode', 'brightness theme', 'ডার্ক মোড', 'লাইট মোড'],
    settingsTab: 'APPEARANCE',
    settingsAnchor: 'settings-appearance-theme',
    valueType: 'enum',
    allowedValues: [
      { value: 'dark', label: 'Dark Mode', aliases: ['dark', 'dark mode', 'night', 'ডার্ক', 'কালো'] },
      { value: 'light', label: 'Light Mode', aliases: ['light', 'light mode', 'day', 'bright', 'লাইট', 'সাদা'] },
    ],
    defaultValue: 'dark',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Switch the overall interface between Dark and Light mode.',
  },
  {
    id: 'accent_color',
    preferenceKey: 'accentColor',
    displayName: 'Accent Theme Color',
    bengaliName: 'অ্যাকসেন্ট থিম কালার',
    aliases: ['accent color', 'theme color', 'color theme', 'theme', 'color', 'থিম কালার', 'রং', 'কালার'],
    settingsTab: 'APPEARANCE',
    settingsAnchor: 'settings-appearance-theme',
    valueType: 'enum',
    allowedValues: ACCENT_COLOR_OPTIONS,
    defaultValue: 'violet',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Change FAIZA’s global glowing accent color palette.',
  },
  {
    id: 'ui_design',
    preferenceKey: 'uiDesign',
    displayName: 'HUD Layout Architecture',
    bengaliName: 'এইচইউডি লেআউট',
    aliases: ['ui layout', 'ui design', 'hud layout', 'hud architecture', 'layout', 'লেআউট', 'ডিজাইন'],
    settingsTab: 'APPEARANCE',
    settingsAnchor: 'settings-appearance-layout',
    valueType: 'enum',
    allowedValues: [
      { value: 'sentinel', label: 'Sentinel', aliases: ['sentinel'] },
      { value: 'cinematic', label: 'Cinematic', aliases: ['cinematic'] },
      { value: 'neural', label: 'Neural', aliases: ['neural'] },
      { value: 'command', label: 'Command', aliases: ['command'] },
      { value: 'minimal', label: 'Minimal', aliases: ['minimal'] },
    ],
    defaultValue: 'sentinel',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Switch between FAIZA’s 5 HUD interface layouts.',
  },
  {
    id: 'reduced_motion',
    preferenceKey: 'reducedMotion',
    displayName: 'Reduced Motion / Background Animation',
    bengaliName: 'ব্যাকগ্রাউন্ড অ্যানিমেশন',
    aliases: [
      'background animation',
      'animation',
      'animations',
      'motion',
      'reduced motion',
      'অ্যানিমেশন',
      'ব্যাকগ্রাউন্ড অ্যানিমেশন',
    ],
    settingsTab: 'APPEARANCE',
    settingsAnchor: 'settings-appearance-animation',
    valueType: 'boolean',
    defaultValue: false,
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Enable or disable ambient background animations and motion effects.',
  },
  {
    id: 'animation_intensity',
    preferenceKey: 'animationIntensity',
    displayName: 'Animation Intensity',
    bengaliName: 'অ্যানিমেশনের মাত্রা',
    aliases: ['animation intensity', 'motion intensity', 'orb animation', 'অ্যানিমেশন ইনটেনসিটি'],
    settingsTab: 'APPEARANCE',
    settingsAnchor: 'settings-appearance-animation',
    valueType: 'enum',
    allowedValues: [
      { value: 'Low', label: 'Low', aliases: ['low', 'off', 'kom', 'কম'] },
      { value: 'Balanced', label: 'Balanced', aliases: ['balanced', 'medium', 'normal', 'মাঝারি'] },
      { value: 'High', label: 'High', aliases: ['high', 'full', 'beshi', 'বেশি'] },
    ],
    defaultValue: 'Balanced',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Set orb and UI animation intensity (Low, Balanced, High).',
  },
  {
    id: 'font_size',
    preferenceKey: 'fontSize',
    displayName: 'Font Size',
    bengaliName: 'ফন্ট সাইজ',
    aliases: ['font size', 'text size', 'font', 'ফন্ট সাইজ', 'লেখার সাইজ'],
    settingsTab: 'APPEARANCE',
    settingsAnchor: 'settings-appearance-theme',
    valueType: 'enum',
    allowedValues: [
      { value: 'small', label: 'Small', aliases: ['small', 'choto', 'ছোট'] },
      { value: 'medium', label: 'Medium', aliases: ['medium', 'normal', 'majhari', 'মাঝারি'] },
      { value: 'large', label: 'Large', aliases: ['large', 'big', 'boro', 'বড়'] },
    ],
    defaultValue: 'medium',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Adjust UI reading font size.',
  },
  {
    id: 'voice_id',
    preferenceKey: 'voiceId',
    displayName: 'FAIZA Voice Persona',
    bengaliName: 'ভয়েস পার্সোনা',
    aliases: ['voice persona', 'voice id', 'voice', 'কণ্ঠ', 'ভয়েস'],
    settingsTab: 'VOICE',
    settingsAnchor: 'settings-voice-persona',
    valueType: 'enum',
    allowedValues: [
      { value: 'Kore', label: 'Kore (Soft & Warm)', aliases: ['kore', 'default'] },
      { value: 'Zephyr', label: 'Zephyr (Bright & Gentle)', aliases: ['zephyr'] },
      { value: 'Puck', label: 'Puck (Playful)', aliases: ['puck'] },
      { value: 'Charon', label: 'Charon (Calm)', aliases: ['charon'] },
      { value: 'Fenrir', label: 'Fenrir (Deep)', aliases: ['fenrir'] },
    ],
    defaultValue: 'Kore',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Select the custom FAIZA voice persona.',
  },
  {
    id: 'voice_speed',
    preferenceKey: 'voiceSpeed',
    displayName: 'Voice Speed',
    bengaliName: 'ভয়েস স্পিড',
    aliases: ['voice speed', 'speaking speed', 'speech speed', 'speech rate', 'কথার গতি', 'ভয়েস স্পিড'],
    settingsTab: 'VOICE',
    settingsAnchor: 'settings-voice-speed',
    valueType: 'range',
    min: 0.7,
    max: 1.3,
    step: 0.08,
    defaultValue: '0.96',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Adjust FAIZA speaking speed between 0.7x and 1.3x.',
  },
  {
    id: 'voice_volume',
    preferenceKey: 'voiceVolume',
    displayName: 'Voice Volume',
    bengaliName: 'ভয়েস ভলিউম',
    aliases: ['voice volume', 'volume', 'sound', 'speaking volume', 'ভলিউম', 'আওয়াজ', 'সাউন্ড'],
    settingsTab: 'VOICE',
    settingsAnchor: 'settings-voice-volume',
    valueType: 'range',
    min: 0.1,
    max: 1.0,
    step: 0.1,
    defaultValue: '1.0',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Adjust FAIZA voice playback volume between 10% and 100%.',
  },
  {
    id: 'auto_speak',
    preferenceKey: 'autoSpeak',
    displayName: 'Auto-Speak Responses',
    bengaliName: 'অটো স্পিক',
    aliases: ['auto speak', 'autospeak', 'voice reply', 'speak responses', 'অটো স্পিক'],
    settingsTab: 'VOICE',
    settingsAnchor: 'settings-voice-persona',
    valueType: 'boolean',
    defaultValue: true,
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Automatically speak assistant replies through FAIZA’s custom voice engine.',
  },
  {
    id: 'quiet_mode',
    preferenceKey: 'quietMode',
    displayName: 'Quiet / Mute Mode',
    bengaliName: 'কোয়াইট মোড (মিউট)',
    aliases: ['quiet mode', 'quiet', 'mute', 'silent mode', 'মিউট', 'চুপ', 'কোয়াইট মোড'],
    settingsTab: 'VOICE',
    settingsAnchor: 'settings-voice-persona',
    valueType: 'boolean',
    defaultValue: false,
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Temporarily mute or unmute spoken voice replies.',
  },
  {
    id: 'auto_listening',
    preferenceKey: 'autoListening',
    displayName: 'Auto Listening',
    bengaliName: 'অটো লিসেনিং',
    aliases: ['auto listening', 'auto listen', 'hands free listening', 'অটো লিসেনিং'],
    settingsTab: 'VOICE',
    settingsAnchor: 'settings-voice-persona',
    valueType: 'boolean',
    defaultValue: false,
    reversible: true,
    requiresConfirmation: false,
    permissionRequirement: 'microphone',
    persistence: 'user_preferences_db',
    description: 'Automatically listen after FAIZA finishes speaking.',
  },
  {
    id: 'wake_voice_enabled',
    preferenceKey: 'wakeVoiceEnabled',
    displayName: 'Wake Word Detection',
    bengaliName: 'ওয়েক ওয়ার্ড',
    aliases: ['wake word', 'wake voice', 'hey faiza wake', 'ওয়েক ওয়ার্ড'],
    settingsTab: 'VOICE',
    settingsAnchor: 'settings-voice-persona',
    valueType: 'boolean',
    defaultValue: true,
    reversible: true,
    requiresConfirmation: false,
    permissionRequirement: 'microphone',
    persistence: 'user_preferences_db',
    description: 'Listen for the "Hey FAIZA" wake phrase.',
  },
  {
    id: 'default_ai_provider',
    displayName: 'Default AI Provider',
    bengaliName: 'ডিফল্ট এআই প্রোভাইডার',
    aliases: [
      'default ai provider',
      'ai provider',
      'default provider',
      'ai model provider',
      'provider',
      'default model',
      'ai model',
      'এআই প্রোভাইডার',
      'ডিফল্ট মডেল',
    ],
    settingsTab: 'AI_MODEL',
    settingsAnchor: 'settings-ai-providers',
    valueType: 'enum',
    allowedValues: UNIVERSAL_AI_PROVIDER_OPTIONS,
    defaultValue: 'gemini',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'ai_orchestrator_db',
    description: 'Switch the primary provider in FAIZA’s Universal AI Orchestrator.',
  },
  {
    id: 'model',
    preferenceKey: 'model',
    displayName: 'Base Gemini Model',
    bengaliName: 'বেস জেমিনি মডেল',
    aliases: ['gemini model', 'base model', 'জেমিনি মডেল'],
    settingsTab: 'AI_MODEL',
    settingsAnchor: 'settings-ai-model',
    valueType: 'enum',
    allowedValues: [
      { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite', aliases: ['flash lite', '3.5 flash lite', 'gemini-3.5-flash-lite', 'lite'] },
      { value: 'gemini-3.5-flash', label: 'Gemini 3.5 Flash', aliases: ['flash', '3.5 flash', 'gemini-3.5-flash'] },
      { value: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen', aliases: ['hydrogen', 'gemini 4', 'gemini-4-hydrogen', 'deep'] },
      { value: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash Lite', aliases: ['3.1 flash lite', 'gemini-3.1-flash-lite'] },
    ],
    defaultValue: 'gemini-3.5-flash-lite',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Select the preferred base Gemini model.',
  },
  {
    id: 'routing_mode',
    preferenceKey: 'routingMode',
    displayName: 'Intelligent Routing Mode',
    bengaliName: 'রাউটিং মোড',
    aliases: ['routing mode', 'model routing', 'router', 'রাউটিং মোড'],
    settingsTab: 'AI_MODEL',
    settingsAnchor: 'settings-ai-routing',
    valueType: 'enum',
    allowedValues: [
      { value: 'auto', label: 'Auto Router', aliases: ['auto', 'অটো'] },
      { value: 'fast', label: 'Fast Mode', aliases: ['fast', 'speed', 'দ্রুত'] },
      { value: 'smart', label: 'Smart Mode', aliases: ['smart', 'balanced', 'স্মার্ট'] },
      { value: 'deep', label: 'Deep Think', aliases: ['deep', 'deep think', 'ডিপ'] },
    ],
    defaultValue: 'auto',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Switch between Auto, Fast, Smart, and Deep routing modes.',
  },
  {
    id: 'thinking_level',
    preferenceKey: 'thinkingLevel',
    displayName: 'Reasoning Depth',
    bengaliName: 'রিজনিং ডেপথ',
    aliases: ['thinking level', 'reasoning depth', 'reasoning', 'রিজনিং'],
    settingsTab: 'AI_MODEL',
    settingsAnchor: 'settings-ai-routing',
    valueType: 'enum',
    allowedValues: [
      { value: 'LOW', label: 'Low', aliases: ['low', 'কম'] },
      { value: 'MEDIUM', label: 'Medium', aliases: ['medium', 'মাঝারি'] },
      { value: 'HIGH', label: 'High', aliases: ['high', 'বেশি'] },
    ],
    defaultValue: 'MEDIUM',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Set reasoning depth for Smart mode.',
  },
  {
    id: 'memory_enabled',
    preferenceKey: 'memoryEnabled',
    displayName: 'Persistent Conversational Memory',
    bengaliName: 'কথোপকথন মেমোরি',
    aliases: ['memory', 'persistent memory', 'conversational memory', 'মেমোরি সেটিং'],
    settingsTab: 'AI_MODEL',
    settingsAnchor: 'settings-ai-model',
    valueType: 'boolean',
    defaultValue: true,
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Enable or disable saving durable user memories.',
  },
  {
    id: 'language',
    preferenceKey: 'language',
    displayName: 'Conversation Language',
    bengaliName: 'ভাষা',
    aliases: ['language', 'vasha', 'bhasha', 'ভাষা'],
    settingsTab: 'GENERAL',
    settingsAnchor: 'settings-general',
    valueType: 'enum',
    allowedValues: [
      { value: 'Auto', label: 'Auto Detect', aliases: ['auto', 'অটো'] },
      { value: 'Bangla', label: 'Bengali (বাংলা)', aliases: ['bangla', 'bengali', 'বাংলা'] },
      { value: 'Banglish', label: 'Banglish', aliases: ['banglish', 'বাংলিশ'] },
      { value: 'English', label: 'English', aliases: ['english', 'ingreji', 'ইংরেজি'] },
    ],
    defaultValue: 'Auto',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Switch FAIZA’s conversation language preference.',
  },
  {
    id: 'notifications_enabled',
    preferenceKey: 'notificationsEnabled',
    displayName: 'Notifications',
    bengaliName: 'নোটিফিকেশন',
    aliases: ['notifications', 'notification', 'alerts', 'নোটিফিকেশন'],
    settingsTab: 'GENERAL',
    settingsAnchor: 'settings-general',
    valueType: 'boolean',
    defaultValue: true,
    reversible: true,
    requiresConfirmation: false,
    permissionRequirement: 'notifications',
    persistence: 'user_preferences_db',
    description: 'Enable or disable app notifications and alerts.',
  },
  {
    id: 'haptic_feedback',
    preferenceKey: 'hapticFeedback',
    displayName: 'Haptic Feedback',
    bengaliName: 'ভাইব্রেশন / হ্যাপটিক',
    aliases: ['haptic', 'haptic feedback', 'vibration', 'ভাইব্রেশন', 'হ্যাপটিক'],
    settingsTab: 'GENERAL',
    settingsAnchor: 'settings-general',
    valueType: 'boolean',
    defaultValue: true,
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Toggle tactile vibration feedback on taps.',
  },
  {
    id: 'focus_mode',
    preferenceKey: 'focusMode',
    displayName: 'Focus Mode',
    bengaliName: 'ফোকাস মোড',
    aliases: ['focus mode', 'focus', 'ফোকাস মোড'],
    settingsTab: 'GENERAL',
    settingsAnchor: 'settings-general',
    valueType: 'boolean',
    defaultValue: false,
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Minimize visual distractions while working.',
  },
  {
    id: 'savage_mode_enabled',
    preferenceKey: 'savageModeEnabled',
    displayName: 'Savage Mode Feature',
    bengaliName: 'স্যাভেজ মোড অপশন',
    aliases: ['savage feature', 'savage mode setting', 'savage mode toggle'],
    settingsTab: 'COMPANION',
    settingsAnchor: 'settings-companion',
    valueType: 'boolean',
    defaultValue: true,
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Enable or hide Savage Mode across FAIZA.',
  },
  {
    id: 'emotion_engine_enabled',
    preferenceKey: 'emotionEngineEnabled',
    displayName: 'Emotion Engine',
    bengaliName: 'ইমোশন ইঞ্জিন',
    aliases: ['emotion engine', 'emotions', 'emotion', 'ইমোশন ইঞ্জিন'],
    settingsTab: 'COMPANION',
    settingsAnchor: 'settings-companion',
    valueType: 'boolean',
    defaultValue: true,
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Enable emotional tone analysis and avatar expression reactions.',
  },
  {
    id: 'battery_optimization_mode',
    preferenceKey: 'batteryOptimizationMode',
    displayName: 'Battery Optimization Mode',
    bengaliName: 'ব্যাটারি মোড',
    aliases: ['battery mode', 'battery optimization', 'power mode', 'ব্যাটারি মোড'],
    settingsTab: 'GENERAL',
    settingsAnchor: 'settings-general',
    valueType: 'enum',
    allowedValues: [
      { value: 'Auto', label: 'Auto', aliases: ['auto', 'অটো'] },
      { value: 'Performance', label: 'Performance', aliases: ['performance', 'high', 'পারফরম্যান্স'] },
      { value: 'Saver', label: 'Power Saver', aliases: ['saver', 'battery saver', 'low', 'সেভার'] },
    ],
    defaultValue: 'Auto',
    reversible: true,
    requiresConfirmation: false,
    persistence: 'user_preferences_db',
    description: 'Balance performance vs. battery saving.',
  },
];

export const SENSITIVE_ACTIONS_REGISTRY: SensitiveActionDef[] = [
  {
    id: 'logout',
    title: 'Sign Out of FAIZA',
    description: 'This will log you out of your current FAIZA session on this device.',
    bengaliTitle: 'লগ আউট নিশ্চিত করুন',
    bengaliDescription: 'আপনি কি বর্তমান অ্যাকাউন্ট থেকে সাইন আউট করতে চান?',
    aliases: ['logout', 'log out', 'sign out', 'signout', 'লগ আউট', 'সাইন আউট'],
    reversible: true,
    requiresConfirmation: true,
  },
  {
    id: 'clear_chat_history',
    title: 'Clear All Chat History',
    description: 'Permanently deletes all saved conversations from your account. This cannot be undone.',
    bengaliTitle: 'সব চ্যাট হিস্ট্রি মুছবেন?',
    bengaliDescription: 'আপনার সব সেভ করা কথোপকথন স্থায়ীভাবে মুছে যাবে।',
    aliases: [
      'clear chat history',
      'delete chat history',
      'clear all chats',
      'delete all conversations',
      'reset chats',
      'চ্যাট হিস্ট্রি ডিলিট',
      'সব চ্যাট মুছে ফেলো',
    ],
    reversible: false,
    requiresConfirmation: true,
  },
  {
    id: 'reset_ultron_settings',
    title: 'Reset Ultron Settings',
    description: 'Resets Ultron visual and behavioral settings back to defaults.',
    bengaliTitle: 'আল্ট্রন সেটিংস রিসেট',
    bengaliDescription: 'আল্ট্রন সেটিংস ডিফল্টে রিসেট করা হবে।',
    aliases: ['reset ultron settings', 'reset ultron'],
    reversible: true,
    requiresConfirmation: true,
  },
  {
    id: 'remove_api_key_notice',
    title: 'Remove API Key',
    description: 'For your safety, API keys must be removed manually in your User Panel or Admin Panel.',
    bengaliTitle: 'API Key রিমুভ',
    bengaliDescription: 'নিরাপত্তার জন্য API Key ম্যানুয়ালি User Panel বা Admin Panel থেকে মুছতে হবে।',
    aliases: ['remove api key', 'delete api key', 'clear api key', 'api key delete'],
    reversible: false,
    requiresConfirmation: true,
  },
  {
    id: 'delete_account_notice',
    title: 'Delete Account',
    description: 'Account deletion cannot be performed automatically via voice. Please review Privacy settings.',
    bengaliTitle: 'অ্যাকাউন্ট ডিলিট',
    bengaliDescription: 'ভয়েস কমান্ডে স্বয়ংক্রিয়ভাবে অ্যাকাউন্ট ডিলিট করা হবে না।',
    aliases: ['delete account', 'remove account', 'reset app', 'reset application', 'অ্যাকাউন্ট ডিলিট'],
    reversible: false,
    requiresConfirmation: true,
  },
  {
    id: 'emergency_stop',
    title: 'Emergency Stop Automation',
    description: 'Immediately halts active screen sharing and device automation tasks.',
    bengaliTitle: 'ইমার্জেন্সি স্টপ',
    bengaliDescription: 'চলমান সব অটোমেশন ও স্ক্রিন শেয়ার এখনই বন্ধ করা হবে।',
    aliases: ['emergency stop', 'kill automation', 'stop all automation', 'ইমার্জেন্সি স্টপ'],
    reversible: true,
    requiresConfirmation: false,
  },
];

export function getSettingById(id: string): SettingRegistryEntry | undefined {
  return UNIVERSAL_SETTINGS_REGISTRY.find((s) => s.id === id);
}

export function getSensitiveActionById(id: string): SensitiveActionDef | undefined {
  return SENSITIVE_ACTIONS_REGISTRY.find((a) => a.id === id);
}

export function validateSettingValue(
  setting: SettingRegistryEntry,
  rawValue: unknown
): { valid: boolean; value?: string | number | boolean; displayLabel?: string; error?: string } {
  if (setting.valueType === 'boolean') {
    if (typeof rawValue === 'boolean') {
      return { valid: true, value: rawValue, displayLabel: rawValue ? 'Enabled' : 'Disabled' };
    }
    const s = String(rawValue ?? '').trim().toLowerCase();
    if (['true', 'on', 'enable', 'enabled', '1', 'yes', 'chalu'].includes(s)) {
      return { valid: true, value: true, displayLabel: 'Enabled' };
    }
    if (['false', 'off', 'disable', 'disabled', '0', 'no', 'bondho'].includes(s)) {
      return { valid: true, value: false, displayLabel: 'Disabled' };
    }
    return { valid: false, error: `Invalid boolean value for ${setting.displayName}.` };
  }

  if (setting.valueType === 'range' || setting.valueType === 'number') {
    const n = Number(rawValue);
    if (!Number.isFinite(n)) {
      return { valid: false, error: `${setting.displayName} requires a numeric value.` };
    }
    const min = setting.min ?? -Infinity;
    const max = setting.max ?? Infinity;
    const clamped = Math.max(min, Math.min(max, Number(n.toFixed(2))));
    const formatted = setting.preferenceKey === 'voiceSpeed' || setting.preferenceKey === 'voiceVolume'
      ? clamped.toFixed(2)
      : clamped;
    return { valid: true, value: formatted, displayLabel: `${clamped}` };
  }

  if (setting.valueType === 'enum' && setting.allowedValues) {
    const needle = String(rawValue ?? '').trim().toLowerCase();
    const matched = setting.allowedValues.find(
      (opt) =>
        opt.value.toLowerCase() === needle ||
        opt.label.toLowerCase() === needle ||
        opt.aliases.some((a) => a.toLowerCase() === needle)
    );
    if (!matched) {
      return {
        valid: false,
        error: `"${String(rawValue)}" is not a valid option for ${setting.displayName}. Allowed: ${setting.allowedValues
          .slice(0, 6)
          .map((o) => o.label)
          .join(', ')}.`,
      };
    }
    return { valid: true, value: matched.value, displayLabel: matched.label };
  }

  const str = String(rawValue ?? '').trim();
  if (!str) return { valid: false, error: `${setting.displayName} cannot be empty.` };
  return { valid: true, value: str, displayLabel: str };
}

export function stepSettingValue(
  setting: SettingRegistryEntry,
  currentValue: unknown,
  direction: 'increase' | 'decrease'
): { valid: boolean; value?: string | number | boolean; displayLabel?: string; error?: string } {
  const sign = direction === 'increase' ? 1 : -1;

  if (setting.valueType === 'range' || setting.valueType === 'number') {
    const step = setting.step ?? 0.1;
    const cur = Number(currentValue);
    const base = Number.isFinite(cur) ? cur : Number(setting.defaultValue) || 1;
    const next = base + sign * step;
    return validateSettingValue(setting, next);
  }

  if (setting.valueType === 'enum' && setting.allowedValues && setting.allowedValues.length > 0) {
    const curStr = String(currentValue ?? setting.defaultValue).toLowerCase();
    const idx = Math.max(
      0,
      setting.allowedValues.findIndex((o) => o.value.toLowerCase() === curStr)
    );
    const nextIdx = Math.max(0, Math.min(setting.allowedValues.length - 1, idx + sign));
    const opt = setting.allowedValues[nextIdx];
    return { valid: true, value: opt.value, displayLabel: opt.label };
  }

  if (setting.valueType === 'boolean') {
    const next = direction === 'increase';
    return { valid: true, value: next, displayLabel: next ? 'Enabled' : 'Disabled' };
  }

  return { valid: false, error: `${setting.displayName} cannot be adjusted relatively.` };
}
