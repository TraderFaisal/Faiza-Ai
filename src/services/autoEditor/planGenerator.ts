import crypto from 'node:crypto';
import type {
  AutoEditCaptionItem,
  AutoEditCutSegment,
  AutoEditPlan,
  AutoEditTypographyOverlay,
  AutoEditorAnalysis,
  AutoEditorAspectRatio,
  AutoEditorColorProfile,
  AutoEditorPlatform,
  AutoEditorSilenceRange,
} from '../../types/autoEditor.ts';
import { executeProviderCompletion } from '../multiAgent/providerHub.ts';
import { validateAndSanitizeAutoEditPlan } from './planValidator.ts';

export function mapSourceRangeToOutputTimeline(
  cuts: AutoEditCutSegment[],
  sourceStart: number,
  sourceEnd: number
): { startSec: number; endSec: number } | null {
  let outStart: number | null = null;
  let outEnd: number | null = null;

  for (const cut of cuts) {
    const ovStart = Math.max(sourceStart, cut.sourceStartSec);
    const ovEnd = Math.min(sourceEnd, cut.sourceEndSec);
    if (ovEnd <= ovStart) continue;
    const mappedStart = cut.timelineStartSec + (ovStart - cut.sourceStartSec) / cut.speed;
    const mappedEnd = cut.timelineStartSec + (ovEnd - cut.sourceStartSec) / cut.speed;
    if (outStart === null || mappedStart < outStart) outStart = mappedStart;
    if (outEnd === null || mappedEnd > outEnd) outEnd = mappedEnd;
  }

  if (outStart === null || outEnd === null || outEnd - outStart < 0.2) return null;
  return {
    startSec: Math.round(outStart * 100) / 100,
    endSec: Math.round(outEnd * 100) / 100,
  };
}

export function buildKeptSegmentsFromSilences(
  durationSec: number,
  silenceRanges: AutoEditorSilenceRange[],
  hasAudio: boolean
): AutoEditCutSegment[] {
  const cutsToRemove = silenceRanges
    .filter((s) => (s.userOverride ? s.userOverride === 'cut' : s.suggestedAction === 'cut'))
    .sort((a, b) => a.startSec - b.startSec);

  const kept: AutoEditCutSegment[] = [];
  let cursor = 0;
  let timelineCursor = 0;

  for (const sil of cutsToRemove) {
    if (sil.startSec > cursor + 0.35) {
      const s = Math.round(cursor * 100) / 100;
      const e = Math.round(sil.startSec * 100) / 100;
      const dur = Math.round((e - s) * 100) / 100;
      kept.push({
        id: `cut_${crypto.randomBytes(3).toString('hex')}`,
        sourceStartSec: s,
        sourceEndSec: e,
        timelineStartSec: Math.round(timelineCursor * 100) / 100,
        durationSec: dur,
        speed: 1,
        transitionOut: 'none',
        transitionDurationSec: 0,
        zoom: { enabled: false, startScale: 1, endScale: 1, focusX: 0.5, focusY: 0.45 },
        keepAudio: hasAudio,
        reason: 'Spoken / active segment',
      });
      timelineCursor += dur;
    }
    cursor = Math.max(cursor, sil.endSec);
  }

  if (durationSec > cursor + 0.35) {
    const s = Math.round(cursor * 100) / 100;
    const e = Math.round(durationSec * 100) / 100;
    const dur = Math.round((e - s) * 100) / 100;
    kept.push({
      id: `cut_${crypto.randomBytes(3).toString('hex')}`,
      sourceStartSec: s,
      sourceEndSec: e,
      timelineStartSec: Math.round(timelineCursor * 100) / 100,
      durationSec: dur,
      speed: 1,
      transitionOut: 'none',
      transitionDurationSec: 0,
      zoom: { enabled: false, startScale: 1, endScale: 1, focusX: 0.5, focusY: 0.45 },
      keepAudio: hasAudio,
      reason: 'Active segment',
    });
  }

  if (kept.length === 0) {
    kept.push({
      id: `cut_${crypto.randomBytes(3).toString('hex')}`,
      sourceStartSec: 0,
      sourceEndSec: Math.round(durationSec * 100) / 100,
      timelineStartSec: 0,
      durationSec: Math.round(durationSec * 100) / 100,
      speed: 1,
      transitionOut: 'none',
      transitionDurationSec: 0,
      zoom: { enabled: false, startScale: 1, endScale: 1, focusX: 0.5, focusY: 0.45 },
      keepAudio: hasAudio,
      reason: 'Full source video',
    });
  }

  return kept;
}

