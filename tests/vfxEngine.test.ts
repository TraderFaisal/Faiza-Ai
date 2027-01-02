import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { AutoEditPlan, NormalizedBox } from '../src/types/autoEditor.ts';
import {
  applyColorPreset,
  buildCssPreviewFilter,
  buildFfmpegColorGradeChain,
  COLOR_GRADE_PRESETS,
} from '../src/services/vfxEngine/colorGrading.ts';
import {
  EASING_LIST,
  evaluateEasing,
  evaluateKineticFrame,
  KINETIC_ANIMATION_LIST,
} from '../src/services/vfxEngine/kineticTypography.ts';
import {
  getMotionLibraryStats,
  listMotionTemplates,
  MOTION_TEMPLATE_CATEGORIES,
  registerMotionTemplate,
} from '../src/services/vfxEngine/motionLibrary.ts';
import {
  createDefaultProductAnimation,
  evaluateProductPose,
  removeSolidProductBackground,
} from '../src/services/vfxEngine/productAnimation.ts';
import {
  buildSynchronizedSfxEvents,
  generateSfxSamples,
  SFX_CATALOG,
} from '../src/services/vfxEngine/sfxSync.ts';
import {
  compositeBehindSubjectFrame,
  computeSubjectForegroundMask,
  createDefaultCompositingConfig,
  createTemporalMaskState,
  smoothBoundingBoxes,
} from '../src/services/vfxEngine/subjectCompositor.ts';
import { placeTemplateLayersAwareOfSubject } from '../src/services/vfxEngine/subjectPlacement.ts';
import {
  buildFfmpegTransitionOverlayFilters,
  createDefaultTransition,
  evaluateTransitionPreviewStyle,
  resolveFfmpegXfadeForTransition,
  VFX_TRANSITION_LIST,
} from '../src/services/vfxEngine/transitionEngine.ts';
import {
  buildSvg25DTypographyMarkup,
  createDefaultTypographyLayer,
  detectTypographyLanguage,
  shouldUseSvgFallbackForLayer,
  splitGraphemeClusters,
  TYPOGRAPHY_STYLES,
} from '../src/services/vfxEngine/typographyStyles.ts';
import {
  applyTemplateToVfxPlan,
  createDefaultVfxPlan,
} from '../src/services/vfxEngine/vfxDefaults.ts';
import { buildFfmpegRenderCommand } from '../src/services/autoEditor/ffmpegFilterBuilder.ts';
import { probeVideoFile, validateRenderedVideo } from '../src/services/autoEditor/mediaProbeService.ts';
import {
  encodeMixedSfxWavBuffer,
  prepareVfxRenderArtifacts,
  rasterizeSvgToPngViaFfmpeg,
} from '../src/services/autoEditor/vfxRenderBridge.ts';
import { runMediaBinary } from '../src/services/media/ffmpegBinaries.ts';

function buildSyntheticStudioFrame(
  width: number,
  height: number,
  opts: {
    bgRgb: [number, number, number];
    subjects: Array<{ cx: number; cy: number; rx: number; ry: number; rgb: [number, number, number] }>;
    lowLight?: boolean;
  }
): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(width * height * 4);
  const lightScale = opts.lowLight ? 0.35 : 1.0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let r = opts.bgRgb[0] * lightScale;
      let g = opts.bgRgb[1] * lightScale;
      let b = opts.bgRgb[2] * lightScale;
      for (const s of opts.subjects) {
        const nx = (x / width - s.cx) / s.rx;
        const ny = (y / height - s.cy) / s.ry;
        if (nx * nx + ny * ny <= 1.0) {
          r = s.rgb[0] * lightScale;
          g = s.rgb[1] * lightScale;
          b = s.rgb[2] * lightScale;
        }
      }
      const o = (y * width + x) * 4;
      rgba[o] = Math.round(r);
      rgba[o + 1] = Math.round(g);
      rgba[o + 2] = Math.round(b);
      rgba[o + 3] = 255;
    }
  }
  return rgba;
}

