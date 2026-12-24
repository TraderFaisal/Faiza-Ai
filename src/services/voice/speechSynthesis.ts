import { apiClient } from '../apiClient.ts';
import {
  buildEmotionSignalFromVoicePreset,
  VOICE_EMOTION_PRESETS,
} from '../gemini/emotionAnalyzer.ts';
import type { EmotionSignal, VoiceEmotionPreset } from '../../types/faiza.ts';

export const EXCLUSIVE_CUSTOM_VOICE_PROVIDER = 'FAIZA Custom Voice (Gemini TTS)';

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

export function cleanTextForSpeech(raw: string): string {
  return String(raw || '')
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
  sessionId: string;
}

export type VoicePlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface VoiceDiagnosticsSnapshot {
  exclusiveCustomVoiceEnabled: true;
  roboticFallbackDisabled: true;
  browserTtsDisabled: true;
  nativeTtsDisabled: true;
  activeProvider: string;
  activeVoiceId: string;
  sessionId: string | null;
  status: VoicePlaybackStatus;
  activeAudioSessions: number;
  concurrentTtsEngines: number; // Always 0 competing/secondary engines
  duplicateBlockedCount: number;
  duplicateDetectionStatus: string;
  lastError: string | null;
  lastMode: string;
  lastResponseId: string | null;
  lastUpdatedAt: string;
}

export interface VoiceSpeakParams {
  text: string;
  voiceId?: string;
  speed?: number;
  volume?: number;
  emotion?: EmotionSignal | null;
  styleOverride?: string;
  /** Stable identifier used to deduplicate StrictMode double-effects, reconnects, and repeated renders. */
  responseId?: string;
  /** Explicit user replay bypasses responseId/burst dedupe while still stopping previous audio first. */
  allowReplay?: boolean;
  /** Personality mode label for diagnostics only (never changes TTS provider). */
  modeLabel?: string;
  onStart?: () => void;
  onLevel?: (level: number) => void;
  onEnd?: () => void;
  onError?: (err: string) => void;
}

export interface VoiceTtsTransport {
  speakTextStream: typeof apiClient.speakTextStream;
  speakText: typeof apiClient.speakText;
}

type DiagnosticsListener = (snapshot: VoiceDiagnosticsSnapshot) => void;

const RESPONSE_ID_TTL_MS = 60_000;
const MAX_RECENT_IDS = 120;
const BURST_DEDUPE_MS = 900;

/**
 * FAIZA Exclusive Voice Manager — SINGLE AUTHORITATIVE TTS ENGINE.
 *
 * Architectural guarantees:
 * 1. Exclusively uses the configured custom FAIZA voice provider (/api/voice/speak-stream & /api/voice/speak).
 * 2. Browser SpeechSynthesis fallback is permanently removed (zero SpeechSynthesisUtterance / .speak calls).
 * 3. Native Android TextToSpeech fallback is permanently disabled.
 * 4. Strictly enforces ONE active audio playback session across TTS and Live Voice sessions.
 * 5. Deduplicates repeated responseIds and rapid duplicate playback bursts.
 * 6. On custom voice API failure, emits a clear error and remains completely silent.
 */
export class FaizaVoiceManager {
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
  private activePlayToken = 0;

  // Exclusive session & external live-audio coordination
  private currentSessionId: string | null = null;
  private currentStatus: VoicePlaybackStatus = 'idle';
  private activeVoiceId = 'Kore';
  private lastMode = 'default';
  private lastError: string | null = null;
  private lastResponseId: string | null = null;
  private lastFailedRequest: Omit<VoiceSpeakParams, 'onStart' | 'onLevel' | 'onEnd' | 'onError'> | null = null;
  private activeExternalStop: (() => void) | null = null;

  // Deduplication state
  private recentResponseIds = new Map<string, number>();
  private lastAutoTextSignature = '';
  private lastAutoTextAtMs = 0;
  private duplicateBlockedCount = 0;

  // Diagnostics subscribers
  private listeners = new Set<DiagnosticsListener>();

  // Injectable transport for deterministic unit testing
  private transport: VoiceTtsTransport = {
    speakTextStream: (p) => apiClient.speakTextStream(p),
    speakText: (text, voiceId, style, emotion, intensity) =>
      apiClient.speakText(text, voiceId, style, emotion, intensity),
  };

