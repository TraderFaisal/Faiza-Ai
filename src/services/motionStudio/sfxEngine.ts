import type { MotionSfxId } from '../../types/motionStudio.ts';

export const MOTION_SFX_LIBRARY: Array<{ id: MotionSfxId; label: string; durationSec: number; desc: string }> = [
  { id: 'whoosh', label: 'Whoosh', durationSec: 0.45, desc: 'Fast transition sweep' },
  { id: 'pop', label: 'Pop', durationSec: 0.16, desc: 'Crisp caption pop' },
  { id: 'ding', label: 'Ding', durationSec: 0.65, desc: 'Notification chime' },
  { id: 'boom', label: 'Sub Boom', durationSec: 0.7, desc: 'Cinematic bass hit' },
  { id: 'click', label: 'UI Click', durationSec: 0.08, desc: 'Tight button snap' },
  { id: 'riser', label: 'Riser', durationSec: 1.0, desc: 'Build-up tension sweep' },
];

/**
 * Generates clean, license-free synthesized sound effects locally via Web Audio API.
 * Zero external audio URLs that could break or violate licensing.
 */
export function playMotionSfx(id: MotionSfxId, volume = 0.7): void {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  const ctx = new AudioCtx();
  const now = ctx.currentTime;
  const master = ctx.createGain();
  master.gain.value = Math.max(0.02, Math.min(1, volume));
  master.connect(ctx.destination);

  if (id === 'whoosh') {
    const bufferSize = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(220, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.2);
    filter.frequency.exponentialRampToValueAtTime(320, now + 0.45);
    filter.Q.value = 1.4;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.85, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    noise.connect(filter).connect(gain).connect(master);
    noise.start(now);
    noise.stop(now + 0.45);
  } else if (id === 'pop') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.15);
    gain.gain.setValueAtTime(0.9, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + 0.16);
  } else if (id === 'ding') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1318.5, now);
    gain.gain.setValueAtTime(0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + 0.65);
  } else if (id === 'boom') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.65);
    gain.gain.setValueAtTime(1.0, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + 0.7);
  } else if (id === 'click') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1800, now);
    osc.frequency.exponentialRampToValueAtTime(400, now + 0.06);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + 0.08);
  } else if (id === 'riser') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(1400, now + 0.98);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, now);
    filter.frequency.exponentialRampToValueAtTime(4200, now + 0.98);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.42, now + 0.92);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    osc.connect(filter).connect(gain).connect(master);
    osc.start(now);
    osc.stop(now + 1.0);
  }

  window.setTimeout(() => {
    void ctx.close().catch(() => undefined);
  }, 1300);
}
