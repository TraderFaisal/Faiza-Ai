type WaveType = 'square' | 'triangle';

class NokiaPiezoAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public playTone(
    freq: number,
    durationSec: number,
    opts?: { type?: WaveType; volume?: number; delaySec?: number }
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || freq <= 0) return;

    const now = ctx.currentTime + (opts?.delaySec ?? 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts?.type ?? 'square';
    osc.frequency.setValueAtTime(freq, now);

    const vol = opts?.volume ?? 0.045;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.02, durationSec));

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.015);
  }

  public playStartupJingle(): void {
    // Classic 1-bit Nokia-inspired ascending chiptune phrase
    const notes: Array<[number, number, number]> = [
      [1318.5, 0.09, 0.0],
      [1174.7, 0.09, 0.1],
      [740.0, 0.16, 0.2],
      [830.6, 0.16, 0.37],
      [1108.7, 0.09, 0.56],
      [987.8, 0.09, 0.66],
      [587.3, 0.16, 0.76],
      [659.3, 0.16, 0.93],
      [987.8, 0.09, 1.12],
      [880.0, 0.09, 1.22],
      [554.4, 0.16, 1.32],
      [659.3, 0.16, 1.49],
      [880.0, 0.32, 1.67],
    ];
    for (const [freq, dur, delay] of notes) {
      this.playTone(freq, dur, { type: 'square', volume: 0.04, delaySec: delay });
    }
  }

  public playKeyBeep(keyLabel?: string): void {
    const base = 780;
    const offset = keyLabel ? (keyLabel.charCodeAt(0) % 7) * 55 : 120;
    this.playTone(base + offset, 0.04, { volume: 0.03 });
  }

  public playMenuBlip(): void {
    this.playTone(1046.5, 0.045, { volume: 0.035 });
  }

  public playEat(): void {
    this.playTone(880, 0.05, { volume: 0.045 });
    this.playTone(1318.5, 0.07, { volume: 0.045, delaySec: 0.045 });
  }

  public playBonus(): void {
    this.playTone(987.8, 0.06, { volume: 0.045 });
    this.playTone(1318.5, 0.06, { volume: 0.045, delaySec: 0.055 });
    this.playTone(1760.0, 0.1, { volume: 0.05, delaySec: 0.11 });
  }

  public playLaser(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1250, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.075);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playExplosion(): void {
    this.playTone(190, 0.09, { type: 'square', volume: 0.055 });
    this.playTone(130, 0.11, { type: 'triangle', volume: 0.05, delaySec: 0.05 });
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.09);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playRotate(): void {
    this.playTone(660, 0.035, { volume: 0.03 });
  }

  public playLineClear(lines: number): void {
    const base = 660;
    for (let i = 0; i < Math.min(4, Math.max(1, lines)); i++) {
      this.playTone(base + i * 210, 0.075, { volume: 0.045, delaySec: i * 0.055 });
    }
  }

  public playHit(): void {
    this.playTone(220, 0.12, { volume: 0.055 });
    this.playTone(146.8, 0.14, { volume: 0.05, delaySec: 0.08 });
  }

  public playGameOver(): void {
    this.playTone(523.25, 0.12, { volume: 0.05 });
    this.playTone(440.0, 0.12, { volume: 0.05, delaySec: 0.13 });
    this.playTone(349.23, 0.14, { volume: 0.05, delaySec: 0.26 });
    this.playTone(261.63, 0.28, { volume: 0.055, delaySec: 0.41 });
  }
}

export const nokiaAudio = new NokiaPiezoAudio();