  public setTransportForTesting(transport: VoiceTtsTransport | null): void {
    this.transport = transport ?? {
      speakTextStream: (p) => apiClient.speakTextStream(p),
      speakText: (text, voiceId, style, emotion, intensity) =>
        apiClient.speakText(text, voiceId, style, emotion, intensity),
    };
  }

  public resetForTesting(): void {
    this.stop();
    this.recentResponseIds.clear();
    this.lastAutoTextSignature = '';
    this.lastAutoTextAtMs = 0;
    this.duplicateBlockedCount = 0;
    this.lastError = null;
    this.lastResponseId = null;
    this.lastFailedRequest = null;
    this.currentStatus = 'idle';
    this.emitDiagnostics();
  }

  public subscribeDiagnostics(listener: DiagnosticsListener): () => void {
    this.listeners.add(listener);
    listener(this.getDiagnostics());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getDiagnostics(): VoiceDiagnosticsSnapshot {
    const activeCount =
      this.currentStatus === 'playing' ||
      this.currentStatus === 'loading' ||
      this.currentStatus === 'paused' ||
      Boolean(this.activeExternalStop)
        ? 1
        : 0;
    return {
      exclusiveCustomVoiceEnabled: true,
      roboticFallbackDisabled: true,
      browserTtsDisabled: true,
      nativeTtsDisabled: true,
      activeProvider: EXCLUSIVE_CUSTOM_VOICE_PROVIDER,
      activeVoiceId: this.activeVoiceId,
      sessionId: this.currentSessionId,
      status: this.currentStatus,
      activeAudioSessions: activeCount,
      concurrentTtsEngines: 0,
      duplicateBlockedCount: this.duplicateBlockedCount,
      duplicateDetectionStatus:
        this.duplicateBlockedCount > 0
          ? `Active (${this.duplicateBlockedCount} duplicate${this.duplicateBlockedCount === 1 ? '' : 's'} blocked)`
          : 'Active (No duplicates detected)',
      lastError: this.lastError,
      lastMode: this.lastMode,
      lastResponseId: this.lastResponseId,
      lastUpdatedAt: new Date().toISOString(),
    };
  }

  private emitDiagnostics(): void {
    const snap = this.getDiagnostics();
    for (const listener of this.listeners) {
      try {
        listener(snap);
      } catch {
        // isolate subscriber errors
      }
    }
  }

  private setStatus(status: VoicePlaybackStatus, err: string | null = this.lastError): void {
    this.currentStatus = status;
    this.lastError = err;
    this.emitDiagnostics();
  }

  /**
   * Registers an active external audio session (e.g., Gemini Live WebSocket audio).
   * Immediately stops any active TTS session so live audio and TTS NEVER overlap.
   */
  public registerExternalSession(sessionId: string, stopFn: () => void): () => void {
    this.stop();
    this.currentSessionId = sessionId;
    this.activeExternalStop = stopFn;
    this.setStatus('playing', null);
    return () => {
      if (this.activeExternalStop === stopFn) {
        this.activeExternalStop = null;
        if (this.currentSessionId === sessionId) {
          this.currentSessionId = null;
          this.setStatus('idle', this.lastError);
        } else {
          this.emitDiagnostics();
        }
      }
    };
  }

  private pruneResponseIds(nowMs: number): void {
    if (this.recentResponseIds.size <= MAX_RECENT_IDS) return;
    for (const [id, ts] of this.recentResponseIds.entries()) {
      if (nowMs - ts > RESPONSE_ID_TTL_MS) {
        this.recentResponseIds.delete(id);
      }
    }
    if (this.recentResponseIds.size > MAX_RECENT_IDS) {
      this.recentResponseIds.clear();
    }
  }

  private shouldBlockDuplicate(cleanText: string, responseId?: string, allowReplay = false): boolean {
    if (allowReplay) return false;
    const nowMs = Date.now();
    this.pruneResponseIds(nowMs);

    const rid = responseId?.trim();
    if (rid) {
      const seenAt = this.recentResponseIds.get(rid);
      if (seenAt && nowMs - seenAt < RESPONSE_ID_TTL_MS) {
        this.duplicateBlockedCount += 1;
        this.emitDiagnostics();
        return true;
      }
      this.recentResponseIds.set(rid, nowMs);
      this.lastResponseId = rid;
      return false;
    }

    // Short burst dedupe protects against StrictMode / rapid double effects when callers omit responseId
    const sig = cleanText.slice(0, 140).toLowerCase();
    if (sig && sig === this.lastAutoTextSignature && nowMs - this.lastAutoTextAtMs < BURST_DEDUPE_MS) {
      this.duplicateBlockedCount += 1;
      this.emitDiagnostics();
      return true;
    }
    this.lastAutoTextSignature = sig;
    this.lastAutoTextAtMs = nowMs;
    return false;
  }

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

  private cancelStrayBrowserSpeech(): void {
    // Safety guard ONLY: cancels any stray queue from browser extensions/OS; NEVER speaks!
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }
  }

