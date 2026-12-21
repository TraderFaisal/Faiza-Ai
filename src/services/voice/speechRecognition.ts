import { apiClient } from '../apiClient.ts';

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  0: SpeechRecognitionAlternative;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResult>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface RecognitionSession {
  stop: () => void;
  abort: () => void;
}

function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionLike) | null {
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return Boolean(getSpeechRecognitionConstructor()) || Boolean(navigator.mediaDevices?.getUserMedia);
}

/**
 * Single-turn dictation / voice capture used across floating assistant, HUD, and chat composer.
 * Uses single-stream MediaRecorder + Gemini Transcribe whenever available so Android Chrome
 * and desktop browsers never suffer dual-mic contention and Bangla/Banglish/English all work reliably.
 */
export async function startVoiceCapture(options: {
  language?: string;
  disableAutoStop?: boolean;
  maxDurationMs?: number;
  onInterim?: (text: string) => void;
  onTranscribingStart?: () => void;
  onTranscribingEnd?: () => void;
  onFinal: (text: string) => void;
  onLevel?: (level: number) => void;
  onError: (message: string) => void;
  onEnd?: () => void;
}): Promise<RecognitionSession> {
  const canUseMediaRecorder =
    typeof MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
  const SpeechCtor = getSpeechRecognitionConstructor();

  // Fallback exclusively to Web SpeechRecognition when MediaRecorder is unavailable
  // (never open getUserMedia concurrently with SpeechRecognition to prevent Android mic conflicts)
  if (!canUseMediaRecorder && SpeechCtor) {
    const recognition = new SpeechCtor();
    recognition.continuous = Boolean(options.disableAutoStop);
    recognition.interimResults = true;
    recognition.lang = options.language === 'Bangla' ? 'bn-BD' : 'en-US';

    let stopped = false;
    let aborted = false;
    let finalTranscript = '';
    let lastInterim = '';
    let hadError = false;

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0]?.transcript || '';
        if (result.isFinal) finalTranscript += text + ' ';
        else interim += text;
      }
      lastInterim = interim.trim();
      const preview = (finalTranscript + interim).trim();
      if (preview) {
        options.onInterim?.(preview);
        options.onLevel?.(0.55);
      }
    };

    recognition.onerror = (event) => {
      hadError = true;
      options.onLevel?.(0);
      if (event.error === 'not-allowed') options.onError('Microphone permission denied. Please allow microphone access.');
      else if (event.error === 'no-speech') options.onError('No speech detected. Please try again.');
      else if (event.error !== 'aborted') options.onError(`Speech recognition error: ${event.error}`);
    };

    recognition.onend = () => {
      stopped = true;
      options.onLevel?.(0);
      if (!aborted) {
        const trimmed = (finalTranscript.trim() || lastInterim).trim();
        if (trimmed) {
          options.onFinal(trimmed);
        } else if (!hadError) {
          options.onError('No speech detected. Please try again.');
        }
      }
      options.onEnd?.();
    };

    try {
      recognition.start();
    } catch {
      stopped = true;
      options.onLevel?.(0);
      options.onError('Could not start speech recognition.');
      options.onEnd?.();
    }

    return {
      stop: () => {
        if (!stopped) {
          stopped = true;
          try {
            recognition.stop();
          } catch {
            options.onLevel?.(0);
            options.onEnd?.();
          }
        }
      },
      abort: () => {
        stopped = true;
        aborted = true;
        try {
          recognition.abort();
        } catch {
          // ignore
        }
        options.onLevel?.(0);
      },
    };
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    options.onError('Microphone access is not supported in this browser.');
    options.onEnd?.();
    return { stop: () => {}, abort: () => {} };
  }

  let mediaStream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let meterRafId = 0;
  let silenceMonitorRaf = 0;
  let maxDurationTimer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let aborted = false;
  let cleanedUp = false;

  const cleanupAudioMeter = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (meterRafId) {
      cancelAnimationFrame(meterRafId);
      meterRafId = 0;
    }
    if (silenceMonitorRaf) {
      cancelAnimationFrame(silenceMonitorRaf);
      silenceMonitorRaf = 0;
    }
    if (maxDurationTimer) {
      clearTimeout(maxDurationTimer);
      maxDurationTimer = null;
    }
    if (audioCtx && audioCtx.state !== 'closed') {
      void audioCtx.close().catch(() => {});
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
    }
    options.onLevel?.(0);
  };

  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextCtor) {
      audioCtx = new AudioContextCtor();
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => {});
      }
      const source = audioCtx.createMediaStreamSource(mediaStream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        if (stopped || aborted || cleanedUp) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length / 128;
        options.onLevel?.(Math.min(1, avg * 1.8));
        meterRafId = requestAnimationFrame(tick);
      };
      tick();
    }
  } catch (err) {
    const errName = err instanceof Error ? err.name : '';
    const msg =
      errName === 'NotAllowedError' || errName === 'PermissionDeniedError'
        ? 'Microphone permission was denied. Please allow microphone access in your browser or device settings.'
        : errName === 'NotFoundError' || errName === 'DevicesNotFoundError'
          ? 'No microphone device found. Please connect a microphone and try again.'
          : 'Unable to access microphone. Please check your audio device.';
    options.onError(msg);
    cleanupAudioMeter();
    options.onEnd?.();
    return { stop: () => {}, abort: () => {} };
  }

  const pickBestAudioMimeType = (): string => {
    if (typeof MediaRecorder === 'undefined') return 'audio/webm';
    const candidates = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/ogg;codecs=opus',
      'audio/mp4',
    ];
    for (const candidate of candidates) {
      if (MediaRecorder.isTypeSupported(candidate)) return candidate;
    }
    return '';
  };

  const blobToBase64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = typeof reader.result === 'string' ? reader.result : '';
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
      reader.readAsDataURL(blob);
    });

  const mimeType = pickBestAudioMimeType();
  let recorder: MediaRecorder;
  try {
    recorder = mimeType ? new MediaRecorder(mediaStream, { mimeType }) : new MediaRecorder(mediaStream);
  } catch {
    cleanupAudioMeter();
    options.onError('Audio recording is not supported in this browser.');
    options.onEnd?.();
    return { stop: () => {}, abort: () => {} };
  }

  const resolvedMime = recorder.mimeType || mimeType || 'audio/webm';
  const chunks: BlobPart[] = [];

  // Auto-stop single-turn capture smoothly after user finishes speaking (~680ms silence after speech).
  // Skip VAD auto-stop when disableAutoStop is true (used by Handy Hold / Toggle dictation modes).
  if (audioCtx && !options.disableAutoStop) {
    const vadSource = audioCtx.createMediaStreamSource(mediaStream);
    const vadAnalyser = audioCtx.createAnalyser();
    vadAnalyser.fftSize = 512;
    vadSource.connect(vadAnalyser);
    const timeData = new Uint8Array(vadAnalyser.fftSize);
    let hasSpoken = false;
    let voicedFrames = 0;
    let ambientRms = 0.005;
    let lastSpokeAt = Date.now();
    const startedAt = Date.now();

    const monitorSilence = () => {
      if (stopped || aborted || recorder.state === 'inactive') return;
      vadAnalyser.getByteTimeDomainData(timeData);
      let sumSq = 0;
      for (let i = 0; i < timeData.length; i++) {
        const n = (timeData[i] - 128) / 128;
        sumSq += n * n;
      }
      const rms = Math.sqrt(sumSq / timeData.length);
      const now = Date.now();
      const speechThreshold = Math.max(0.009, Math.min(0.025, ambientRms * 2.2));
      if (rms > speechThreshold) {
        voicedFrames++;
        if (voicedFrames >= 2) {
          hasSpoken = true;
          lastSpokeAt = now;
        }
      } else {
        if (!hasSpoken) {
          ambientRms = ambientRms * 0.94 + rms * 0.06;
        }
        if (hasSpoken && now - lastSpokeAt > 680 && now - startedAt > 500) {
          stopped = true;
          try {
            recorder.stop();
          } catch {
            // ignore
          }
          return;
        }
        if (!hasSpoken && now - startedAt > 9000) {
          stopped = true;
          try {
            recorder.stop();
          } catch {
            // ignore
          }
          return;
        }
      }
      silenceMonitorRaf = requestAnimationFrame(monitorSilence);
    };
    silenceMonitorRaf = requestAnimationFrame(monitorSilence);
  }

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  recorder.onstop = async () => {
    cleanupAudioMeter();
    if (aborted) {
      options.onEnd?.();
      return;
    }
    if (chunks.length === 0) {
      options.onError('No speech detected. Please speak closer to the microphone.');
      options.onEnd?.();
      return;
    }
    try {
      const blob = new Blob(chunks, { type: resolvedMime });
      if (blob.size < 450) {
        options.onError('No speech detected. Please speak a bit longer or closer to the mic.');
        return;
      }
      options.onTranscribingStart?.();
      options.onInterim?.('Transcribing speech...');
      const base64 = await blobToBase64(blob);
      const result = await apiClient.transcribeAudio(base64, resolvedMime, options.language);
      if (aborted) return;
      const cleanTranscript = result.transcript?.trim() || '';
      if (cleanTranscript) {
        options.onFinal(cleanTranscript);
      } else {
        options.onError('Could not catch any words. Please try speaking again.');
      }
    } catch (err) {
      if (!aborted) {
        options.onError(err instanceof Error ? err.message : 'Audio transcription failed.');
      }
    } finally {
      options.onTranscribingEnd?.();
      options.onEnd?.();
    }
  };

  try {
    recorder.start(250);
    const maxMs = options.maxDurationMs ?? (options.disableAutoStop ? 120_000 : 0);
    if (maxMs > 0) {
      maxDurationTimer = setTimeout(() => {
        if (!stopped && !aborted && recorder.state !== 'inactive') {
          stopped = true;
          try {
            recorder.stop();
          } catch {
            // ignore
          }
        }
      }, maxMs);
    }
  } catch {
    cleanupAudioMeter();
    options.onError('Could not start audio recording.');
    options.onEnd?.();
    return { stop: () => {}, abort: () => {} };
  }

  return {
    stop: () => {
      if (!stopped) {
        stopped = true;
        if (silenceMonitorRaf) {
          cancelAnimationFrame(silenceMonitorRaf);
          silenceMonitorRaf = 0;
        }
        try {
          if (recorder.state !== 'inactive') recorder.stop();
          else cleanupAudioMeter();
        } catch {
          cleanupAudioMeter();
          options.onEnd?.();
        }
      }
    },
    abort: () => {
      stopped = true;
      aborted = true;
      chunks.length = 0;
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // ignore
      }
      cleanupAudioMeter();
    },
  };
}

