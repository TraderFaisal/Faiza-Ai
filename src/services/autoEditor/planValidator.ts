import crypto from 'node:crypto';
import type {
  AutoEditCaptionItem,
  AutoEditCutSegment,
  AutoEditPlan,
  AutoEditSfxCue,
  AutoEditTypographyOverlay,
  AutoEditorAspectRatio,
  AutoEditorColorProfile,
  AutoEditorPlatform,
  AutoEditorTransition,
  NormalizedBox,
} from '../../types/autoEditor.ts';

const VALID_ASPECT_RATIOS = new Set<AutoEditorAspectRatio>(['9:16', '16:9', '1:1', '4:5']);
const VALID_PLATFORMS = new Set<AutoEditorPlatform>(['reels', 'shorts', 'tiktok', 'youtube', 'podcast', 'custom']);
const VALID_COLORS = new Set<AutoEditorColorProfile>([
  'original',
  'cinema_teal',
  'emerald_cyber',
  'warm_golden',
  'noir_bw',
  'vivid_reels',
  'pastel_soft',
  'cool_slate',
]);
const VALID_TRANSITIONS = new Set<AutoEditorTransition>([
  'none',
  'fade',
  'wipeleft',
  'wiperight',
  'slideleft',
  'slideright',
  'circleopen',
  'smoothleft',
]);
const VALID_SFX = new Set<AutoEditSfxCue['sfx']>(['whoosh', 'pop', 'ding', 'riser', 'impact']);
const VALID_OVERLAY_STYLES = new Set<AutoEditTypographyOverlay['style']>([
  'title_3d',
  'kinetic_callout',
  'lower_third',
  'hook_badge',
  'outro_cta',
]);
const VALID_RESOLUTIONS = new Set<AutoEditPlan['outputFormat']['resolution']>([
  '480p',
  '720p',
  '1080p',
  '1440p',
  '4k',
]);

function safeHex(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && /^#[0-9a-f]{6}$/i.test(raw.trim()) ? raw.trim() : fallback;
}

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  const num = Number(n);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function resolveFaceSafeTextPosition(
  requestedPosition: 'top' | 'bottom' | 'upper_center',
  faceBoxes: NormalizedBox[]
): { position: 'top' | 'bottom' | 'upper_center'; marginYPercent: number; shifted: boolean } {
  const bandFor = (pos: 'top' | 'bottom' | 'upper_center'): [number, number] => {
    if (pos === 'top') return [0.06, 0.22];
    if (pos === 'upper_center') return [0.22, 0.38];
    return [0.74, 0.90];
  };
  const overlapsAnyFace = (pos: 'top' | 'bottom' | 'upper_center'): boolean => {
    const [bTop, bBot] = bandFor(pos);
    return faceBoxes.some((f) => {
      if (f.confidence < 0.45) return false;
      const fTop = f.y;
      const fBot = f.y + f.h;
      return Math.min(bBot, fBot) - Math.max(bTop, fTop) > 0.03;
    });
  };

  if (!overlapsAnyFace(requestedPosition)) {
    return {
      position: requestedPosition,
      marginYPercent: requestedPosition === 'top' ? 12 : requestedPosition === 'upper_center' ? 28 : 84,
      shifted: false,
    };
  }

  const order: Array<'bottom' | 'top' | 'upper_center'> = ['bottom', 'top', 'upper_center'];
  for (const candidate of order) {
    if (!overlapsAnyFace(candidate)) {
      return {
        position: candidate,
        marginYPercent: candidate === 'top' ? 12 : candidate === 'upper_center' ? 28 : 84,
        shifted: true,
      };
    }
  }

  return { position: 'bottom', marginYPercent: 90, shifted: true };
}

