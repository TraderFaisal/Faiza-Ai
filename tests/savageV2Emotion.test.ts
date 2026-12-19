import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FAIZA_EMOTIONS,
  FAIZA_VOICE_STYLES,
  SAVAGE_INTENSITY_TIERS,
  buildSavageSessionSection,
  buildSavageVoiceStyleHint,
  detectSavageSafetyContext,
  extractStreamingSavageReply,
  getIntensityTierFromLevel,
  getLevelFromIntensityTier,
  mapFaizaEmotionToEmotionSignal,
  mapFaizaEmotionToSavageExpression,
  mapFaizaEmotionToVoiceStyle,
  parseSavageStructuredResponse,
  resolveFaizaEmotion,
  resolveSavageExpression,
} from '../src/services/savage/savageEngine.ts';
import { buildFaizaSystemPrompt } from '../src/services/gemini/promptBuilder.ts';
import type { UserPreferences } from '../src/types/faiza.ts';

const basePrefs: Partial<UserPreferences> = {
  language: 'Auto',
  warmth: 'High',
  friendliness: 'High',
  affectionLevel: 'Balanced',
  humor: 'Balanced',
  playfulness: 'Balanced',
  formality: 'Casual',
  responseLength: 'Balanced',
  savageModeEnabled: true,
  savageIntensity: 4,
  savageStyle: 'Auto',
  savageVoicePersonality: 'Savage Queen',
  savageAutoExpression: true,
  savageAnimationEnabled: true,
  savageComedyMemory: true,
  savageProfanityEnabled: false,
};

test('defines exactly 5 centralized FaizaEmotion states and matching voice styles', () => {
  assert.deepEqual([...FAIZA_EMOTIONS], ['happy', 'sad', 'rage', 'savage', 'affectionate']);
  assert.deepEqual([...FAIZA_VOICE_STYLES], ['cheerful', 'gentle', 'intense', 'sarcastic', 'caring']);
  assert.equal(mapFaizaEmotionToVoiceStyle('happy'), 'cheerful');
  assert.equal(mapFaizaEmotionToVoiceStyle('sad'), 'gentle');
  assert.equal(mapFaizaEmotionToVoiceStyle('rage'), 'intense');
  assert.equal(mapFaizaEmotionToVoiceStyle('savage'), 'sarcastic');
  assert.equal(mapFaizaEmotionToVoiceStyle('affectionate'), 'caring');

  for (const emotion of FAIZA_EMOTIONS) {
    assert.ok(mapFaizaEmotionToSavageExpression(emotion).length > 0);
    assert.ok(mapFaizaEmotionToEmotionSignal(emotion).voiceStyleHint.length > 0);
  }
});

test('maps Playful / Medium / Extreme tiers cleanly onto existing 1-5 levels', () => {
  assert.equal(SAVAGE_INTENSITY_TIERS.length, 3);
  assert.equal(getIntensityTierFromLevel(1), 'Playful');
  assert.equal(getIntensityTierFromLevel(2), 'Playful');
  assert.equal(getIntensityTierFromLevel(3), 'Medium');
  assert.equal(getIntensityTierFromLevel(4), 'Medium');
  assert.equal(getIntensityTierFromLevel(5), 'Extreme');
  assert.equal(getLevelFromIntensityTier('Playful'), 2);
  assert.equal(getLevelFromIntensityTier('Medium'), 4);
  assert.equal(getLevelFromIntensityTier('Extreme'), 5);
});

