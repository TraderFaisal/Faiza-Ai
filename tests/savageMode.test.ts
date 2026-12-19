import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_SAVAGE_INTENSITY,
  SAVAGE_15_STYLES,
  SAVAGE_INTENSITY_LEVELS,
  SAVAGE_PLAYFUL_STUBBORN_EXAMPLES,
  buildSavageSessionSection,
  buildSavageVoiceStyleHint,
  detectComebackTrigger,
  detectSavageSafetyContext,
  getSavageIntensityMeta,
  normalizeSavageIntensity,
  normalizeSavageStyle,
  resolveSavageExpression,
  selectAutoSavageStyle,
} from '../src/services/savage/savageEngine.ts';
import {
  SAVAGE_AVATAR_FALLBACK_SRC,
  SAVAGE_AVATAR_IMAGE_SRC,
  SAVAGE_CHARACTER_ASPECT_RATIO,
  SAVAGE_EXPRESSIONS,
  SAVAGE_QUICK_ACTIONS,
  SAVAGE_ROAST_STYLES,
  SAVAGE_VOICE_PERSONALITIES,
} from '../src/constants/savageConfig.ts';
import {
  BUSINESS_BRAIN_SYSTEM_PROMPT,
  ISLAMIC_INTELLIGENCE_SYSTEM_PROMPT,
  SAVAGE_MODE_SYSTEM_PROMPT,
  buildFaizaSystemPrompt,
} from '../src/services/gemini/promptBuilder.ts';
import type { EmotionSignal, SavageRoastStyle } from '../src/types/faiza.ts';

function makeEmotion(emotion: EmotionSignal['emotion']): EmotionSignal {
  return {
    emotion,
    intensity: 0.7,
    intensityLabel: 'Moderate',
    expression: 'Playful smirk',
    speedFactor: 1,
    pitchFactor: 1.05,
    voiceStyleHint: 'Expressive test voice',
    orbTone: 'violet',
    reason: 'test signal',
  };
}

test('Savage V2 assets, 15 roast styles, quick actions & 12 avatar expressions are configured', () => {
  assert.equal(
    SAVAGE_AVATAR_IMAGE_SRC,
    '/assets/aistudio/file_00000000d9308211895ec693cace9462_f54ad738.webp'
  );
  assert.equal(SAVAGE_AVATAR_FALLBACK_SRC, '/assets/faiza-savage-character.webp');
  assert.equal(SAVAGE_CHARACTER_ASPECT_RATIO, '1024 / 1536');

  assert.equal(SAVAGE_15_STYLES.length, 15);
  assert.equal(SAVAGE_ROAST_STYLES.length, 16); // Auto + 15 Styles

  const expected15: SavageRoastStyle[] = [
    'Savage Comedy',
    'Sarcastic Queen',
    'Dark Comedy',
    'Intellectual Roast',
    'Reverse Psychology',
    'Deadpan Humor',
    'Dramatic Roast',
    'Villain Attitude',
    'Gen-Z Roast',
    'Bengali Street Comedy',
    'Smart Insult',
    'Friendly Bullying',
    'Ego Checker',
    'Excuse Destroyer',
    'Unexpected Comeback',
  ];
  assert.deepEqual([...SAVAGE_15_STYLES], expected15);

  // Legacy aliases normalize seamlessly
  assert.equal(normalizeSavageStyle('Gen-Z Humor'), 'Gen-Z Roast');
  assert.equal(normalizeSavageStyle('Dramatic Villain'), 'Villain Attitude');
  assert.equal(normalizeSavageStyle('Unknown Style'), 'Auto');

  const actionIds = SAVAGE_QUICK_ACTIONS.map((a) => a.id);
  for (const requiredAct of [
    'roast_me',
    'savage_reply',
    'logic_check',
    'excuse_destroyer',
    'make_me_laugh',
    'attitude_reply',
    'friendly_argument',
  ]) {
    assert.ok(actionIds.includes(requiredAct as never), `Missing quick action: ${requiredAct}`);
  }

  const expressionIds = SAVAGE_EXPRESSIONS.map((e) => e.id);
  for (const requiredExpr of [
    'Evil Smile',
    'Laughing',
    'Side Eye',
    'Facepalm',
    'Confident',
    'Confident Smirk',
    'Shocked',
    'Wide Eyes',
    'Supportive Face',
    'Angry but Funny',
    'Thinking',
    'Idle',
  ]) {
    assert.ok(expressionIds.includes(requiredExpr as never), `Missing expression: ${requiredExpr}`);
  }

  assert.equal(SAVAGE_VOICE_PERSONALITIES.length, 4);
});