function mapStylePresetToColor(stylePreset: string): AutoEditorColorProfile {
  switch (stylePreset) {
    case 'cinematic':
      return 'cinema_teal';
    case 'tech_cyber':
      return 'emerald_cyber';
    case 'warm_story':
      return 'warm_golden';
    case 'noir':
      return 'noir_bw';
    case 'minimal_clean':
      return 'cool_slate';
    case 'viral_reels':
    default:
      return 'vivid_reels';
  }
}

export function buildDeterministicRulePlan(params: {
  analysis: AutoEditorAnalysis;
  targetPlatform: AutoEditorPlatform;
  aspectRatio: AutoEditorAspectRatio;
  stylePreset: string;
}): AutoEditPlan {
  const { analysis, targetPlatform, aspectRatio, stylePreset } = params;
  const p = analysis.probe;
  const cuts = buildKeptSegmentsFromSilences(p.durationSec, analysis.silenceRanges, p.hasAudio);

  // Enable subtle zoom alternates for pacing when there are multiple kept segments
  const mainFocusX = analysis.visual.mainSpeakerBox
    ? analysis.visual.mainSpeakerBox.x + analysis.visual.mainSpeakerBox.w / 2
    : 0.5;
  const mainFocusY = analysis.visual.mainSpeakerBox
    ? analysis.visual.mainSpeakerBox.y + analysis.visual.mainSpeakerBox.h / 2
    : 0.42;

  cuts.forEach((c, idx) => {
    if (idx > 0 && idx % 2 === 1 && c.durationSec >= 2.2) {
      c.zoom = {
        enabled: true,
        startScale: 1.0,
        endScale: 1.08,
        focusX: mainFocusX,
        focusY: mainFocusY,
        reason: 'Dynamic pacing zoom on kept segment',
      };
    }
    if (idx < cuts.length - 1 && c.durationSec > 1.2 && cuts[idx + 1].durationSec > 1.2) {
      c.transitionOut = 'fade';
      c.transitionDurationSec = 0.16;
    }
  });

  const captionItems: AutoEditCaptionItem[] = [];
  for (const seg of analysis.transcript.segments) {
    const mapped = mapSourceRangeToOutputTimeline(cuts, seg.startSec, seg.endSec);
    if (!mapped) continue;
    const words = seg.text.trim().split(/\s+/);
    const emph = words.filter((w) => w.length >= 5).slice(0, 2);
    captionItems.push({
      id: `cap_${crypto.randomBytes(3).toString('hex')}`,
      startSec: mapped.startSec,
      endSec: mapped.endSec,
      text: seg.text,
      emphasisWords: emph,
      position: 'bottom',
      marginYPercent: 84,
      is3DAccent: Boolean(seg.isImportant),
      words: seg.words,
      speakerKey: seg.speakerKey,
    });
  }

  const typography: AutoEditTypographyOverlay[] = [];
  const hook = analysis.transcript.importantSentences[0];
  if (hook) {
    const mappedHook = mapSourceRangeToOutputTimeline(cuts, hook.startSec, hook.startSec + 2.5);
    if (mappedHook) {
      typography.push({
        id: `typ_${crypto.randomBytes(3).toString('hex')}`,
        text: hook.text.slice(0, 52),
        style: 'title_3d',
        startSec: mappedHook.startSec,
        endSec: Math.min(mappedHook.startSec + 2.6, mappedHook.endSec + 1.2),
        position: 'top',
        xPercent: 50,
        yPercent: 14,
        accentColor: '#67DFFF',
        animation: 'pop',
        reason: hook.reason,
      });
    }
  }

  const resolution: AutoEditPlan['outputFormat']['resolution'] =
    Math.min(p.displayWidth || 720, p.displayHeight || 720) >= 1080 ? '1080p' : '720p';

  const { plan } = validateAndSanitizeAutoEditPlan(
    {
      schemaVersion: '2.0',
      outputFormat: {
        aspectRatio,
        targetPlatform,
        resolution,
        fps: p.fps >= 50 ? 60 : 30,
        codec: 'h264',
      },
      composition: {
        cropMode: analysis.visual.faceBoxes.length > 0 ? 'smart_face_center' : 'center_fill',
        focusX: mainFocusX,
        focusY: mainFocusY,
        avoidFaceBoxes: analysis.visual.faceBoxes,
        foregroundCompositing: analysis.visual.compositingRecommended,
        compositingNote: analysis.visual.foregroundBackgroundNote || '',
      },
      sceneBoundaries: analysis.sceneCuts.map((s) => s.timeSec),
      cuts,
      captions: {
        enabled: captionItems.length > 0,
        fontFamily: 'Noto Sans Bengali',
        fontSize: 42,
        primaryColor: '#FFFFFF',
        highlightColor: '#67DFFF',
        outlineColor: '#090D16',
        useWordKaraoke: analysis.transcript.hasWordTimestamps,
        items: captionItems,
      },
      typography,
      colorProfile: mapStylePresetToColor(stylePreset),
      audio: {
        denoise: analysis.audioMetrics.backgroundNoiseLevel !== 'low' && p.hasAudio,
        normalizeLoudness: p.hasAudio,
        targetLufs: -16,
        bgmAssetId: null,
        bgmMood: stylePreset === 'cinematic' ? 'cinematic_ambient' : 'upbeat_clean',
        bgmVolume: 0.16,
        duckBgmUnderSpeech: true,
        sfxCues: [],
      },
      ending: {
        style: 'fade_out',
        ctaText: '',
        durationSec: 0.6,
      },
      renderSettings: {
        quality: 'standard',
        burnCaptions: captionItems.length > 0 || typography.length > 0,
        watermark: false,
      },
    },
    {
      assetId: analysis.assetId,
      durationSec: p.durationSec,
      width: p.displayWidth || p.width,
      height: p.displayHeight || p.height,
      fps: p.fps || 30,
      hasAudio: p.hasAudio,
      orientation: p.orientation,
    },
    analysis.visual.faceBoxes
  );

  return plan;
}

