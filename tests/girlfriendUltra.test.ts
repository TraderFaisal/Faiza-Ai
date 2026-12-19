import test from 'node:test';
import assert from 'node:assert/strict';

import {
  GIRLFRIEND_40_EMOTIONS,
  GirlfriendEmotionController,
  areEmotionsCompatible,
  getGirlfriendUltraEmotion,
  mapUltraEmotionToEmotionSignal,
} from '../src/services/girlfriend/emotionController.ts';
import {
  DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
  GIRLFRIEND_AFFECTION_ACTIONS,
  GIRLFRIEND_RITUALS,
  detectGirlfriendIntent,
  detectGirlfriendLanguage,
  generateProactiveGirlfriendCheckIn,
  getDayPeriodInTimezone,
  runGirlfriendPipeline,
} from '../src/services/girlfriend/girlfriendEngine.ts';
import {
  GIRLFRIEND_15_MINIGAMES,
  checkWordChainMove,
  generateMemorySequence,
  getDhakaDateKey,
  getMiniGamePrompts,
  getNextComplimentLine,
  playRockPaperScissors,
} from '../src/services/girlfriend/miniGamesEngine.ts';
import {
  BUSINESS_BRAIN_SYSTEM_PROMPT,
  ISLAMIC_INTELLIGENCE_SYSTEM_PROMPT,
  SAVAGE_MODE_SYSTEM_PROMPT,
  buildFaizaSystemPrompt,
} from '../src/services/gemini/promptBuilder.ts';
import type { GirlfriendUltraEmotionId } from '../src/types/faiza.ts';

test('Girlfriend Ultra defines all 40 unique real-time emotional states with valid profiles', () => {
  const required40: GirlfriendUltraEmotionId[] = [
    'NEUTRAL',
    'HAPPY',
    'JOYFUL',
    'EXCITED',
    'AFFECTIONATE',
    'SHY',
    'BLUSHING',
    'GIGGLING',
    'LAUGHING',
    'SAD',
    'CRYING',
    'WORRIED',
    'CARING',
    'COMFORTING',
    'PLAYFUL',
    'TEASING',
    'CUTE_ANGRY',
    'PLAYFUL_SCOLDING',
    'POUTING',
    'FAKE_DISAPPOINTMENT',
    'PLAYFUL_JEALOUSY',
    'CURIOUS',
    'SURPRISED',
    'THINKING',
    'SLEEPY',
    'CALM',
    'PROUD',
    'CONFUSED',
    'BORED',
    'GRATEFUL',
    'MOTIVATED',
    'CELEBRATING',
    'EMBARRASSED',
    'WHISPERING',
    'FLIRTY_CUTE',
    'SERIOUS',
    'LISTENING',
    'SPEAKING',
    'DREAMY',
    'COMFORTABLE',
  ];

  assert.equal(GIRLFRIEND_40_EMOTIONS.length, 40);
  assert.deepEqual(
    GIRLFRIEND_40_EMOTIONS.map((e) => e.id),
    required40
  );

  for (const id of required40) {
    const def = getGirlfriendUltraEmotion(id);
    assert.equal(def.id, id);
    assert.ok(def.defaultIntensity >= 0 && def.defaultIntensity <= 100);
    assert.ok(def.transitionDurationMs > 0);
    assert.ok(def.expression.length > 0);
    assert.ok(def.voiceTone.length > 0);
    assert.ok(def.behavior.length > 0);

    const sig = mapUltraEmotionToEmotionSignal(id, 140);
    assert.equal(sig.intensity, 1);
  }
});

test('EmotionController guards incompatible distress-to-comedy jumps and tracks history', () => {
  const ctrl = new GirlfriendEmotionController();
  const s1 = ctrl.transitionTo('CRYING', { intensity: 80, reason: 'user sad' });
  assert.equal(s1.emotion, 'CRYING');
  assert.equal(s1.wasGuarded, false);

  // Random laughter must be guarded while crying/serious
  assert.equal(areEmotionsCompatible('CRYING', 'LAUGHING'), false);
  const blocked = ctrl.transitionTo('LAUGHING', { intensity: 70, reason: 'random laugh' });
  assert.equal(blocked.wasGuarded, true);
  assert.equal(blocked.emotion, 'CRYING');

  // Force override allowed (e.g., explicit user click)
  const forced = ctrl.transitionTo('BLUSHING', { intensity: 90, force: true, reason: 'manual' });
  assert.equal(forced.emotion, 'BLUSHING');
  assert.equal(forced.wasGuarded, false);

  const clamped = ctrl.transitionTo('HAPPY', { intensity: 250 });
  assert.equal(clamped.intensity, 100);
  assert.ok(ctrl.getState().history.length >= 3);
});

