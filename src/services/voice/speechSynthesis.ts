import { apiClient } from '../apiClient.ts';
import {
  buildEmotionSignalFromVoicePreset,
  VOICE_EMOTION_PRESETS,
} from '../gemini/emotionAnalyzer.ts';
import type { EmotionSignal, VoiceEmotionPreset } from '../../types/faiza.ts';

function pcmBase64ToFloat32(b64: string): Float32Array {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer, bytes.byteOffset, Math.floor(bytes.byteLength / 2));
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' code snippet omitted ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/https?:\/\/[^\s]+/g, '')
    .replace(/[*_~#>]/g, '')
    .replace(/\.{3,}/g, ', ')
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface SpeechStreamQueue {
  pushDelta: (delta: string) => void;
  flushAndWait: () => Promise<void>;
  cancel: () => void;
}

class FaizaVoicePlayer {
  private audioCtx: AudioContext | null = null;
  private sourceNode: AudioBufferSourceNode | null = null;
  private scheduledSources = new Set<AudioBufferSourceNode>();
  private activeAbortControllers = new Set<AbortController>();
  private activeQueueCleanups = new Set<() => void>();
  private gainNode: GainNode | null = null;
  private htmlAudio: HTMLAudioElement | null = null;
  private htmlAudioUrl: string | null = null;
  private rafId = 0;
  private isPaused = false;
  private fallbackUtterance: SpeechSynthesisUtterance | null = null;
  private activePlayToken = 0;

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return null;
    if (!this.audioCtx || this.audioCtx.state === 'closed') {
      try {
        this.audioCtx = new AudioContextCtor({ sampleRate: 24000 });
      } catch {
        this.audioCtx = new AudioContextCtor();
      }
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  /**
   * Synchronously unlocks Web Audio inside a direct user click/tap gesture
   * so delayed async TTS playback (e.g. after Gemini reply) is never blocked by browser autoplay policy.
   */
  public unlockAudio() {
    if (typeof window === 'undefined') return;
    try {
      const ctx = this.ensureAudioContext();
      if (!ctx) return;
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch {
      // ignore if browser blocks audio context creation
    }
  }

  public stop(onLevel?: (lvl: number) => void) {
    this.activePlayToken++;
    for (const ac of this.activeAbortControllers) {
      try {
        ac.abort();
      } catch {
        // ignore
      }
    }
    this.activeAbortControllers.clear();

    for (const cleanup of this.activeQueueCleanups) {
      try {
        cleanup();
      } catch {
        // ignore
      }
    }
    this.activeQueueCleanups.clear();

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
    for (const src of this.scheduledSources) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    }
    this.scheduledSources.clear();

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
    if (
      this.audioCtx &&
      this.audioCtx.state === 'running' &&
      (this.sourceNode || this.scheduledSources.size > 0)
    ) {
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
    if (
      this.audioCtx &&
      this.audioCtx.state === 'suspended' &&
      (this.sourceNode || this.scheduledSources.size > 0)
    ) {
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

  private buildStyleHint(emotion?: EmotionSignal | null): string {
    if (!emotion) {
      return 'Sweet, soft, warm, calm, gentle, natural and expressive feminine voice';
    }
    const presetProfile = emotion.voicePreset ? VOICE_EMOTION_PRESETS[emotion.voicePreset] : null;
    const baseStyle = presetProfile?.styleHint || emotion.voiceStyleHint || emotion.expression.toLowerCase();
    const presetTag = emotion.voicePreset ? `Preset=${emotion.voicePreset}; ` : '';
    return `${presetTag}Natural expressive feminine voice: ${baseStyle} (${emotion.intensityLabel.toLowerCase()} intensity)`;
  }

  public async speakWithPreset(params: {
    preset: VoiceEmotionPreset;
    text: string;
    voiceId?: string;
    speed?: number;
    volume?: number;
    onStart?: () => void;
    onLevel?: (level: number) => void;
    onEnd?: () => void;
    onError?: (err: string) => void;
  }) {
    const signal = buildEmotionSignalFromVoicePreset(params.preset);
    return this.speak({
      text: params.text,
      voiceId: params.voiceId,
      speed: params.speed,
      volume: params.volume,
      emotion: signal,
      onStart: params.onStart,
      onLevel: params.onLevel,
      onEnd: params.onEnd,
      onError: params.onError,
    });
  }

  private async playBrowserSpeechFallback(params: {
    text: string;
    playToken: number;
    effectiveSpeed: number;
    effectivePitch: number;
    volume: number;
    onStart?: () => void;
    onLevel?: (level: number) => void;
    onEnd?: () => void;
    onError?: (err: string) => void;
  }): Promise<void> {
    const {
      text,
      playToken,
      effectiveSpeed,
      effectivePitch,
      volume,
      onStart,
      onLevel,
      onEnd,
      onError,
    } = params;

    if (playToken !== this.activePlayToken) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onError?.('Voice playback is unavailable.');
      onEnd?.();
      return;
    }

    try {
      const cleanText = cleanTextForSpeech(text);
      if (!cleanText) {
        onEnd?.();
        return;
      }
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
  }

  /**
   * Streams raw 24kHz PCM chunks progressively via /api/voice/speak-stream so playback starts ~600ms after trigger,
   * automatically falling back to unary /api/voice/speak or browser speechSynthesis if streaming fails.
   */
  public async speak(params: {
    text: string;
    voiceId?: string;
    speed?: number;
    volume?: number;
    emotion?: EmotionSignal | null;
    styleOverride?: string;
    onStart?: () => void;
    onLevel?: (level: number) => void;
    onEnd?: () => void;
    onError?: (err: string) => void;
  }) {
    const {
      text,
      voiceId = 'Kore',
      speed = 0.96,
      volume = 1.0,
      emotion,
      styleOverride,
      onStart,
      onLevel,
      onEnd,
      onError,
    } = params;

    this.stop(onLevel);
    const playToken = this.activePlayToken;

    const clean = cleanTextForSpeech(text);
    if (!clean) {
      onEnd?.();
      return;
    }

    const effectiveSpeed = Math.min(1.45, Math.max(0.7, speed * (emotion?.speedFactor || 1.0)));
    const effectivePitch = Math.min(1.4, Math.max(0.75, emotion?.pitchFactor ?? 1.08));
    const styleHint = styleOverride || this.buildStyleHint(emotion);

    const ctx = this.ensureAudioContext();
    if (ctx) {
      const abortCtrl = new AbortController();
      this.activeAbortControllers.add(abortCtrl);

      let started = false;
      let nextStartTime = 0;
      let streamCompleted = false;
      let finishResolve: () => void = () => {};
      const playbackDonePromise = new Promise<void>((resolve) => {
        finishResolve = resolve;
      });
      const resolveWaiter = () => {
        this.activeQueueCleanups.delete(resolveWaiter);
        finishResolve();
      };
      this.activeQueueCleanups.add(resolveWaiter);

      const gain = ctx.createGain();
      gain.gain.value = Math.min(1, Math.max(0, volume));
      this.gainNode = gain;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      gain.connect(analyser);
      analyser.connect(ctx.destination);

      const meterData = new Uint8Array(analyser.frequencyBinCount);
      const updateMeter = () => {
        if (playToken !== this.activePlayToken) return;
        if (!this.isPaused && (this.scheduledSources.size > 0 || !streamCompleted)) {
          analyser.getByteFrequencyData(meterData);
          let sum = 0;
          for (let i = 0; i < meterData.length; i++) sum += meterData[i];
          onLevel?.(Math.min(1, (sum / meterData.length / 128) * 1.45));
        }
        this.rafId = requestAnimationFrame(updateMeter);
      };

      const maybeFinish = () => {
        if (
          streamCompleted &&
          this.scheduledSources.size === 0 &&
          playToken === this.activePlayToken
        ) {
          if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = 0;
          }
          onLevel?.(0);
          onEnd?.();
          resolveWaiter();
        }
      };

      try {
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        const ok = await apiClient.speakTextStream({
          text: clean,
          voiceId,
          style: styleHint,
          emotion: emotion?.emotion,
          intensity: emotion?.intensity,
          signal: abortCtrl.signal,
          onPcmChunk: (pcmB64, sampleRate) => {
            if (playToken !== this.activePlayToken) return;
            const samples = pcmBase64ToFloat32(pcmB64);
            if (samples.length === 0) return;
            if (ctx.state === 'suspended') {
              void ctx.resume().catch(() => {});
            }

            const buffer = ctx.createBuffer(1, samples.length, sampleRate || 24000);
            buffer.getChannelData(0).set(samples);

            const src = ctx.createBufferSource();
            src.buffer = buffer;
            src.playbackRate.value = effectiveSpeed;
            src.connect(gain);

            const now = ctx.currentTime;
            const startAt = Math.max(now + (started ? 0 : 0.015), nextStartTime);
            nextStartTime = startAt + buffer.duration / effectiveSpeed;

            this.scheduledSources.add(src);
            if (!started) {
              started = true;
              this.isPaused = false;
              onStart?.();
              updateMeter();
            }

            src.onended = () => {
              this.scheduledSources.delete(src);
              maybeFinish();
            };
            src.start(startAt);
          },
        });

        this.activeAbortControllers.delete(abortCtrl);
        if (playToken !== this.activePlayToken) {
          resolveWaiter();
          return;
        }
        if (ok && started) {
          streamCompleted = true;
          maybeFinish();
          await playbackDonePromise;
          return;
        }
        resolveWaiter();
      } catch {
        this.activeAbortControllers.delete(abortCtrl);
        if (playToken !== this.activePlayToken) {
          resolveWaiter();
          return;
        }
        if (started) {
          streamCompleted = true;
          maybeFinish();
          await playbackDonePromise;
          return;
        }
        resolveWaiter();
      }
    }

    // Unary WAV fallback (/api/voice/speak) -> HTMLAudio -> Web speechSynthesis
    try {
      const { audioBase64, mimeType } = await apiClient.speakText(
        clean,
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

      const fallbackCtx = this.ensureAudioContext();
      if (fallbackCtx) {
        if (fallbackCtx.state === 'suspended') {
          await fallbackCtx.resume().catch(() => {});
        }
        try {
          const audioBuffer = await fallbackCtx.decodeAudioData(bytes.buffer.slice(0));
          if (playToken !== this.activePlayToken) return;

          const source = fallbackCtx.createBufferSource();
          source.buffer = audioBuffer;
          source.playbackRate.value = effectiveSpeed;

          const gain = fallbackCtx.createGain();
          gain.gain.value = Math.min(1, Math.max(0, volume));
          this.gainNode = gain;

          const analyser = fallbackCtx.createAnalyser();
          analyser.fftSize = 256;

          source.connect(gain);
          gain.connect(analyser);
          analyser.connect(fallbackCtx.destination);

          this.sourceNode = source;
          this.isPaused = false;

          const data = new Uint8Array(analyser.frequencyBinCount);
          const updateMeter = () => {
            if (!this.sourceNode || playToken !== this.activePlayToken) return;
            if (!this.isPaused) {
              analyser.getByteFrequencyData(data);
              let sum = 0;
              for (let i = 0; i < data.length; i++) sum += data[i];
              onLevel?.(Math.min(1, (sum / data.length / 128) * 1.45));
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
          // Fallback to HTMLAudioElement below
        }
      }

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
    } catch {
      await this.playBrowserSpeechFallback({
        text: clean,
        playToken,
        effectiveSpeed,
        effectivePitch,
        volume,
        onStart,
        onLevel,
        onEnd,
        onError,
      });
    }
  }

  /**
   * Pipelined sentence-level streaming TTS queue for near-zero delay during SSE text responses.
   * Starts fetching and playing sentence #1 while Gemini is still streaming sentence #2+.
   */
  public createSpeechStreamQueue(params: {
    voiceId?: string;
    speed?: number;
    volume?: number;
    getEmotion?: () => EmotionSignal | null;
    getStyleOverride?: () => string | undefined;
    styleOverride?: string;
    onStart?: () => void;
    onLevel?: (level: number) => void;
    onEnd?: () => void;
  }): SpeechStreamQueue {
    const {
      voiceId = 'Kore',
      speed = 0.96,
      volume = 1.0,
      getEmotion,
      getStyleOverride,
      styleOverride,
      onStart,
      onLevel,
      onEnd,
    } = params;

    this.stop(onLevel);
    const playToken = this.activePlayToken;

    let cancelled = false;
    let flushed = false;
    let rawBuffer = '';
    let hasStartedPlayback = false;
    let nextStartTime = 0;

    type BufferedChunk = { pcm: string; sampleRate: number };
    interface QueuedUtterance {
      text: string;
      chunks: BufferedChunk[];
      fetchDone: boolean;
      fetchError: boolean;
      notify: (() => void) | null;
    }

    const utterances: QueuedUtterance[] = [];
    let workerRunning = false;
    let doneResolvers: Array<() => void> = [];

    const ctx = this.ensureAudioContext();
    let gain: GainNode | null = null;
    let analyser: AnalyserNode | null = null;
    let meterData: Uint8Array<ArrayBuffer> | null = null;

    if (ctx) {
      gain = ctx.createGain();
      gain.gain.value = Math.min(1, Math.max(0, volume));
      this.gainNode = gain;
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      gain.connect(analyser);
      analyser.connect(ctx.destination);
      meterData = new Uint8Array(analyser.frequencyBinCount);
    }

    const startMeterIfNeeded = () => {
      if (!analyser || !meterData || this.rafId) return;
      const tick = () => {
        if (cancelled || playToken !== this.activePlayToken) return;
        if (!this.isPaused && this.scheduledSources.size > 0 && analyser && meterData) {
          analyser.getByteFrequencyData(meterData);
          let sum = 0;
          for (let i = 0; i < meterData.length; i++) sum += meterData[i];
          onLevel?.(Math.min(1, (sum / meterData.length / 128) * 1.45));
        } else if (this.scheduledSources.size === 0) {
          onLevel?.(0);
        }
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    };

    const resolveDoneWaiters = () => {
      const list = [...doneResolvers];
      doneResolvers = [];
      for (const r of list) r();
    };

    const MAX_CONCURRENT_TTS_PREFETCH = 2;
    let activePrefetches = 0;
    const pendingPrefetches: QueuedUtterance[] = [];

    const cleanup = () => {
      cancelled = true;
      pendingPrefetches.length = 0;
      for (const item of utterances) {
        item.fetchDone = true;
        item.notify?.();
      }
      resolveDoneWaiters();
    };
    this.activeQueueCleanups.add(cleanup);

    const runSinglePrefetch = async (item: QueuedUtterance) => {
      if (cancelled || playToken !== this.activePlayToken) {
        item.fetchDone = true;
        item.notify?.();
        return;
      }

      const executeAttempt = async () => {
        const emotion = getEmotion?.() ?? null;
        const styleHint = getStyleOverride?.() || styleOverride || this.buildStyleHint(emotion);
        const abortCtrl = new AbortController();
        this.activeAbortControllers.add(abortCtrl);
        try {
          return await apiClient.speakTextStream({
            text: item.text,
            voiceId,
            style: styleHint,
            emotion: emotion?.emotion,
            intensity: emotion?.intensity,
            signal: abortCtrl.signal,
            onPcmChunk: (pcm, sampleRate) => {
              if (cancelled || playToken !== this.activePlayToken) return;
              item.chunks.push({ pcm, sampleRate });
              item.notify?.();
            },
          });
        } finally {
          this.activeAbortControllers.delete(abortCtrl);
        }
      };

      try {
        let ok = false;
        try {
          ok = await executeAttempt();
        } catch (err) {
          const status = (err as { status?: number })?.status;
          const msg = err instanceof Error ? err.message : String(err);
          const isRateLimit = status === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED');
          if (isRateLimit && item.chunks.length === 0 && !cancelled && playToken === this.activePlayToken) {
            await new Promise((r) => setTimeout(r, 450));
            if (!cancelled && playToken === this.activePlayToken) {
              ok = await executeAttempt();
            }
          } else {
            throw err;
          }
        }
        if (!ok && item.chunks.length === 0) {
          item.fetchError = true;
        }
      } catch {
        if (item.chunks.length === 0) {
          item.fetchError = true;
        }
      } finally {
        item.fetchDone = true;
        item.notify?.();
      }
    };

    const pumpPrefetchQueue = () => {
      while (
        !cancelled &&
        playToken === this.activePlayToken &&
        activePrefetches < MAX_CONCURRENT_TTS_PREFETCH &&
        pendingPrefetches.length > 0
      ) {
        const nextItem = pendingPrefetches.shift();
        if (!nextItem) break;
        activePrefetches += 1;
        void runSinglePrefetch(nextItem).finally(() => {
          activePrefetches = Math.max(0, activePrefetches - 1);
          if (!cancelled && playToken === this.activePlayToken) {
            pumpPrefetchQueue();
          }
        });
      }
    };

    const startPrefetch = (item: QueuedUtterance) => {
      if (cancelled || playToken !== this.activePlayToken) {
        item.fetchDone = true;
        item.notify?.();
        return;
      }
      pendingPrefetches.push(item);
      pumpPrefetchQueue();
    };

    const schedulePcm = (pcmB64: string, sampleRate: number, effectiveSpeed: number) => {
      if (!ctx || !gain || cancelled || playToken !== this.activePlayToken) return;
      const samples = pcmBase64ToFloat32(pcmB64);
      if (samples.length === 0) return;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }

      const buffer = ctx.createBuffer(1, samples.length, sampleRate || 24000);
      buffer.getChannelData(0).set(samples);

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = effectiveSpeed;
      src.connect(gain);

      const now = ctx.currentTime;
      const startAt = Math.max(now + (hasStartedPlayback ? 0 : 0.015), nextStartTime);
      nextStartTime = startAt + buffer.duration / effectiveSpeed;

      this.scheduledSources.add(src);
      if (!hasStartedPlayback) {
        hasStartedPlayback = true;
        this.isPaused = false;
        onStart?.();
        startMeterIfNeeded();
      }

      src.onended = () => {
        this.scheduledSources.delete(src);
      };
      src.start(startAt);
    };

    const runWorker = async () => {
      if (workerRunning) return;
      workerRunning = true;

      try {
        while (!cancelled && playToken === this.activePlayToken) {
          const next = utterances.shift();
          if (!next) break;

          const emotion = getEmotion?.() ?? null;
          const effectiveSpeed = Math.min(
            1.45,
            Math.max(0.7, speed * (emotion?.speedFactor || 1.0))
          );
          const effectivePitch = Math.min(1.4, Math.max(0.75, emotion?.pitchFactor ?? 1.08));

          if (ctx && gain) {
            let chunkCursor = 0;
            while (!cancelled && playToken === this.activePlayToken) {
              while (chunkCursor < next.chunks.length) {
                const c = next.chunks[chunkCursor++];
                schedulePcm(c.pcm, c.sampleRate, effectiveSpeed);
              }
              if (next.fetchDone) break;
              await new Promise<void>((res) => {
                next.notify = () => {
                  next.notify = null;
                  res();
                };
              });
            }

            if (next.fetchError && chunkCursor === 0 && !cancelled && playToken === this.activePlayToken) {
              await this.playBrowserSpeechFallback({
                text: next.text,
                playToken,
                effectiveSpeed,
                effectivePitch,
                volume,
                onStart: () => {
                  if (!hasStartedPlayback) {
                    hasStartedPlayback = true;
                    onStart?.();
                  }
                },
                onLevel,
              });
            }
          } else {
            await this.playBrowserSpeechFallback({
              text: next.text,
              playToken,
              effectiveSpeed,
              effectivePitch,
              volume,
              onStart: () => {
                if (!hasStartedPlayback) {
                  hasStartedPlayback = true;
                  onStart?.();
                }
              },
              onLevel,
            });
          }
        }

        // Wait for remaining scheduled WebAudio buffers from all sentences to finish playing
        if (ctx && !cancelled && playToken === this.activePlayToken) {
          while (this.scheduledSources.size > 0 && !cancelled && playToken === this.activePlayToken) {
            await new Promise((r) => setTimeout(r, 45));
          }
        }
      } finally {
        workerRunning = false;
        if (flushed && utterances.length === 0) {
          if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = 0;
          }
          onLevel?.(0);
          if (hasStartedPlayback && !cancelled && playToken === this.activePlayToken) {
            onEnd?.();
          }
          this.activeQueueCleanups.delete(cleanup);
          resolveDoneWaiters();
        } else if (!cancelled && utterances.length > 0) {
          void runWorker();
        }
      }
    };

    const enqueueSentence = (sentence: string) => {
      const cleaned = cleanTextForSpeech(sentence);
      if (!cleaned || cancelled || playToken !== this.activePlayToken) return;
      const item: QueuedUtterance = {
        text: cleaned,
        chunks: [],
        fetchDone: false,
        fetchError: false,
        notify: null,
      };
      utterances.push(item);
      startPrefetch(item);
      void runWorker();
    };

    const drainCompleteSentences = (forceAll: boolean) => {
      // Skip incomplete fenced code blocks until closed or forced
      const openFenceIdx = rawBuffer.indexOf('```');
      if (!forceAll && openFenceIdx !== -1 && rawBuffer.indexOf('```', openFenceIdx + 3) === -1) {
        return;
      }

      while (rawBuffer.length > 0) {
        const sentenceMatch = rawBuffer.match(/^([\s\S]*?(?:[.?!।؟]+(?=\s|$)|\n+))/);
        if (sentenceMatch && sentenceMatch[1]) {
          const candidate = sentenceMatch[1];
          const cleaned = cleanTextForSpeech(candidate);
          if (cleaned.length >= 10 || forceAll) {
            rawBuffer = rawBuffer.slice(candidate.length);
            if (cleaned) enqueueSentence(cleaned);
            continue;
          }
        }

        // For long clauses without sentence punctuation, split early at comma/semicolon so voice starts fast
        if (rawBuffer.length >= 95) {
          const clauseMatch = rawBuffer.match(/^([\s\S]{35,160}?[,;—–]\s+)/);
          if (clauseMatch && clauseMatch[1]) {
            rawBuffer = rawBuffer.slice(clauseMatch[1].length);
            enqueueSentence(clauseMatch[1]);
            continue;
          }
        }

        break;
      }

      if (forceAll && rawBuffer.trim()) {
        const tail = rawBuffer;
        rawBuffer = '';
        enqueueSentence(tail);
      }
    };

    return {
      pushDelta: (delta: string) => {
        if (cancelled || playToken !== this.activePlayToken || !delta) return;
        rawBuffer += delta;
        drainCompleteSentences(false);
      },
      flushAndWait: async () => {
        if (cancelled || playToken !== this.activePlayToken) return;
        flushed = true;
        drainCompleteSentences(true);
        if (!workerRunning && utterances.length === 0 && this.scheduledSources.size === 0) {
          if (this.rafId) {
            cancelAnimationFrame(this.rafId);
            this.rafId = 0;
          }
          onLevel?.(0);
          if (hasStartedPlayback) onEnd?.();
          this.activeQueueCleanups.delete(cleanup);
          return;
        }
        await new Promise<void>((resolve) => {
          doneResolvers.push(resolve);
          if (!workerRunning) void runWorker();
        });
      },
      cancel: () => {
        if (playToken === this.activePlayToken) {
          this.stop(onLevel);
        } else {
          cleanup();
        }
      },
    };
  }
}

export const faizaVoicePlayer = new FaizaVoicePlayer();