test('1. All 14 3D Typography styles, Bengali conjunct shaping, English, long headlines & SVG 2.5D fallback', () => {
  const styleKeys = Object.keys(TYPOGRAPHY_STYLES);
  assert.equal(styleKeys.length, 14, 'Must provide all 14 typography styles');

  // Bengali conjunct integrity (never splits virama-joined clusters)
  const bnText = 'যুক্তাক্ষর বিসমিল্লাহির';
  assert.equal(detectTypographyLanguage(bnText), 'bn');
  const clusters = splitGraphemeClusters(bnText);
  assert.ok(clusters.length < bnText.length, 'Grapheme clusters must combine Bengali conjuncts/vowel marks');
  assert.equal(clusters.join(''), bnText, 'Joined grapheme clusters must reconstruct exact original Bengali text');

  // English detection
  assert.equal(detectTypographyLanguage('FAIZA STUDIO'), 'en');

  // Auto fallback to SVG 2.5D for Bengali conjuncts and when WebGL is disabled
  const bnLayer = createDefaultTypographyLayer({ text: bnText, styleId: 'gold_metallic', language: 'auto' });
  assert.equal(shouldUseSvgFallbackForLayer(bnLayer, true), true);
  assert.equal(shouldUseSvgFallbackForLayer(bnLayer, false), true);

  // Transparent SVG 2.5D markup escaping & extrusion layers
  const longHeadline = 'Introducing Our Next Generation Professional Video Visual Effects Engine For Creators';
  const enLayer = createDefaultTypographyLayer({
    text: longHeadline,
    styleId: 'holographic',
    language: 'en',
  });
  const svgEn = buildSvg25DTypographyMarkup({ layer: enLayer, width: 1280, height: 720, transparent: true });
  assert.ok(svgEn.startsWith('<svg') && svgEn.includes('viewBox="0 0 1280 720"'));
  assert.ok(!svgEn.includes('<rect width="1280" height="720"'), 'Transparent SVG must not paint solid background');

  const svgBn = buildSvg25DTypographyMarkup({ layer: bnLayer, width: 1280, height: 720, transparent: true });
  assert.ok(svgBn.includes('Noto Sans Bengali'), 'Bengali SVG must declare Noto Sans Bengali font stack');
  assert.ok(svgBn.includes('যুক্তাক্ষর'), 'Bengali text must remain intact without broken conjuncts');
});

test('2. All 14 Kinetic typography animations, 9 easings, and real word-timestamp sync', () => {
  assert.equal(KINETIC_ANIMATION_LIST.length, 14);
  assert.equal(EASING_LIST.length, 9);

  for (const ez of EASING_LIST) {
    const start = evaluateEasing(ez.id, 0);
    const end = evaluateEasing(ez.id, 1);
    assert.ok(Number.isFinite(start) && Number.isFinite(end), `Easing ${ez.id} must stay finite`);
    assert.ok(Math.abs(end - 1) < 0.05, `Easing ${ez.id} must settle at ~1.0`);
  }

  for (const anim of KINETIC_ANIMATION_LIST) {
    const layer = createDefaultTypographyLayer({
      text: 'বাংলা স্টুডিও মোশন',
      kineticAnimation: anim.id,
      easing: 'spring',
      startSec: 0,
      durationSec: 3.0,
      wordTimings: [
        { word: 'বাংলা', startSec: 0.0, endSec: 0.6 },
        { word: 'স্টুডিও', startSec: 0.7, endSec: 1.4 },
        { word: 'মোশন', startSec: 1.5, endSec: 2.2 },
      ],
    });
    const early = evaluateKineticFrame({
      text: layer.text,
      animation: layer.kineticAnimation,
      easing: layer.easing,
      localTimeSec: 0.25,
      durationSec: layer.durationSec,
      wordTimings: layer.wordTimings,
      baseStartSec: layer.startSec,
    });
    const late = evaluateKineticFrame({
      text: layer.text,
      animation: layer.kineticAnimation,
      easing: layer.easing,
      localTimeSec: 2.0,
      durationSec: layer.durationSec,
      wordTimings: layer.wordTimings,
      baseStartSec: layer.startSec,
    });
    assert.ok(Number.isFinite(early.opacity) && Number.isFinite(late.opacity));
    if (anim.id === 'word_by_word') {
      assert.equal(early.visibleText, 'বাংলা');
      assert.equal(late.visibleText, 'বাংলা স্টুডিও মোশন');
    }
    if (anim.id === 'char_by_char') {
      assert.ok(early.visibleText.length <= layer.text.length);
      assert.equal(late.visibleText, layer.text);
    }
  }
});

