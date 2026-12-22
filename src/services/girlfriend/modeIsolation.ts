import type {
  CompanionContextPayload,
  FaizaMemoryNamespace,
  FaizaPersonalityMode,
  MemoryItem,
  UserPreferences,
} from '../../types/faiza.ts';

export const MODE_TO_MEMORY_NAMESPACE: Record<FaizaPersonalityMode, FaizaMemoryNamespace> = {
  girlfriend: 'girlfriendMemory',
  savage: 'savageMemory',
  normal: 'normalMemory',
  business: 'businessMemory',
  islamic: 'islamicMemory',
  jinn: 'jinnMemory',
  ultron: 'ultronMemory',
  doctor: 'doctorMemory',
};

const ALL_MODE_TAGS: FaizaPersonalityMode[] = [
  'girlfriend',
  'savage',
  'normal',
  'business',
  'islamic',
  'jinn',
  'ultron',
  'doctor',
];

const SHARED_SAFE_MEMORY_TYPES = new Set([
  'PROFILE',
  'USER_IDENTITY',
  'PREFERENCES',
  'PERSONAL_INFO',
  'GOALS',
  'INTERESTS',
  'PROJECTS',
  'LEARNING_PROGRESS',
  'IMPORTANT_FACTS',
  'IMPORTANT_CONTEXT',
]);

/**
 * Deterministic, leak-free mode resolver shared across client, server, promptBuilder,
 * memory isolation, and TTS voice routing.
 */
export function resolveStrictPersonalityMode(params: {
  companionContext?: CompanionContextPayload;
  preferences?: Partial<UserPreferences>;
  savageGloballyEnabled?: boolean;
  avatarMode?: string | null;
  activePage?: string | null;
}): FaizaPersonalityMode {
  const {
    companionContext,
    preferences,
    savageGloballyEnabled = true,
    avatarMode,
    activePage,
  } = params;

  const custom = preferences?.customInstructions || '';
  const explicitMode = companionContext?.mode;

  // Explicit mode always wins cleanly (zero stale cross-mode override)
  if (explicitMode === 'business') return 'business';
  if (explicitMode === 'islamic') return 'islamic';
  if (explicitMode === 'jinn') return 'jinn';
  if (explicitMode === 'ultron') return 'ultron';
  if (explicitMode === 'doctor') return 'doctor';
  if (explicitMode === 'girlfriend') return 'girlfriend';
  if (explicitMode === 'companion' && companionContext?.girlfriendUltra?.enabled) {
    return 'girlfriend';
  }
  if (explicitMode === 'savage') {
    if (savageGloballyEnabled && preferences?.savageModeEnabled !== false) {
      return 'savage';
    }
    return 'normal';
  }
  if (explicitMode === 'assistant') return 'normal';

  // Secondary check for explicit avatar / page context
  if (activePage === 'business' || avatarMode === 'businessman') return 'business';
  if (activePage === 'islamic' || avatarMode === 'islamic') return 'islamic';
  if (activePage === 'doctor' || avatarMode === 'doctor') return 'doctor';
  if (avatarMode === 'ultron') return 'ultron';
  if (avatarMode === 'girlfriend') return 'girlfriend';
  if (
    savageGloballyEnabled &&
    preferences?.savageModeEnabled !== false &&
    (activePage === 'savage' || avatarMode === 'savage' || companionContext?.mood === 'savage')
  ) {
    return 'savage';
  }

  // Legacy custom instruction markers ONLY when no explicit mode was provided
  if (!explicitMode) {
    if (custom.includes('[FAIZA BUSINESS BRAIN]')) return 'business';
    if (custom.includes('[FAIZA ISLAMIC INTELLIGENCE MODE]')) return 'islamic';
    if (companionContext?.mood === 'business') return 'business';
  }

  return 'normal';
}

export function getMemoryNamespaceForMode(mode: FaizaPersonalityMode): FaizaMemoryNamespace {
  return MODE_TO_MEMORY_NAMESPACE[mode];
}

export function tagMemoryContentForMode(content: string, mode: FaizaPersonalityMode): string {
  const cleaned = content.replace(/^\[mode:[a-z]+\]\s*/i, '').trim();
  return `[mode:${mode}] ${cleaned}`;
}