export async function generateAiDirectorPlan(params: {
  userId: number;
  analysis: AutoEditorAnalysis;
  targetPlatform: AutoEditorPlatform;
  aspectRatio: AutoEditorAspectRatio;
  stylePreset: string;
  userPrompt?: string;
}): Promise<{
  plan: AutoEditPlan;
  generatedBy: 'ai' | 'rule_fallback';
  providerUsed: string | null;
  summary: string;
  correctionsApplied: string[];
}> {
  const { analysis } = params;
  const baseline = buildDeterministicRulePlan({
    analysis,
    targetPlatform: params.targetPlatform,
    aspectRatio: params.aspectRatio,
    stylePreset: params.stylePreset,
  });

  try {
    const brief = {
      durationSec: analysis.probe.durationSec,
      orientation: analysis.probe.orientation,
      hasAudio: analysis.probe.hasAudio,
      silenceCount: analysis.silenceRanges.length,
      keptCutsCount: baseline.cuts.length,
      sceneCutsSec: analysis.sceneCuts.slice(0, 12).map((s) => s.timeSec),
      audioQuality: analysis.audioMetrics.qualityRating,
      language: analysis.transcript.detectedLanguage,
      importantSentences: analysis.transcript.importantSentences,
      visualStatus: analysis.visual.status,
      peopleCount: analysis.visual.visiblePeopleCount,
      safeTextZones: analysis.visual.safeTextZones,
      cameraMovement: analysis.visual.cameraMovement,
      importantMoments: analysis.visual.importantMoments,
      targetPlatform: params.targetPlatform,
      aspectRatio: params.aspectRatio,
      stylePreset: params.stylePreset,
      userGoal: params.userPrompt || 'Create an engaging, clean social edit with tight pacing.',
    };

    const completion = await executeProviderCompletion({
      userId: params.userId,
      agentId: 'faiza-auto-editor-director',
      taskId: `ae_dir_${Date.now()}`,
      systemInstruction: `You are FAIZA Auto Editor 2.0 AI Director. Output STRICT JSON ONLY (no markdown, no FFmpeg commands).
Choose editing decisions strictly grounded in the provided video analysis:
{
  "summary": "1-2 sentence editing direction",
  "colorProfile": "original"|"cinema_teal"|"emerald_cyber"|"warm_golden"|"noir_bw"|"vivid_reels"|"pastel_soft"|"cool_slate",
  "cropMode": "smart_face_center"|"center_fill"|"blur_pad_fit",
  "bgmMood": "short mood label",
  "endingStyle": "fade_out"|"freeze_cta"|"clean_cut",
  "endingCtaText": "short CTA <= 40 chars",
  "captionHighlightColor": "#HEX",
  "enableZoomOnAlternatingCuts": boolean,
  "typography": [{ "text": "short hook/callout <= 48 chars", "style": "title_3d"|"kinetic_callout"|"lower_third"|"hook_badge"|"outro_cta", "startSec": number, "endSec": number, "position": "top"|"center"|"bottom", "accentColor": "#HEX", "reason": "short reason" }]
}`,
      userPrompt: JSON.stringify(brief),
      jsonMode: true,
      timeoutMs: 28_000,
    });

    const raw = completion.text.trim();
    const s = raw.indexOf('{');
    const e = raw.lastIndexOf('}');
    if (s === -1 || e <= s) throw new Error('Non-JSON AI Director reply.');

    const parsed = JSON.parse(raw.slice(s, e + 1)) as Record<string, unknown>;
    const aiTypography: AutoEditTypographyOverlay[] = Array.isArray(parsed.typography)
      ? parsed.typography.slice(0, 8).map((t) => {
          const to = (t || {}) as Record<string, unknown>;
          return {
            id: `typ_${crypto.randomBytes(3).toString('hex')}`,
            text: String(to.text || '').slice(0, 72),
            style: String(to.style || 'kinetic_callout') as AutoEditTypographyOverlay['style'],
            startSec: Number(to.startSec) || 0.2,
            endSec: Number(to.endSec) || 3.0,
            position: to.position === 'top' || to.position === 'center' ? to.position : 'bottom',
            xPercent: 50,
            yPercent: to.position === 'top' ? 14 : to.position === 'center' ? 30 : 80,
            accentColor: typeof to.accentColor === 'string' ? to.accentColor : '#67DFFF',
            animation: 'pop',
            reason: typeof to.reason === 'string' ? to.reason.slice(0, 100) : 'AI Director callout',
          };
        })
      : baseline.typography;

    const mergedCuts = baseline.cuts.map((c, idx) => ({
      ...c,
      zoom:
        parsed.enableZoomOnAlternatingCuts === false
          ? { ...c.zoom, enabled: false }
          : idx % 2 === 1 && c.durationSec >= 2.2
            ? { ...c.zoom, enabled: true, startScale: 1.0, endScale: 1.09 }
            : c.zoom,
    }));

    const validated = validateAndSanitizeAutoEditPlan(
      {
        ...baseline,
        colorProfile: (parsed.colorProfile as AutoEditorColorProfile) || baseline.colorProfile,
        composition: {
          ...baseline.composition,
          cropMode:
            parsed.cropMode === 'blur_pad_fit' || parsed.cropMode === 'center_fill' || parsed.cropMode === 'smart_face_center'
              ? parsed.cropMode
              : baseline.composition.cropMode,
        },
        cuts: mergedCuts,
        captions: {
          ...baseline.captions,
          highlightColor:
            typeof parsed.captionHighlightColor === 'string'
              ? parsed.captionHighlightColor
              : baseline.captions.highlightColor,
        },
        typography: aiTypography.length > 0 ? aiTypography : baseline.typography,
        audio: {
          ...baseline.audio,
          bgmMood: typeof parsed.bgmMood === 'string' ? parsed.bgmMood : baseline.audio.bgmMood,
        },
        ending: {
          ...baseline.ending,
          style:
            parsed.endingStyle === 'freeze_cta' || parsed.endingStyle === 'clean_cut'
              ? parsed.endingStyle
              : 'fade_out',
          ctaText: typeof parsed.endingCtaText === 'string' ? parsed.endingCtaText : baseline.ending.ctaText,
        },
      },
      baseline.sourceMedia,
      analysis.visual.faceBoxes
    );

    const summary =
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim().slice(0, 260)
        : `AI Director generated ${validated.plan.cuts.length} cut(s), ${validated.plan.captions.items.length} caption(s), and ${validated.plan.typography.length} overlay(s) in ${validated.plan.colorProfile} tone.`;

    return {
      plan: validated.plan,
      generatedBy: 'ai',
      providerUsed: completion.provider || 'ai_orchestrator',
      summary,
      correctionsApplied: validated.correctionsApplied,
    };
  } catch (err) {
    return {
      plan: baseline,
      generatedBy: 'rule_fallback',
      providerUsed: null,
      summary: `Rule-based Director applied ${baseline.cuts.length} silence-aware cut(s), ${baseline.captions.items.length} caption(s), and ${baseline.colorProfile} color grading (AI provider unavailable: ${err instanceof Error ? err.message.slice(0, 80) : 'fallback'}).`,
      correctionsApplied: baseline.warnings,
    };
  }
}