test('Girlfriend Ultra AI pipeline handles Bangla/Banglish/English, safety, scolding, jealousy & day/night', () => {
  assert.equal(detectGirlfriendLanguage('আজকে পড়াশোনা করি নাই'), 'Bangla');
  assert.equal(detectGirlfriendLanguage('Ami ajke bored jaan'), 'Banglish');
  assert.equal(detectGirlfriendLanguage('Good morning, how are you?'), 'English');

  // Serious distress overrides scolding/laughter
  const distress = runGirlfriendPipeline({
    text: 'I am having severe chest pain and panic attack',
    settings: DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
  });
  assert.equal(distress.intent, 'serious_distress');
  assert.equal(distress.emotion, 'SERIOUS');

  // Stop command respects calm pause
  const stop = runGirlfriendPipeline({
    text: 'Faiza stop',
    settings: DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
  });
  assert.equal(stop.intent, 'emergency_stop');
  assert.equal(stop.emotion, 'CALM');

  // Playful scolding respects OFF vs HIGH
  const scoldOn = runGirlfriendPipeline({
    text: 'Ami abar porashona kori nai',
    settings: { ...DEFAULT_GIRLFRIEND_ULTRA_SETTINGS, scoldingLevel: 'HIGH' },
  });
  assert.equal(scoldOn.emotion, 'PLAYFUL_SCOLDING');
  assert.ok(scoldOn.intensity >= 80);

  const scoldOff = runGirlfriendPipeline({
    text: 'Ami abar porashona kori nai',
    settings: { ...DEFAULT_GIRLFRIEND_ULTRA_SETTINGS, scoldingLevel: 'OFF' },
  });
  assert.equal(scoldOff.emotion, 'CARING');

  // Playful jealousy respects OFF vs MEDIUM
  const jealousOn = runGirlfriendPipeline({
    text: 'Onno meye der sathe golpo korchilam',
    settings: { ...DEFAULT_GIRLFRIEND_ULTRA_SETTINGS, jealousyLevel: 'MEDIUM' },
  });
  assert.equal(jealousOn.emotion, 'PLAYFUL_JEALOUSY');

  const jealousOff = runGirlfriendPipeline({
    text: 'Onno meye der sathe golpo korchilam',
    settings: { ...DEFAULT_GIRLFRIEND_ULTRA_SETTINGS, jealousyLevel: 'OFF' },
  });
  assert.equal(jealousOff.emotion, 'TEASING');

  // Stop scolding intent softens immediately
  assert.equal(detectGirlfriendIntent('Stop scolding me please'), 'stop_scolding');

  // Day/Night timezone schedule (Asia/Dhaka UTC+6)
  // 2026-12-19T18:00:00Z = 00:00 Dhaka (night)
  assert.equal(
    getDayPeriodInTimezone('Asia/Dhaka', new Date('2026-12-19T18:00:00Z')).period,
    'night'
  );
  // 2026-12-19T02:00:00Z = 08:00 Dhaka (morning)
  assert.equal(
    getDayPeriodInTimezone('Asia/Dhaka', new Date('2026-12-19T02:00:00Z')).period,
    'morning'
  );
  // 2026-12-19T08:00:00Z = 14:00 Dhaka (afternoon)
  assert.equal(
    getDayPeriodInTimezone('Asia/Dhaka', new Date('2026-12-19T08:00:00Z')).period,
    'afternoon'
  );
  // 2026-12-19T13:00:00Z = 19:00 Dhaka (evening)
  assert.equal(
    getDayPeriodInTimezone('Asia/Dhaka', new Date('2026-12-19T13:00:00Z')).period,
    'evening'
  );

  // Quiet Mode suppresses proactive check-in
  const quietRes = generateProactiveGirlfriendCheckIn({
    settings: DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
    quietMode: true,
  });
  assert.equal(quietRes.suppressed, true);

  const offRes = generateProactiveGirlfriendCheckIn({
    settings: { ...DEFAULT_GIRLFRIEND_ULTRA_SETTINGS, proactiveLevel: 'OFF' },
    quietMode: false,
  });
  assert.equal(offRes.suppressed, true);

  const okRes = generateProactiveGirlfriendCheckIn({
    settings: { ...DEFAULT_GIRLFRIEND_ULTRA_SETTINGS, proactiveLevel: 'MEDIUM' },
    quietMode: false,
    now: new Date('2026-12-19T08:00:00Z'),
  });
  assert.equal(okRes.suppressed, false);
  assert.ok(okRes.message && okRes.message.text.length > 0);
});

