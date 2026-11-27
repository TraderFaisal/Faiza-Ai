import { apiClient } from '../apiClient.ts';
import type { EmotionSignal } from '../../types/faiza.ts';

class FaizaVoicePlayer {
  private audioCtx: AudioContext | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private htmlAudio: HTMLAudioElement | null = null;
  private htmlAudioUrl: string | null = null;
  private rafId = 0;
  private isPaused = false;
  private fallbackUtterance: SpeechSynthesisUtterance | null = null;
  private activePlayToken = 0;

  /**
   * Synchronously unlocks Web Audio inside a direct user click/tap gesture
   * so delayed async TTS playback (e.g. after Gemini reply) is never blocked by browser autoplay policy.
   */
  public unlockAudio() {
    if (typeof window === 'undefined') return;
    try {
      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextCtor) return;
      if (!this.audioCtx || this.audioCtx.state === 'closed') {
        this.audioCtx = new AudioContextCtor();
      }
      if (this.audioCtx.state === 'suspended') {
        void this.audioCtx.resume().catch(() => {});
      }
      const buffer = this.audioCtx.createBuffer(1, 1, 22050);
      const source = this.audioCtx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.audioCtx.destination);
      source.start(0);
    } catch {
      // ignore if browser blocks audio context creation
    }
  }

  public stop(onLevel?: (lvl: number) => void) {
    this.activePlayToken++;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.onended = null;
        this.sourceNode.stop();
        this.sourceNode.disconnect();
      } catch {
        // ignore
      }
      this.sourceNode = null;
    }
    if (this.htmlAudio) {
      try {
        this.htmlAudio.pause();
        this.htmlAudio.src = '';
      } catch {
        // ignore
      }
      this.htmlAudio = null;
    }
    if (this.htmlAudioUrl) {
      URL.revokeObjectURL(this.htmlAudioUrl);
      this.htmlAudioUrl = null;
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    this.isPaused = false;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    this.fallbackUtterance = null;
    onLevel?.(0);
  }

  public pause() {
    if (this.audioCtx && this.audioCtx.state === 'running' && this.sourceNode) {
      void this.audioCtx.suspend();
      this.isPaused = true;
    } else if (this.htmlAudio && !this.htmlAudio.paused) {
      this.htmlAudio.pause();
      this.isPaused = true;
    } else if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      window.speechSynthesis.speaking
    ) {
      window.speechSynthesis.pause();
      this.isPaused = true;
    }
  }

  public resume() {
    if (this.audioCtx && this.audioCtx.state === 'suspended' && this.sourceNode) {
      void this.audioCtx.resume();
      this.isPaused = false;
    } else if (this.htmlAudio && this.htmlAudio.paused) {
      void this.htmlAudio.play().catch(() => {});
      this.isPaused = false;
    } else if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      window.speechSynthesis.paused
    ) {
      window.speechSynthesis.resume();
      this.isPaused = false;
    }
  }

  public getPaused() {
    return this.isPaused;
  }

  public async speak(params: {
    text: string;
    voiceId?: string;
    speed?: number;
    volume?: number;
    emotion?: EmotionSignal | null;
    onStart?: () => void;
    onLevel?: (level: number) => void;
    onEnd?: () => void;
    onError?: (err: string) => void;
  }) {
    const {
      text,
      voiceId = 'Kore',
      speed = 0.92,
      volume = 1.0,
      emotion,
      onStart,
      onLevel,
      onEnd,
      onError,
    } = params;

    this.stop(onLevel);
    const playToken = this.activePlayToken;

    if (!text.trim()) {
      onEnd?.();
      return;
    }

    const effectiveSpeed = Math.min(
      1.45,
      Math.max(0.65, speed * (emotion?.speedFactor || 1.0))
    );
    const effectivePitch = Math.min(
      1.4,
      Math.max(0.75, emotion?.pitchFactor ?? 1.08)
    );
    const styleHint = emotion
      ? `Sweet, soft, feminine, ${emotion.voiceStyleHint || emotion.expression.toLowerCase()} (${emotion.intensityLabel.toLowerCase()} intensity)`
      : 'Sweet, soft, warm, calm, gentle, natural and expressive feminine voice';

    try {
      const { audioBase64, mimeType } = await apiClient.speakText(
        text,
        voiceId,
        styleHint,
        emotion?.emotion,
        emotion?.intensity
      );
      if (playToken !== this.activePlayToken) return;

      const binaryStr = atob(audioBase64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }

      const AudioContextCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

      if (!this.audioCtx || this.audioCtx.state === 'closed') {
        this.audioCtx = new AudioContextCtor();
      }
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume().catch(() => {});
      }

      try {
        const audioBuffer = await this.audioCtx.decodeAudioData(bytes.buffer.slice(0));
        if (playToken !== this.activePlayToken) return;

        const source = this.audioCtx.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = effectiveSpeed;

        const gain = this.audioCtx.createGain();
        gain.gain.value = Math.min(1, Math.max(0, volume));
        this.gainNode = gain;

        const analyser = this.audioCtx.createAnalyser();
        analyser.fftSize = 256;

        source.connect(gain);
        gain.connect(analyser);
        analyser.connect(this.audioCtx.destination);

        this.sourceNode = source;
        this.isPaused = false;

        const data = new Uint8Array(analyser.frequencyBinCount);
        const updateMeter = () => {
          if (!this.sourceNode || playToken !== this.activePlayToken) return;
          if (!this.isPaused) {
            analyser.getByteFrequencyData(data);
            let sum = 0;
            for (let i = 0; i < data.length; i++) sum += data[i];
            const avg = sum / data.length / 128;
            onLevel?.(Math.min(1, avg * 1.45));
          }
          this.rafId = requestAnimationFrame(updateMeter);
        };

        await new Promise<void>((resolve) => {
          source.onended = () => {
            if (this.rafId) cancelAnimationFrame(this.rafId);
            this.sourceNode = null;
            onLevel?.(0);
            onEnd?.();
            resolve();
          };
          onStart?.();
          source.start(0);
          updateMeter();
        });
        return;
      } catch {
        // Fallback to HTMLAudioElement playback for WAV blob
        if (playToken !== this.activePlayToken) return;
        const blob = new Blob([bytes], { type: mimeType || 'audio/wav' });
        const url = URL.createObjectURL(blob);
        this.htmlAudioUrl = url;
        const audio = new Audio(url);
        audio.playbackRate = effectiveSpeed;
        audio.volume = Math.min(1, Math.max(0, volume));
        this.htmlAudio = audio;

        let pulsePhase = 0;
        const pulseLoop = () => {
          if (!this.htmlAudio || playToken !== this.activePlayToken) return;
          if (!this.isPaused) {
            pulsePhase += 0.2;
            onLevel?.(0.32 + Math.abs(Math.sin(pulsePhase)) * 0.45);
          }
          this.rafId = requestAnimationFrame(pulseLoop);
        };

        await new Promise<void>((resolve, reject) => {
          audio.onended = () => {
            if (this.rafId) cancelAnimationFrame(this.rafId);
            this.htmlAudio = null;
            if (this.htmlAudioUrl) {
              URL.revokeObjectURL(this.htmlAudioUrl);
              this.htmlAudioUrl = null;
            }
            onLevel?.(0);
            onEnd?.();
            resolve();
          };
          audio.onerror = () => {
            if (this.rafId) cancelAnimationFrame(this.rafId);
            reject(new Error('HTML audio playback failed'));
          };
          onStart?.();
          pulseLoop();
          audio.play().catch(reject);
        });
        return;
      }
    } catch {
      if (playToken !== this.activePlayToken) return;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          const cleanText = text
            .replace(/```[\s\S]*?```/g, '')
            .replace(/[*_#`>]/g, '')
            .trim();
          const utterance = new SpeechSynthesisUtterance(cleanText);
          utterance.rate = effectiveSpeed;
          utterance.volume = Math.min(1, Math.max(0, volume));
          utterance.pitch = effectivePitch;

          const voices = window.speechSynthesis.getVoices();
          const hasBengali = /[\u0980-\u09FF]/.test(cleanText);
          const preferred = voices.find((v) =>
            hasBengali
              ? v.lang.toLowerCase().startsWith('bn')
              : /female|samantha|karen|victoria|zira|aria|jenny|natural/i.test(v.name) &&
                v.lang.toLowerCase().startsWith('en')
          );
          if (preferred) utterance.voice = preferred;

          this.fallbackUtterance = utterance;
          let pulsePhase = 0;
          const pulseLoop = () => {
            if (!this.fallbackUtterance || playToken !== this.activePlayToken) return;
            pulsePhase += 0.18;
            onLevel?.(0.35 + Math.abs(Math.sin(pulsePhase)) * 0.45);
            this.rafId = requestAnimationFrame(pulseLoop);
          };

          await new Promise<void>((resolve) => {
            let settled = false;
            const finish = (errored = false) => {
              if (settled) return;
              settled = true;
              clearTimeout(safetyTimer);
              if (this.rafId) cancelAnimationFrame(this.rafId);
              this.fallbackUtterance = null;
              onLevel?.(0);
              if (playToken !== this.activePlayToken) {
                resolve();
                return;
              }
              if (errored) onError?.('Voice synthesis could not play audio.');
              onEnd?.();
              resolve();
            };

            const safetyTimer = setTimeout(
              () => finish(false),
              Math.min(30000, Math.max(5000, cleanText.length * 95))
            );

            utterance.onstart = () => {
              if (playToken !== this.activePlayToken) return;
              onStart?.();
              pulseLoop();
            };
            utterance.onend = () => finish(false);
            utterance.onerror = (event) => {
              const code = (event as SpeechSynthesisErrorEvent)?.error;
              if (
                playToken !== this.activePlayToken ||
                code === 'interrupted' ||
                code === 'canceled'
              ) {
                finish(false);
              } else {
                finish(true);
              }
            };
            window.speechSynthesis.speak(utterance);
          });
        } catch {
          if (playToken === this.activePlayToken) {
            onError?.('Voice playback is unavailable in this browser.');
            onEnd?.();
          }
        }
      } else {
        onError?.('Voice playback is unavailable.');
        onEnd?.();
      }
    }
  }
}

export const faizaVoicePlayer = new FaizaVoicePlayer();
