import type {
  AppControlContextState,
  ClarificationOption,
  CommandLanguage,
  FeatureRegistryEntry,
  ParsedAppControlCommand,
  SettingRegistryEntry,
} from '../../types/appControl.ts';
import {
  UNIVERSAL_FEATURE_REGISTRY,
  getFeatureById,
} from './featureRegistry.ts';
import {
  SENSITIVE_ACTIONS_REGISTRY,
  UNIVERSAL_AI_PROVIDER_OPTIONS,
  UNIVERSAL_SETTINGS_REGISTRY,
  getSettingById,
  validateSettingValue,
} from './settingsRegistry.ts';

const BENGALI_SCRIPT_RE = /[\u0980-\u09FF]/;
const BANGLISH_HINTS_RE =
  /\b(koro|kore|dao|kholo|khulo|jao|niye|amar|amake|phire|ager|samner|bondho|chalu|barao|komao|bodlao|chai|dekhao|ebong|sob|ekhon|ektu|aro|seta|eita|eta|te|er|ta|r)\b/i;

function detectLanguage(text: string): CommandLanguage {
  if (BENGALI_SCRIPT_RE.test(text)) return 'bn';
  if (BANGLISH_HINTS_RE.test(text)) return 'banglish';
  return 'en';
}

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[।,!?.;:"'’“”`~()[\]{}]/g, ' ')
    .replace(/\s*([>/])\s*/g, ' > ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripWakeWord(text: string): string {
  return text
    .replace(
      /^(?:hey|hi|ok|okay|yo|hello|dear|please|ওকে|হে|হ্যালো)?\s*(?:faiza|ফাইজা|ফাইযা)\s*/i,
      ''
    )
    .replace(/\s*(?:please|plz|প্লিজ|দয়া করে)\s*$/i, '')
    .trim();
}

function cleanBanglishSuffixes(phrase: string): string {
  return phrase
    .replace(/\b(te|e|ke|ta|er|r)\b/gi, ' ')
    .replace(/(ে|তে|কে|টা|র)$/u, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = i - 1;
    dp[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

function formatNavReply(featureName: string, lang: CommandLanguage): string {
  if (lang === 'bn' || lang === 'banglish') {
    return `ঠিক আছে, তোমাকে ${featureName}-এ নিয়ে যাচ্ছি।`;
  }
  return `Opening ${featureName}.`;
}

function formatSettingReply(settingName: string, valueLabel: string, lang: CommandLanguage): string {
  if (lang === 'bn' || lang === 'banglish') {
    return `ঠিক আছে, ${settingName} এখন ${valueLabel} করে দেওয়া হয়েছে।`;
  }
  return `${settingName} updated to ${valueLabel}.`;
}

function isInformationalQuestion(raw: string, normalized: string): boolean {
  // Never hijack general knowledge questions like "What is DeepSeek?" or "How does Poster Studio work?"
  const hasQuestionWord =
    /^(what|what's|how|why|who|when|where|explain|tell me about|describe|can you explain|কিভাবে|কেন|কীভাবে|কি|কে)\b/i.test(
      normalized
    );
  const endsWithQuestion = raw.trim().endsWith('?');
  const hasExplicitActionVerb =
    /\b(open|go to|take me|navigate|switch to|change|set|enable|disable|turn on|turn off|increase|decrease|raise|lower|mute|unmute|show me|return|go back|go forward|launch|start|kholo|khulo|jao|niye jao|kore dao|koro|bondho|chalu|barao|komao|bodlao|dekhao|phire jao|logout|sign out|clear|delete|reset)\b|খোলো|খুলে দাও|নিয়ে যাও|যাও|করে দাও|বন্ধ করো|চালু করো|বাড়াও|কমাও|বদলাও|দেখাও|ফিরে যাও/i.test(
      normalized
    );
  if (hasQuestionWord && !hasExplicitActionVerb) return true;
  if (endsWithQuestion && !hasExplicitActionVerb) return true;
  return false;
}

function scoreFeatureMatch(candidate: string, entry: FeatureRegistryEntry): number {
  const c = candidate.trim().toLowerCase();
  if (!c) return 0;
  const cClean = cleanBanglishSuffixes(c);
  const allNames = [
    entry.englishName.toLowerCase(),
    entry.displayName.toLowerCase(),
    entry.bengaliName.toLowerCase(),
    entry.id.replace(/_/g, ' '),
    ...entry.banglishAliases.map((a) => a.toLowerCase()),
  ];

  let best = 0;
  for (const name of allNames) {
    if (!name) continue;
    if (c === name || (cClean && cClean === name)) return 1.0;
    if (c.length >= 3 && (name === c || c.includes(name))) {
      best = Math.max(best, Math.min(0.95, 0.78 + name.length / Math.max(12, c.length * 2)));
    }
    if (cClean.length >= 4 && name.includes(cClean)) {
      best = Math.max(best, 0.76 + (cClean.length / name.length) * 0.14);
    }
    // Fuzzy check for minor typos (only on Latin/Banglish strings of reasonable length)
    if (c.length >= 5 && name.length >= 5) {
      const sim = similarity(cClean || c, name);
      if (sim >= 0.78) best = Math.max(best, sim * 0.94);
    }
  }
  return best;
}

function findBestFeatures(
  targetPhrase: string,
  context: AppControlContextState
): Array<{ entry: FeatureRegistryEntry; score: number }> {
  const scored = UNIVERSAL_FEATURE_REGISTRY.map((entry) => {
    const rawScore = scoreFeatureMatch(targetPhrase, entry);
    let score = rawScore;
    // Boost settings tabs/sections when inside Settings, but NEVER let a partial match tie an exact 1.0 match
    if (
      context.currentPage === 'settings' &&
      (entry.category === 'settings_tab' || entry.category === 'settings_section') &&
      rawScore >= 0.68 &&
      rawScore < 1.0
    ) {
      score = Math.min(0.97, rawScore + 0.06);
    }
    return { entry, score };
  })
    .filter((item) => item.score >= 0.72)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aSpec = a.entry.category === 'settings_section' ? 2 : a.entry.category === 'settings_tab' ? 1 : 0;
      const bSpec = b.entry.category === 'settings_section' ? 2 : b.entry.category === 'settings_tab' ? 1 : 0;
      return bSpec - aSpec;
    });
  return scored;
}

function findSettingByAlias(text: string): SettingRegistryEntry | null {
  let best: { entry: SettingRegistryEntry; len: number } | null = null;
  const lower = text.toLowerCase();
  for (const s of UNIVERSAL_SETTINGS_REGISTRY) {
    const candidates = [s.displayName.toLowerCase(), s.bengaliName.toLowerCase(), s.id.replace(/_/g, ' '), ...s.aliases.map((a) => a.toLowerCase())];
    for (const alias of candidates) {
      if (!alias || alias.length < 3) continue;
      if (lower.includes(alias)) {
        if (!best || alias.length > best.len) {
          best = { entry: s, len: alias.length };
        }
      }
    }
  }
  return best ? best.entry : null;
}

function buildUnmatched(rawText: string, normalizedText: string, language: CommandLanguage): ParsedAppControlCommand {
  return {
    matched: false,
    rawText,
    normalizedText,
    intent: 'unknown',
    confidence: 0,
    language,
    responseText: '',
  };
}

/**
 * Pure, deterministic natural language command parser for English, Bengali, and Banglish.
 * Never executes code — strictly outputs typed, validated command intents.
 */
export function parseAppControlCommand(
  rawText: string,
  context: AppControlContextState = {
    currentPage: 'hud',
    currentSettingsTab: null,
    lastActiveFeatureId: null,
    lastActiveSettingId: null,
    history: [],
    historyIndex: -1,
  }
): ParsedAppControlCommand {
  const trimmed = rawText.trim();
  if (!trimmed) return buildUnmatched(rawText, '', 'en');

  const language = detectLanguage(trimmed);
  const normalizedFull = normalizeText(trimmed);
  const body = stripWakeWord(normalizedFull);
  if (!body) return buildUnmatched(rawText, normalizedFull, language);

  if (isInformationalQuestion(trimmed, body)) {
    return buildUnmatched(rawText, body, language);
  }

  // -------------------------------------------------------------------------
  // 1. Sensitive Actions (Confirmation enforced by executor!)
  // -------------------------------------------------------------------------
  for (const sa of SENSITIVE_ACTIONS_REGISTRY) {
    if (sa.aliases.some((alias) => body === alias || body.includes(alias))) {
      return {
        matched: true,
        rawText: trimmed,
        normalizedText: body,
        intent: 'sensitive_action',
        confidence: 0.96,
        language,
        sensitiveActionId: sa.id,
        responseText:
          language === 'bn' || language === 'banglish' ? sa.bengaliTitle : sa.title,
      };
    }
  }

  // -------------------------------------------------------------------------
  // 2. Back / Forward / Home History Navigation
  // -------------------------------------------------------------------------
  if (
    /^(?:go\s+back(?:\s+to\s+previous(?:\s+page)?)?|return(?:\s+to\s+(?:the\s+)?previous(?:\s+page)?)?|back|previous\s+page|ager\s+page(?:\s+e\s+jao)?|phire\s+jao|pechone\s+jao|পিছনে\s+যাও|আগের\s+পেজে\s+যাও|ফিরে\s+যাও)$/i.test(
      body
    )
  ) {
    return {
      matched: true,
      rawText: trimmed,
      normalizedText: body,
      intent: 'navigate_back',
      confidence: 0.98,
      language,
      responseText:
        language === 'bn' || language === 'banglish'
          ? 'আগের পেজে ফিরে যাচ্ছি।'
          : 'Returning to the previous page.',
    };
  }

  if (
    /^(?:go\s+forward|forward|next\s+page|samner\s+page(?:\s+e\s+jao)?|সামনের\s+পেজে\s+যাও)$/i.test(body)
  ) {
    return {
      matched: true,
      rawText: trimmed,
      normalizedText: body,
      intent: 'navigate_forward',
      confidence: 0.97,
      language,
      responseText:
        language === 'bn' || language === 'banglish'
          ? 'পরবর্তী পেজে যাচ্ছি।'
          : 'Going forward.',
    };
  }

  if (
    /^(?:go\s+(?:back\s+)?(?:to\s+)?home|return\s+(?:to\s+)?home|open\s+home|take\s+me\s+home|home\s+e\s+jao|bari\s+jao|home|হোমে\s+যাও|হোম\s+পেজে\s+যাও|হোম\s+খোলো)$/i.test(
      body
    )
  ) {
    return {
      matched: true,
      rawText: trimmed,
      normalizedText: body,
      intent: 'navigate_home',
      confidence: 0.98,
      language,
      targetFeatureId: 'hud',
      responseText: formatNavReply('Home HUD', language),
    };
  }

  // -------------------------------------------------------------------------
  // 3. Context-Aware Follow-Up ("Increase it", "Decrease it", "Turn it off")
  // -------------------------------------------------------------------------
  const isContextIncrease = /^(?:increase\s+it|raise\s+it|turn\s+it\s+up|make\s+it\s+(?:faster|higher|louder)|aro\s+barao|barao|ektu\s+barao|বাড়াও|আরেকটু\s+বাড়াও)$/i.test(body);
  const isContextDecrease = /^(?:decrease\s+it|lower\s+it|turn\s+it\s+down|make\s+it\s+(?:slower|lower|quieter)|aro\s+komao|komao|ektu\s+komao|কমাও|আরেকটু\s+কমাও)$/i.test(body);
  if (isContextIncrease || isContextDecrease) {
    const activeSetting = context.lastActiveSettingId
      ? getSettingById(context.lastActiveSettingId)
      : undefined;
    if (activeSetting) {
      const dir = isContextIncrease ? 'increase' : 'decrease';
      return {
        matched: true,
        rawText: trimmed,
        normalizedText: body,
        intent: 'adjust_setting',
        confidence: 0.92,
        language,
        settingId: activeSetting.id,
        adjustDirection: dir,
        responseText:
          language === 'bn' || language === 'banglish'
            ? `${activeSetting.bengaliName} ${dir === 'increase' ? 'বাড়াচ্ছি' : 'কমাচ্ছি'}।`
            : `${dir === 'increase' ? 'Increasing' : 'Decreasing'} ${activeSetting.displayName}.`,
      };
    }
    return {
      matched: true,
      rawText: trimmed,
      normalizedText: body,
      intent: 'clarify',
      confidence: 0.85,
      language,
      clarificationPrompt:
        language === 'bn' || language === 'banglish'
          ? 'কোন সেটিংটি বাড়াতে বা কমাতে চান—ভয়েস স্পিড নাকি ভয়েস ভলিউম?'
          : 'Which setting would you like me to adjust—Voice Speed or Voice Volume?',
      clarificationOptions: [
        { label: 'Voice Speed', settingId: 'voice_speed', commandText: `${isContextIncrease ? 'increase' : 'decrease'} voice speed` },
        { label: 'Voice Volume', settingId: 'voice_volume', commandText: `${isContextIncrease ? 'increase' : 'decrease'} voice volume` },
      ],
      responseText:
        language === 'bn' || language === 'banglish'
          ? 'কোন সেটিংটি পরিবর্তন করবো, একটু বলবে?'
          : 'Which setting should I adjust?',
    };
  }

  const isContextOff = /^(?:turn\s+it\s+off|disable\s+it|switch\s+it\s+off|bondho\s+koro|বন্ধ\s+করো)$/i.test(body);
  const isContextOn = /^(?:turn\s+it\s+on|enable\s+it|switch\s+it\s+on|chalu\s+koro|চালু\s+করো)$/i.test(body);
  if (isContextOff || isContextOn) {
    const activeSetting = context.lastActiveSettingId
      ? getSettingById(context.lastActiveSettingId)
      : undefined;
    if (activeSetting && activeSetting.valueType === 'boolean') {
      const nextVal = isContextOn;
      return {
        matched: true,
        rawText: trimmed,
        normalizedText: body,
        intent: 'update_setting',
        confidence: 0.92,
        language,
        settingId: activeSetting.id,
        value: nextVal,
        responseText: formatSettingReply(activeSetting.displayName, nextVal ? 'Enabled' : 'Disabled', language),
      };
    }
    return {
      matched: true,
      rawText: trimmed,
      normalizedText: body,
      intent: 'clarify',
      confidence: 0.85,
      language,
      clarificationPrompt:
        language === 'bn' || language === 'banglish'
          ? 'কোন ফিচারটি চালু বা বন্ধ করবো?'
          : 'Which setting or feature would you like me to toggle?',
      clarificationOptions: [
        { label: 'Background Animation', settingId: 'reduced_motion', commandText: isContextOff ? 'disable background animation' : 'enable background animation' },
        { label: 'Quiet Mode', settingId: 'quiet_mode', commandText: isContextOff ? 'disable quiet mode' : 'enable quiet mode' },
      ],
      responseText:
        language === 'bn' || language === 'banglish'
          ? 'কোন সেটিংটি চালু বা বন্ধ করবো?'
          : 'Which setting should I toggle?',
    };
  }

  // -------------------------------------------------------------------------
  // 4. Nested Deep-Link Navigation (e.g., "Open Settings > Voice > Voice Speed")
  // -------------------------------------------------------------------------
  if (body.includes('>')) {
    const parts = body
      .replace(/^(?:open|go to|take me to|show me|navigate to)\s+/i, '')
      .split('>')
      .map((p) => p.trim())
      .filter(Boolean);
    const leaf = parts[parts.length - 1];
    const combined = parts.join(' ');
    const deepMatches = findBestFeatures(leaf, { ...context, currentPage: 'settings' });
    const fallbackMatches = deepMatches.length > 0 ? deepMatches : findBestFeatures(combined, { ...context, currentPage: 'settings' });
    if (fallbackMatches.length > 0) {
      const winner = fallbackMatches[0].entry;
      return {
        matched: true,
        rawText: trimmed,
        normalizedText: body,
        intent: 'navigate',
        confidence: 0.96,
        language,
        targetFeatureId: winner.id,
        responseText: formatNavReply(winner.displayName, language),
      };
    }
  }

  // -------------------------------------------------------------------------
  // 5. Switch AI Model / Default Provider (real orchestrator config!)
  // -------------------------------------------------------------------------
  const providerVerbMatch =
    /\b(?:ai\s*model|default\s*(?:ai\s*)?(?:model|provider)|model|provider|এআই\s*মডেল|মডেল)\b/i.test(body) &&
    /\b(?:change|set|switch|use|make|update|bodlao|kore\s+dao|koro|rakho|বদলাও|করে\s+দাও|করো|সেট\s+করো)\b/i.test(body);

  if (providerVerbMatch) {
    // Check Gemini-specific models first
    const geminiSetting = getSettingById('model')!;
    for (const opt of geminiSetting.allowedValues || []) {
      if (
        body.includes(opt.value.toLowerCase()) ||
        opt.aliases.some((a) => a.length >= 5 && body.includes(a.toLowerCase()))
      ) {
        return {
          matched: true,
          rawText: trimmed,
          normalizedText: body,
          intent: 'update_setting',
          confidence: 0.96,
          language,
          settingId: 'model',
          value: opt.value,
          responseText: formatSettingReply('Base Gemini Model', opt.label, language),
        };
      }
    }

    // Check Universal AI Orchestrator providers (DeepSeek, OpenRouter, FreeModel, OpenAI, Claude, Grok, etc.)
    for (const prov of UNIVERSAL_AI_PROVIDER_OPTIONS) {
      if (prov.aliases.some((a) => body.includes(a.toLowerCase()))) {
        return {
          matched: true,
          rawText: trimmed,
          normalizedText: body,
          intent: 'switch_ai_provider',
          confidence: 0.97,
          language,
          settingId: 'default_ai_provider',
          providerId: prov.value,
          value: prov.value,
          responseText:
            language === 'bn' || language === 'banglish'
              ? `ঠিক আছে, ডিফল্ট এআই প্রোভাইডার ${prov.label}-এ পরিবর্তন করছি।`
              : `Switching default AI provider to ${prov.label}.`,
        };
      }
    }
  }

  // -------------------------------------------------------------------------
  // 6. Relative Setting Adjustments ("Increase voice speed", "ভয়েস ভলিউম কমাও")
  // -------------------------------------------------------------------------
  const increaseMatch = /\b(increase|raise|turn up|boost|faster|louder|higher|barao|bariye dao|beshi koro|বাড়াও|বাড়িয়ে দাও|বেশি করো)\b/i.test(body);
  const decreaseMatch = /\b(decrease|lower|turn down|reduce|slower|quieter|softer|komao|komiye dao|kom koro|কমাও|কমিয়ে দাও|কম করো)\b/i.test(body);
  if (increaseMatch || decreaseMatch) {
    const setting = findSettingByAlias(body);
    if (setting && (setting.valueType === 'range' || setting.valueType === 'number' || setting.valueType === 'enum')) {
      const dir = increaseMatch ? 'increase' : 'decrease';
      return {
        matched: true,
        rawText: trimmed,
        normalizedText: body,
        intent: 'adjust_setting',
        confidence: 0.94,
        language,
        settingId: setting.id,
        adjustDirection: dir,
        responseText:
          language === 'bn' || language === 'banglish'
            ? `${setting.bengaliName} ${dir === 'increase' ? 'বাড়াচ্ছি' : 'কমাচ্ছি'}।`
            : `${dir === 'increase' ? 'Increasing' : 'Decreasing'} ${setting.displayName}.`,
      };
    }
  }

  // -------------------------------------------------------------------------
  // 7. Boolean Enable / Disable Settings ("Disable background animation", "Quiet mode on")
  // -------------------------------------------------------------------------
  const hasDisableVerb = /\b(disable|turn off|switch off|deactivate|stop|hide|off|bondho|bondho koro|off koro|বন্ধ|অফ)\b/i.test(body);
  const hasEnableVerb = /\b(enable|turn on|switch on|activate|show|on|chalu|chalu koro|on koro|চালু|অন)\b/i.test(body);
  if (hasDisableVerb || hasEnableVerb) {
    // Handle light/dark mode phrasing cleanly
    if (/\bdark\s*mode\b|ডার্ক\s*মোড/i.test(body)) {
      const nextTheme = hasDisableVerb ? 'light' : 'dark';
      return {
        matched: true,
        rawText: trimmed,
        normalizedText: body,
        intent: 'update_setting',
        confidence: 0.97,
        language,
        settingId: 'theme',
        value: nextTheme,
        responseText: formatSettingReply('Canvas Theme', nextTheme === 'dark' ? 'Dark Mode' : 'Light Mode', language),
      };
    }
    if (/\blight\s*mode\b|লাইট\s*মোড/i.test(body)) {
      const nextTheme = hasDisableVerb ? 'dark' : 'light';
      return {
        matched: true,
        rawText: trimmed,
        normalizedText: body,
        intent: 'update_setting',
        confidence: 0.97,
        language,
        settingId: 'theme',
        value: nextTheme,
        responseText: formatSettingReply('Canvas Theme', nextTheme === 'dark' ? 'Dark Mode' : 'Light Mode', language),
      };
    }

    const boolSetting = findSettingByAlias(body);
    if (boolSetting && boolSetting.valueType === 'boolean') {
      // Careful: reducedMotion === true means animations are DISABLED!
      const isInverted = boolSetting.id === 'reduced_motion';
      const userWantsEnabled = hasEnableVerb && !hasDisableVerb;
      const finalValue = isInverted ? !userWantsEnabled : userWantsEnabled;
      const label = userWantsEnabled ? 'Enabled' : 'Disabled';
      return {
        matched: true,
        rawText: trimmed,
        normalizedText: body,
        intent: 'update_setting',
        confidence: 0.95,
        language,
        settingId: boolSetting.id,
        value: finalValue,
        responseText: formatSettingReply(boolSetting.displayName, label, language),
      };
    }
  }

  // -------------------------------------------------------------------------
  // 8. Theme / Accent Color / Language / Enum Setting Changes
  //    ("theme green kore dao", "switch to light mode", "set language to bengali")
  // -------------------------------------------------------------------------
  const hasChangeVerb = /\b(change|set|switch|make|update|apply|kore\s*dao|koro|bodlao|rakho|dao|বদলাও|করে\s*দাও|সেট\s*করো|করো)\b/i.test(body);

  if (/\b(?:dark\s*mode|light\s*mode)\b|ডার্ক\s*মোড|লাইট\s*মোড/i.test(body) && hasChangeVerb) {
    const val = /\blight\s*mode\b|লাইট\s*মোড/i.test(body) ? 'light' : 'dark';
    return {
      matched: true,
      rawText: trimmed,
      normalizedText: body,
      intent: 'update_setting',
      confidence: 0.97,
      language,
      settingId: 'theme',
      value: val,
      responseText: formatSettingReply('Canvas Theme', val === 'dark' ? 'Dark Mode' : 'Light Mode', language),
    };
  }

  if (hasChangeVerb && /\b(?:theme|color|colour|accent|থিম|কালার|রং)\b/i.test(body)) {
    const accentSetting = getSettingById('accent_color')!;
    for (const opt of accentSetting.allowedValues || []) {
      if (opt.aliases.some((a) => new RegExp(`(?:^|\\s)${escapeRegex(a)}(?:\\s|$)`, 'i').test(body))) {
        return {
          matched: true,
          rawText: trimmed,
          normalizedText: body,
          intent: 'update_setting',
          confidence: 0.96,
          language,
          settingId: 'accent_color',
          value: opt.value,
          responseText: formatSettingReply('Theme Color', opt.label, language),
        };
      }
    }
  }

  // Generic explicit setting value update (language, routing mode, font size, voice persona, battery mode, numeric speed/volume)
  if (hasChangeVerb) {
    const matchedSetting = findSettingByAlias(body);
    if (matchedSetting) {
      if (matchedSetting.valueType === 'range' || matchedSetting.valueType === 'number') {
        const numMatch = body.match(/(\d+(?:\.\d+)?)/);
        if (numMatch) {
          const check = validateSettingValue(matchedSetting, Number(numMatch[1]));
          if (check.valid && check.value !== undefined) {
            return {
              matched: true,
              rawText: trimmed,
              normalizedText: body,
              intent: 'update_setting',
              confidence: 0.93,
              language,
              settingId: matchedSetting.id,
              value: check.value,
              responseText: formatSettingReply(matchedSetting.displayName, check.displayLabel || String(check.value), language),
            };
          }
        }
      } else if (matchedSetting.valueType === 'enum' && matchedSetting.allowedValues) {
        for (const opt of matchedSetting.allowedValues) {
          if (
            opt.aliases.some((a) => body.includes(a.toLowerCase())) ||
            body.includes(opt.value.toLowerCase())
          ) {
            return {
              matched: true,
              rawText: trimmed,
              normalizedText: body,
              intent: 'update_setting',
              confidence: 0.93,
              language,
              settingId: matchedSetting.id,
              value: opt.value,
              responseText: formatSettingReply(matchedSetting.displayName, opt.label, language),
            };
          }
        }
      }
    }
  }

  // -------------------------------------------------------------------------
  // 9. Explicit Navigation & Modal Intents (English / Bengali / Banglish)
  // -------------------------------------------------------------------------
  const navPrefixMatch = body.match(
    /^(?:please\s+)?(?:open|go\s+to|take\s+me\s+to|navigate\s+to|switch\s+to|show\s+me|bring\s+me\s+to|launch|visit|enter|view|start|activate)\s+(?:the\s+|my\s+|your\s+|all\s+)?(.+)$/i
  );
  const banglishNavMatch = body.match(
    /^(?:amar|amake|tumar|tomar)?\s*(.+?)\s+(?:e|te|কে)?\s*(?:niye\s+jao|jao|kholo|khulo|khule\s+dao|dekhao|open\s+koro|chalu\s+koro|নিয়ে\s+যাও|যাও|খোলো|খুলে\s+দাও|দেখাও|চালু\s+করো|ওপেন\s+করো)$/i
  );
  const rawTarget = navPrefixMatch?.[1] || banglishNavMatch?.[1] || null;

  if (rawTarget) {
    const cleanedTarget = rawTarget
      .replace(/^(?:the|my|your|amar|amake|tomar)\s+/i, '')
      .replace(/\s+(?:page|screen|tab|section|now|please|e|te)$/i, '')
      .trim();

    // Ambiguity checks for broad generic terms
    if (/^(?:studio|স্টুডিও)$/i.test(cleanedTarget)) {
      const options: ClarificationOption[] = [
        { label: 'Poster Studio', featureId: 'poster_studio', commandText: 'open poster studio' },
        { label: 'Mascot Logo Studio', featureId: 'logo_studio', commandText: 'open logo studio' },
        { label: 'Retro SMS Studio', featureId: 'retro_sms', commandText: 'open retro sms studio' },
        { label: 'Personality Studio', featureId: 'personality', commandText: 'open personality studio' },
        { label: 'UI Design Lab', featureId: 'designlab', commandText: 'open design lab' },
      ];
      return {
        matched: true,
        rawText: trimmed,
        normalizedText: body,
        intent: 'clarify',
        confidence: 0.82,
        language,
        clarificationPrompt:
          language === 'bn' || language === 'banglish'
            ? 'কোন স্টুডিওটি খুলতে চান?'
            : 'Which studio would you like to open?',
        clarificationOptions: options,
        responseText:
          language === 'bn' || language === 'banglish'
            ? 'কোন স্টুডিওটি খুলতে চান?'
            : 'Which studio would you like to open?',
      };
    }

    if (/^(?:mode|মোড)$/i.test(cleanedTarget)) {
      const options: ClarificationOption[] = [
        { label: 'Girlfriend Mode', featureId: 'companion', commandText: 'switch to girlfriend mode' },
        { label: 'Doctor FAIZA', featureId: 'doctor', commandText: 'open doctor faiza' },
        { label: 'Ultron Mode', featureId: 'ultron', commandText: 'open ultron mode' },
        { label: 'Savage Mode', featureId: 'savage', commandText: 'open savage mode' },
      ];
      return {
        matched: true,
        rawText: trimmed,
        normalizedText: body,
        intent: 'clarify',
        confidence: 0.8,
        language,
        clarificationPrompt:
          language === 'bn' || language === 'banglish'
            ? 'কোন মোডে সুইচ করতে চান?'
            : 'Which AI mode would you like to switch to?',
        clarificationOptions: options,
        responseText:
          language === 'bn' || language === 'banglish'
            ? 'কোন মোডে সুইচ করতে চান?'
            : 'Which AI mode would you like to switch to?',
      };
    }

    const matches = findBestFeatures(cleanedTarget, context);
    if (matches.length > 0) {
      const top = matches[0];
      // Honest handling when user asks for Photo Studio (no standalone route; Poster Studio does cutouts)
      if (top.entry.navigationMethod === 'unavailable_alias' && top.entry.suggestedAlternativeId) {
        const alt = getFeatureById(top.entry.suggestedAlternativeId);
        return {
          matched: true,
          rawText: trimmed,
          normalizedText: body,
          intent: 'clarify',
          confidence: 0.9,
          language,
          targetFeatureId: top.entry.id,
          clarificationPrompt:
            language === 'bn' || language === 'banglish'
              ? `FAIZA-তে আলাদা Photo Studio নেই, তবে ${alt?.displayName || 'Poster Studio'}-এ ছবি আপলোড ও ব্যাকগ্রাউন্ড রিমুভ করা যায়। ওপেন করবো?`
              : `FAIZA doesn't have a standalone Photo Studio page yet, but ${alt?.displayName || 'Poster Studio'} includes photo upload and background removal. Would you like to open it?`,
          clarificationOptions: alt
            ? [{ label: `Open ${alt.displayName}`, featureId: alt.id, commandText: `open ${alt.englishName}` }]
            : [],
          responseText:
            language === 'bn' || language === 'banglish'
              ? `আলাদা Photo Studio নেই। ${alt?.displayName || 'Poster Studio'} খুলতে চান?`
              : `There is no separate Photo Studio route. Would you like to open ${alt?.displayName || 'Poster Studio'}?`,
        };
      }

      // Check close tie ambiguity
      if (
        matches.length >= 2 &&
        top.score < 0.9 &&
        matches[0].score - matches[1].score < 0.05 &&
        matches[0].entry.target !== matches[1].entry.target
      ) {
        const options = matches.slice(0, 3).map((m) => ({
          label: m.entry.displayName,
          featureId: m.entry.id,
          commandText: `open ${m.entry.englishName}`,
        }));
        return {
          matched: true,
          rawText: trimmed,
          normalizedText: body,
          intent: 'clarify',
          confidence: 0.78,
          language,
          clarificationPrompt:
            language === 'bn' || language === 'banglish'
              ? `আপনি কি ${matches[0].entry.displayName} নাকি ${matches[1].entry.displayName} খুলতে চান?`
              : `Did you mean ${matches[0].entry.displayName} or ${matches[1].entry.displayName}?`,
          clarificationOptions: options,
          responseText:
            language === 'bn' || language === 'banglish'
              ? 'কোনটি খুলবো, একটু স্পষ্ট করে বলবে?'
              : 'Which one would you like me to open?',
        };
      }

      return {
        matched: true,
        rawText: trimmed,
        normalizedText: body,
        intent: top.entry.category === 'modal' ? 'open_modal' : 'navigate',
        confidence: top.score,
        language,
        targetFeatureId: top.entry.id,
        responseText: formatNavReply(top.entry.displayName, language),
      };
    }

    // Explicit navigation verb, but unknown feature -> honest error instead of silently pretending
    if (navPrefixMatch && cleanedTarget.length >= 2 && cleanedTarget.length <= 40) {
      return {
        matched: true,
        rawText: trimmed,
        normalizedText: body,
        intent: 'unknown',
        confidence: 0.35,
        language,
        responseText:
          language === 'bn' || language === 'banglish'
            ? `"${cleanedTarget}" নামে কোনো পেজ বা ফিচার খুঁজে পাইনি।`
            : `I couldn't find a page or feature named "${cleanedTarget}" in FAIZA.`,
      };
    }
  }

  return buildUnmatched(rawText, body, language);
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