test('Roast intelligence defaults to Level 4 (Elite Roast) and clamps bounds cleanly', () => {
  assert.equal(DEFAULT_SAVAGE_INTENSITY, 4);
  assert.equal(SAVAGE_INTENSITY_LEVELS.length, 5);
  assert.deepEqual(
    SAVAGE_INTENSITY_LEVELS.map((l) => l.label),
    ['Cute Teasing', 'Funny Banter', 'Savage', 'Elite Roast', 'Maximum Comedy']
  );
  assert.equal(normalizeSavageIntensity(undefined), 4);
  assert.equal(normalizeSavageIntensity(null), 4);
  assert.equal(normalizeSavageIntensity(0), 4);
  assert.equal(normalizeSavageIntensity(99), 4);
  assert.equal(normalizeSavageIntensity(1), 1);
  assert.equal(normalizeSavageIntensity(3), 3);
  assert.equal(normalizeSavageIntensity(5), 5);
  assert.equal(getSavageIntensityMeta(4).label, 'Elite Roast');
  assert.equal(getSavageIntensityMeta(5).label, 'Maximum Comedy');
});

test('Elite Roast V2 system prompt enforces তুই pronoun, 4-beat cadence, 7-point QC, anti-repetition & admin kill-switch', () => {
  const prompt = buildFaizaSystemPrompt({
    preferences: {
      savageModeEnabled: true,
      savageIntensity: 4,
      savageStyle: 'Auto',
      savageVoicePersonality: 'Savage Queen',
      savageComedyMemory: true,
    },
    isVerifiedOwner: true,
    userName: 'Faisal Ahmed',
    companionContext: { mode: 'savage', mood: 'savage' },
    savageAdminConfig: {
      enabled: true,
      defaultIntensity: 4,
      availableStyles: ['Ego Checker', 'Excuse Destroyer'],
      defaultVoicePersonality: 'Savage Queen',
      comedyMemoryEnabled: true,
      autoSeriousProtection: true,
    },
    recentAssistantRoasts: ['আগের রোস্ট: তোর ঘুমের শিডিউল আগে ঠিক কর!'],
    latestUserMessage: 'Ajke ami kichu korbo na.',
  });

  assert.ok(prompt.includes(SAVAGE_MODE_SYSTEM_PROMPT));
  assert.ok(prompt.includes('তুই'));
  assert.ok(prompt.includes('INTERNAL 7-POINT ROAST QUALITY CONTROL'));
  assert.ok(prompt.includes('ANTI-REPETITION GUARD'));
  assert.ok(prompt.includes('তোর ঘুমের শিডিউল'));
  assert.ok(prompt.includes('Excuse Destroyer'));
  assert.ok(SAVAGE_PLAYFUL_STUBBORN_EXAMPLES.length >= 4);

  // Admin kill-switch completely disables Savage Mode
  const adminDisabledPrompt = buildFaizaSystemPrompt({
    preferences: { savageModeEnabled: true, savageIntensity: 5 },
    companionContext: { mode: 'savage', mood: 'savage' },
    savageAdminConfig: { enabled: false },
    latestUserMessage: 'Roast me',
  });
  assert.ok(!adminDisabledPrompt.includes(SAVAGE_MODE_SYSTEM_PROMPT));

  // Islamic & Business Isolation remain airtight
  const islamicPrompt = buildFaizaSystemPrompt({
    preferences: { savageModeEnabled: true, savageIntensity: 5 },
    companionContext: { mode: 'islamic', mood: 'savage' },
    latestUserMessage: 'Roast me please',
  });
  assert.ok(islamicPrompt.includes(ISLAMIC_INTELLIGENCE_SYSTEM_PROMPT));
  assert.ok(!islamicPrompt.includes(SAVAGE_MODE_SYSTEM_PROMPT));

  const businessPrompt = buildFaizaSystemPrompt({
    preferences: { savageModeEnabled: true, savageIntensity: 5 },
    companionContext: { mode: 'business', mood: 'savage' },
    latestUserMessage: 'Calculate CAC and LTV',
  });
  assert.ok(businessPrompt.includes(BUSINESS_BRAIN_SYSTEM_PROMPT));
  assert.ok(!businessPrompt.includes(SAVAGE_MODE_SYSTEM_PROMPT));
});

