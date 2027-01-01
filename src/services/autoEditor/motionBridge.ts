import crypto from 'node:crypto';
import type { AutoEditPlan, AutoEditorAnalysis } from '../../types/autoEditor.ts';
import { computeOutputDimensions } from './ffmpegFilterBuilder.ts';

export function convertAutoEditPlanToMotionProject(params: {
  projectTitle: string;
  plan: AutoEditPlan;
  analysis: AutoEditorAnalysis | null;
  sourceVideoStreamUrl: string | null;
}): Record<string, unknown> {
  const { plan, projectTitle, sourceVideoStreamUrl } = params;
  const { width, height } = computeOutputDimensions(
    plan.outputFormat.aspectRatio,
    plan.outputFormat.resolution
  );
  const totalDurationSec = Math.max(
    1,
    Math.round(plan.timelineTracks.estimatedOutputDurationSec * 100) / 100
  );

  const layers: Array<Record<string, unknown>> = [];

  if (sourceVideoStreamUrl) {
    layers.push({
      id: `layer_src_${crypto.randomBytes(3).toString('hex')}`,
      type: 'video',
      name: `${projectTitle} (Source)`,
      src: sourceVideoStreamUrl,
      startTime: 0,
      duration: totalDurationSec,
      x: 0,
      y: 0,
      width,
      height,
      opacity: 1,
      rotation: 0,
      zIndex: 0,
      muted: !plan.sourceMedia.hasAudio,
      metadata: {
        fromAutoEditor: true,
        cuts: plan.cuts,
        colorProfile: plan.colorProfile,
      },
    });
  }

  for (const ov of plan.typography) {
    layers.push({
      id: `layer_ov_${crypto.randomBytes(3).toString('hex')}`,
      type: 'text',
      name: ov.style === 'title_3d' ? `3D Title: ${ov.text}` : ov.text,
      text: ov.subtext ? `${ov.text}\n${ov.subtext}` : ov.text,
      startTime: ov.startSec,
      duration: Math.max(0.4, ov.endSec - ov.startSec),
      x: Math.round((ov.xPercent / 100) * width),
      y: Math.round((ov.yPercent / 100) * height),
      fontSize: ov.style === 'title_3d' ? Math.round(height * 0.052) : Math.round(height * 0.036),
      fontFamily: plan.captions.fontFamily || 'Noto Sans Bengali',
      color: ov.style === 'title_3d' ? ov.accentColor : '#FFFFFF',
      accentColor: ov.accentColor,
      opacity: 1,
      zIndex: 20,
      animation: ov.animation,
    });
  }

  for (const cap of plan.captions.items.slice(0, 60)) {
    layers.push({
      id: `layer_cap_${crypto.randomBytes(3).toString('hex')}`,
      type: 'caption',
      name: cap.text.slice(0, 32),
      text: cap.text,
      startTime: cap.startSec,
      duration: Math.max(0.25, cap.endSec - cap.startSec),
      x: Math.round(width * 0.5),
      y: Math.round((cap.marginYPercent / 100) * height),
      fontSize: Math.max(24, Math.round((plan.captions.fontSize || 42) * (height / 1280))),
      fontFamily: plan.captions.fontFamily || 'Noto Sans Bengali',
      color: plan.captions.primaryColor || '#FFFFFF',
      highlightColor: plan.captions.highlightColor || '#67DFFF',
      emphasisWords: cap.emphasisWords,
      opacity: 1,
      zIndex: 15,
    });
  }

  return {
    id: `motion_ae_${crypto.randomBytes(5).toString('hex')}`,
    name: `${projectTitle} (Auto Edit)`,
    aspectRatio: plan.outputFormat.aspectRatio,
    width,
    height,
    fps: plan.outputFormat.fps || 30,
    duration: totalDurationSec,
    backgroundColor: '#070B14',
    colorProfile: plan.colorProfile,
    layers,
    audio: {
      denoise: plan.audio.denoise,
      normalizeLoudness: plan.audio.normalizeLoudness,
      bgmMood: plan.audio.bgmMood,
      bgmVolume: plan.audio.bgmVolume,
      duckBgmUnderSpeech: plan.audio.duckBgmUnderSpeech,
    },
    sourceAnalysisSummary: params.analysis
      ? {
          detectedLanguage: params.analysis.transcript.detectedLanguage,
          peopleCount: params.analysis.visual.visiblePeopleCount,
          silenceCount: params.analysis.silenceRanges.length,
          sceneCutCount: params.analysis.sceneCuts.length,
        }
      : null,
    createdFrom: 'faiza-auto-editor-2.0',
    createdAt: new Date().toISOString(),
  };
}
