import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GIRLFRIEND_40_EMOTIONS,
  GIRLFRIEND_ADVANCED_20_IDS,
  GIRLFRIEND_ALL_EMOTIONS,
  getGirlfriendUltraEmotion,
  mapUltraEmotionToEmotionSignal,
} from '../src/services/girlfriend/emotionController.ts';
import {
  DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
  GIRLFRIEND_PERSONALITY_PRESETS,
  GIRLFRIEND_ROOM_THEMES,
  GIRLFRIEND_VOICE_STYLE_PRESETS,
  GIRLFRIEND_WARDROBE_THEMES,
  buildGirlfriendUltraPromptSection,
  resolveRoomTimeOfDay,
  runGirlfriendPipeline,
} from '../src/services/girlfriend/girlfriendEngine.ts';
import {
  GAMING_MOODS,
  GAMING_QUICK_QUIZ,
  POMODORO_PRESETS,
  STUDY_SUBJECTS,
  formatTimerSeconds,
} from '../src/services/girlfriend/studyEngine.ts';
import { buildFaizaSystemPrompt } from '../src/services/gemini/promptBuilder.ts';

test('Emotion Engine 2.0 includes all 20 requested advanced states and 59 unique total states', () => {
  assert.equal(GIRLFRIEND_40_EMOTIONS.length, 40);
  assert.equal(GIRLFRIEND_ADVANCED_20_IDS.length, 20);
  assert.equal(GIRLFRIEND_ALL_EMOTIONS.length, 59);

  const uniqueIds = new Set(GIRLFRIEND_ALL_EMOTIONS.map((e) => e.id));
  assert.equal(uniqueIds.size, 59, 'No duplicate emotion IDs allowed');

  for (const id of GIRLFRIEND_ADVANCED_20_IDS) {
    assert.ok(uniqueIds.has(id), `Missing advanced emotion: ${id}`);
    const def = getGirlfriendUltraEmotion(id);
    assert.equal(def.id, id);
    const sig = mapUltraEmotionToEmotionSignal(id, 72, 'v2 test');
    assert.equal(sig.intensity, 0.72);
    assert.ok(sig.expression.length > 0);
  }
});

test('Personality Studio exposes all 9 required presets and applies to prompt cleanly', () => {
  const expectedIds = [
    'cute',
    'caring',
    'funny',
    'savage',
    'calm',
    'motivational',
    'study_partner',
    'gaming_companion',
    'custom',
  ];
  assert.equal(GIRLFRIEND_PERSONALITY_PRESETS.length, 9);
  for (const id of expectedIds) {
    assert.ok(GIRLFRIEND_PERSONALITY_PRESETS.some((p) => p.id === id), `Missing preset ${id}`);
  }

  const prompt = buildGirlfriendUltraPromptSection({
    enabled: true,
    nickname: 'jaan',
    activeEmotion: 'MOTIVATIONAL',
    emotionIntensity: 80,
    personalityPreset: 'study_partner',
    personalityIntensity: 85,
    customPersonalityDesc: 'Encourage calm steady focus',
    humorLevel: 'LOW',
    playfulnessLevel: 'MEDIUM',
    roomTheme: 'study',
  });
  assert.ok(prompt.includes('Study Partner'));
  assert.ok(prompt.includes('85% intensity'));
  assert.ok(prompt.includes('Encourage calm steady focus'));
  assert.ok(prompt.includes('Virtual Room Scene: study'));
  assert.ok(prompt.includes('Faisal Ahmed'));
  assert.ok(prompt.includes('NEVER expose internal reasoning'));
});

test('Girlfriend Ultra v2 stays isolated from Islamic, Business, and Savage prompts', () => {
  const islamic = buildFaizaSystemPrompt({
    preferences: {},
    memories: [],
    companionContext: {
      mode: 'islamic',
      girlfriendUltra: { enabled: true, nickname: 'jaan', activeEmotion: 'BLUSHING' },
    },
  });
  assert.ok(!islamic.includes('GIRLFRIEND MODE — ULTRA EDITION 2.0'));

  const business = buildFaizaSystemPrompt({
    preferences: {},
    memories: [],
    companionContext: {
      mode: 'business',
      girlfriendUltra: { enabled: true, nickname: 'jaan', activeEmotion: 'FLIRTY_CUTE' },
    },
  });
  assert.ok(!business.includes('GIRLFRIEND MODE — ULTRA EDITION 2.0'));

  const savage = buildFaizaSystemPrompt({
    preferences: { savageModeEnabled: true },
    memories: [],
    companionContext: {
      mode: 'savage',
      girlfriendUltra: { enabled: true, nickname: 'jaan', activeEmotion: 'SHY' },
    },
  });
  assert.ok(!savage.includes('GIRLFRIEND MODE — ULTRA EDITION 2.0'));
});

test('Virtual Room, Wardrobe themes, Voice presets, and room lighting resolve accurately', () => {
  assert.equal(GIRLFRIEND_ROOM_THEMES.length, 4);
  assert.equal(GIRLFRIEND_WARDROBE_THEMES.length, 4);
  assert.equal(GIRLFRIEND_VOICE_STYLE_PRESETS.length, 5);

  assert.equal(resolveRoomTimeOfDay('day', 'Asia/Dhaka'), 'day');
  assert.equal(resolveRoomTimeOfDay('evening', 'Asia/Dhaka'), 'evening');
  assert.equal(resolveRoomTimeOfDay('night', 'Asia/Dhaka'), 'night');

  // 2026-01-01 03:00 UTC === 09:00 Asia/Dhaka => day
  assert.equal(resolveRoomTimeOfDay('auto', 'Asia/Dhaka', new Date('2026-01-01T03:00:00Z')), 'day');
  // 2026-01-01 13:00 UTC === 19:00 Asia/Dhaka => evening
  assert.equal(
    resolveRoomTimeOfDay('auto', 'Asia/Dhaka', new Date('2026-01-01T13:00:00Z')),
    'evening'
  );
  // 2026-01-01 18:00 UTC === 00:00 Asia/Dhaka => night
  assert.equal(resolveRoomTimeOfDay('auto', 'Asia/Dhaka', new Date('2026-01-01T18:00:00Z')), 'night');

  const pipeline = runGirlfriendPipeline({
    text: 'I passed my exam!',
    settings: {
      ...DEFAULT_GIRLFRIEND_ULTRA_SETTINGS,
      voiceStylePreset: 'energetic',
      voiceSpeedPct: 110,
      personalityPreset: 'motivational',
    },
  });
  assert.equal(pipeline.contextPayload.personalityPreset, 'motivational');
  assert.equal(pipeline.contextPayload.roomTheme, 'bedroom');
  assert.ok(pipeline.emotionSignal.speedFactor > 1.0);
});

test('Study Partner Pomodoro, subjects, Gaming quiz, and timer formatter work cleanly', () => {
  assert.equal(POMODORO_PRESETS.focus.minutes, 25);
  assert.equal(POMODORO_PRESETS.short_break.minutes, 5);
  assert.equal(POMODORO_PRESETS.long_break.minutes, 15);
  assert.ok(STUDY_SUBJECTS.length >= 8);
  assert.ok(GAMING_MOODS.length === 4);
  assert.ok(GAMING_QUICK_QUIZ.length >= 4);
  assert.equal(formatTimerSeconds(1500), '25:00');
  assert.equal(formatTimerSeconds(65), '01:05');
  assert.equal(formatTimerSeconds(-5), '00:00');
});
