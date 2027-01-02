import type { AutoEditPlan, AutoEditorAspectRatio, AutoEditorColorProfile } from '../../types/autoEditor.ts';
import { buildFfmpegTransitionOverlayFilters, resolveFfmpegXfadeForTransition } from '../vfxEngine/transitionEngine.ts';
import type { PreparedVfxArtifacts } from './vfxRenderBridge.ts';

function ensureEven(n: number): number {
  const rounded = Math.max(16, Math.round(n));
  return rounded % 2 === 0 ? rounded : rounded + 1;
}

export function computeOutputDimensions(
  aspectRatio: AutoEditorAspectRatio,
  resolution: AutoEditPlan['outputFormat']['resolution']
): { width: number; height: number } {
  const shortSideMap: Record<AutoEditPlan['outputFormat']['resolution'], number> = {
    '480p': 480,
    '720p': 720,
    '1080p': 1080,
    '1440p': 1440,
    '4k': 2160,
  };
  const s = shortSideMap[resolution] || 720;
  if (aspectRatio === '9:16') return { width: ensureEven(s), height: ensureEven((s * 16) / 9) };
  if (aspectRatio === '16:9') return { width: ensureEven((s * 16) / 9), height: ensureEven(s) };
  if (aspectRatio === '4:5') return { width: ensureEven(s), height: ensureEven((s * 5) / 4) };
  return { width: ensureEven(s), height: ensureEven(s) };
}

export function getColorGradeFilter(profile: AutoEditorColorProfile): string | null {
  switch (profile) {
    case 'cinema_teal':
      return 'eq=contrast=1.08:saturation=1.10:brightness=-0.02,colorbalance=rs=-0.04:gs=0.02:bs=0.07:rh=0.05:gh=0.01:bh=-0.04';
    case 'emerald_cyber':
      return 'eq=contrast=1.12:saturation=1.18:brightness=-0.01,colorbalance=rs=-0.06:gs=0.07:bs=0.03:rh=-0.02:gh=0.05:bh=0.04';
    case 'warm_golden':
      return 'eq=contrast=1.06:saturation=1.12:brightness=0.02,colorbalance=rs=0.06:gs=0.03:bs=-0.06:rh=0.07:gh=0.03:bh=-0.05';
    case 'noir_bw':
      return 'hue=s=0,eq=contrast=1.22:brightness=-0.02';
    case 'vivid_reels':
      return 'eq=contrast=1.10:saturation=1.24:brightness=0.01';
    case 'pastel_soft':
      return 'eq=contrast=0.95:saturation=0.92:brightness=0.04';
    case 'cool_slate':
      return 'eq=contrast=1.05:saturation=0.95,colorbalance=rs=-0.04:gs=0.01:bs=0.06';
    case 'original':
    default:
      return null;
  }
}

export function escapeFfmpegFilterPath(filePath: string): string {
  return filePath
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/\[/g, '\\[')
    .replace(/\]/g, '\\]')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export interface BuiltFfmpegRenderCommand {
  args: string[];
  filterScript: string;
  expectedWidth: number;
  expectedHeight: number;
  expectedDurationSec: number;
  hasOutputAudio: boolean;
}

