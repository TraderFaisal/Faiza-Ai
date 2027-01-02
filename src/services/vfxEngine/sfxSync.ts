import type { AutoEditVfxPlan, VfxSfxEvent, VfxSfxKind, VfxSfxTrigger } from '../../types/vfxEngine.ts';
import { getMotionTemplateById } from './motionLibrary.ts';

export const SFX_CATALOG: Array<{ kind: VfxSfxKind; label: string; durationSec: number; defaultVolume: number }> = [
  { kind: 'whoosh', label: 'Soft Whoosh', durationSec: 0.42, defaultVolume: 0.35 },
  { kind: 'impact', label: 'Cinematic Impact', durationSec: 0.55, defaultVolume: 0.48 },
  { kind: 'pop', label: 'Crisp Pop', durationSec: 0.14, defaultVolume: 0.32 },
  { kind: 'riser', label: 'Sub Riser', durationSec: 0.78, defaultVolume: 0.32 },
  { kind: 'ding', label: 'Glass Ding', durationSec: 0.52, defaultVolume: 0.28 },
  { kind: 'hud_beep', label: 'HUD Telemetry Beep', durationSec: 0.16, defaultVolume: 0.25 },
  { kind: 'shimmer', label: 'Metallic Shimmer', durationSec: 0.65, defaultVolume: 0.26 },
  { kind: 'glitch_tick', label: 'Digital Glitch Tick', durationSec: 0.18, defaultVolume: 0.3 },
];

/**
 * Generates synchronized SFX cues directly from active typography layers,
 * cut transitions, product entrance, and template HUD triggers.
 */
export function buildSynchronizedSfxEvents(params: {
  vfx: AutoEditVfxPlan;
  cutTransitionTimesSec: number[];
}): VfxSfxEvent[] {
  const { vfx, cutTransitionTimesSec } = params;
  const events: VfxSfxEvent[] = [];
  let seq = 1;
  const push = (kind: VfxSfxKind, trigger: VfxSfxTrigger, timeSec: number, volume: number, label: string) => {
    events.push({
      id: `vfx_sfx_${seq++}`,
      kind,
      trigger,
      timeSec: Math.max(0, Number(timeSec.toFixed(2))),
      volume: Math.max(0.05, Math.min(0.85, Number(volume.toFixed(2)))),
      source: 'procedural_synth',
      label,
    });
  };

  for (const layer of vfx.typographyLayers) {
    if (layer.kineticAnimation === 'pop_in' || layer.kineticAnimation === 'bounce' || layer.kineticAnimation === 'elastic') {
      push('pop', 'typography_entrance', layer.startSec, 0.32, `${layer.text.slice(0, 18)} entrance`);
    } else if (layer.kineticAnimation === 'glitch') {
      push('glitch_tick', 'typography_entrance', layer.startSec, 0.3, `${layer.text.slice(0, 18)} glitch`);
    } else if (layer.styleId === 'fire' || layer.styleId === 'extruded_bold') {
      push('impact', 'text_impact', layer.startSec + 0.12, 0.44, `${layer.text.slice(0, 18)} impact`);
    } else if (layer.styleId === 'gold_metallic' || layer.styleId === 'holographic' || layer.styleId === 'liquid') {
      push('shimmer', 'typography_entrance', layer.startSec + 0.05, 0.28, `${layer.text.slice(0, 18)} shimmer`);
    } else {
      push('whoosh', 'typography_entrance', layer.startSec, 0.3, `${layer.text.slice(0, 18)} sweep`);
    }
  }

  for (const t of cutTransitionTimesSec.slice(0, 10)) {
    const kind: VfxSfxKind =
      vfx.defaultTransition.id === 'flash'
        ? 'impact'
        : vfx.defaultTransition.id === 'glitch'
          ? 'glitch_tick'
          : 'whoosh';
    push(kind, 'transition', Math.max(0, t - 0.1), 0.34, `Transition @ ${t.toFixed(1)}s`);
  }

  if (vfx.productAnimation.enabled) {
    push('whoosh', 'product_appearance', vfx.productAnimation.startSec, 0.34, 'Product reveal');
    push('ding', 'product_appearance', vfx.productAnimation.startSec + 0.42, 0.28, 'Price card');
  }

  const tpl = getMotionTemplateById(vfx.activeTemplateId);
  if (tpl) {
    for (const s of tpl.recommendedSfx) {
      const existsNearby = events.some((e) => e.kind === s.kind && Math.abs(e.timeSec - s.offsetSec) < 0.25);
      if (!existsNearby) {
        push(s.kind, s.trigger, s.offsetSec, s.volume, `${tpl.name} cue`);
      }
    }
  }

  return events.sort((a, b) => a.timeSec - b.timeSec).slice(0, 24);
}