export function extractMemoryModeTag(content: string): FaizaPersonalityMode | null {
  const m = /^\[mode:([a-z]+)\]/i.exec(content.trim());
  if (!m) return null;
  const candidate = m[1].toLowerCase() as FaizaPersonalityMode;
  return ALL_MODE_TAGS.includes(candidate) ? candidate : null;
}

const SAVAGE_MARKER_REGEX =
  /(\[FAIZA SAVAGE|savage mode|তুই\s*\/\s*তোর|no mercy\.?\s*only smart roasts|roast intensity|eliteroast)/i;
const PERSONALITY_MARKER_REGEX =
  /\[(FAIZA BUSINESS BRAIN|FAIZA ISLAMIC INTELLIGENCE MODE|FAIZA SAVAGE MODE|FAIZA CUTE GIRLFRIEND MODE|FAIZA JINN MODE)\]/gi;

/**
 * Prevents one mode's personality/memory instructions from contaminating another mode.
 * Shared safe user facts (name, goals, interests, projects) remain available,
 * while mode-tagged memories and Savage COMEDY memories stay strictly inside their own namespace.
 */
export function filterMemoriesForMode(
  allMemories: MemoryItem[],
  mode: FaizaPersonalityMode,
  options?: { allowSavageComedyMemory?: boolean }
): MemoryItem[] {
  const allowComedy = mode === 'savage' && options?.allowSavageComedyMemory !== false;

  return allMemories
    .filter((mem) => {
      const content = mem.memoryContent || '';
      const title = mem.title || '';
      const combined = `${title} ${content}`;

      // Savage COMEDY memories belong exclusively to savageMemory
      if (mem.memoryType === 'COMEDY' && !allowComedy) {
        return false;
      }

      // Enforce explicit [mode:X] namespace isolation
      const taggedMode = extractMemoryModeTag(content);
      if (taggedMode && taggedMode !== mode) {
        return false;
      }

      // Never inject personality instructions stored inside memory into another mode
      if (mode !== 'savage' && SAVAGE_MARKER_REGEX.test(combined)) {
        return false;
      }
      if (
        mem.memoryType === 'BEHAVIORAL_INSTRUCTIONS' ||
        mem.memoryType === 'COMMUNICATION_STYLE'
      ) {
        // Behavioral/style instructions are mode-sensitive — only allow matching tag or non-conflicting
        if (taggedMode && taggedMode !== mode) return false;
        if (mode === 'girlfriend' && /(তুই|তোর|তোকে|roast|savage|sarcas|insult|আপনি)/i.test(combined)) {
          return false;
        }
        if (mode === 'savage' && /(sweet girlfriend|never roast|তুমি ব্যবহার|affectionate jaan)/i.test(combined)) {
          return false;
        }
      }

      // Shared facts are allowed across all modes when not tagged for another mode
      if (taggedMode === mode) return true;
      if (SHARED_SAFE_MEMORY_TYPES.has(mem.memoryType)) return true;

      // Any remaining un-tagged memory types are safe only when not Savage-specific
      return mode === 'savage' || mem.memoryType !== 'COMEDY';
    })
    .map((mem) => ({
      ...mem,
      memoryContent: mem.memoryContent.replace(/^\[mode:[a-z]+\]\s*/i, '').trim(),
    }));
}

/**
 * Strips stale mode-specific directive lines from user customInstructions so switching modes
 * never carries an old mode's tone rules into the newly active mode.
 */
export function stripCrossModeInstructions(
  rawInstructions: string | undefined | null,
  activeMode: FaizaPersonalityMode
): string {
  if (!rawInstructions || !rawInstructions.trim()) return '';

  const lines = rawInstructions.split('\n');
  const filtered = lines.filter((line) => {
    const trimmed = line.trim();
    if (!trimmed) return true;

    if (activeMode !== 'business' && /\[FAIZA BUSINESS BRAIN\]/i.test(trimmed)) return false;
    if (activeMode !== 'islamic' && /\[FAIZA ISLAMIC INTELLIGENCE MODE\]/i.test(trimmed)) {
      return false;
    }
    if (activeMode !== 'savage' && SAVAGE_MARKER_REGEX.test(trimmed)) return false;
    if (activeMode !== 'girlfriend' && /\[FAIZA CUTE GIRLFRIEND MODE\]/i.test(trimmed)) {
      return false;
    }
    if (activeMode !== 'jinn' && /\[FAIZA JINN MODE\]/i.test(trimmed)) return false;
    if (activeMode === 'girlfriend' && /(তুই|তোর|তোকে|roast\s+me|be\s+rude|be\s+savage)/i.test(trimmed)) {
      return false;
    }
    return true;
  });

  return filtered.join('\n').replace(PERSONALITY_MARKER_REGEX, '').trim();
}

/**
 * Safety net for Girlfriend Mode responses:
 * Replaces accidental rude Bangla pronouns (তুই/তোর/তোকে) with affectionate (তুমি/তোমার/তোমাকে)
 * outside fenced code blocks and inline code, preserving formatting and Banglish/English text.
 */
export function sanitizeGirlfriendReplyText(text: string): string {
  if (!text) return '';
  // Split around fenced code blocks and inline code so technical snippets are never touched
  const segments = text.split(/(```[\s\S]*?```|`[^`\n]+`)/g);
  return segments
    .map((seg, idx) => {
      if (idx % 2 === 1) return seg; // code segment — preserve verbatim
      return seg
        .replace(/(?<![\u0980-\u09FF])তুইও(?![\u0980-\u09FF])/g, 'তুমিও')
        .replace(/(?<![\u0980-\u09FF])তুইই(?![\u0980-\u09FF])/g, 'তুমিই')
        .replace(/(?<![\u0980-\u09FF])তুই(?![\u0980-\u09FF])/g, 'তুমি')
        .replace(/(?<![\u0980-\u09FF])তোরও(?![\u0980-\u09FF])/g, 'তোমারও')
        .replace(/(?<![\u0980-\u09FF])তোরই(?![\u0980-\u09FF])/g, 'তোমারই')
        .replace(/(?<![\u0980-\u09FF])তোরটা(?![\u0980-\u09FF])/g, 'তোমারটা')
        .replace(/(?<![\u0980-\u09FF])তোর(?![\u0980-\u09FF])/g, 'তোমার')
        .replace(/(?<![\u0980-\u09FF])তোকেও(?![\u0980-\u09FF])/g, 'তোমাকেও')
        .replace(/(?<![\u0980-\u09FF])তোকে(?![\u0980-\u09FF])/g, 'তোমাকে')
        .replace(/(?<![\u0980-\u09FF])করিস(?![\u0980-\u09FF])/g, 'করো')
        .replace(/(?<![\u0980-\u09FF])বলিস(?![\u0980-\u09FF])/g, 'বলো')
        .replace(/(?<![\u0980-\u09FF])যাস(?![\u0980-\u09FF])/g, 'যেও')
        .replace(/\btui\b/gi, (m) => (m[0] === 'T' ? 'Tumi' : 'tumi'))
        .replace(/\btor\b/gi, (m) => (m[0] === 'T' ? 'Tomar' : 'tomar'))
        .replace(/\btoke\b/gi, (m) => (m[0] === 'T' ? 'Tomake' : 'tomake'));
    })
    .join('');
}

/**
 * Checks whether a Girlfriend Mode prompt contains forbidden Savage rules or rude addressing.
 * Note: prohibition sentences like 'NEVER use "তুই"' are explicitly allowed.
 */
export function inspectPromptForSavageLeakage(prompt: string): {
  clean: boolean;
  issues: string[];
} {
  const issues: string[] = [];
  if (/ELITE SAVAGE MODE V2/i.test(prompt)) {
    issues.push('Contains Savage V2 identity header');
  }
  if (/No Mercy\.?\s*Only Smart Roasts/i.test(prompt)) {
    issues.push('Contains Savage tagline');
  }
  if (/ALWAYS address Faisal using the informal.*?"তুই"/i.test(prompt)) {
    issues.push('Contains Savage "তুই" addressing rule');
  }
  if (/EXCUSE DESTROYER TRIGGERED/i.test(prompt)) {
    issues.push('Contains Savage excuse-destroyer instruction');
  }
  if (/savage_reply|sarcastic\|caring/i.test(prompt)) {
    issues.push('Contains Savage structured output schema');
  }
  if (/USER is in SAVAGE MODE|unleash razor-sharp wit/i.test(prompt)) {
    issues.push('Contains Savage companion mood guide');
  }
  return { clean: issues.length === 0, issues };
}

/**
 * Validates and isolates a Girlfriend Ultra payload arriving from API requests.
 */
export function sanitizeGirlfriendUltraPayload(
  raw: unknown
): CompanionContextPayload['girlfriendUltra'] | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const enabled = obj.enabled !== false;
  if (!enabled) return undefined;

  const validFreq = new Set(['OFF', 'LOW', 'MEDIUM', 'HIGH']);
  const validPresets = new Set([
    'cute',
    'caring',
    'funny',
    'calm',
    'motivational',
    'study_partner',
    'gaming_companion',
    'custom',
  ]);
  const validPeriods = new Set(['morning', 'afternoon', 'evening', 'night']);
  const validLangs = new Set(['Bangla', 'Banglish', 'English']);
  const validRooms = new Set(['bedroom', 'study', 'gaming', 'relaxation']);

  const rawPreset = String(obj.personalityPreset || 'cute');
  // Never allow Savage preset to leak into Cute Girlfriend Mode
  const safePreset = rawPreset === 'savage' ? 'cute' : validPresets.has(rawPreset) ? rawPreset : 'cute';

  const intensityNum = Number(obj.emotionIntensity);
  const personalityIntensityNum = Number(obj.personalityIntensity);

  return {
    enabled: true,
    nickname: typeof obj.nickname === 'string' ? obj.nickname.trim().slice(0, 32) || 'jaan' : 'jaan',
    activeEmotion:
      typeof obj.activeEmotion === 'string'
        ? (obj.activeEmotion.slice(0, 32) as NonNullable<
            CompanionContextPayload['girlfriendUltra']
          >['activeEmotion'])
        : undefined,
    emotionIntensity:
      Number.isFinite(intensityNum) ? Math.max(0, Math.min(100, Math.round(intensityNum))) : 70,
    dayPeriod: validPeriods.has(String(obj.dayPeriod || ''))
      ? (String(obj.dayPeriod) as 'morning' | 'afternoon' | 'evening' | 'night')
      : undefined,
    timezone: typeof obj.timezone === 'string' ? obj.timezone.slice(0, 60) : 'Asia/Dhaka',
    proactiveLevel: validFreq.has(String(obj.proactiveLevel || ''))
      ? (String(obj.proactiveLevel) as 'OFF' | 'LOW' | 'MEDIUM' | 'HIGH')
      : 'MEDIUM',
    scoldingLevel: validFreq.has(String(obj.scoldingLevel || ''))
      ? (String(obj.scoldingLevel) as 'OFF' | 'LOW' | 'MEDIUM' | 'HIGH')
      : 'LOW',
    affectionLevel: validFreq.has(String(obj.affectionLevel || ''))
      ? (String(obj.affectionLevel) as 'OFF' | 'LOW' | 'MEDIUM' | 'HIGH')
      : 'HIGH',
    jealousyLevel: validFreq.has(String(obj.jealousyLevel || ''))
      ? (String(obj.jealousyLevel) as 'OFF' | 'LOW' | 'MEDIUM' | 'HIGH')
      : 'LOW',
    humorLevel: validFreq.has(String(obj.humorLevel || ''))
      ? (String(obj.humorLevel) as 'OFF' | 'LOW' | 'MEDIUM' | 'HIGH')
      : 'MEDIUM',
    playfulnessLevel: validFreq.has(String(obj.playfulnessLevel || ''))
      ? (String(obj.playfulnessLevel) as 'OFF' | 'LOW' | 'MEDIUM' | 'HIGH')
      : 'HIGH',
    personalityPreset: safePreset as NonNullable<
      CompanionContextPayload['girlfriendUltra']
    >['personalityPreset'],
    personalityIntensity: Number.isFinite(personalityIntensityNum)
      ? Math.max(0, Math.min(100, Math.round(personalityIntensityNum)))
      : 75,
    customPersonalityDesc:
      typeof obj.customPersonalityDesc === 'string'
        ? stripCrossModeInstructions(obj.customPersonalityDesc, 'girlfriend').slice(0, 600)
        : undefined,
    roomTheme: validRooms.has(String(obj.roomTheme || ''))
      ? (String(obj.roomTheme) as 'bedroom' | 'study' | 'gaming' | 'relaxation')
      : 'bedroom',
    detectedLanguage: validLangs.has(String(obj.detectedLanguage || ''))
      ? (String(obj.detectedLanguage) as 'Bangla' | 'Banglish' | 'English')
      : undefined,
    detectedIntent:
      typeof obj.detectedIntent === 'string' ? obj.detectedIntent.slice(0, 60) : undefined,
    topicHint: typeof obj.topicHint === 'string' ? obj.topicHint.slice(0, 100) : undefined,
  };
}
