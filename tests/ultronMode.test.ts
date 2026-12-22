import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_ULTRON_SETTINGS,
  ULTRON_CHARACTER_ASPECT_RATIO,
  ULTRON_CHARACTER_IMAGE_SRC,
  ULTRON_MODE_SYSTEM_PROMPT,
  ULTRON_OVERLAY_ANCHORS,
  ULTRON_STATE_META,
  normalizeUltronSettings,
  resolveUltronCharacterState,
} from '../src/constants/ultronConfig.ts';
import { resolveStrictPersonalityMode } from '../src/services/girlfriend/modeIsolation.ts';
import { buildFaizaSystemPrompt } from '../src/services/gemini/promptBuilder.ts';
import type { UserPreferences } from '../src/types/faiza.ts';

test('Ultron asset path and pixel-verified overlay anchors are valid', () => {
  assert.equal(
    ULTRON_CHARACTER_IMAGE_SRC,
    '/assets/aistudio/file_00000000264c82119a79657e3e9b56ef_b22ba27a.png'
  );
  assert.equal(ULTRON_CHARACTER_ASPECT_RATIO, '1024 / 1536');

  const diskPath = path.join(process.cwd(), 'public', ULTRON_CHARACTER_IMAGE_SRC);
  assert.equal(fs.existsSync(diskPath), true, `Missing uploaded asset on disk: ${diskPath}`);

  for (const key of ['leftEye', 'rightEye', 'headphoneU', 'mouth'] as const) {
    const pt = ULTRON_OVERLAY_ANCHORS[key];
    assert.ok(pt.x > 0 && pt.x < 100, `${key}.x out of bounds: ${pt.x}`);
    assert.ok(pt.y > 0 && pt.y < 100, `${key}.y out of bounds: ${pt.y}`);
  }
  assert.ok(Math.abs(ULTRON_OVERLAY_ANCHORS.headTiltDeg) < 45);
});

test('normalizeUltronSettings clamps numeric bounds and preserves valid booleans', () => {
  const normalized = normalizeUltronSettings({
    characterSize: 999,
    positionX: -200,
    positionY: 500,
    animationIntensity: -10,
    glowIntensity: 180,
    showBackground: false,
    showNeuralOrb: true,
    idleAnimation: false,
    blinkAnimation: true,
    speakingAnimation: false,
    fullscreenMode: true,
  });

  assert.equal(normalized.characterSize, 135);
  assert.equal(normalized.positionX, -30);
  assert.equal(normalized.positionY, 20);
  assert.equal(normalized.animationIntensity, 0);
  assert.equal(normalized.glowIntensity, 100);
  assert.equal(normalized.showBackground, false);
  assert.equal(normalized.showNeuralOrb, true);
  assert.equal(normalized.idleAnimation, false);
  assert.equal(normalized.blinkAnimation, true);
  assert.equal(normalized.speakingAnimation, false);
  assert.equal(normalized.fullscreenMode, true);

  const fallback = normalizeUltronSettings(null);
  assert.deepEqual(fallback, DEFAULT_ULTRON_SETTINGS);
});