export function validateAndSanitizeAutoEditPlan(
  rawCandidate: Partial<AutoEditPlan>,
  sourceMediaFallback: AutoEditPlan['sourceMedia'],
  faceBoxes: NormalizedBox[] = []
): { plan: AutoEditPlan; correctionsApplied: string[] } {
  const corrections: string[] = [];
  const candidate = (rawCandidate && typeof rawCandidate === 'object' ? rawCandidate : {}) as Partial<AutoEditPlan>;
  const srcDur = Math.max(0.5, Number(sourceMediaFallback.durationSec) || 5);

  const aspectRatio: AutoEditorAspectRatio = VALID_ASPECT_RATIOS.has(candidate.outputFormat?.aspectRatio as AutoEditorAspectRatio)
    ? (candidate.outputFormat!.aspectRatio as AutoEditorAspectRatio)
    : '9:16';
  const targetPlatform: AutoEditorPlatform = VALID_PLATFORMS.has(candidate.outputFormat?.targetPlatform as AutoEditorPlatform)
    ? (candidate.outputFormat!.targetPlatform as AutoEditorPlatform)
    : 'reels';
  const resolution: AutoEditPlan['outputFormat']['resolution'] = VALID_RESOLUTIONS.has(
    candidate.outputFormat?.resolution as AutoEditPlan['outputFormat']['resolution']
  )
    ? candidate.outputFormat!.resolution
    : '720p';
  const fps = Math.round(clamp(candidate.outputFormat?.fps, 24, 60, 30));
  const codec: 'h264' | 'vp9' = candidate.outputFormat?.codec === 'vp9' ? 'vp9' : 'h264';

  const rawCuts = Array.isArray(candidate.cuts) && candidate.cuts.length > 0 ? candidate.cuts : [];
  const normalizedCuts: AutoEditCutSegment[] = [];
  let cursorTimeline = 0;
  let lastSourceEnd = 0;

  if (rawCuts.length === 0) {
    normalizedCuts.push({
      id: `cut_${crypto.randomBytes(3).toString('hex')}`,
      sourceStartSec: 0,
      sourceEndSec: Math.round(srcDur * 100) / 100,
      timelineStartSec: 0,
      durationSec: Math.round(srcDur * 100) / 100,
      speed: 1,
      transitionOut: 'none',
      transitionDurationSec: 0,
      zoom: { enabled: false, startScale: 1, endScale: 1, focusX: 0.5, focusY: 0.45 },
      keepAudio: sourceMediaFallback.hasAudio,
      reason: 'Full source video fallback',
    });
    cursorTimeline = srcDur;
  } else {
    for (const c of rawCuts.slice(0, 60)) {
      const sStart = clamp(c?.sourceStartSec, lastSourceEnd, Math.max(0, srcDur - 0.25), lastSourceEnd);
      const sEnd = clamp(c?.sourceEndSec, sStart + 0.25, srcDur, Math.min(srcDur, sStart + 2));
      if (sEnd - sStart < 0.25) continue;
      if (typeof c?.sourceStartSec === 'number' && c.sourceStartSec < lastSourceEnd - 0.05) {
        corrections.push('Adjusted overlapping cut boundary to keep chronological sequence.');
      }

      const speed = clamp(c?.speed, 0.5, 2.0, 1.0);
      const outDur = Math.round(((sEnd - sStart) / speed) * 100) / 100;
      const transOut: AutoEditorTransition = VALID_TRANSITIONS.has(c?.transitionOut as AutoEditorTransition)
        ? (c!.transitionOut as AutoEditorTransition)
        : 'none';
      const maxTrans = Math.min(0.6, Math.max(0, outDur * 0.35));
      const transDur = transOut === 'none' ? 0 : Math.round(clamp(c?.transitionDurationSec, 0.08, maxTrans, 0.2) * 100) / 100;

      const zStart = clamp(c?.zoom?.startScale, 1.0, 1.25, 1.0);
      const zEnd = clamp(c?.zoom?.endScale, zStart, 1.35, zStart);
      if (typeof c?.zoom?.endScale === 'number' && c.zoom.endScale > 1.35) {
        corrections.push('Clamped zoom endScale to safe limit (1.35x).');
      }

      normalizedCuts.push({
        id: typeof c?.id === 'string' && c.id.trim() ? c.id.slice(0, 32) : `cut_${crypto.randomBytes(3).toString('hex')}`,
        sourceStartSec: Math.round(sStart * 100) / 100,
        sourceEndSec: Math.round(sEnd * 100) / 100,
        timelineStartSec: Math.round(cursorTimeline * 100) / 100,
        durationSec: outDur,
        speed: Math.round(speed * 100) / 100,
        transitionOut: transOut,
        transitionDurationSec: transDur,
        zoom: {
          enabled: Boolean(c?.zoom?.enabled),
          startScale: zStart,
          endScale: zEnd,
          focusX: clamp(c?.zoom?.focusX, 0.1, 0.9, 0.5),
          focusY: clamp(c?.zoom?.focusY, 0.1, 0.9, 0.45),
          reason: typeof c?.zoom?.reason === 'string' ? c.zoom.reason.slice(0, 120) : undefined,
        },
        keepAudio: sourceMediaFallback.hasAudio ? c?.keepAudio !== false : false,
        reason: typeof c?.reason === 'string' ? c.reason.slice(0, 120) : undefined,
      });

      cursorTimeline += outDur;
      lastSourceEnd = sEnd;
    }

    if (normalizedCuts.length === 0) {
      corrections.push('Restored full source segment because all proposed cuts were invalid.');
      normalizedCuts.push({
        id: `cut_${crypto.randomBytes(3).toString('hex')}`,
        sourceStartSec: 0,
        sourceEndSec: Math.round(srcDur * 100) / 100,
        timelineStartSec: 0,
        durationSec: Math.round(srcDur * 100) / 100,
        speed: 1,
        transitionOut: 'none',
        transitionDurationSec: 0,
        zoom: { enabled: false, startScale: 1, endScale: 1, focusX: 0.5, focusY: 0.45 },
        keepAudio: sourceMediaFallback.hasAudio,
      });
      cursorTimeline = srcDur;
    }
  }

  const totalOutDur = Math.max(0.5, Math.round(cursorTimeline * 100) / 100);
  const effectiveFaces = faceBoxes.length > 0 ? faceBoxes : Array.isArray(candidate.composition?.avoidFaceBoxes) ? candidate.composition!.avoidFaceBoxes : [];
  let faceShiftedCount = 0;

  const captionItems: AutoEditCaptionItem[] = (Array.isArray(candidate.captions?.items) ? candidate.captions!.items : [])
    .slice(0, 250)
    .map((it) => {
      const start = Math.round(clamp(it?.startSec, 0, totalOutDur - 0.1, 0) * 100) / 100;
      const end = Math.round(clamp(it?.endSec, start + 0.2, totalOutDur, Math.min(totalOutDur, start + 2.5)) * 100) / 100;
      const reqPos: 'top' | 'bottom' | 'upper_center' =
        it?.position === 'top' || it?.position === 'upper_center' ? it.position : 'bottom';
      const safePos = resolveFaceSafeTextPosition(reqPos, effectiveFaces);
      if (safePos.shifted) faceShiftedCount += 1;
      return {
        id: typeof it?.id === 'string' && it.id.trim() ? it.id.slice(0, 32) : `cap_${crypto.randomBytes(3).toString('hex')}`,
        startSec: start,
        endSec: end,
        text: String(it?.text || '').trim().slice(0, 220),
        emphasisWords: Array.isArray(it?.emphasisWords)
          ? it.emphasisWords.map((w) => String(w || '').trim().slice(0, 32)).filter(Boolean).slice(0, 6)
          : [],
        position: safePos.position,
        marginYPercent: safePos.marginYPercent,
        is3DAccent: Boolean(it?.is3DAccent),
        words: Array.isArray(it?.words) && it.words.length > 0 ? it.words : null,
        speakerKey: typeof it?.speakerKey === 'string' ? it.speakerKey.slice(0, 24) : undefined,
      };
    })
    .filter((c) => c.text.length > 0);

  if (faceShiftedCount > 0) {
    corrections.push(`Shifted ${faceShiftedCount} caption segment(s) away from detected face boxes.`);
  }

  const typography: AutoEditTypographyOverlay[] = (Array.isArray(candidate.typography) ? candidate.typography : [])
    .slice(0, 20)
    .map((ov) => {
      const start = Math.round(clamp(ov?.startSec, 0, totalOutDur - 0.1, 0) * 100) / 100;
      const end = Math.round(clamp(ov?.endSec, start + 0.5, totalOutDur, Math.min(totalOutDur, start + 3)) * 100) / 100;
      const reqPos = ov?.position === 'top' || ov?.position === 'center' ? ov.position : 'bottom';
      const safePos = resolveFaceSafeTextPosition(reqPos === 'center' ? 'upper_center' : reqPos, effectiveFaces);
      return {
        id: typeof ov?.id === 'string' && ov.id.trim() ? ov.id.slice(0, 32) : `typ_${crypto.randomBytes(3).toString('hex')}`,
        text: String(ov?.text || '').trim().slice(0, 80),
        subtext: typeof ov?.subtext === 'string' ? ov.subtext.trim().slice(0, 100) : undefined,
        style: VALID_OVERLAY_STYLES.has(ov?.style as AutoEditTypographyOverlay['style'])
          ? (ov!.style as AutoEditTypographyOverlay['style'])
          : 'kinetic_callout',
        startSec: start,
        endSec: end,
        position: (safePos.position === 'upper_center' ? 'center' : safePos.position) as AutoEditTypographyOverlay['position'],
        xPercent: Math.round(clamp(ov?.xPercent, 10, 90, 50)),
        yPercent: safePos.position === 'top' ? 14 : safePos.position === 'upper_center' ? 30 : 80,
        accentColor: safeHex(ov?.accentColor, '#67DFFF'),
        animation: (
          ov?.animation === 'slide' || ov?.animation === 'fade' || ov?.animation === 'zoom' ? ov.animation : 'pop'
        ) as AutoEditTypographyOverlay['animation'],
        reason: typeof ov?.reason === 'string' ? ov.reason.slice(0, 120) : undefined,
      };
    })
    .filter((o) => o.text.length > 0);

  const sfxCues: AutoEditSfxCue[] = (Array.isArray(candidate.audio?.sfxCues) ? candidate.audio!.sfxCues : [])
    .slice(0, 24)
    .map((s) => ({
      id: typeof s?.id === 'string' ? s.id.slice(0, 32) : `sfx_${crypto.randomBytes(3).toString('hex')}`,
      sfx: VALID_SFX.has(s?.sfx as AutoEditSfxCue['sfx']) ? (s!.sfx as AutoEditSfxCue['sfx']) : 'whoosh',
      timeSec: Math.round(clamp(s?.timeSec, 0, totalOutDur, 0) * 100) / 100,
      volume: Math.round(clamp(s?.volume, 0.05, 1.0, 0.35) * 100) / 100,
      reason: typeof s?.reason === 'string' ? s.reason.slice(0, 80) : undefined,
    }));

  const colorProfile: AutoEditorColorProfile = VALID_COLORS.has(candidate.colorProfile as AutoEditorColorProfile)
    ? (candidate.colorProfile as AutoEditorColorProfile)
    : 'original';

  const plan: AutoEditPlan = {
    schemaVersion: '2.0',
    sourceMedia: sourceMediaFallback,
    outputFormat: { aspectRatio, targetPlatform, resolution, fps, codec },
    composition: {
      cropMode:
        candidate.composition?.cropMode === 'center_fill' || candidate.composition?.cropMode === 'blur_pad_fit'
          ? candidate.composition.cropMode
          : effectiveFaces.length > 0
            ? 'smart_face_center'
            : 'center_fill',
      focusX: Math.round(clamp(candidate.composition?.focusX, 0.1, 0.9, 0.5) * 1000) / 1000,
      focusY: Math.round(clamp(candidate.composition?.focusY, 0.1, 0.9, 0.45) * 1000) / 1000,
      avoidFaceBoxes: effectiveFaces.slice(0, 8),
      foregroundCompositing: Boolean(candidate.composition?.foregroundCompositing),
      compositingNote: String(candidate.composition?.compositingNote || '').slice(0, 180),
    },
    sceneBoundaries: Array.isArray(candidate.sceneBoundaries)
      ? candidate.sceneBoundaries.filter((n) => Number.isFinite(n) && n >= 0 && n <= srcDur).slice(0, 60)
      : [],
    cuts: normalizedCuts,
    captions: {
      enabled: candidate.captions?.enabled ?? captionItems.length > 0,
      fontFamily: typeof candidate.captions?.fontFamily === 'string' ? candidate.captions.fontFamily.slice(0, 64) : 'Noto Sans Bengali',
      fontSize: Math.round(clamp(candidate.captions?.fontSize, 22, 72, 42)),
      primaryColor: safeHex(candidate.captions?.primaryColor, '#FFFFFF'),
      highlightColor: safeHex(candidate.captions?.highlightColor, '#67DFFF'),
      outlineColor: safeHex(candidate.captions?.outlineColor, '#090D16'),
      useWordKaraoke: Boolean(candidate.captions?.useWordKaraoke && captionItems.some((c) => Boolean(c.words?.length))),
      items: captionItems,
    },
    typography,
    subjectMasks: Array.isArray(candidate.subjectMasks) ? candidate.subjectMasks.slice(0, 16) : [],
    colorProfile,
    audio: {
      denoise: sourceMediaFallback.hasAudio ? Boolean(candidate.audio?.denoise ?? true) : false,
      normalizeLoudness: sourceMediaFallback.hasAudio ? Boolean(candidate.audio?.normalizeLoudness ?? true) : false,
      targetLufs: Math.round(clamp(candidate.audio?.targetLufs, -24, -10, -16)),
      bgmAssetId: typeof candidate.audio?.bgmAssetId === 'string' ? candidate.audio.bgmAssetId : null,
      bgmMood: typeof candidate.audio?.bgmMood === 'string' ? candidate.audio.bgmMood.slice(0, 48) : 'modern_clean',
      bgmVolume: Math.round(clamp(candidate.audio?.bgmVolume, 0.03, 0.7, 0.16) * 100) / 100,
      duckBgmUnderSpeech: Boolean(candidate.audio?.duckBgmUnderSpeech ?? true),
      sfxCues,
    },
    ending: {
      style:
        candidate.ending?.style === 'freeze_cta' || candidate.ending?.style === 'clean_cut'
          ? candidate.ending.style
          : 'fade_out',
      ctaText: String(candidate.ending?.ctaText || '').trim().slice(0, 64),
      durationSec: Math.round(clamp(candidate.ending?.durationSec, 0.3, 3.0, 0.8) * 100) / 100,
    },
    timelineTracks: {
      videoClips: normalizedCuts.length,
      captionCount: captionItems.length,
      overlayCount: typography.length,
      sfxCount: sfxCues.length,
      estimatedOutputDurationSec: totalOutDur,
      totalRemovedSec: Math.max(0, Math.round((srcDur - totalOutDur) * 100) / 100),
    },
    renderSettings: {
      quality:
        candidate.renderSettings?.quality === 'draft' || candidate.renderSettings?.quality === 'high'
          ? candidate.renderSettings.quality
          : 'standard',
      burnCaptions: candidate.renderSettings?.burnCaptions ?? true,
      watermark: Boolean(candidate.renderSettings?.watermark),
    },
    ...(candidate.vfx && typeof candidate.vfx === 'object'
      ? {
          vfx: {
            ...candidate.vfx,
            enabled: Boolean(candidate.vfx.enabled),
            typographyLayers: Array.isArray(candidate.vfx.typographyLayers)
              ? candidate.vfx.typographyLayers.slice(0, 8).map((l) => ({
                  ...l,
                  text: String(l?.text || '').slice(0, 120),
                  subtext: typeof l?.subtext === 'string' ? l.subtext.slice(0, 140) : undefined,
                  startSec: clamp(l?.startSec, 0, totalOutDur, 0),
                  durationSec: clamp(l?.durationSec, 0.5, totalOutDur, 3.0),
                  scale: clamp(l?.scale, 0.4, 2.2, 1.0),
                  posX: clamp(l?.posX, 0.08, 0.92, 0.5),
                  posY: clamp(l?.posY, 0.08, 0.92, 0.24),
                  opacity: clamp(l?.opacity, 0, 1, 1),
                }))
              : [],
            sfxEvents: Array.isArray(candidate.vfx.sfxEvents)
              ? candidate.vfx.sfxEvents.slice(0, 24).map((e) => ({
                  ...e,
                  timeSec: clamp(e?.timeSec, 0, totalOutDur, 0),
                  volume: clamp(e?.volume, 0.05, 0.9, 0.32),
                }))
              : [],
          },
        }
      : {}),
    warnings: corrections,
  };

  return { plan, correctionsApplied: corrections };
}