/**
 * Pure deterministic PCM waveform generator shared by server WAV export and
 * tests — guarantees zero missing external MP3 dependencies.
 */
export function generateSfxSamples(kind: VfxSfxKind, sampleRate = 48000): Float32Array {
  const spec = SFX_CATALOG.find((c) => c.kind === kind) || SFX_CATALOG[0];
  const length = Math.max(256, Math.round(spec.durationSec * sampleRate));
  const out = new Float32Array(length);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };

  for (let i = 0; i < length; i += 1) {
    const t = i / sampleRate;
    const p = i / length;
    let sample = 0;
    switch (kind) {
      case 'whoosh': {
        const env = Math.sin(p * Math.PI) ** 1.6;
        const sweep = 0.55 + 0.45 * Math.sin(2 * Math.PI * (140 + 420 * p) * t);
        sample = (rand() * 0.65 * sweep) * env;
        break;
      }
      case 'impact': {
        const env = Math.exp(-t * 6.8);
        const freq = 130 * Math.exp(-t * 5.2) + 38;
        sample = (Math.sin(2 * Math.PI * freq * t) * 0.8 + rand() * 0.18 * Math.exp(-t * 18)) * env;
        break;
      }
      case 'pop': {
        const env = Math.exp(-t * 32);
        const freq = 420 * Math.exp(-t * 16) + 120;
        sample = Math.sin(2 * Math.PI * freq * t) * env * 0.85;
        break;
      }
      case 'riser': {
        const env = p ** 1.8 * (1 - Math.max(0, (p - 0.92) / 0.08));
        const freq = 95 + 680 * p * p;
        sample = (Math.sin(2 * Math.PI * freq * t) * 0.5 + rand() * 0.25) * env;
        break;
      }
      case 'ding': {
        const env = Math.exp(-t * 5.2);
        sample = (Math.sin(2 * Math.PI * 1046.5 * t) * 0.6 + Math.sin(2 * Math.PI * 2093 * t) * 0.25) * env;
        break;
      }
      case 'hud_beep': {
        const env = Math.sin(p * Math.PI);
        sample = Math.sin(2 * Math.PI * (p < 0.5 ? 1280 : 1760) * t) * env * 0.45;
        break;
      }
      case 'shimmer': {
        const env = Math.sin(p * Math.PI) ** 1.2;
        sample = (Math.sin(2 * Math.PI * 880 * t) * 0.25 + Math.sin(2 * Math.PI * 1318.5 * t) * 0.2 + Math.sin(2 * Math.PI * 1760 * t) * 0.15) * env;
        break;
      }
      case 'glitch_tick': {
        const env = Math.exp(-t * 22);
        const sq = Math.sin(2 * Math.PI * (520 + Math.floor(p * 8) * 190) * t) > 0 ? 1 : -1;
        sample = (sq * 0.35 + rand() * 0.35) * env;
        break;
      }
    }
    out[i] = Math.max(-0.98, Math.min(0.98, sample));
  }
  return out;
}

/**
 * Browser-side procedural preview trigger using Web Audio API (no asset 404s).
 */
export function playProceduralSfxPreview(kind: VfxSfxKind, volume = 0.35): void {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const samples = generateSfxSamples(kind, ctx.sampleRate);
    const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buffer.copyToChannel(new Float32Array(samples), 0);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = Math.max(0.02, Math.min(0.9, volume));
    src.connect(gain);
    gain.connect(ctx.destination);
    src.onended = () => void ctx.close().catch(() => {});
    src.start();
  } catch {
    // autoplay / audio policy ignored gracefully
  }
}