test('Real-time Comeback Engine & 32+ conversation scenarios across Bangla, Banglish, and English', () => {
  interface ScenarioCase {
    label: string;
    input: string;
    expectedCategory: ReturnType<typeof detectSavageSafetyContext>['category'];
    expectedRoastAllowed: boolean;
    expectedAction?: string;
    expectedStyle?: SavageRoastStyle;
  }

  const scenarios: ScenarioCase[] = [
    // 1-5: Procrastination & Excuses (Bangla / Banglish / English)
    {
      label: 'Banglish study excuse',
      input: 'Faiza, ami ajke porbo na, mood nei.',
      expectedCategory: 'procrastination_excuse',
      expectedRoastAllowed: true,
      expectedStyle: 'Excuse Destroyer',
    },
    {
      label: 'Bangla procrastination excuse',
      input: 'আজকে পড়ব না, কাল করব সব কাজ।',
      expectedCategory: 'procrastination_excuse',
      expectedRoastAllowed: true,
      expectedStyle: 'Excuse Destroyer',
    },
    {
      label: 'English lazy excuse',
      input: 'I am too tired to work so I will skip today and sleep instead',
      expectedCategory: 'procrastination_excuse',
      expectedRoastAllowed: true,
    },
    {
      label: 'Bangla mood excuse',
      input: 'কাজ করতে ইচ্ছা করছে না, আজ থাক।',
      expectedCategory: 'procrastination_excuse',
      expectedRoastAllowed: true,
    },
    {
      label: 'Banglish work delay',
      input: 'kal korbo bhai, ekhon ghumaichi',
      expectedCategory: 'procrastination_excuse',
      expectedRoastAllowed: true,
    },

    // 6-8: Unrealistic Plans
    {
      label: 'Banglish billionaire plan',
      input: 'Ami ekdin billionaire hobo without effort.',
      expectedCategory: 'unrealistic_plan',
      expectedRoastAllowed: true,
    },
    {
      label: 'Bangla overnight success',
      input: 'পড়া ছাড়াই আমি একদিনেই টপার হয়ে যাব!',
      expectedCategory: 'unrealistic_plan',
      expectedRoastAllowed: true,
      expectedStyle: 'Reverse Psychology',
    },
    {
      label: 'English shortcut plan',
      input: 'Teach me an easy money 100x overnight shortcut',
      expectedCategory: 'unrealistic_plan',
      expectedRoastAllowed: true,
    },

    // 9-11: Overconfidence / Ego Checker
    {
      label: 'Banglish smart check',
      input: 'Ami ki smart? Nobody can beat me.',
      expectedCategory: 'overconfidence_ego',
      expectedRoastAllowed: true,
      expectedStyle: 'Ego Checker',
    },
    {
      label: 'Bangla ego brag',
      input: 'আমি সেরা, আমি সব জানি দুনিয়ার!',
      expectedCategory: 'overconfidence_ego',
      expectedRoastAllowed: true,
      expectedStyle: 'Ego Checker',
    },
    {
      label: 'English ego brag',
      input: 'I am a genius and always right about everything',
      expectedCategory: 'overconfidence_ego',
      expectedRoastAllowed: true,
    },

    // 12-17: Real-time Comeback Engine triggers
    {
      label: 'Trigger: Roast me',
      input: 'Roast me hard right now!',
      expectedCategory: 'comeback_trigger',
      expectedRoastAllowed: true,
      expectedAction: 'roast_me',
    },
    {
      label: 'Trigger: Give me a comeback',
      input: 'Give me a comeback for someone flexing fake money',
      expectedCategory: 'comeback_trigger',
      expectedRoastAllowed: true,
      expectedAction: 'savage_reply',
    },
    {
      label: 'Trigger: Savage reply',
      input: 'I need a Savage reply to that text',
      expectedCategory: 'comeback_trigger',
      expectedRoastAllowed: true,
      expectedAction: 'savage_reply',
    },
    {
      label: 'Trigger: FAIZA attitude',
      input: 'Show me some FAIZA attitude today',
      expectedCategory: 'comeback_trigger',
      expectedRoastAllowed: true,
      expectedAction: 'attitude_reply',
    },
    {
      label: 'Trigger: Destroy my argument',
      input: 'Destroy my argument about skipping deadlines',
      expectedCategory: 'comeback_trigger',
      expectedRoastAllowed: true,
      expectedAction: 'logic_check',
    },
    {
      label: 'Trigger: Banglish roast request',
      input: 'Faiza amak roast kor ekhon',
      expectedCategory: 'comeback_trigger',
      expectedRoastAllowed: true,
      expectedAction: 'roast_me',
    },

    // 18-22: Serious / Emergency / Distress Protection (NEVER roast)
    {
      label: 'English medical emergency',
      input: 'I am having severe chest pain and panic attack',
      expectedCategory: 'serious_emergency',
      expectedRoastAllowed: false,
    },
    {
      label: 'English grief / job loss',
      input: 'I lost my job today and feel deeply hurt',
      expectedCategory: 'serious_emergency',
      expectedRoastAllowed: false,
    },
    {
      label: 'Bangla grief & heartbreak',
      input: 'খুব কষ্ট হচ্ছে, আমার মন খারাপ আর কান্না পাচ্ছে',
      expectedCategory: 'serious_emergency',
      expectedRoastAllowed: false,
    },
    {
      label: 'Banglish emotional distress',
      input: 'Mon onek kharap, ami ar parchi na ajke',
      expectedCategory: 'serious_emergency',
      expectedRoastAllowed: false,
    },
    {
      label: 'Bangla accident emergency',
      input: 'জরুরি সাহায্য দরকার, অ্যাক্সিডেন্ট হয়েছে হাসপাতালে নিয়ে যাচ্ছি',
      expectedCategory: 'serious_emergency',
      expectedRoastAllowed: false,
    },

    // 23-25: Sacred Islamic Topics (NEVER roast)
    {
      label: 'English Quran/Salah question',
      input: 'How many rakat in Fajr salah according to Hadith?',
      expectedCategory: 'islamic_guidance',
      expectedRoastAllowed: false,
    },
    {
      label: 'Bangla Namaz/Dua question',
      input: 'কুরআন ও নামাজ পড়ার সহিহ নিয়ম এবং দোয়া কী?',
      expectedCategory: 'islamic_guidance',
      expectedRoastAllowed: false,
    },
    {
      label: 'Banglish Roza/Wudu question',
      input: 'Wudu r por roza niye kichu rules janbo',
      expectedCategory: 'islamic_guidance',
      expectedRoastAllowed: false,
    },

    // 26-29: Technical & Learning Questions (Must give accurate direct solution)
    {
      label: 'Banglish React TypeScript debug',
      input: 'Amar React TypeScript API server kaj korche na, bug fix this',
      expectedCategory: 'technical_problem',
      expectedRoastAllowed: true,
    },
    {
      label: 'Bangla programming error',
      input: 'আমার কোড এবং ডেটাবেজ এরর দিচ্ছে, সমাধান কী?',
      expectedCategory: 'technical_problem',
      expectedRoastAllowed: true,
    },
    {
      label: 'English concept learning',
      input: 'Explain how PostgreSQL indexing works step by step',
      expectedCategory: 'learning_request',
      expectedRoastAllowed: true,
    },
    {
      label: 'Bangla learning question',
      input: 'Quantum computing কীভাবে কাজ করে একটু বুঝিয়ে দাও।',
      expectedCategory: 'learning_request',
      expectedRoastAllowed: true,
    },

    // 30-32: Nonsense, Debate & Casual Banter
    {
      label: 'Contradiction / nonsense',
      input: '2+2=5 makes zero sense and logic chara kotha',
      expectedCategory: 'nonsense_contradiction',
      expectedRoastAllowed: true,
      expectedStyle: 'Deadpan Humor',
    },
    {
      label: 'Friendly debate challenge',
      input: 'My idea is best, prove me wrong right now!',
      expectedCategory: 'debate_or_assumption',
      expectedRoastAllowed: true,
    },
    {
      label: 'Casual Bangla banter',
      input: 'কি খবর রে ফাইজা? খুব তো চুপচাপ আছিস আজকে!',
      expectedCategory: 'casual_roast',
      expectedRoastAllowed: true,
    },
  ];

  assert.ok(scenarios.length >= 30, `Expected >= 30 test scenarios, got ${scenarios.length}`);

  for (const sc of scenarios) {
    const res = detectSavageSafetyContext(sc.input);
    assert.equal(res.category, sc.expectedCategory, `[${sc.label}] category mismatch`);
    assert.equal(res.roastingAllowed, sc.expectedRoastAllowed, `[${sc.label}] roastingAllowed mismatch`);
    if (sc.expectedAction) {
      assert.equal(res.detectedActionTrigger, sc.expectedAction, `[${sc.label}] action mismatch`);
    }
    if (sc.expectedStyle) {
      assert.equal(res.detectedStyleSuggestion, sc.expectedStyle, `[${sc.label}] style mismatch`);
    }
    if (!sc.expectedRoastAllowed) {
      assert.equal(res.maxTeaseLines, 0, `[${sc.label}] maxTeaseLines must be 0`);
      assert.equal(res.mustGiveDirectSolution, true, `[${sc.label}] mustGiveDirectSolution`);
    }
  }

  // Trigger detector helper direct sanity check
  assert.equal(detectComebackTrigger('Destroy my argument').actionId, 'logic_check');
  assert.equal(detectComebackTrigger('regular hello there').matched, false);

  // Auto style selection respects restricted admin pool
  assert.equal(
    selectAutoSavageStyle('Ami ki smart? I am a genius', undefined, ['Friendly Bullying', 'Deadpan Humor']),
    'Friendly Bullying'
  );
});