test('parses valid structured JSON, markdown-fenced JSON, and falls back safely on malformed JSON', () => {
  const valid = parseSavageStructuredResponse(
    '{"reply":"Arre tui abar ajke porbi na?","emotion":"savage","voiceStyle":"sarcastic"}'
  );
  assert.equal(valid.parsedFromAi, true);
  assert.equal(valid.reply, 'Arre tui abar ajke porbi na?');
  assert.equal(valid.emotion, 'savage');
  assert.equal(valid.voiceStyle, 'sarcastic');

  const fenced = parseSavageStructuredResponse(
    '```json\n{"reply":"আমি সবসময় পাশে আছি।","emotion":"affectionate","voiceStyle":"caring"}\n```'
  );
  assert.equal(fenced.parsedFromAi, true);
  assert.equal(fenced.reply, 'আমি সবসময় পাশে আছি।');
  assert.equal(fenced.emotion, 'affectionate');
  assert.equal(fenced.voiceStyle, 'caring');

  const invalidEnum = parseSavageStructuredResponse(
    '{"reply":"Kemon acho?","emotion":"unicorn","voiceStyle":"laser"}',
    'happy'
  );
  assert.equal(invalidEnum.parsedFromAi, true);
  assert.equal(invalidEnum.emotion, 'happy');
  assert.equal(invalidEnum.voiceStyle, 'cheerful');

  const broken = parseSavageStructuredResponse(
    '{"reply":"Shabash tui darun korechis!","emotion":"happy","voiceStyle":"che'
  );
  assert.equal(broken.reply, 'Shabash tui darun korechis!');
  assert.equal(broken.emotion, 'happy');
  assert.equal(broken.reply.includes('{'), false);

  const plain = parseSavageStructuredResponse('Pure natural Bangla reply without JSON', 'savage');
  assert.equal(plain.parsedFromAi, false);
  assert.equal(plain.reply, 'Pure natural Bangla reply without JSON');
  assert.equal(plain.emotion, 'savage');
});

test('streaming reply extractor hides raw JSON wrapper characters during token streaming', () => {
  assert.equal(extractStreamingSavageReply('{'), '');
  assert.equal(extractStreamingSavageReply('{"re'), '');
  assert.equal(extractStreamingSavageReply('{"reply": "'), '');
  assert.equal(extractStreamingSavageReply('{"reply": "Arre tui '), 'Arre tui ');
  assert.equal(
    extractStreamingSavageReply('```json\n{"reply":"Hello \\"boss\\"\\nNext line'),
    'Hello "boss"\nNext line'
  );
  assert.equal(
    extractStreamingSavageReply('{"reply":"Done!","emotion":"happy","voiceStyle":"cheerful"}'),
    'Done!'
  );
  assert.equal(extractStreamingSavageReply('Normal text stays intact.'), 'Normal text stays intact.');

  // Regression: 1-char, 2-char, and 5-char streaming across markdown-fenced JSON must never leak fence prefixes
  const fencedPayloads = [
    '```json\n{"reply":"Shabash! দারুণ কাজ করেছিস \\"ভাই\\"!\\nNext line ready.","emotion":"happy","voiceStyle":"cheerful"}\n```',
    '{"reply":"আরে তুই আবার শুরু করলি? 😄 আগে কাজ শেষ কর!","emotion":"savage","voiceStyle":"sarcastic"}',
    '{"reply":"আমি পাশে আছি, চিন্তা করিস না।","emotion":"affectionate","voiceStyle":"caring"}',
  ];
  for (const payload of fencedPayloads) {
    const parsed = parseSavageStructuredResponse(payload);
    for (const step of [1, 2, 5]) {
      let acc = '';
      let streamed = '';
      for (let i = 0; i < payload.length; i += step) {
        const prev = extractStreamingSavageReply(acc);
        acc += payload.slice(i, i + step);
        const next = extractStreamingSavageReply(acc);
        if (next.length > prev.length) {
          streamed += next.slice(prev.length);
        }
      }
      assert.equal(streamed, parsed.reply);
      assert.equal(streamed.includes('`'), false);
      assert.equal(streamed.includes('"voiceStyle"'), false);
    }
  }
});

test('stop roasting and distress immediately disable roasting and shift emotion safely', () => {
  const stopCtx = detectSavageSafetyContext('Please stop roasting me, roast bondho kor');
  assert.equal(stopCtx.category, 'stop_roasting');
  assert.equal(stopCtx.roastingAllowed, false);
  assert.equal(stopCtx.maxTeaseLines, 0);
  assert.equal(
    resolveFaizaEmotion({
      aiEmotion: 'savage',
      userText: 'stop roasting please',
      latestText: 'Okay, I am here for you',
    }),
    'affectionate'
  );
  assert.equal(
    resolveSavageExpression({ jarvisState: 'READY', latestText: 'roast bondho kor' }),
    'Supportive Face'
  );

  const sadCtx = detectSavageSafetyContext('I am really sad and crying today, mon onek kharap');
  assert.equal(sadCtx.category, 'serious_emergency');
  assert.equal(sadCtx.roastingAllowed, false);
  assert.equal(
    resolveFaizaEmotion({
      aiEmotion: 'rage',
      userText: 'I am really sad today',
      latestText: 'Take care',
    }),
    'sad'
  );
});