export interface ContinuousCallController {
  setMuted: (muted: boolean) => void;
  setAssistantBusy: (busy: boolean) => void;
  setAssistantSpeaking: (speaking: boolean) => void;
  forceCommitUtterance: () => void;
  destroy: () => void;
}

/**
 * Hands-free Voice Activity Detection (VAD) + Silence Detection engine for Voice & Call Mode.
 * Uses adaptive Web Audio RMS energy thresholding + MediaRecorder + Gemini Transcribe
 * for accurate English, Bengali, and Banglish speech capture with instant barge-in support.
 */
export async function startContinuousVadCall(options: {
  onLevel: (level: number) => void;
  onVoiceActivityStart: () => void;
  onBargeIn: () => void;
  onUtteranceCaptured: (transcript: string) => void;
  onTranscribingStart: () => void;
  onTranscribingEnd?: (didCapture: boolean) => void;
  onSilenceTick?: (silentSeconds: number) => void;
  onError: (message: string) => void;
}): Promise<ContinuousCallController> {
  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let rafId = 0;
  let destroyed = false;
  let muted = false;
  let assistantBusy = false;
  let assistantSpeaking = false;
  let transcribing = false;

  let recorder: MediaRecorder | null = null;
  let chunks: BlobPart[] = [];
  let isCapturingSpeech = false;
  let speechStartAt = 0;
  let voicedFrameCount = 0;
  let lastVoiceDetectedAt = Date.now();
  let lastSilenceReportedSec = 0;
  let bargeInFrames = 0;

  const pickBestMime = (): string => {
    if (typeof MediaRecorder === 'undefined') return 'audio/webm';
    const list = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
    for (const c of list) {
      if (MediaRecorder.isTypeSupported(c)) return c;
    }
    return '';
  };

  const blobToB64 = (blob: Blob): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = typeof reader.result === 'string' ? reader.result : '';
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = () => reject(new Error('Failed to encode audio.'));
      reader.readAsDataURL(blob);
    });

  const mimeType = pickBestMime();

  const startUtteranceRecording = () => {
    if (!stream || isCapturingSpeech || transcribing || destroyed || muted) return;
    isCapturingSpeech = true;
    speechStartAt = Date.now();
    lastVoiceDetectedAt = Date.now();
    voicedFrameCount = 0;
    chunks = [];

    try {
      recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const resolvedMime = recorder.mimeType || mimeType || 'audio/webm';

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = async () => {
        const durationMs = Date.now() - speechStartAt;
        const capturedChunks = [...chunks];
        const capturedVoicedFrames = voicedFrameCount;
        chunks = [];
        isCapturingSpeech = false;

        if (destroyed || capturedChunks.length === 0 || durationMs < 280 || capturedVoicedFrames < 3) {
          options.onTranscribingEnd?.(false);
          return;
        }

        const blob = new Blob(capturedChunks, { type: resolvedMime });
        if (blob.size < 650) {
          options.onTranscribingEnd?.(false);
          return;
        }

        transcribing = true;
        options.onTranscribingStart();
        let didCapture = false;
        try {
          const base64 = await blobToB64(blob);
          const { transcript } = await apiClient.transcribeAudio(base64, resolvedMime);
          const cleaned = transcript.trim();
          if (cleaned) {
            didCapture = true;
            lastVoiceDetectedAt = Date.now();
            lastSilenceReportedSec = 0;
            options.onUtteranceCaptured(cleaned);
          }
        } catch (err) {
          if (!destroyed) {
            options.onError(err instanceof Error ? err.message : 'Speech transcription failed.');
          }
        } finally {
          transcribing = false;
          if (!destroyed) {
            options.onTranscribingEnd?.(didCapture);
          }
        }
      };
      recorder.start();
      options.onVoiceActivityStart();
    } catch {
      isCapturingSpeech = false;
    }
  };

  const stopUtteranceRecording = () => {
    if (recorder && recorder.state !== 'inactive') {
      try {
        recorder.stop();
      } catch {
        isCapturingSpeech = false;
      }
    } else {
      isCapturingSpeech = false;
    }
  };

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (err) {
    const msg =
      err instanceof Error && err.name === 'NotAllowedError'
        ? 'Microphone permission denied. Enable microphone access to use Voice Mode.'
        : 'Unable to access microphone for Voice Mode.';
    options.onError(msg);
    return {
      setMuted: () => {},
      setAssistantBusy: () => {},
      setAssistantSpeaking: () => {},
      forceCommitUtterance: () => {},
      destroy: () => {},
    };
  }

  const AudioContextCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  audioCtx = new AudioContextCtor();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 512;
  source.connect(analyser);

  const timeData = new Uint8Array(analyser.fftSize);
  const BARGE_IN_THRESHOLD = 0.068;
  const SILENCE_HANGOVER_MS = 600;
  const MAX_UTTERANCE_MS = 22000;
  let ambientRms = 0.006;
  let speechFrames = 0;

  const loop = () => {
    if (destroyed) return;

    analyser.getByteTimeDomainData(timeData);
    let sumSq = 0;
    for (let i = 0; i < timeData.length; i++) {
      const normalized = (timeData[i] - 128) / 128;
      sumSq += normalized * normalized;
    }
    const rms = Math.sqrt(sumSq / timeData.length);
    const visualLevel = muted ? 0 : Math.min(1, rms * 5.8);

    if (!assistantSpeaking) {
      options.onLevel(visualLevel);
    }

    const now = Date.now();
    const adaptiveThreshold = Math.max(0.011, Math.min(0.036, ambientRms * 2.15));

    if (!muted) {
      if (assistantSpeaking) {
        // Detect sustained human barge-in over speaker threshold
        if (rms > BARGE_IN_THRESHOLD) {
          bargeInFrames++;
          if (bargeInFrames >= 5) {
            bargeInFrames = 0;
            options.onBargeIn();
            startUtteranceRecording();
          }
        } else {
          bargeInFrames = Math.max(0, bargeInFrames - 1);
        }
      } else if (!assistantBusy && !transcribing) {
        if (rms > adaptiveThreshold) {
          speechFrames++;
          if (isCapturingSpeech) voicedFrameCount++;
          lastVoiceDetectedAt = now;
          lastSilenceReportedSec = 0;
          if (!isCapturingSpeech && speechFrames >= 3) {
            startUtteranceRecording();
          } else if (isCapturingSpeech && now - speechStartAt > MAX_UTTERANCE_MS) {
            stopUtteranceRecording();
          }
        } else {
          speechFrames = 0;
          if (!isCapturingSpeech) {
            ambientRms = ambientRms * 0.96 + rms * 0.04;
          }
          if (isCapturingSpeech) {
            if (now - lastVoiceDetectedAt > SILENCE_HANGOVER_MS) {
              stopUtteranceRecording();
            }
          } else {
            const silentSec = Math.floor((now - lastVoiceDetectedAt) / 1000);
            if (silentSec !== lastSilenceReportedSec) {
              lastSilenceReportedSec = silentSec;
              options.onSilenceTick?.(silentSec);
            }
          }
        }
      } else {
        speechFrames = 0;
        lastVoiceDetectedAt = now;
      }
    }

    rafId = requestAnimationFrame(loop);
  };

  rafId = requestAnimationFrame(loop);

  return {
    setMuted: (m) => {
      muted = m;
      if (m) {
        stopUtteranceRecording();
        options.onLevel(0);
      } else {
        lastVoiceDetectedAt = Date.now();
      }
    },
    setAssistantBusy: (b) => {
      assistantBusy = b;
      if (!b) {
        lastVoiceDetectedAt = Date.now();
        lastSilenceReportedSec = 0;
      }
    },
    setAssistantSpeaking: (s) => {
      assistantSpeaking = s;
      bargeInFrames = 0;
      if (!s) {
        lastVoiceDetectedAt = Date.now();
        lastSilenceReportedSec = 0;
      }
    },
    forceCommitUtterance: () => {
      if (isCapturingSpeech) {
        voicedFrameCount = Math.max(voicedFrameCount, 5);
        stopUtteranceRecording();
      }
    },
    destroy: () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (recorder && recorder.state !== 'inactive') {
        try {
          chunks = [];
          recorder.stop();
        } catch {
          // ignore
        }
      }
      if (audioCtx && audioCtx.state !== 'closed') {
        void audioCtx.close().catch(() => {});
      }
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
      options.onLevel(0);
    },
  };
}