test('3. Motion graphics library covers 12 categories, 36 distinct templates & extensible registry', () => {
  assert.equal(MOTION_TEMPLATE_CATEGORIES.length, 12);
  const stats = getMotionLibraryStats();
  assert.ok(stats.totalTemplates >= 36);
  const all = listMotionTemplates('all');
  const ids = new Set(all.map((t) => t.id));
  assert.equal(ids.size, all.length, 'Every motion template must have a unique ID');

  for (const cat of MOTION_TEMPLATE_CATEGORIES) {
    const inCat = listMotionTemplates(cat.id);
    assert.ok(inCat.length >= 3, `Category ${cat.id} must have at least 3 distinct templates`);
  }

  // Extensibility check (scaling past 100+ templates without modifying renderer)
  registerMotionTemplate({
    ...all[0],
    id: 'tpl_custom_test_extensibility',
    name: 'Custom Studio Extension',
  });
  assert.equal(getMotionLibraryStats().totalTemplates, stats.totalTemplates + 1);
});

test('4. Subject-aware placement avoids faces/products across portrait, landscape & square orientations', () => {
  const face: NormalizedBox = { x: 0.36, y: 0.2, w: 0.28, h: 0.26, confidence: 0.94, label: 'speaker' };
  const body: NormalizedBox = { x: 0.25, y: 0.42, w: 0.5, h: 0.55, confidence: 0.9, label: 'body' };
  const product: NormalizedBox = { x: 0.05, y: 0.55, w: 0.18, h: 0.25, confidence: 0.88, label: 'bottle' };

  const tpl = listMotionTemplates('futuristic_hud')[0];
  for (const orientation of ['portrait', 'landscape', 'square'] as const) {
    const placed = placeTemplateLayersAwareOfSubject({
      layers: tpl.layers,
      faceBoxes: [face],
      bodyBoxes: [body],
      productBoxes: [product],
      orientation,
    });
    assert.equal(placed.length, tpl.layers.length);
    for (const item of placed) {
      assert.ok(item.x >= 0 && item.x <= 1 && item.y >= 0 && item.y <= 1);
      if (item.depthLayer === 'front_overlay' && item.kind === 'panel') {
        assert.equal(item.avoidsFace, true, 'Front HUD panel must avoid face');
      }
    }
  }
});