export function buildFfmpegRenderCommand(params: {
  sourcePath: string;
  outputPath: string;
  filterScriptPath: string;
  assFilePath: string | null;
  bgmPath: string | null;
  plan: AutoEditPlan;
  ffmpegMajorVersion?: number;
  vfxArtifacts?: PreparedVfxArtifacts | null;
}): BuiltFfmpegRenderCommand {
  const { sourcePath, outputPath, filterScriptPath, assFilePath, bgmPath, plan } = params;
  const vfxArtifacts = params.vfxArtifacts || null;
  const majorVer = params.ffmpegMajorVersion ?? 4;

  const { width: outW, height: outH } = computeOutputDimensions(
    plan.outputFormat.aspectRatio,
    plan.outputFormat.resolution
  );
  const fps = Math.max(24, Math.min(60, Math.round(plan.outputFormat.fps || 30)));
  const srcHasAudio = Boolean(plan.sourceMedia.hasAudio);
  const hasBgm = Boolean(bgmPath);
  const cuts = plan.cuts.length > 0 ? plan.cuts : [];
  if (cuts.length === 0) {
    throw new Error('AutoEditPlan contains zero video segments.');
  }

  const validXfadeTransitions = new Set([
    'fade',
    'wipeleft',
    'wiperight',
    'slideleft',
    'slideright',
    'circleopen',
    'smoothleft',
  ]);
  const useXfade =
    cuts.length > 1 &&
    cuts.slice(0, -1).some(
      (c, idx) =>
        validXfadeTransitions.has(c.transitionOut) &&
        c.transitionDurationSec >= 0.08 &&
        c.durationSec > 0.6 &&
        cuts[idx + 1].durationSec > 0.6
    );

  const filterLines: string[] = [];
  const vLabels: string[] = [];
  const aLabels: string[] = [];

  const focusX = Math.max(0.05, Math.min(0.95, plan.composition.focusX ?? 0.5));
  const focusY = Math.max(0.05, Math.min(0.95, plan.composition.focusY ?? 0.42));

  cuts.forEach((cut, idx) => {
    const segStart = Math.max(0, cut.sourceStartSec);
    const segEnd = Math.max(segStart + 0.15, cut.sourceEndSec);
    const speed = Math.max(0.5, Math.min(2.0, cut.speed || 1));
    const speedVideo = speed !== 1 ? `,setpts=(PTS-STARTPTS)/${speed.toFixed(4)}` : ',setpts=PTS-STARTPTS';
    const segLabelRaw = `vraw${idx}`;
    const segLabelOut = `vseg${idx}`;

    filterLines.push(
      `[0:v]trim=start=${segStart.toFixed(3)}:end=${segEnd.toFixed(3)}${speedVideo},fps=${fps}[${segLabelRaw}]`
    );

    const chainParts: string[] = [];
    if (plan.composition.cropMode === 'blur_pad_fit') {
      const bgL = `vbg${idx}`;
      const fgL = `vfg${idx}`;
      filterLines.push(`[${segLabelRaw}]split=2[${bgL}in][${fgL}in]`);
      filterLines.push(
        `[${bgL}in]scale=${outW}:${outH}:force_original_aspect_ratio=increase,crop=${outW}:${outH},boxblur=luma_radius=18:luma_power=2[${bgL}]`
      );
      filterLines.push(`[${fgL}in]scale=${outW}:${outH}:force_original_aspect_ratio=decrease[${fgL}]`);
      filterLines.push(`[${bgL}][${fgL}]overlay=(W-w)/2:(H-h)/2,setsar=1,format=yuv420p[${segLabelOut}]`);
    } else {
      chainParts.push(`scale=${outW}:${outH}:force_original_aspect_ratio=increase`);
      const cropX = `min(max(0\\,iw*${focusX.toFixed(3)}-${outW}/2)\\,iw-${outW})`;
      const cropY = `min(max(0\\,ih*${focusY.toFixed(3)}-${outH}/2)\\,ih-${outH})`;
      chainParts.push(`crop=${outW}:${outH}:x='${cropX}':y='${cropY}'`);

      if (cut.zoom?.enabled && cut.zoom.endScale > 1.01 && cut.durationSec >= 0.8) {
        const startS = Math.max(1, Math.min(1.25, cut.zoom.startScale || 1));
        const endS = Math.max(startS, Math.min(1.32, cut.zoom.endScale || 1.08));
        const totalFrames = Math.max(2, Math.round(cut.durationSec * fps));
        const fx = Math.max(0.15, Math.min(0.85, cut.zoom.focusX ?? focusX));
        const fy = Math.max(0.15, Math.min(0.85, cut.zoom.focusY ?? focusY));
        const delta = (endS - startS) / totalFrames;
        chainParts.push(
          `zoompan=z='min(${startS.toFixed(3)}+${delta.toFixed(6)}*on\\,${endS.toFixed(3)})':x='min(max(0\\,iw*${fx.toFixed(3)}-iw/zoom/2)\\,iw-iw/zoom)':y='min(max(0\\,ih*${fy.toFixed(3)}-ih/zoom/2)\\,ih-ih/zoom)':d=1:s=${outW}x${outH}:fps=${fps}`
        );
      }

      chainParts.push('setsar=1', 'format=yuv420p');
      filterLines.push(`[${segLabelRaw}]${chainParts.join(',')}[${segLabelOut}]`);
    }
    vLabels.push(`[${segLabelOut}]`);

    if (srcHasAudio) {
      const aLabel = `aseg${idx}`;
      const atempoChain =
        speed === 1
          ? ''
          : speed < 0.5
            ? ',atempo=0.5'
            : speed > 2
              ? ',atempo=2.0'
              : `,atempo=${speed.toFixed(4)}`;
      if (cut.keepAudio) {
        filterLines.push(
          `[0:a]atrim=start=${segStart.toFixed(3)}:end=${segEnd.toFixed(3)},asetpts=PTS-STARTPTS${atempoChain},aformat=sample_rates=48000:channel_layouts=stereo[${aLabel}]`
        );
      } else {
        filterLines.push(`anullsrc=r=48000:cl=stereo:d=${cut.durationSec.toFixed(3)}[${aLabel}]`);
      }
      aLabels.push(`[${aLabel}]`);
    }
  });

  let videoCurrentLabel: string;
  let audioCurrentLabel: string | null = null;
  let expectedDurationSec = 0;

  if (cuts.length === 1) {
    videoCurrentLabel = vLabels[0].slice(1, -1);
    audioCurrentLabel = srcHasAudio ? aLabels[0].slice(1, -1) : null;
    expectedDurationSec = cuts[0].durationSec;
  } else if (useXfade) {
    let accDur = cuts[0].durationSec;
    let prevV = vLabels[0];
    let prevA = srcHasAudio ? aLabels[0] : null;
    for (let i = 1; i < cuts.length; i += 1) {
      const prevCut = cuts[i - 1];
      const nextCut = cuts[i];
      const requestedTrans = validXfadeTransitions.has(prevCut.transitionOut)
        ? resolveFfmpegXfadeForTransition(plan.vfx?.enabled ? plan.vfx.defaultTransition.id : prevCut.transitionOut)
        : 'fade';
      const maxAllowedD = Math.max(0.08, Math.min(prevCut.durationSec, nextCut.durationSec) * 0.35);
      const transDur =
        validXfadeTransitions.has(prevCut.transitionOut) && prevCut.transitionDurationSec >= 0.08
          ? Math.min(prevCut.transitionDurationSec, maxAllowedD)
          : 0.08;
      const offset = Math.max(0.05, accDur - transDur);
      const outV = i === cuts.length - 1 ? 'vjoined' : `vx${i}`;
      filterLines.push(
        `${prevV}${vLabels[i]}xfade=transition=${requestedTrans}:duration=${transDur.toFixed(3)}:offset=${offset.toFixed(3)}[${outV}]`
      );
      prevV = `[${outV}]`;

      if (srcHasAudio && prevA) {
        const outA = i === cuts.length - 1 ? 'ajoined' : `ax${i}`;
        filterLines.push(`${prevA}${aLabels[i]}acrossfade=d=${transDur.toFixed(3)}:c1=tri:c2=tri[${outA}]`);
        prevA = `[${outA}]`;
      }
      accDur = offset + nextCut.durationSec;
    }
    videoCurrentLabel = 'vjoined';
    audioCurrentLabel = srcHasAudio ? 'ajoined' : null;
    expectedDurationSec = accDur;
  } else {
    const n = cuts.length;
    filterLines.push(`${vLabels.join('')}concat=n=${n}:v=1:a=0[vjoined]`);
    videoCurrentLabel = 'vjoined';
    if (srcHasAudio) {
      filterLines.push(`${aLabels.join('')}concat=n=${n}:v=0:a=1[ajoined]`);
      audioCurrentLabel = 'ajoined';
    }
    expectedDurationSec = cuts.reduce((acc, c) => acc + c.durationSec, 0);
  }

  expectedDurationSec = Math.round(Math.max(0.2, expectedDurationSec) * 100) / 100;

  const preOverlayFilters: string[] = [];
  const colorFilter = vfxArtifacts?.extraColorFilter || getColorGradeFilter(plan.colorProfile);
  if (colorFilter) preOverlayFilters.push(colorFilter);

  if (plan.vfx?.enabled && cuts.length > 1) {
    const boundaryTimes = cuts.slice(0, -1).map((c) => c.timelineStartSec + c.durationSec);
    const transOverlays = buildFfmpegTransitionOverlayFilters(boundaryTimes, plan.vfx.defaultTransition);
    preOverlayFilters.push(...transOverlays);
  }

  let compLabel = videoCurrentLabel;
  if (preOverlayFilters.length > 0) {
    filterLines.push(`[${compLabel}]${preOverlayFilters.join(',')}[vgraded]`);
    compLabel = 'vgraded';
  }

  // Track dynamic FFmpeg input indexes (0=source, optional bgm, optional sfx wav, optional mask png, optional vfx pngs)
  let nextInputIdx = 1;
  const bgmInputIdx = hasBgm && bgmPath ? nextInputIdx++ : -1;
  const sfxInputIdx = vfxArtifacts?.sfxWavPath ? nextInputIdx++ : -1;
  const maskInputIdx = vfxArtifacts?.subjectMaskPngPath ? nextInputIdx++ : -1;
  const overlayInputs = (vfxArtifacts?.overlays || []).map((ov) => ({
    ...ov,
    inputIdx: nextInputIdx++,
  }));

  // True foreground-background compositing:
  // 1) Base graded video -> 2) behind_subject VFX PNGs -> 3) Foreground subject cutout (alphamerge) -> 4) front_overlay PNGs
  const behindOverlays = overlayInputs.filter((o) => o.depthLayer === 'behind_subject');
  const frontOverlays = overlayInputs.filter((o) => o.depthLayer === 'front_overlay');

  if (behindOverlays.length > 0 && maskInputIdx >= 0) {
    filterLines.push(`[${compLabel}]split=2[vcomp_bg][vcomp_fgsrc]`);
    let bgCur = 'vcomp_bg';
    behindOverlays.forEach((ov, i) => {
      const ovLabel = `vbov${i}`;
      const nextBg = `vbgstep${i}`;
      filterLines.push(
        `[${ov.inputIdx}:v]format=rgba,fade=t=in:st=${ov.startSec.toFixed(3)}:d=${ov.fadeInSec.toFixed(2)}:alpha=1,fade=t=out:st=${Math.max(ov.startSec + 0.1, ov.endSec - ov.fadeOutSec).toFixed(3)}:d=${ov.fadeOutSec.toFixed(2)}:alpha=1[${ovLabel}]`
      );
      filterLines.push(
        `[${bgCur}][${ovLabel}]overlay=0:0:enable='between(t,${ov.startSec.toFixed(3)},${ov.endSec.toFixed(3)})'[${nextBg}]`
      );
      bgCur = nextBg;
    });
    filterLines.push(`[${maskInputIdx}:v]format=gray[vsubmask]`);
    filterLines.push(`[vcomp_fgsrc]format=rgba[vfg_rgba]`);
    filterLines.push(`[vfg_rgba][vsubmask]alphamerge[vfg_cut]`);
    filterLines.push(`[${bgCur}][vfg_cut]overlay=0:0[vcomp_merged]`);
    compLabel = 'vcomp_merged';
  } else {
    // Standard overlay ordering when no subject mask is attached
    behindOverlays.forEach((ov, i) => {
      const ovLabel = `vbovf${i}`;
      const nextL = `vbfstep${i}`;
      filterLines.push(
        `[${ov.inputIdx}:v]format=rgba,fade=t=in:st=${ov.startSec.toFixed(3)}:d=${ov.fadeInSec.toFixed(2)}:alpha=1,fade=t=out:st=${Math.max(ov.startSec + 0.1, ov.endSec - ov.fadeOutSec).toFixed(3)}:d=${ov.fadeOutSec.toFixed(2)}:alpha=1[${ovLabel}]`
      );
      filterLines.push(
        `[${compLabel}][${ovLabel}]overlay=0:0:enable='between(t,${ov.startSec.toFixed(3)},${ov.endSec.toFixed(3)})'[${nextL}]`
      );
      compLabel = nextL;
    });
  }

  frontOverlays.forEach((ov, i) => {
    const ovLabel = `vfov${i}`;
    const nextL = `vfstep${i}`;
    filterLines.push(
      `[${ov.inputIdx}:v]format=rgba,fade=t=in:st=${ov.startSec.toFixed(3)}:d=${ov.fadeInSec.toFixed(2)}:alpha=1,fade=t=out:st=${Math.max(ov.startSec + 0.1, ov.endSec - ov.fadeOutSec).toFixed(3)}:d=${ov.fadeOutSec.toFixed(2)}:alpha=1[${ovLabel}]`
    );
    filterLines.push(
      `[${compLabel}][${ovLabel}]overlay=0:0:enable='between(t,${ov.startSec.toFixed(3)},${ov.endSec.toFixed(3)})'[${nextL}]`
    );
    compLabel = nextL;
  });

  const postVideoFilters: string[] = [];
  if (assFilePath) {
    postVideoFilters.push(`ass=filename='${escapeFfmpegFilterPath(assFilePath)}'`);
  }
  if (plan.ending.style === 'fade_out' && expectedDurationSec > 1.0) {
    const fadeDur = Math.min(0.9, Math.max(0.3, plan.ending.durationSec || 0.5));
    const fadeStart = Math.max(0, expectedDurationSec - fadeDur);
    postVideoFilters.push(`fade=t=out:st=${fadeStart.toFixed(3)}:d=${fadeDur.toFixed(3)}`);
  }
  postVideoFilters.push('format=yuv420p');
  filterLines.push(`[${compLabel}]${postVideoFilters.join(',')}[vout]`);

  let hasOutputAudio = false;
  if (audioCurrentLabel) {
    const aChain: string[] = [];
    if (plan.audio.denoise) aChain.push('afftdn=nf=-25');
    if (plan.audio.normalizeLoudness) {
      const targetLufs = Math.max(-24, Math.min(-10, plan.audio.targetLufs || -16));
      aChain.push(`loudnorm=I=${targetLufs}:TP=-1.5:LRA=11`);
    }
    const cleanSpeechLabel = aChain.length > 0 ? 'aspeech' : audioCurrentLabel;
    if (aChain.length > 0) {
      filterLines.push(`[${audioCurrentLabel}]${aChain.join(',')}[aspeech]`);
    }

    if (hasBgm && bgmInputIdx >= 0) {
      const bgmVol = Math.max(0.03, Math.min(0.65, plan.audio.bgmVolume || 0.16));
      filterLines.push(
        `[${bgmInputIdx}:a]atrim=0:${expectedDurationSec.toFixed(3)},asetpts=PTS-STARTPTS,volume=${bgmVol.toFixed(3)},aformat=sample_rates=48000:channel_layouts=stereo[abgm]`
      );
      if (plan.audio.duckBgmUnderSpeech) {
        filterLines.push(`[${cleanSpeechLabel}]asplit=2[aspeech_mix][aspeech_sc]`);
        filterLines.push(
          `[abgm][aspeech_sc]sidechaincompress=threshold=0.04:ratio=6:attack=25:release=320[abgm_duck]`
        );
        filterLines.push(`[aspeech_mix][abgm_duck]amix=inputs=2:duration=first:dropout_transition=2[amixed]`);
      } else {
        filterLines.push(`[${cleanSpeechLabel}][abgm]amix=inputs=2:duration=first:dropout_transition=2[amixed]`);
      }
      if (sfxInputIdx >= 0) {
        filterLines.push(`[${sfxInputIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo[asfx_in]`);
        filterLines.push(`[amixed][asfx_in]amix=inputs=2:duration=first:dropout_transition=2[amixed_sfx]`);
        if (plan.ending.style === 'fade_out' && expectedDurationSec > 1.2) {
          const fadeDur = Math.min(1.0, Math.max(0.4, plan.ending.durationSec || 0.6));
          filterLines.push(`[amixed_sfx]afade=t=out:st=${Math.max(0, expectedDurationSec - fadeDur).toFixed(3)}:d=${fadeDur.toFixed(3)}[aout]`);
        } else {
          filterLines.push('[amixed_sfx]anull[aout]');
        }
      } else if (plan.ending.style === 'fade_out' && expectedDurationSec > 1.2) {
        const fadeDur = Math.min(1.0, Math.max(0.4, plan.ending.durationSec || 0.6));
        filterLines.push(
          `[amixed]afade=t=out:st=${Math.max(0, expectedDurationSec - fadeDur).toFixed(3)}:d=${fadeDur.toFixed(3)}[aout]`
        );
      } else {
        filterLines.push('[amixed]anull[aout]');
      }
    } else if (sfxInputIdx >= 0) {
      filterLines.push(`[${sfxInputIdx}:a]aformat=sample_rates=48000:channel_layouts=stereo[asfx_in]`);
      filterLines.push(`[${cleanSpeechLabel}][asfx_in]amix=inputs=2:duration=first:dropout_transition=2[amixed_sfx]`);
      if (plan.ending.style === 'fade_out' && expectedDurationSec > 1.2) {
        const fadeDur = Math.min(1.0, Math.max(0.4, plan.ending.durationSec || 0.6));
        filterLines.push(`[amixed_sfx]afade=t=out:st=${Math.max(0, expectedDurationSec - fadeDur).toFixed(3)}:d=${fadeDur.toFixed(3)}[aout]`);
      } else {
        filterLines.push('[amixed_sfx]anull[aout]');
      }
    } else if (plan.ending.style === 'fade_out' && expectedDurationSec > 1.2) {
      const fadeDur = Math.min(1.0, Math.max(0.4, plan.ending.durationSec || 0.6));
      filterLines.push(
        `[${cleanSpeechLabel}]afade=t=out:st=${Math.max(0, expectedDurationSec - fadeDur).toFixed(3)}:d=${fadeDur.toFixed(3)}[aout]`
      );
    } else {
      filterLines.push(`[${cleanSpeechLabel}]anull[aout]`);
    }
    hasOutputAudio = true;
  } else if (hasBgm && bgmInputIdx >= 0) {
    const bgmVol = Math.max(0.05, Math.min(0.85, plan.audio.bgmVolume || 0.25));
    const fadeTail =
      expectedDurationSec > 1.2
        ? `,afade=t=out:st=${Math.max(0, expectedDurationSec - 0.8).toFixed(3)}:d=0.8`
        : '';
    filterLines.push(
      `[${bgmInputIdx}:a]atrim=0:${expectedDurationSec.toFixed(3)},asetpts=PTS-STARTPTS,volume=${bgmVol.toFixed(3)},aformat=sample_rates=48000:channel_layouts=stereo${fadeTail}[aout]`
    );
    hasOutputAudio = true;
  } else if (sfxInputIdx >= 0) {
    filterLines.push(
      `[${sfxInputIdx}:a]atrim=0:${expectedDurationSec.toFixed(3)},asetpts=PTS-STARTPTS,aformat=sample_rates=48000:channel_layouts=stereo[aout]`
    );
    hasOutputAudio = true;
  }

  const filterScript = filterLines.join(';\n');
  const quality = plan.renderSettings.quality || 'standard';
  const x264Preset = quality === 'draft' ? 'ultrafast' : quality === 'high' ? 'medium' : 'veryfast';
  const x264Crf = quality === 'draft' ? '27' : quality === 'high' ? '18' : '22';
  const vp9Crf = quality === 'draft' ? '36' : quality === 'high' ? '24' : '30';

  const args: string[] = ['-y', '-hide_banner', '-progress', 'pipe:1', '-nostats', '-i', sourcePath];
  if (bgmInputIdx >= 0 && bgmPath) {
    args.push('-stream_loop', '-1', '-i', bgmPath);
  }
  if (sfxInputIdx >= 0 && vfxArtifacts?.sfxWavPath) {
    args.push('-i', vfxArtifacts.sfxWavPath);
  }
  if (maskInputIdx >= 0 && vfxArtifacts?.subjectMaskPngPath) {
    args.push('-loop', '1', '-t', expectedDurationSec.toFixed(3), '-i', vfxArtifacts.subjectMaskPngPath);
  }
  for (const ov of overlayInputs) {
    args.push('-loop', '1', '-t', expectedDurationSec.toFixed(3), '-i', ov.pngPath);
  }

  args.push('-filter_complex_script', filterScriptPath, '-map', '[vout]');
  if (hasOutputAudio) {
    args.push('-map', '[aout]');
  } else {
    args.push('-an');
  }

  if (majorVer >= 5) {
    args.push('-fps_mode', 'cfr');
  } else {
    args.push('-vsync', 'cfr');
  }

  args.push('-r', String(fps));

  if (plan.outputFormat.codec === 'vp9') {
    args.push('-c:v', 'libvpx-vp9', '-crf', vp9Crf, '-b:v', '0', '-row-mt', '1');
    if (hasOutputAudio) args.push('-c:a', 'libopus', '-b:a', '128k');
  } else {
    args.push(
      '-c:v',
      'libx264',
      '-preset',
      x264Preset,
      '-crf',
      x264Crf,
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart'
    );
    if (hasOutputAudio) args.push('-c:a', 'aac', '-b:a', '160k', '-ar', '48000', '-ac', '2');
  }

  args.push(outputPath);

  return {
    args,
    filterScript,
    expectedWidth: outW,
    expectedHeight: outH,
    expectedDurationSec,
    hasOutputAudio,
  };
}