test('All 15 mini-games, 11 rituals, and 7 affection actions work cleanly', () => {
  assert.equal(GIRLFRIEND_15_MINIGAMES.length, 15);
  assert.equal(new Set(GIRLFRIEND_15_MINIGAMES.map((g) => g.id)).size, 15);
  assert.equal(GIRLFRIEND_RITUALS.length, 11);
  assert.ok(GIRLFRIEND_AFFECTION_ACTIONS.length >= 7);

  // Rock Paper Scissors deterministic check
  const rpsWin = playRockPaperScissors('rock', 0.9); // faiza picks scissors
  assert.equal(rpsWin.outcome, 'win');
  assert.equal(rpsWin.emotion, 'POUTING');

  // Word chain check
  const badWord = checkWordChainMove('rose', 'apple');
  assert.equal(badWord.valid, false);
  const goodWord = checkWordChainMove('rose', 'evening');
  assert.equal(goodWord.valid, true);
  assert.ok(goodWord.faizaReplyWord?.startsWith('g'));

  // Memory challenge length scales with difficulty
  assert.equal(generateMemorySequence('easy').length, 3);
  assert.equal(generateMemorySequence('medium').length, 4);
  assert.equal(generateMemorySequence('hard').length, 5);

  // Compliment & Daily challenge
  assert.ok(getNextComplimentLine(0).faizaCompliment.length > 0);
  assert.match(getDhakaDateKey(), /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(getMiniGamePrompts('daily_challenge').length >= 1);
});

test('Prompt builder injects Girlfriend Ultra in companion mode and isolates Islamic, Business & Savage modes', () => {
  const gfPrompt = buildFaizaSystemPrompt({
    preferences: { language: 'Banglish' },
    companionContext: {
      mode: 'companion',
      personality: 'caring',
      girlfriendUltra: {
        enabled: true,
        nickname: 'shona',
        activeEmotion: 'BLUSHING',
        emotionIntensity: 80,
        dayPeriod: 'evening',
        timezone: 'Asia/Dhaka',
        proactiveLevel: 'MEDIUM',
        scoldingLevel: 'LOW',
        affectionLevel: 'HIGH',
        jealousyLevel: 'LOW',
        detectedLanguage: 'Banglish',
        detectedIntent: 'compliment_blush',
      },
    },
  });
  assert.ok(gfPrompt.includes('CUTE GIRLFRIEND MODE — ULTRA EDITION'));
  assert.ok(gfPrompt.includes('shona'));
  assert.ok(gfPrompt.includes('BLUSHING'));
  assert.ok(gfPrompt.includes('Faisal Ahmed'));

  const islamicPrompt = buildFaizaSystemPrompt({
    preferences: {},
    companionContext: {
      mode: 'islamic',
      girlfriendUltra: { enabled: true, nickname: 'shona' },
    },
  });
  assert.ok(islamicPrompt.includes(ISLAMIC_INTELLIGENCE_SYSTEM_PROMPT));
  assert.ok(!islamicPrompt.includes('CUTE GIRLFRIEND MODE — ULTRA EDITION'));

  const businessPrompt = buildFaizaSystemPrompt({
    preferences: {},
    companionContext: {
      mode: 'business',
      girlfriendUltra: { enabled: true, nickname: 'shona' },
    },
  });
  assert.ok(businessPrompt.includes(BUSINESS_BRAIN_SYSTEM_PROMPT));
  assert.ok(!businessPrompt.includes('CUTE GIRLFRIEND MODE — ULTRA EDITION'));

  const savagePrompt = buildFaizaSystemPrompt({
    preferences: { savageModeEnabled: true },
    companionContext: {
      mode: 'savage',
      mood: 'savage',
      girlfriendUltra: { enabled: true, nickname: 'shona' },
    },
  });
  assert.ok(savagePrompt.includes(SAVAGE_MODE_SYSTEM_PROMPT));
  assert.ok(!savagePrompt.includes('CUTE GIRLFRIEND MODE — ULTRA EDITION'));
});
