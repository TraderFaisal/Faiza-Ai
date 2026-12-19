import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  GIRLFRIEND_AVATAR_ASPECT_RATIO,
  GIRLFRIEND_AVATAR_IMAGE_SRC,
  GIRLFRIEND_EMOTIONS,
  getGirlfriendEmotionMeta,
  resolveGirlfriendEmotion,
} from '../src/components/Avatar/FaizaGirlfriendAvatar.tsx';
import type { EmotionSignal, GirlfriendEmotionState } from '../src/types/faiza.ts';

function makeEmotion(emotion: EmotionSignal['emotion']): EmotionSignal {
  return {
    emotion,
    intensity: 0.7,
    intensityLabel: 'Moderate',
    expression: 'Sweet smile',
    speedFactor: 1,
    pitchFactor: 1.05,
    voiceStyleHint: 'Warm gentle voice',
    orbTone: 'rose',
    reason: 'test signal',
  };
}

test('Girlfriend avatar asset path, PNG file integrity, aspect ratio & 13 emotions are configured', () => {
  assert.equal(
    GIRLFRIEND_AVATAR_IMAGE_SRC,
    '/assets/aistudio/file_0000000097508211b18120d657f21364_863246f1.png'
  );
  assert.equal(GIRLFRIEND_AVATAR_ASPECT_RATIO, '1024 / 1536');

  const diskPath = path.join(process.cwd(), 'public', GIRLFRIEND_AVATAR_IMAGE_SRC.replace(/^\//, ''));
  assert.ok(fs.existsSync(diskPath), `Expected PNG asset at ${diskPath}`);

  const stat = fs.statSync(diskPath);
  assert.ok(stat.size > 100_000, 'Exact uploaded PNG should be intact and non-empty');

  const expectedStates: GirlfriendEmotionState[] = [
    'Idle',
    'Happy',
    'Shy',
    'Blushing',
    'Cute Angry',
    'Pouting',
    'Sleepy',
    'Laughing',
    'Sad',
    'Thinking',
    'Speaking',
    'Listening',
    'Excited',
  ];

  assert.equal(GIRLFRIEND_EMOTIONS.length, 13);
  assert.deepEqual(
    GIRLFRIEND_EMOTIONS.map((item) => item.id),
    expectedStates
  );

  for (const state of expectedStates) {
    const meta = getGirlfriendEmotionMeta(state);
    assert.equal(meta.id, state);
    assert.ok(meta.emoji.length > 0);
    assert.ok(meta.accentHex.startsWith('#'));
  }
});

test('resolveGirlfriendEmotion honors override, real voice sync, listening/thinking, EmotionController & text cues', () => {
  // 1. Explicit Girlfriend emotion override takes highest priority
  assert.equal(
    resolveGirlfriendEmotion({
      jarvisState: 'SPEAKING',
      isSpeaking: true,
      overrideAvatarState: 'SAD',
      emotionOverride: 'Blushing',
    }),
    'Blushing'
  );

  // 2. Real voice playback (isSpeaking or jarvisState SPEAKING) activates Speaking
  assert.equal(
    resolveGirlfriendEmotion({
      jarvisState: 'READY',
      isSpeaking: true,
      emotion: makeEmotion('HAPPY'),
    }),
    'Speaking'
  );
  assert.equal(
    resolveGirlfriendEmotion({
      jarvisState: 'SPEAKING',
      isSpeaking: false,
      emotion: makeEmotion('CALM'),
    }),
    'Speaking'
  );

  // 3. Explicit 15-state Avatar Controller preview override
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', overrideAvatarState: 'SLEEPING' }),
    'Sleepy'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', overrideAvatarState: 'BLINKING' }),
    'Shy'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', overrideAvatarState: 'EXCITED' }),
    'Excited'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', overrideAvatarState: 'COMFORTING' }),
    'Happy'
  );

  // 4. Listening & thinking states when idle from speaking
  assert.equal(resolveGirlfriendEmotion({ jarvisState: 'LISTENING' }), 'Listening');
  assert.equal(resolveGirlfriendEmotion({ jarvisState: 'USER_SPEAKING' }), 'Listening');
  assert.equal(resolveGirlfriendEmotion({ jarvisState: 'THINKING' }), 'Thinking');
  assert.equal(resolveGirlfriendEmotion({ jarvisState: 'SEARCHING' }), 'Thinking');

  // 5. Text nuance cues for Shy, Blushing, Pouting, Cute Angry, Sleepy & Laughing
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', latestText: 'Aww I am so shy 🙈' }),
    'Shy'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', latestText: 'You made me blush! 😳' }),
    'Blushing'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', latestText: 'Hmph, আমি অভিমান করেছি 🥺' }),
    'Pouting'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', latestText: 'খুব রাগ হচ্ছে! 😤' }),
    'Cute Angry'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', latestText: 'Good night, feeling sleepy 😴' }),
    'Sleepy'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', latestText: 'Hehehe that is so funny! 🤭' }),
    'Laughing'
  );

  // 6. Existing EmotionController signal mappings
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', emotion: makeEmotion('AFFECTIONATE') }),
    'Blushing'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', emotion: makeEmotion('PLAYFUL') }),
    'Laughing'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', emotion: makeEmotion('HAPPY') }),
    'Happy'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', emotion: makeEmotion('SURPRISED') }),
    'Excited'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', emotion: makeEmotion('EMPATHETIC') }),
    'Sad'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', emotion: makeEmotion('FRUSTRATED') }),
    'Cute Angry'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', emotion: makeEmotion('CURIOUS') }),
    'Thinking'
  );
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', emotion: makeEmotion('WHISPERING') }),
    'Sleepy'
  );

  // 7. Returns to Idle when audio stops and state is calm/neutral
  assert.equal(
    resolveGirlfriendEmotion({ jarvisState: 'READY', isSpeaking: false, emotion: makeEmotion('CALM') }),
    'Idle'
  );
  assert.equal(resolveGirlfriendEmotion({ jarvisState: 'READY' }), 'Idle');
});