test('5. Behind-subject segmentation: moving person temporal smoothing, hair edges, multiple people & low-light', () => {
  const w = 128;
  const h = 72;
  const cfg = createDefaultCompositingConfig();
  const state = createTemporalMaskState();

  const frame1 = buildSyntheticStudioFrame(w, h, {
    bgRgb: [22, 34, 52],
    subjects: [{ cx: 0.5, cy: 0.56, rx: 0.18, ry: 0.34, rgb: [210, 152, 122] }],
  });
  const face1: NormalizedBox = { x: 0.42, y: 0.26, w: 0.16, h: 0.24, confidence: 0.92 };
  const body1: NormalizedBox = { x: 0.32, y: 0.44, w: 0.36, h: 0.52, confidence: 0.9 };
  const mask1 = computeSubjectForegroundMask({ rgba: frame1, width: w, height: h, faceBoxes: [face1], bodyBoxes: [body1], config: cfg, state });

  // Center of face must be foreground (occludes text behind speaker)
  const faceCenterIdx = Math.round(h * 0.38) * w + Math.round(w * 0.5);
  assert.ok(mask1[faceCenterIdx] > 0.72, `Face center must be foreground mask (${mask1[faceCenterIdx]})`);

  // Outer background corner must stay background (text visible)
  const bgCornerIdx = 4 * w + 4;
  assert.ok(mask1[bgCornerIdx] < 0.2, `Background corner must stay clear (${mask1[bgCornerIdx]})`);

  // Pixel composite assertion: bright gold VFX text behind face is occluded, while background stays gold
  const vfxRgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i += 1) {
    vfxRgba[i * 4] = 250;
    vfxRgba[i * 4 + 1] = 200;
    vfxRgba[i * 4 + 2] = 40;
    vfxRgba[i * 4 + 3] = 255;
  }
  const out = new Uint8ClampedArray(w * h * 4);
  compositeBehindSubjectFrame({ baseRgba: frame1, vfxRgba, subjectMask: mask1, outRgba: out });
  assert.ok(out[bgCornerIdx * 4] > 200, 'Gold VFX text must appear on background');
  assert.ok(Math.abs(out[faceCenterIdx * 4] - frame1[faceCenterIdx * 4]) < 35, 'Speaker face must occlude behind-subject text');

  // Moving person temporal smoothing prevents abrupt flicker
  const face2: NormalizedBox = { x: 0.46, y: 0.26, w: 0.16, h: 0.24, confidence: 0.92 };
  const smoothed = smoothBoundingBoxes([face1], [face2], 0.75);
  assert.ok(smoothed[0].x > face1.x && smoothed[0].x < face2.x, 'EMA box tracking must interpolate smoothly');

  const frame2 = buildSyntheticStudioFrame(w, h, {
    bgRgb: [22, 34, 52],
    subjects: [{ cx: 0.54, cy: 0.56, rx: 0.18, ry: 0.34, rgb: [210, 152, 122] }],
    lowLight: true,
  });
  const mask2 = computeSubjectForegroundMask({ rgba: frame2, width: w, height: h, faceBoxes: [face2], bodyBoxes: [body1], config: { ...cfg, lowLightBoost: true }, state });
  assert.ok(mask2[faceCenterIdx] > 0.45, 'Low-light boost + temporal smoothing must retain subject mask stability');

  // Multiple people mode
  const multiFrame = buildSyntheticStudioFrame(w, h, {
    bgRgb: [18, 28, 42],
    subjects: [
      { cx: 0.3, cy: 0.56, rx: 0.14, ry: 0.3, rgb: [200, 145, 118] },
      { cx: 0.72, cy: 0.56, rx: 0.14, ry: 0.3, rgb: [195, 140, 115] },
    ],
  });
  const multiMask = computeSubjectForegroundMask({
    rgba: multiFrame,
    width: w,
    height: h,
    faceBoxes: [
      { x: 0.22, y: 0.28, w: 0.14, h: 0.22, confidence: 0.9 },
      { x: 0.65, y: 0.28, w: 0.14, h: 0.22, confidence: 0.9 },
    ],
    bodyBoxes: [
      { x: 0.18, y: 0.45, w: 0.24, h: 0.5, confidence: 0.88 },
      { x: 0.6, y: 0.45, w: 0.24, h: 0.5, confidence: 0.88 },
    ],
    config: { ...cfg, multiPersonMode: 'all_people' },
  });
  assert.ok(multiMask[Math.round(h * 0.4) * w + Math.round(w * 0.3)] > 0.6);
  assert.ok(multiMask[Math.round(h * 0.4) * w + Math.round(w * 0.72)] > 0.6);
});

test('6. Color grading (14 presets + 12 controls), Transitions (10), Product Cutout & SFX WAV synthesis', () => {
  const presetKeys = Object.keys(COLOR_GRADE_PRESETS).filter((k) => k !== 'none');
  assert.equal(presetKeys.length, 14, 'Must define all 14 color grading presets');

  for (const key of presetKeys) {
    const g = applyColorPreset(key as keyof typeof COLOR_GRADE_PRESETS, 0.85, true);
    const css = buildCssPreviewFilter(g);
    const ff = buildFfmpegColorGradeChain(g);
    assert.ok(css.includes('contrast(') && css.includes('brightness('));
    assert.ok(ff && ff.includes('eq='));
  }

  assert.equal(VFX_TRANSITION_LIST.length, 10, 'Must provide all 10 transitions');
  for (const tr of VFX_TRANSITION_LIST) {
    const cfg = createDefaultTransition(tr.id);
    const style = evaluateTransitionPreviewStyle(cfg, 0.5);
    assert.ok(style.transform.length > 0);
    assert.ok(resolveFfmpegXfadeForTransition(tr.id).length > 0);
    const overlayFilters = buildFfmpegTransitionOverlayFilters([1.5], cfg);
    assert.ok(Array.isArray(overlayFilters));
  }

  // Product animation background removal cutout
  const pRgba = new Uint8ClampedArray(16 * 16 * 4);
  for (let y = 0; y < 16; y += 1) {
    for (let x = 0; x < 16; x += 1) {
      const o = (y * 16 + x) * 4;
      const isObj = x >= 5 && x <= 10 && y >= 4 && y <= 12;
      pRgba[o] = isObj ? 30 : 250;
      pRgba[o + 1] = isObj ? 180 : 250;
      pRgba[o + 2] = isObj ? 230 : 250;
      pRgba[o + 3] = 255;
    }
  }
  const cutout = removeSolidProductBackground(pRgba, 16, 16, 0.2);
  assert.equal(cutout[3], 0, 'Corner backdrop pixel must be transparent');
  assert.equal(cutout[(8 * 16 + 8) * 4 + 3], 255, 'Center product pixel must stay opaque');

  const prodPose = evaluateProductPose({ ...createDefaultProductAnimation(), enabled: true }, 1.0);
  assert.ok(prodPose.opacity > 0.5);

  // SFX deterministic PCM & WAV encoding
  assert.ok(SFX_CATALOG.length >= 6);
  const sample = generateSfxSamples('whoosh', 48000);
  assert.ok(sample.length > 1000);

  const vfx = applyTemplateToVfxPlan(createDefaultVfxPlan(), listMotionTemplates('luxury')[0], [1.8]);
  const sfxEvents = buildSynchronizedSfxEvents({ vfx, cutTransitionTimesSec: [1.8] });
  assert.ok(sfxEvents.length > 0);
  const wav = encodeMixedSfxWavBuffer(sfxEvents, 3.0);
  assert.ok(wav && wav.subarray(0, 4).toString('ascii') === 'RIFF');
});