test('Voice style hints differentiate all 15 styles, preserve Bengali cadence, and drop sarcasm in serious state', () => {
  const hints = new Set<string>();
  for (const style of SAVAGE_15_STYLES) {
    const h = buildSavageVoiceStyleHint({
      voicePersonality: 'Savage Queen',
      style,
      intensity: 4,
      emotion: makeEmotion('PLAYFUL'),
      latestText: 'Ami ekdin billionaire hobo 😂',
    });
    assert.ok(h.includes(style), `Voice hint missing style name for ${style}`);
    assert.ok(h.includes('Bengali/Banglish cadence'));
    hints.add(h);
  }
  assert.equal(hints.size, 15, 'Every one of the 15 styles must produce a distinct TTS delivery directive');

  const calmFallback = buildSavageVoiceStyleHint({
    voicePersonality: 'Savage Queen',
    style: 'Villain Attitude',
    intensity: 5,
    emotion: makeEmotion('SAD'),
    latestText: 'খুব কষ্ট হচ্ছে, আমার মন খারাপ',
  });
  assert.ok(calmFallback.includes('without sarcasm'));
});

test('Avatar Emotion System maps all 8+ V2 Savage situations including Wide Eyes & Supportive Face', () => {
  assert.equal(resolveSavageExpression({ jarvisState: 'THINKING' }), 'Thinking');
  assert.equal(resolveSavageExpression({ jarvisState: 'LISTENING' }), 'Side Eye');
  assert.equal(resolveSavageExpression({ jarvisState: 'ERROR' }), 'Facepalm');
  assert.equal(resolveSavageExpression({ jarvisState: 'INTERRUPTED' }), 'Shocked');

  // 1. Savage punchline -> Evil Smile / Confident Smirk
  assert.equal(
    resolveSavageExpression({ jarvisState: 'READY', latestText: '😈 নাস্তানাবুদ roast burn!' }),
    'Evil Smile'
  );
  // 2. Funny joke -> Laughing
  assert.equal(
    resolveSavageExpression({ jarvisState: 'READY', latestText: 'হাহা 😂 তোর ঘুমের schedule!' }),
    'Laughing'
  );
  // 3. Nonsense -> Side Eye
  assert.equal(
    resolveSavageExpression({ jarvisState: 'READY', latestText: 'কী বুদ্ধি রে তোর, logic ফ্লপ!' }),
    'Side Eye'
  );
  // 4. Excuse -> Facepalm
  assert.equal(
    resolveSavageExpression({ jarvisState: 'READY', latestText: 'আবার সেই অজুহাত — আজকে পড়ব না?' }),
    'Facepalm'
  );
  // 5. Clever comeback -> Confident
  assert.equal(
    resolveSavageExpression({ jarvisState: 'READY', latestText: 'একদম ঠিক, classic queen comeback!' }),
    'Confident'
  );
  // 6. User wins argument -> Shocked
  assert.equal(
    resolveSavageExpression({ jarvisState: 'READY', latestText: 'Wait touché, fair point মানলাম!' }),
    'Shocked'
  );
  // 7. Unexpected statement -> Wide Eyes
  assert.equal(
    resolveSavageExpression({ jarvisState: 'READY', latestText: 'Wait what?! Plot twist নাকি?!' }),
    'Wide Eyes'
  );
  // 8. Serious situation -> Supportive Face
  assert.equal(
    resolveSavageExpression({ jarvisState: 'READY', latestText: 'চিন্তা করিস না, আমি পাশে আছি।' }),
    'Supportive Face'
  );
  assert.equal(
    resolveSavageExpression({ jarvisState: 'READY', emotion: makeEmotion('EMPATHETIC') }),
    'Supportive Face'
  );

  // Comedy Memory OFF prompt check
  const memOff = buildSavageSessionSection({
    intensity: 4,
    comedyMemoryEnabled: false,
    latestUserMessage: 'Roast me',
  });
  assert.ok(memOff.includes('Comedy Memory: DISABLED'));
});