test('resolveUltronCharacterState maps all 7 real states with deterministic priority', () => {
  assert.equal(resolveUltronCharacterState({ jarvisState: 'IDLE', hasError: true, isSpeaking: true }), 'ERROR');
  assert.equal(resolveUltronCharacterState({ jarvisState: 'ERROR' }), 'ERROR');
  assert.equal(resolveUltronCharacterState({ jarvisState: 'OFFLINE' }), 'ERROR');

  assert.equal(resolveUltronCharacterState({ jarvisState: 'IDLE', isSpeaking: true }), 'SPEAKING');
  assert.equal(resolveUltronCharacterState({ jarvisState: 'SPEAKING' }), 'SPEAKING');

  assert.equal(resolveUltronCharacterState({ jarvisState: 'LISTENING' }), 'LISTENING');
  assert.equal(resolveUltronCharacterState({ jarvisState: 'USER_SPEAKING' }), 'LISTENING');
  assert.equal(resolveUltronCharacterState({ jarvisState: 'WAITING_FOR_USER' }), 'LISTENING');

  assert.equal(resolveUltronCharacterState({ jarvisState: 'EXECUTING' }), 'EXECUTING');
  assert.equal(resolveUltronCharacterState({ jarvisState: 'TOOL_EXECUTING' }), 'EXECUTING');
  assert.equal(resolveUltronCharacterState({ jarvisState: 'TRANSCRIBING' }), 'EXECUTING');

  assert.equal(resolveUltronCharacterState({ jarvisState: 'THINKING' }), 'THINKING');
  assert.equal(resolveUltronCharacterState({ jarvisState: 'ANALYZING' }), 'THINKING');
  assert.equal(resolveUltronCharacterState({ jarvisState: 'SEARCHING' }), 'THINKING');
  assert.equal(resolveUltronCharacterState({ jarvisState: 'IDLE', isStreaming: true }), 'THINKING');

  assert.equal(resolveUltronCharacterState({ jarvisState: 'READY', successActive: true }), 'SUCCESS');
  assert.equal(resolveUltronCharacterState({ jarvisState: 'IDLE' }), 'IDLE');
  assert.equal(resolveUltronCharacterState({ jarvisState: 'READY' }), 'IDLE');

  for (const state of ['IDLE', 'LISTENING', 'THINKING', 'SPEAKING', 'EXECUTING', 'SUCCESS', 'ERROR'] as const) {
    assert.ok(ULTRON_STATE_META[state].label.length > 0);
    assert.ok(ULTRON_STATE_META[state].accentHex.startsWith('#'));
    assert.ok(ULTRON_STATE_META[state].description.length > 0);
  }
});

test('Ultron mode is strictly isolated in resolveStrictPersonalityMode', () => {
  assert.equal(
    resolveStrictPersonalityMode({ companionContext: { mode: 'ultron' } }),
    'ultron'
  );
  assert.equal(
    resolveStrictPersonalityMode({ avatarMode: 'ultron' }),
    'ultron'
  );
  assert.equal(
    resolveStrictPersonalityMode({ companionContext: { mode: 'girlfriend' }, avatarMode: 'ultron' }),
    'girlfriend'
  );
  assert.equal(
    resolveStrictPersonalityMode({ companionContext: { mode: 'savage' }, avatarMode: 'ultron' }),
    'savage'
  );
  assert.equal(
    resolveStrictPersonalityMode({ companionContext: { mode: 'business' }, avatarMode: 'ultron' }),
    'business'
  );
  assert.equal(
    resolveStrictPersonalityMode({ companionContext: { mode: 'islamic' }, avatarMode: 'ultron' }),
    'islamic'
  );
});

test('buildFaizaSystemPrompt injects Ultron persona cleanly without Girlfriend or Savage leakage', () => {
  const preferences: Partial<UserPreferences> = {
    language: 'Auto',
    warmth: 'Balanced',
    friendliness: 'High',
    affectionLevel: 'Low',
    humor: 'Low',
    playfulness: 'Low',
    formality: 'Balanced',
    responseLength: 'Balanced',
    emotionalSupport: 'Balanced',
    empathy: 'Balanced',
    proactivity: 'Balanced',
    proactiveConversation: false,
    quietMode: false,
    memoryEnabled: true,
    accentColor: 'crimson',
  };

  const prompt = buildFaizaSystemPrompt({
    preferences,
    memories: [],
    companionContext: { mode: 'ultron', memoryNamespace: 'ultronMemory' },
  });

  assert.ok(
    prompt.includes('ULTRON MODE') ||
      prompt.includes('FAIZA ULTRON MODE') ||
      prompt.includes(ULTRON_MODE_SYSTEM_PROMPT.slice(0, 40))
  );
  assert.ok(prompt.includes('Faisal Ahmed'));
  assert.equal(prompt.includes('SAVAGE MODE ACTIVE'), false);
  assert.equal(prompt.includes('CUTE GIRLFRIEND MODE'), false);
});