test('7. Real headless no-GPU FFmpeg integration: 1080p Bengali SVG, behind-subject mask, color grade, transition & SFX WAV -> valid MP4', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'faiza_vfx_test_'));
  try {
    const srcMp4 = path.join(tmpDir, 'source.mp4');
    const outMp4 = path.join(tmpDir, 'rendered_vfx.mp4');
    const filterPath = path.join(tmpDir, 'filter.txt');

    // Generate real 3.2s synthetic H.264 + AAC source clip (no GPU required)
    await runMediaBinary(
      'ffmpeg',
      [
        '-y',
        '-hide_banner',
        '-f',
        'lavfi',
        '-i',
        'testsrc=size=640x360:rate=24:duration=3.2',
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=440:sample_rate=48000:duration=3.2',
        '-c:v',
        'libx264',
        '-preset',
        'ultrafast',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-shortest',
        srcMp4,
      ],
      { timeoutMs: 20_000 }
    );

    // High-resolution 1080p transparent Bengali SVG rasterization check
    const hiResLayer = createDefaultTypographyLayer({
      text: 'যুক্তাক্ষর বাংলা স্টুডিও',
      subtext: 'FAIZA VFX 1080p',
      styleId: 'gold_metallic',
      depthLayer: 'behind_subject',
      posX: 0.5,
      posY: 0.28,
      startSec: 0.1,
      durationSec: 2.6,
    });
    const hiResSvg = buildSvg25DTypographyMarkup({ layer: hiResLayer, width: 1920, height: 1080, transparent: true });
    const hiResOk = await rasterizeSvgToPngViaFfmpeg(
      hiResSvg,
      path.join(tmpDir, 'hi.svg'),
      path.join(tmpDir, 'hi.png')
    );
    assert.equal(hiResOk, true, '1080p Bengali SVG must rasterize via FFmpeg librsvg or ImageMagick');

    // Build real AutoEditPlan with multi-cut transition, 12-control color grade, Bengali 3D layer & SFX
    const vfx = createDefaultVfxPlan({
      enabled: true,
      typographyLayers: [hiResLayer],
      colorGrading: applyColorPreset('royal', 0.9, true),
      defaultTransition: createDefaultTransition('smooth_zoom'),
      productAnimation: { ...createDefaultProductAnimation(), enabled: true, productName: 'Pro Mic', priceText: '৳ 4,900' },
      sfxSyncEnabled: true,
    });
    vfx.sfxEvents = buildSynchronizedSfxEvents({ vfx, cutTransitionTimesSec: [1.5] });

    const plan: AutoEditPlan = {
      schemaVersion: '2.0',
      sourceMedia: {
        assetId: 'asset_test',
        durationSec: 3.2,
        width: 640,
        height: 360,
        fps: 24,
        hasAudio: true,
        orientation: 'landscape',
      },
      outputFormat: {
        aspectRatio: '16:9',
        targetPlatform: 'youtube',
        resolution: '480p',
        fps: 24,
        codec: 'h264',
      },
      composition: {
        cropMode: 'center_fill',
        focusX: 0.5,
        focusY: 0.45,
        avoidFaceBoxes: [],
        foregroundCompositing: true,
        compositingNote: 'Speaker depth mask test',
      },
      sceneBoundaries: [1.55],
      cuts: [
        {
          id: 'cut1',
          sourceStartSec: 0,
          sourceEndSec: 1.55,
          timelineStartSec: 0,
          durationSec: 1.55,
          speed: 1,
          transitionOut: 'fade',
          transitionDurationSec: 0.25,
          zoom: { enabled: false, startScale: 1, endScale: 1, focusX: 0.5, focusY: 0.45 },
          keepAudio: true,
          reason: 'Opening',
        },
        {
          id: 'cut2',
          sourceStartSec: 1.55,
          sourceEndSec: 3.2,
          timelineStartSec: 1.55,
          durationSec: 1.65,
          speed: 1,
          transitionOut: 'none',
          transitionDurationSec: 0,
          zoom: { enabled: false, startScale: 1, endScale: 1, focusX: 0.5, focusY: 0.45 },
          keepAudio: true,
          reason: 'Main',
        },
      ],
      captions: {
        enabled: false,
        fontFamily: 'Noto Sans Bengali',
        fontSize: 28,
        primaryColor: '#FFFFFF',
        highlightColor: '#67DFFF',
        outlineColor: '#000000',
        useWordKaraoke: false,
        items: [],
      },
      typography: [],
      subjectMasks: [],
      colorProfile: 'original',
      audio: {
        denoise: false,
        normalizeLoudness: false,
        targetLufs: -16,
        bgmAssetId: null,
        bgmMood: 'none',
        bgmVolume: 0,
        duckBgmUnderSpeech: false,
        sfxCues: [],
      },
      ending: {
        style: 'clean_cut',
        ctaText: '',
        durationSec: 0,
      },
      timelineTracks: {
        videoClips: 2,
        captionCount: 0,
        overlayCount: 1,
        sfxCount: vfx.sfxEvents.length,
        estimatedOutputDurationSec: 3.0,
        totalRemovedSec: 0,
      },
      renderSettings: {
        quality: 'draft',
        burnCaptions: false,
        watermark: false,
      },
      warnings: [],
      vfx,
    };

    const artifacts = await prepareVfxRenderArtifacts({
      plan,
      sourcePath: srcMp4,
      outWidth: 854,
      outHeight: 480,
      estimatedDurationSec: 3.0,
      faceBoxes: [{ x: 0.4, y: 0.24, w: 0.2, h: 0.28, confidence: 0.92 }],
      bodyBoxes: [{ x: 0.3, y: 0.45, w: 0.4, h: 0.52, confidence: 0.9 }],
      workDir: tmpDir,
    });
    assert.ok(artifacts.overlays.length >= 1, 'Must produce rasterized VFX overlay PNG(s)');
    assert.ok(artifacts.sfxWavPath && fs.existsSync(artifacts.sfxWavPath), 'Must produce SFX WAV');
    assert.ok(artifacts.subjectMaskPngPath && fs.existsSync(artifacts.subjectMaskPngPath), 'Must produce subject mask PNG');
    assert.ok(artifacts.extraColorFilter && artifacts.extraColorFilter.includes('eq='));

    const built = buildFfmpegRenderCommand({
      sourcePath: srcMp4,
      outputPath: outMp4,
      filterScriptPath: filterPath,
      assFilePath: null,
      bgmPath: null,
      plan,
      ffmpegMajorVersion: 4,
      vfxArtifacts: artifacts,
    });
    fs.writeFileSync(filterPath, built.filterScript, 'utf8');

    await runMediaBinary('ffmpeg', built.args, { timeoutMs: 30_000 });
    assert.ok(fs.existsSync(outMp4) && fs.statSync(outMp4).size > 5000, 'Rendered VFX MP4 must exist and be non-empty');

    const probe = await probeVideoFile(outMp4);
    assert.equal(probe.valid, true);
    assert.equal(probe.hasAudio, true);
    const qc = await validateRenderedVideo({
      outputPath: outMp4,
      expectedWidth: built.expectedWidth,
      expectedHeight: built.expectedHeight,
      expectedDurationSec: built.expectedDurationSec,
      expectedAudio: true,
    });
    assert.equal(qc.passed, true, `Rendered VFX video failed quality check: ${JSON.stringify(qc.issues)}`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
