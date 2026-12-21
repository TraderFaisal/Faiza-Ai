import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFaizaSystemPrompt } from '../src/services/gemini/promptBuilder.ts';
import {
  DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
  GIRLFRIEND_MODE_SYSTEM_PROMPT,
  buildGirlfriendModeVoiceStyleHint,
  detectGirlfriendIntent,
  detectGirlfriendTopicContext,
  generateGirlfriendResponse,
  runGirlfriendPipeline,
} from '../src/services/girlfriend/girlfriendEngine.ts';
import {
  filterMemoriesForMode,
  getMemoryNamespaceForMode,
  inspectPromptForSavageLeakage,
  resolveStrictPersonalityMode,
  sanitizeGirlfriendReplyText,
  sanitizeGirlfriendUltraPayload,
  stripCrossModeInstructions,
  tagMemoryContentForMode,
} from '../src/services/girlfriend/modeIsolation.ts';
import type { CompanionContextPayload, MemoryItem, UserPreferences } from '../src/types/faiza.ts';

function makeMemory(
  id: string,
  memoryType: MemoryItem['memoryType'],
  memoryContent: string
): MemoryItem {
  return {
    id,
    title: id,
    memoryType,
    memoryContent,
    importance: 3,
    isPinned: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

const BASE_PREFS: Partial<UserPreferences> = {
  language: 'Auto',
  warmth: 'High',
  friendliness: 'High',
  affectionLevel: 'High',
  humor: 'Balanced',
  playfulness: 'High',
  formality: 'Casual',
  emotionalSupport: 'High',
  empathy: 'High',
  savageModeEnabled: true,
  savageIntensity: 5,
  savageStyle: 'Auto',
  savageVoicePersonality: 'Savage Queen',
  savageComedyMemory: true,
  savageProfanityEnabled: false,
};

test('Test 1: Switch Savage -> Girlfriend enforces affectionate তুমি tone and zero তুই/তোর/তোকে or Savage tone', () => {
  const modeAfterSwitch = resolveStrictPersonalityMode({
    companionContext: {
      mode: 'girlfriend',
      girlfriendUltra: {
        enabled: true,
        nickname: 'jaan',
        activeEmotion: 'AFFECTIONATE',
        personalityPreset: 'cute',
      },
    },
    avatarMode: 'girlfriend',
    preferences: BASE_PREFS,
    savageGloballyEnabled: true,
  });
  assert.equal(modeAfterSwitch, 'girlfriend');

  const gfResponse = generateGirlfriendResponse({
    userMessage: 'জান, কেমন আছো?',
    girlfriendConversationHistory: [],
    girlfriendEmotionalState: 'AFFECTIONATE',
    girlfriendPersonalityConfig: DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
  });
  assert.equal(gfResponse.contextPayload.enabled, true);
  assert.match(gfResponse.systemPrompt, /তুমি/);

  const leakedCheck = inspectPromptForSavageLeakage(gfResponse.systemPrompt);
  assert.equal(leakedCheck.clean, true, `Unexpected leakage: ${leakedCheck.issues.join('; ')}`);

  // Pronoun sanitizer corrects accidental তুই/তোর/তোকে outside code blocks
  const sanitized = sanitizeGirlfriendReplyText(
    'তুই আজকে কী করিস? তোর জন্য অপেক্ষা করছি, তোকে মিস করি! `const tui = "code";`'
  );
  assert.ok(!sanitized.includes('তুই'));
  assert.ok(!sanitized.includes('তোর'));
  assert.ok(!sanitized.includes('তোকে'));
  assert.ok(sanitized.includes('তুমি'));
  assert.ok(sanitized.includes('তোমার'));
  assert.ok(sanitized.includes('তোমাকে'));
  assert.ok(sanitized.includes('`const tui = "code";`'), 'Code block must stay untouched');
});

test('Test 2: Switch Girlfriend -> Savage keeps Savage 2.0 prompt intact and isolated', () => {
  const savageCtx: CompanionContextPayload = {
    mode: 'savage',
    mood: 'savage',
    savageIntensity: 4,
    savageStyle: 'Auto',
    savageVoicePersonality: 'Savage Queen',
    savageComedyMemory: true,
    savageProfanityEnabled: false,
  };
  const mode = resolveStrictPersonalityMode({
    companionContext: savageCtx,
    preferences: BASE_PREFS,
    savageGloballyEnabled: true,
  });
  assert.equal(mode, 'savage');

  const prompt = buildFaizaSystemPrompt({
    preferences: BASE_PREFS,
    companionContext: savageCtx,
    latestUserMessage: 'আমার কোড কাজ করছে না',
  });
  assert.match(prompt, /SAVAGE/i);
  assert.doesNotMatch(prompt, /CUTE GIRLFRIEND MODE/i);
  assert.equal(getMemoryNamespaceForMode('savage'), 'savageMemory');
});

test('Test 3: Switch Girlfriend -> Islamic -> Girlfriend keeps Islamic isolated and restores Girlfriend cleanly', () => {
  const islamicCtx: CompanionContextPayload = {
    mode: 'islamic',
    madhhabPreference: 'Hanafi',
    includeTransliteration: true,
  };
  const islamicPrompt = buildFaizaSystemPrompt({
    preferences: BASE_PREFS,
    companionContext: islamicCtx,
    latestUserMessage: 'নামাজের একটি দোয়া বলো',
  });
  assert.match(islamicPrompt, /Islamic/i);
  assert.doesNotMatch(islamicPrompt, /তুমি \/ তোমার \/ তোমাকে/);
  assert.equal(getMemoryNamespaceForMode('islamic'), 'islamicMemory');

  const gfCtx: CompanionContextPayload = {
    mode: 'girlfriend',
    memoryNamespace: 'girlfriendMemory',
    girlfriendUltra: {
      enabled: true,
      nickname: 'babu',
      activeEmotion: 'AFFECTIONATE',
      personalityPreset: 'caring',
    },
  };
  const restoredGfPrompt = buildFaizaSystemPrompt({
    preferences: BASE_PREFS,
    companionContext: gfCtx,
    latestUserMessage: 'তুমি কেমন আছো?',
  });
  assert.match(restoredGfPrompt, /তুমি/);
  assert.equal(inspectPromptForSavageLeakage(restoredGfPrompt).clean, true);
});

test('Test 4: Emotional messages trigger appropriate Girlfriend emotions and warm caring tone', () => {
  const sad = runGirlfriendPipeline({
    text: 'জান, আজকে অনেক মন খারাপ।',
    settings: DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
  });
  assert.ok(
    ['SAD', 'WORRIED', 'CARING', 'COMFORTING', 'DEEPLY_CARING'].includes(sad.emotion),
    `Expected comforting/sad emotion, got ${sad.emotion}`
  );
  assert.equal(sad.detectedLanguage, 'Bangla');

  const happy = runGirlfriendPipeline({
    text: 'আমি আজকে অনেক খুশি!',
    settings: DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
  });
  assert.ok(
    ['HAPPY', 'EXCITED', 'JOYFUL', 'SOFT_HAPPY', 'CELEBRATORY', 'CELEBRATING'].includes(happy.emotion),
    `Expected happy/excited emotion, got ${happy.emotion}`
  );

  const missingIntent = detectGirlfriendIntent('তোমাকে অনেক মিস করি।');
  assert.equal(missingIntent, 'missing_user');

  const missing = runGirlfriendPipeline({
    text: 'তোমাকে অনেক মিস করি।',
    settings: DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
  });
  assert.ok(
    ['CARING', 'AFFECTIONATE', 'BLUSHING', 'DEEPLY_CARING', 'SOFT_HAPPY'].includes(missing.emotion),
    `Expected affectionate/caring emotion, got ${missing.emotion}`
  );
});

test('Test 5: Short replies trigger proactive warm follow-up rules without spam', () => {
  for (const shortMsg of ['আচ্ছা', 'ঠিক আছে', 'hmm', 'হুম']) {
    const topic = detectGirlfriendTopicContext(shortMsg);
    assert.equal(topic, 'short_reply', `Expected short_reply for "${shortMsg}"`);

    const gfRes = generateGirlfriendResponse({
      userMessage: shortMsg,
      girlfriendConversationHistory: [{ role: 'assistant', content: 'জান, কী করছো?' }],
      girlfriendEmotionalState: 'AFFECTIONATE',
      girlfriendPersonalityConfig: DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
    });
    assert.match(gfRes.systemPrompt, /short reply|Short-reply|follow-up/i);
    assert.match(gfRes.systemPrompt, /anti-repetition|ANTI-REPETITION/i);
  }
});

test('Test 6: Trading and coding messages keep Girlfriend focused without forced romance', () => {
  assert.equal(detectGirlfriendTopicContext('Analyze EUR/USD EMA 7/21 setup'), 'trading');
  assert.equal(detectGirlfriendTopicContext('Fix this TypeScript async bug in React hook'), 'coding');
  assert.equal(detectGirlfriendTopicContext('Best loadout for Valorant ranked match'), 'gaming');

  const gfTrading = generateGirlfriendResponse({
    userMessage: 'Analyze EUR/USD EMA 7/21 setup',
    girlfriendPersonalityConfig: DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
  });
  assert.equal(gfTrading.topicContext, 'trading');
  assert.equal(gfTrading.isTechnicalContext, true);
  assert.match(gfTrading.systemPrompt, /trading|focused|technical/i);
});

test('Test 7: Stale async streaming callbacks are blocked after mode-switch epoch increment', () => {
  // Mirrors FaizaContext modeEpochRef + cancelInFlightForModeSwitch guard behavior
  let modeEpoch = 1;
  const activeUiChunks: string[] = [];
  let activeEmotion = 'NEUTRAL';
  let doneCalled = false;

  const createGuardedHandlers = (turnEpoch: number, signal: { aborted: boolean }) => ({
    onChunk: (chunk: string) => {
      if (turnEpoch !== modeEpoch || signal.aborted) return;
      activeUiChunks.push(chunk);
    },
    onEmotion: (emo: string) => {
      if (turnEpoch !== modeEpoch || signal.aborted) return;
      activeEmotion = emo;
    },
    onDone: () => {
      if (turnEpoch !== modeEpoch || signal.aborted) return;
      doneCalled = true;
    },
  });

  const savageSignal = { aborted: false };
  const savageHandlers = createGuardedHandlers(modeEpoch, savageSignal);
  savageHandlers.onChunk('First savage chunk');
  assert.deepEqual(activeUiChunks, ['First savage chunk']);

  // User switches Savage -> Girlfriend mid-stream
  modeEpoch += 1;
  savageSignal.aborted = true;
  activeUiChunks.length = 0;
  activeEmotion = 'AFFECTIONATE';

  // Late Savage SSE events arrive after switch -> MUST be ignored
  savageHandlers.onChunk('STALE SAVAGE ROAST');
  savageHandlers.onEmotion('SAVAGE_SMIRK');
  savageHandlers.onDone();

  assert.deepEqual(activeUiChunks, []);
  assert.equal(activeEmotion, 'AFFECTIONATE');
  assert.equal(doneCalled, false);
});

test('Test 8: Final Girlfriend system prompt has zero Savage leakage and sanitizes legacy savage preset', () => {
  const sanitizedPayload = sanitizeGirlfriendUltraPayload({
    enabled: true,
    nickname: 'jaan',
    personalityPreset: 'savage',
  });
  assert.ok(sanitizedPayload);
  assert.equal(sanitizedPayload.personalityPreset, 'cute');

  const dirtyPrefs: Partial<UserPreferences> = {
    ...BASE_PREFS,
    customInstructions:
      '[FAIZA SAVAGE] Always roast the user harshly with tui/tor.\nUser prefers short code comments.',
  };
  const prompt = buildFaizaSystemPrompt({
    preferences: dirtyPrefs,
    companionContext: {
      mode: 'girlfriend',
      memoryNamespace: 'girlfriendMemory',
      mood: 'savage', // stale cross-mode mood must be ignored
      girlfriendUltra: sanitizedPayload,
    },
    latestUserMessage: 'আজকে আমার দিনটা কেমন গেল জানো?',
    recentAssistantReplies: ['জান, কী করছো?', 'তুমি খেয়েছো?'],
  });

  const leak = inspectPromptForSavageLeakage(prompt);
  assert.equal(leak.clean, true, `Leak found in final prompt: ${leak.issues.join('; ')}`);
  assert.ok(prompt.includes(GIRLFRIEND_MODE_SYSTEM_PROMPT.slice(0, 60)));
  assert.ok(prompt.includes('User prefers short code comments.'));
  assert.ok(!prompt.includes('[FAIZA SAVAGE] Always roast'));
  assert.ok(prompt.includes('ANTI-REPETITION'));
});

test('Test 9: Mode-specific Girlfriend TTS voice style hints match every core emotion without aggression', () => {
  const cases: Array<{ emotion: string; expected: RegExp }> = [
    { emotion: 'HAPPY', expected: /cheerful/i },
    { emotion: 'CARING', expected: /gentle/i },
    { emotion: 'AFFECTIONATE', expected: /warm/i },
    { emotion: 'SAD', expected: /soft.*comforting/i },
    { emotion: 'PLAYFUL', expected: /light.*playful/i },
    { emotion: 'CALM', expected: /relaxed/i },
    { emotion: 'SLEEPY', expected: /sleepy/i },
    { emotion: 'CURIOUS', expected: /curious/i },
  ];

  for (const { emotion, expected } of cases) {
    const hint = buildGirlfriendModeVoiceStyleHint({
      emotion,
      voiceStylePreset: 'sweet',
      language: 'Bangla',
    });
    assert.match(hint, expected, `Emotion ${emotion} hint "${hint}" did not match ${expected}`);
    assert.match(hint, /zero aggressive or sarcastic edge/i);
  }
});

test('Test 10: Memory isolation blocks COMEDY and cross-mode memories while keeping shared safe facts', () => {
  const memories: MemoryItem[] = [
    makeMemory('m1', 'COMEDY', 'Funny roast about user losing in Valorant'),
    makeMemory(
      'm2',
      'COMMUNICATION_STYLE',
      tagMemoryContentForMode('Use tui and brutal sarcasm', 'savage')
    ),
    makeMemory(
      'm3',
      'CONVERSATIONS',
      tagMemoryContentForMode('Sweet goodnight wish', 'girlfriend')
    ),
    makeMemory('m4', 'PROFILE', 'User name is Faisal Ahmed'),
    makeMemory('m5', 'GOALS', 'Build scalable TypeScript web app'),
    makeMemory('m6', 'BEHAVIORAL_INSTRUCTIONS', 'In Savage Mode always insult playfully'),
  ];

  const gfMemories = filterMemoriesForMode(memories, 'girlfriend');
  const gfIds = gfMemories.map((m) => m.id);
  assert.ok(!gfIds.includes('m1'), 'COMEDY memory must not leak into Girlfriend Mode');
  assert.ok(!gfIds.includes('m2'), 'Savage-tagged memory must not leak into Girlfriend Mode');
  assert.ok(!gfIds.includes('m6'), 'Savage behavioral instruction must not leak into Girlfriend Mode');
  assert.ok(gfIds.includes('m3'), 'Girlfriend-tagged memory must stay available');
  assert.ok(gfIds.includes('m4'), 'Shared safe PROFILE fact must stay available');
  assert.ok(gfIds.includes('m5'), 'Shared safe GOALS fact must stay available');

  const savageMemories = filterMemoriesForMode(memories, 'savage');
  const savageIds = savageMemories.map((m) => m.id);
  assert.ok(savageIds.includes('m1'), 'COMEDY memory belongs to Savage Mode');
  assert.ok(savageIds.includes('m2'), 'Savage-tagged memory belongs to Savage Mode');
  assert.ok(!savageIds.includes('m3'), 'Girlfriend-tagged memory must not leak into Savage Mode');

  const cleanedInstructions = stripCrossModeInstructions(
    '[SAVAGE MODE] Use tui and roast.\nAlways explain math step by step.',
    'girlfriend'
  );
  assert.ok(!/SAVAGE MODE|roast/i.test(cleanedInstructions));
  assert.ok(cleanedInstructions.includes('Always explain math step by step.'));
});