  /**
   * Synchronously unlocks Web Audio inside a direct user click/tap gesture
   * so delayed async custom-voice playback is never blocked by autoplay policy.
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
    this.currentSessionId = null;

    if (this.activeExternalStop) {
      const stopExternal = this.activeExternalStop;
      this.activeExternalStop = null;
      try {
        stopExternal();
      } catch {
        // ignore external stop error
      }
    }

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
      try {
        URL.revokeObjectURL(this.htmlAudioUrl);
      } catch {
        // ignore
      }
      this.htmlAudioUrl = null;
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    this.isPaused = false;
    this.cancelStrayBrowserSpeech();
    onLevel?.(0);
    this.setStatus('idle', this.lastError);
  }

  public pause() {
    if (
      this.audioCtx &&
      this.audioCtx.state === 'running' &&
      (this.sourceNode || this.scheduledSources.size > 0)
    ) {
      void this.audioCtx.suspend();
      this.isPaused = true;
      this.setStatus('paused');
    } else if (this.htmlAudio && !this.htmlAudio.paused) {
      this.htmlAudio.pause();
      this.isPaused = true;
      this.setStatus('paused');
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
      this.setStatus('playing');
    } else if (this.htmlAudio && this.htmlAudio.paused) {
      void this.htmlAudio.play().catch(() => {});
      this.isPaused = false;
      this.setStatus('playing');
    }
  }

  public getPaused() {
    return this.isPaused;
  }

  public getLastFailedRequest() {
    return this.lastFailedRequest;
  }

  public async retryLastFailed(callbacks?: {
    onStart?: () => void;
    onLevel?: (level: number) => void;
    onEnd?: () => void;
    onError?: (err: string) => void;
  }): Promise<void> {
    if (!this.lastFailedRequest) {
      callbacks?.onError?.('No failed voice request available to retry.');
      return;
    }
    await this.speak({
      ...this.lastFailedRequest,
      allowReplay: true,
      ...callbacks,
    });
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
    responseId?: string;
    allowReplay?: boolean;
    modeLabel?: string;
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
      responseId: params.responseId,
      allowReplay: params.allowReplay,
      modeLabel: params.modeLabel,
      onStart: params.onStart,
      onLevel: params.onLevel,
      onEnd: params.onEnd,
      onError: params.onError,
    });
  }

  /**
   * Speaks exclusively through the configured custom FAIZA voice provider:
   *   1) /api/voice/speak-stream (low-latency PCM chunks)
   *   2) /api/voice/speak (same custom voice, unary WAV fallback)
   * If BOTH fail, remains strictly SILENT and invokes onError.
   * ZERO browser SpeechSynthesis / native Android TTS fallback.
   */
  public async speak(params: VoiceSpeakParams) {
    const {
      text,
      voiceId = 'Kore',
      speed = 0.96,
      volume = 1.0,
      emotion,
      styleOverride,
      responseId,
      allowReplay = false,
      modeLabel,
      onStart,
      onLevel,
      onEnd,
      onError,
    } = params;

    const clean = cleanTextForSpeech(text);
    if (!clean) {
      onEnd?.();
      return;
    }

    if (this.shouldBlockDuplicate(clean, responseId, allowReplay)) {
      return;
    }

    this.stop(onLevel);
    const playToken = this.activePlayToken;
    const sessionId = `voice_${playToken}_${Date.now().toString(36)}`;
    this.currentSessionId = sessionId;
    this.activeVoiceId = voiceId || 'Kore';
    if (modeLabel) this.lastMode = modeLabel;
    this.setStatus('loading', null);

    const effectiveSpeed = Math.min(1.45, Math.max(0.7, speed * (emotion?.speedFactor || 1.0)));
    const styleHint = styleOverride || this.buildStyleHint(emotion);

    const failSilently = (errMsg: string) => {
      if (playToken !== this.activePlayToken) return;
      this.lastFailedRequest = {
        text: clean,
        voiceId: this.activeVoiceId,
        speed,
        volume,
        emotion,
        styleOverride,
        modeLabel,
      };
      this.currentSessionId = null;
      this.setStatus('error', errMsg);
      onLevel?.(0);
      onError?.(errMsg);
    };

    const ctx = this.ensureAudioContext();
    let streamErrorMessage: string | null = null;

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
          this.lastFailedRequest = null;
          this.currentSessionId = null;
          onLevel?.(0);
          this.setStatus('idle', null);
          onEnd?.();
          resolveWaiter();
        }
      };

      try {
        if (ctx.state === 'suspended') {
          await ctx.resume().catch(() => {});
        }
        const ok = await this.transport.speakTextStream({
          text: clean,
          voiceId: this.activeVoiceId,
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
              this.setStatus('playing', null);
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
      } catch (err) {
        this.activeAbortControllers.delete(abortCtrl);
        streamErrorMessage = err instanceof Error ? err.message : 'Custom voice stream failed.';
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

    // Same custom voice provider, unary WAV transport (NO browser/native robotic fallback!)
    try {
      const { audioBase64, mimeType } = await this.transport.speakText(
        clean,
        this.activeVoiceId,
        styleHint,
        emotion?.emotion,
        emotion?.intensity
      );
      if (playToken !== this.activePlayToken) return;
      if (!audioBase64) {
        throw new Error('Custom FAIZA voice returned empty audio data.');
      }

      const binaryStr = atob(audioBase64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) {
        bytes[i] = binaryStr.charCodeAt(i);
      }

      const playbackCtx = this.ensureAudioContext();
      if (playbackCtx) {
        if (playbackCtx.state === 'suspended') {
          await playbackCtx.resume().catch(() => {});
        }
        try {
          const audioBuffer = await playbackCtx.decodeAudioData(bytes.buffer.slice(0));
          if (playToken !== this.activePlayToken) return;

          const source = playbackCtx.createBufferSource();
          source.buffer = audioBuffer;
          source.playbackRate.value = effectiveSpeed;

          const gain = playbackCtx.createGain();
          gain.gain.value = Math.min(1, Math.max(0, volume));
          this.gainNode = gain;

          const analyser = playbackCtx.createAnalyser();
          analyser.fftSize = 256;

          source.connect(gain);
          gain.connect(analyser);
          analyser.connect(playbackCtx.destination);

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
              this.lastFailedRequest = null;
              this.currentSessionId = null;
              onLevel?.(0);
              this.setStatus('idle', null);
              onEnd?.();
              resolve();
            };
            this.setStatus('playing', null);
            onStart?.();
            source.start(0);
            updateMeter();
          });
          return;
        } catch {
          // Try HTMLAudioElement strictly with the SAME custom voice WAV bytes
        }
      }

      if (playToken !== this.activePlayToken) return;
      if (typeof Blob === 'undefined' || typeof Audio === 'undefined' || typeof URL === 'undefined') {
        failSilently('Custom FAIZA voice could not play: Web Audio output unavailable. Robotic fallback is disabled.');
        return;
      }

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
          this.lastFailedRequest = null;
          this.currentSessionId = null;
          onLevel?.(0);
          this.setStatus('idle', null);
          onEnd?.();
          resolve();
        };
        audio.onerror = () => {
          if (this.rafId) cancelAnimationFrame(this.rafId);
          reject(new Error('Custom voice audio playback failed.'));
        };
        this.setStatus('playing', null);
        onStart?.();
        pulseLoop();
        audio.play().catch(reject);
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : streamErrorMessage || 'Custom voice API unavailable.';
      failSilently(
        `FAIZA Custom Voice (${this.activeVoiceId}) unavailable: ${detail}. Robotic fallback is disabled so playback remained silent.`
      );
    }
  }

  /**
   * Pipelined sentence-level streaming TTS queue for the EXCLUSIVE custom FAIZA voice.
   * Strictly plays chunks in order, aborts stale sessions, and NEVER falls back to robotic speech.
   */
  public createSpeechStreamQueue(params: {
    voiceId?: string;
    speed?: number;
    volume?: number;
    responseId?: string;
    modeLabel?: string;
    getEmotion?: () => EmotionSignal | null;
    getStyleOverride?: () => string | undefined;
    styleOverride?: string;
    onStart?: () => void;
    onLevel?: (level: number) => void;
    onEnd?: () => void;
    onError?: (err: string) => void;
  }): SpeechStreamQueue {
    const {
      voiceId = 'Kore',
      speed = 0.96,
      volume = 1.0,
      responseId,
      modeLabel,
      getEmotion,
      getStyleOverride,
      styleOverride,
      onStart,
      onLevel,
      onEnd,
      onError,
    } = params;

    this.stop(onLevel);
    const playToken = this.activePlayToken;
    const sessionId = `stream_${playToken}_${Date.now().toString(36)}`;
    this.currentSessionId = sessionId;
    this.activeVoiceId = voiceId || 'Kore';
    if (modeLabel) this.lastMode = modeLabel;
    if (responseId) {
      this.recentResponseIds.set(responseId, Date.now());
      this.lastResponseId = responseId;
    }
    this.setStatus('loading', null);

    let cancelled = false;
    let flushed = false;
    let rawBuffer = '';
    let hasStartedPlayback = false;
    let nextStartTime = 0;
    let hadFetchError = false;
    let lastChunkError: string | null = null;

    type BufferedChunk = { pcm: string; sampleRate: number };
    interface QueuedUtterance {
      seq: number;
      text: string;
      chunks: BufferedChunk[];
      fetchDone: boolean;
      fetchError: boolean;
      notify: (() => void) | null;
    }

    let nextSeq = 0;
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
          return await this.transport.speakTextStream({
            text: item.text,
            voiceId: this.activeVoiceId,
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
          hadFetchError = true;
          lastChunkError = 'Custom FAIZA voice stream returned no audio.';
        }
      } catch (err) {
        if (item.chunks.length === 0) {
          item.fetchError = true;
          hadFetchError = true;
          lastChunkError = err instanceof Error ? err.message : 'Custom FAIZA voice stream failed.';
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
        this.setStatus('playing', null);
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

          if (!ctx || !gain) {
            hadFetchError = true;
            lastChunkError = 'Web Audio output is unavailable. Robotic voice fallback is disabled.';
            break;
          }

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

          // Strict policy: if a custom voice chunk fails, do NOT speak via robotic browser TTS!
          if (next.fetchError && chunkCursor === 0 && !cancelled && playToken === this.activePlayToken) {
            hadFetchError = true;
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
          if (playToken === this.activePlayToken) {
            this.currentSessionId = null;
            if (!hasStartedPlayback && hadFetchError && !cancelled) {
              const errMsg = `FAIZA Custom Voice (${this.activeVoiceId}) failed: ${lastChunkError || 'Unavailable'}. Robotic fallback is disabled.`;
              this.setStatus('error', errMsg);
              onError?.(errMsg);
            } else {
              this.setStatus('idle', hadFetchError ? lastChunkError : null);
              if (hasStartedPlayback && !cancelled) {
                onEnd?.();
              }
            }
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
        seq: nextSeq++,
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
      sessionId,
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
          this.currentSessionId = null;
          if (!hasStartedPlayback && hadFetchError && !cancelled) {
            const errMsg = `FAIZA Custom Voice (${this.activeVoiceId}) failed: ${lastChunkError || 'Unavailable'}. Robotic fallback is disabled.`;
            this.setStatus('error', errMsg);
            onError?.(errMsg);
          } else {
            this.setStatus('idle', null);
            if (hasStartedPlayback) onEnd?.();
          }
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

export const faizaVoiceManager = new FaizaVoiceManager();
export const faizaVoicePlayer = faizaVoiceManager;