test('anti-flicker holds previous emotion when auto-detection sees ambiguous text or is OFF', () => {
  assert.equal(
    resolveFaizaEmotion({
      latestText: 'Okay noted.',
      previousEmotion: 'happy',
      autoDetect: true,
    }),
    'happy'
  );
  assert.equal(
    resolveFaizaEmotion({
      aiEmotion: 'rage',
      latestText: 'haha lol awesome',
      previousEmotion: 'affectionate',
      autoDetect: false,
    }),
    'affectionate'
  );
});

test('voice style hints modulate cleanly across all 5 styles and respect safety override', () => {
  assert.match(buildSavageVoiceStyleHint({ faizaEmotion: 'happy', latestText: 'Yay!' }), /cheerful/i);
  assert.match(buildSavageVoiceStyleHint({ faizaEmotion: 'sad', latestText: 'Take care' }), /gentle/i);
  assert.match(buildSavageVoiceStyleHint({ faizaEmotion: 'rage', latestText: 'Do the work!' }), /intense/i);
  assert.match(buildSavageVoiceStyleHint({ faizaEmotion: 'savage', latestText: 'Nice excuse.' }), /sarcastic/i);
  assert.match(
    buildSavageVoiceStyleHint({ faizaEmotion: 'affectionate', latestText: 'I got you.' }),
    /caring/i
  );
  assert.match(
    buildSavageVoiceStyleHint({ faizaEmotion: 'savage', latestText: 'I am really sad and crying' }),
    /gentle/i
  );
});

test('Profanity ON/OFF toggle and structured output stay strictly isolated inside Savage mode', () => {
  const offPrompt = buildSavageSessionSection({
    intensity: 2,
    profanityEnabled: false,
    structuredOutput: true,
    latestUserMessage: 'Roast my excuse',
  });
  assert.match(offPrompt, /Intensity Tier: Playful/);
  assert.match(offPrompt, /ZERO profanity/i);
  assert.match(offPrompt, /STRUCTURED EMOTION OUTPUT/);

  const onPrompt = buildSavageSessionSection({
    intensity: 5,
    profanityEnabled: true,
    structuredOutput: true,
    latestUserMessage: 'Roast me hard',
  });
  assert.match(onPrompt, /Intensity Tier: Extreme/);
  assert.match(onPrompt, /ON \(User-enabled/);

  const normalPrompt = buildFaizaSystemPrompt({
    preferences: basePrefs,
    memories: [],
    assistantItems: [],
    latestUserMessage: 'Hello',
    companionContext: { mode: 'assistant' },
  });
  assert.equal(normalPrompt.includes('STRUCTURED EMOTION OUTPUT'), false);
  assert.equal(normalPrompt.includes('SAVAGE ENGINE 2.0'), false);

  const islamicPrompt = buildFaizaSystemPrompt({
    preferences: basePrefs,
    memories: [],
    assistantItems: [],
    latestUserMessage: 'Explain Surah Al-Fatihah',
    companionContext: { mode: 'islamic' },
  });
  assert.equal(islamicPrompt.includes('STRUCTURED EMOTION OUTPUT'), false);

  const businessPrompt = buildFaizaSystemPrompt({
    preferences: basePrefs,
    memories: [],
    assistantItems: [],
    latestUserMessage: 'Analyze my margin',
    companionContext: { mode: 'business' },
  });
  assert.equal(businessPrompt.includes('STRUCTURED EMOTION OUTPUT'), false);

  const savagePrompt = buildFaizaSystemPrompt({
    preferences: { ...basePrefs, savageProfanityEnabled: true },
    memories: [],
    assistantItems: [],
    latestUserMessage: 'Ajke kaj korbo na',
    companionContext: { mode: 'savage', mood: 'savage', savageProfanityEnabled: true },
  });
  assert.match(savagePrompt, /SAVAGE ENGINE 2\.0/);
  assert.match(savagePrompt, /STRUCTURED EMOTION OUTPUT/);
});
