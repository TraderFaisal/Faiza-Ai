import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MOTION_ANIMATION_OPTIONS,
  MOTION_CAPTION_TEMPLATES,
  MOTION_COLOR_GRADES,
  MOTION_GRAPHIC_PRESETS,
  MOTION_TEMPLATE_CATEGORIES,
  buildWordTimings,
  createEmptyMotionProject,
  createGraphicFromPreset,
  resolveCanvasDimensions,
} from '../src/services/motionStudio/presets.ts';
import { MOTION_SFX_LIBRARY } from '../src/services/motionStudio/sfxEngine.ts';
import {
  detectSilenceFromSamples,
  getNextNonSilentTime,
  isTimeInSilence,
  moveCaption,
  splitCaptionAtTime,
  splitClipAtTime,
  trimCaption,
} from '../src/services/motionStudio/motionProjectStore.ts';

test('Motion Studio presets contain expected catalog counts', () => {
  assert.equal(MOTION_ANIMATION_OPTIONS.length, 18);
  assert.equal(MOTION_TEMPLATE_CATEGORIES.length, 13); // 12 categories + 'all'
  assert.equal(MOTION_CAPTION_TEMPLATES.length, 16);
  assert.equal(MOTION_GRAPHIC_PRESETS.length, 14);
  assert.equal(MOTION_COLOR_GRADES.length, 8);
  assert.equal(MOTION_SFX_LIBRARY.length, 6);
});

test('resolveCanvasDimensions returns exact dimensions for all aspect ratios and resolutions', () => {
  assert.deepEqual(resolveCanvasDimensions('9:16', '1080p'), { width: 1080, height: 1920 });
  assert.deepEqual(resolveCanvasDimensions('16:9', '1080p'), { width: 1920, height: 1080 });
  assert.deepEqual(resolveCanvasDimensions('1:1', '720p'), { width: 720, height: 720 });
  assert.deepEqual(resolveCanvasDimensions('4:5', '4k'), { width: 2160, height: 2700 });
});

test('buildWordTimings distributes words monotonically across segment span', () => {
  const words = buildWordTimings('FAIZA makes viral captions', 2, 6);
  assert.equal(words.length, 4);
  assert.equal(words[0].word, 'FAIZA');
  assert.equal(words[0].startSec, 2);
  assert.equal(words[3].endSec, 6);
  for (let i = 1; i < words.length; i++) {
    assert.ok(words[i].startSec >= words[i - 1].endSec - 0.001);
  }
});

test('splitClipAtTime and splitCaptionAtTime split cleanly at playhead', () => {
  const proj = createEmptyMotionProject('Split Test');
  const splitClips = splitClipAtTime(proj.clips, 6);
  assert.equal(splitClips.length, 2);
  assert.equal(splitClips[0].sourceEndSec, 6);
  assert.equal(splitClips[1].sourceStartSec, 6);
  assert.equal(splitClips[1].timelineStartSec, 6);

  const captions = [
    {
      id: 'c1',
      startSec: 1,
      endSec: 5,
      text: 'one two three four',
      words: buildWordTimings('one two three four', 1, 5),
    },
  ];
  const splitCaps = splitCaptionAtTime(captions, 3);
  assert.equal(splitCaps.length, 2);
  assert.equal(splitCaps[0].text, 'one two');
  assert.equal(splitCaps[1].text, 'three four');
});

test('trimCaption and moveCaption clamp safely within timeline duration', () => {
  const captions = [
    {
      id: 'c1',
      startSec: 2,
      endSec: 5,
      text: 'hello world',
      words: buildWordTimings('hello world', 2, 5),
    },
  ];
  const moved = moveCaption(captions, 'c1', 14, 15);
  assert.equal(moved[0].startSec, 12);
  assert.equal(moved[0].endSec, 15);

  const trimmed = trimCaption(captions, 'c1', -2, 20, 15);
  assert.equal(trimmed[0].startSec, 0);
  assert.equal(trimmed[0].endSec, 15);
});

test('detectSilenceFromSamples identifies silent gaps and skip helpers jump cleanly', () => {
  const sampleRate = 1000;
  const totalSamples = 4000; // 4 seconds
  const data = new Float32Array(totalSamples);
  // Speech from 0..1s and 2.2..4s, silence from 1..2.2s
  for (let i = 0; i < 1000; i++) data[i] = 0.25 * Math.sin(i * 0.2);
  for (let i = 2200; i < 4000; i++) data[i] = 0.25 * Math.sin(i * 0.2);

  const silences = detectSilenceFromSamples(data, sampleRate, 0.02, 0.5);
  assert.equal(silences.length, 1);
  assert.ok(silences[0].startSec >= 0.95 && silences[0].startSec <= 1.05);
  assert.ok(silences[0].endSec >= 2.15 && silences[0].endSec <= 2.25);

  assert.ok(isTimeInSilence(1.5, silences) !== null);
  assert.equal(isTimeInSilence(0.5, silences), null);
  assert.ok(getNextNonSilentTime(1.5, silences) > 2.15);
});

test('createGraphicFromPreset stays inside max duration', () => {
  const gfx = createGraphicFromPreset('subscribe', 14, 15);
  assert.equal(gfx.type, 'subscribe');
  assert.equal(gfx.startSec, 14);
  assert.equal(gfx.endSec, 15);
});
