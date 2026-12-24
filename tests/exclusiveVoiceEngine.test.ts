import { beforeEach, afterEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  EXCLUSIVE_CUSTOM_VOICE_PROVIDER,
  FaizaVoiceManager,
} from '../src/services/voice/speechSynthesis.ts';
import { DeviceAutomationBridge } from '../src/services/automation/DeviceAutomationBridge.ts';

function makePcmBase64(sampleCount = 480): string {
  const int16 = new Int16Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    int16[i] = Math.round(Math.sin((2 * Math.PI * 440 * i) / 24000) * 6000);
  }
  return Buffer.from(int16.buffer).toString('base64');
}

interface MockSourceRecord {
  startedAt: number | null;
  stopped: boolean;
  playbackRate: number;
  duration: number;
  finish: () => void;
}

class MockAudioBufferSourceNode {
  public buffer: { duration: number; getChannelData: () => Float32Array } | null = null;
  public playbackRate = { value: 1 };
  public onended: (() => void) | null = null;
  public stopped = false;
  public startedAt: number | null = null;
  private record: MockSourceRecord;
  private registry: MockSourceRecord[];

  constructor(registry: MockSourceRecord[]) {
    this.registry = registry;
    this.record = {
      startedAt: null,
      stopped: false,
      playbackRate: 1,
      duration: 0,
      finish: () => {
        if (!this.stopped) {
          this.stopped = true;
          this.record.stopped = true;
          const cb = this.onended;
          this.onended = null;
          cb?.();
        }
      },
    };
  }

  connect() {}
  disconnect() {}

  start(when = 0) {
    this.startedAt = when;
    this.record.startedAt = when;
    this.record.playbackRate = this.playbackRate.value;
    this.record.duration = this.buffer?.duration ?? 0.02;
    this.registry.push(this.record);
    setTimeout(() => this.record.finish(), 15);
  }

  stop() {
    this.stopped = true;
    this.record.stopped = true;
  }
}

function installBrowserAudioMocks() {
  const sources: MockSourceRecord[] = [];
  let browserSpeakCalls = 0;
  let browserCancelCalls = 0;

  class MockAudioContext {
    public state: 'running' | 'suspended' | 'closed' = 'running';
    public currentTime = 0;
    public destination = {};

    async resume() {
      this.state = 'running';
    }
    async suspend() {
      this.state = 'suspended';
    }
    createGain() {
      return { gain: { value: 1 }, connect() {} };
    }
    createAnalyser() {
      return {
        fftSize: 256,
        frequencyBinCount: 128,
        connect() {},
        getByteFrequencyData(arr: Uint8Array) {
          arr.fill(24);
        },
      };
    }
    createBuffer(_ch: number, len: number, sr: number) {
      const data = new Float32Array(len);
      return {
        duration: len / sr,
        getChannelData: () => data,
      };
    }
    createBufferSource() {
      return new MockAudioBufferSourceNode(sources);
    }
    async decodeAudioData() {
      return {
        duration: 0.05,
        getChannelData: () => new Float32Array(1200),
      };
    }
  }

  const prevWindow = (globalThis as Record<string, unknown>).window;
  const prevRaf = (globalThis as Record<string, unknown>).requestAnimationFrame;
  const prevCaf = (globalThis as Record<string, unknown>).cancelAnimationFrame;

  (globalThis as Record<string, unknown>).requestAnimationFrame = () => 1;
  (globalThis as Record<string, unknown>).cancelAnimationFrame = () => {};
  (globalThis as Record<string, unknown>).window = {
    AudioContext: MockAudioContext,
    speechSynthesis: {
      speak: () => {
        browserSpeakCalls += 1;
        throw new Error('FORBIDDEN: window.speechSynthesis.speak() must NEVER be called.');
      },
      cancel: () => {
        browserCancelCalls += 1;
      },
    },
  };

  return {
    sources,
    getBrowserSpeakCalls: () => browserSpeakCalls,
    getBrowserCancelCalls: () => browserCancelCalls,
    restore: () => {
      (globalThis as Record<string, unknown>).window = prevWindow;
      (globalThis as Record<string, unknown>).requestAnimationFrame = prevRaf;
      (globalThis as Record<string, unknown>).cancelAnimationFrame = prevCaf;
    },
  };
}

describe('FAIZA Exclusive Custom Voice Engine Architecture', () => {
  let manager: FaizaVoiceManager;
  let mocks: ReturnType<typeof installBrowserAudioMocks>;

  beforeEach(() => {
    mocks = installBrowserAudioMocks();
    manager = new FaizaVoiceManager();
    manager.resetForTesting();
  });

  afterEach(() => {
    manager.stop();
    mocks.restore();
  });

  it('1. plays configured custom voice exactly once', async () => {
    let streamCalls = 0;
    let startedCount = 0;
    let endedCount = 0;

    manager.setTransportForTesting({
      speakTextStream: async ({ onPcmChunk }) => {
        streamCalls += 1;
        onPcmChunk(makePcmBase64(480), 24000);
        return true;
      },
      speakText: async () => {
        throw new Error('Unary fallback should not be needed when stream succeeds');
      },
    });

    await manager.speak({
      text: 'Hello, this is FAIZA custom voice.',
      voiceId: 'Kore',
      responseId: 'resp-once-1',
      onStart: () => {
        startedCount += 1;
      },
      onEnd: () => {
        endedCount += 1;
      },
    });

    assert.equal(streamCalls, 1);
    assert.equal(startedCount, 1);
    assert.equal(endedCount, 1);
    assert.equal(mocks.sources.length, 1);
    assert.equal(mocks.getBrowserSpeakCalls(), 0);

    const diag = manager.getDiagnostics();
    assert.equal(diag.exclusiveCustomVoiceEnabled, true);
    assert.equal(diag.roboticFallbackDisabled, true);
    assert.equal(diag.concurrentTtsEngines, 0);
    assert.equal(diag.activeAudioSessions, 0);
    assert.equal(diag.activeProvider, EXCLUSIVE_CUSTOM_VOICE_PROVIDER);
  });

  it('2. never calls browser robotic voice (window.speechSynthesis.speak) even on total failure', async () => {
    manager.setTransportForTesting({
      speakTextStream: async () => {
        throw new Error('HTTP 503 custom stream offline');
      },
      speakText: async () => {
        throw new Error('HTTP 503 custom unary offline');
      },
    });

    let errText = '';
    await manager.speak({
      text: 'Should remain silent on failure.',
      voiceId: 'Kore',
      responseId: 'resp-fail-browser',
      onError: (e) => {
        errText = e;
      },
    });

    assert.equal(mocks.getBrowserSpeakCalls(), 0);
    assert.equal(mocks.sources.length, 0);
    assert.match(errText, /Robotic fallback is disabled/i);
  });

  it('3. permanently blocks native Android robotic TTS methods on DeviceAutomationBridge', async () => {
    const r1 = await DeviceAutomationBridge.speakNative('Robotic test');
    const r2 = await DeviceAutomationBridge.speakNativePreset('Robotic preset', 'Calm');

    assert.equal(r1.queued, false);
    assert.equal(r1.blocked, true);
    assert.equal(r2.queued, false);
    assert.equal(r2.blocked, true);
  });

  it('4. ignores duplicate responseIds and tracks duplicateBlockedCount', async () => {
    let streamCalls = 0;
    manager.setTransportForTesting({
      speakTextStream: async ({ onPcmChunk }) => {
        streamCalls += 1;
        onPcmChunk(makePcmBase64(480), 24000);
        return true;
      },
      speakText: async () => ({ audioBase64: '', mimeType: 'audio/wav', voiceName: 'Kore' }),
    });

    await manager.speak({ text: 'First delivery.', responseId: 'dup-id-1' });
    await manager.speak({ text: 'First delivery.', responseId: 'dup-id-1' });
    await manager.speak({ text: 'First delivery.', responseId: 'dup-id-1' });

    assert.equal(streamCalls, 1);
    assert.equal(mocks.sources.length, 1);
    assert.equal(manager.getDiagnostics().duplicateBlockedCount, 2);
  });

  it('5. prevents two simultaneous TTS requests from overlapping', async () => {
    let maxConcurrentActive = 0;
    let firstAborted = false;

    manager.setTransportForTesting({
      speakTextStream: async ({ text, signal, onPcmChunk }) => {
        const diag = manager.getDiagnostics();
        maxConcurrentActive = Math.max(maxConcurrentActive, diag.activeAudioSessions);
        if (text.includes('First')) {
          await new Promise<void>((resolve) => {
            const timer = setTimeout(resolve, 120);
            signal?.addEventListener('abort', () => {
              firstAborted = true;
              clearTimeout(timer);
              resolve();
            });
          });
          if (signal?.aborted) return false;
        }
        onPcmChunk(makePcmBase64(480), 24000);
        return true;
      },
      speakText: async () => ({ audioBase64: '', mimeType: 'audio/wav', voiceName: 'Kore' }),
    });

    const p1 = manager.speak({ text: 'First slow sentence.', responseId: 'sim-1' });
    await new Promise((r) => setTimeout(r, 15));
    const p2 = manager.speak({ text: 'Second interrupting sentence.', responseId: 'sim-2' });
    await Promise.all([p1, p2]);

    assert.equal(firstAborted, true);
    assert.equal(maxConcurrentActive <= 1, true);
    assert.equal(manager.getDiagnostics().concurrentTtsEngines, 0);
    assert.equal(mocks.getBrowserSpeakCalls(), 0);
  });

  it('6. stops previous audio immediately on interrupt (stop)', async () => {
    let aborted = false;
    manager.setTransportForTesting({
      speakTextStream: async ({ signal }) => {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, 500);
          signal?.addEventListener('abort', () => {
            aborted = true;
            clearTimeout(timer);
            resolve();
          });
        });
        return false;
      },
      speakText: async () => ({ audioBase64: '', mimeType: 'audio/wav', voiceName: 'Kore' }),
    });

    const pending = manager.speak({ text: 'Long playback to interrupt.', responseId: 'int-1' });
    await new Promise((r) => setTimeout(r, 10));
    manager.stop();
    await pending;

    assert.equal(aborted, true);
    assert.equal(manager.getDiagnostics().activeAudioSessions, 0);
    assert.equal(manager.getDiagnostics().status, 'idle');
  });

  it('7. stays silent on custom voice API failure, exposes error, and supports retry', async () => {
    let attempts = 0;
    manager.setTransportForTesting({
      speakTextStream: async ({ onPcmChunk }) => {
        attempts += 1;
        if (attempts === 1) throw new Error('429 RESOURCE_EXHAUSTED');
        onPcmChunk(makePcmBase64(480), 24000);
        return true;
      },
      speakText: async () => {
        throw new Error('429 RESOURCE_EXHAUSTED');
      },
    });

    let errReceived: string | null = null;
    await manager.speak({
      text: 'Retryable custom voice line.',
      voiceId: 'Zephyr',
      responseId: 'retry-1',
      onError: (e) => {
        errReceived = e;
      },
    });

    assert.ok(errReceived);
    assert.equal(mocks.sources.length, 0);
    assert.equal(manager.getDiagnostics().status, 'error');
    assert.ok(manager.getLastFailedRequest());

    let retryEnded = false;
    await manager.retryLastFailed({
      onEnd: () => {
        retryEnded = true;
      },
    });

    assert.equal(retryEnded, true);
    assert.equal(mocks.sources.length, 1);
    assert.equal(manager.getDiagnostics().status, 'idle');
    assert.equal(manager.getLastFailedRequest(), null);
    assert.equal(mocks.getBrowserSpeakCalls(), 0);
  });

  it('8. routes all personality modes through the exact same exclusive custom voice provider', async () => {
    const modes = [
      'Girlfriend',
      'Savage',
      'Anime',
      'Islamic',
      'Businessman',
      'Doctor FAIZA',
      'OpenUltron Mode',
      'Research Mode',
      'Trading Mode',
      'Screen Vision',
      'Jarvis Mode',
    ];
    const seenProviders = new Set<string>();

    manager.setTransportForTesting({
      speakTextStream: async ({ onPcmChunk }) => {
        onPcmChunk(makePcmBase64(240), 24000);
        return true;
      },
      speakText: async () => ({ audioBase64: '', mimeType: 'audio/wav', voiceName: 'Kore' }),
    });

    for (const [idx, mode] of modes.entries()) {
      await manager.speak({
        text: `Mode message ${idx} for ${mode}`,
        voiceId: 'Kore',
        modeLabel: mode,
        responseId: `mode-test-${idx}`,
      });
      const diag = manager.getDiagnostics();
      seenProviders.add(diag.activeProvider);
      assert.equal(diag.lastMode, mode);
      assert.equal(diag.browserTtsDisabled, true);
      assert.equal(diag.nativeTtsDisabled, true);
    }

    assert.equal(seenProviders.size, 1);
    assert.equal(seenProviders.has(EXCLUSIVE_CUSTOM_VOICE_PROVIDER), true);
  });

  it('9. blocks React StrictMode rapid double-invocation burst even without responseId', async () => {
    let calls = 0;
    manager.setTransportForTesting({
      speakTextStream: async ({ onPcmChunk }) => {
        calls += 1;
        onPcmChunk(makePcmBase64(480), 24000);
        return true;
      },
      speakText: async () => ({ audioBase64: '', mimeType: 'audio/wav', voiceName: 'Kore' }),
    });

    await Promise.all([
      manager.speak({ text: 'Welcome back, ready to help you.' }),
      manager.speak({ text: 'Welcome back, ready to help you.' }),
    ]);

    assert.equal(calls, 1);
    assert.equal(manager.getDiagnostics().duplicateBlockedCount, 1);
  });

  it('10. coordinates external live WebSocket session so TTS and live audio never overlap', () => {
    let externalStopped = false;
    const release = manager.registerExternalSession('live_ws_1', () => {
      externalStopped = true;
    });

    assert.equal(manager.getDiagnostics().activeAudioSessions, 1);
    assert.equal(manager.getDiagnostics().sessionId, 'live_ws_1');

    // Reconnect / new session stops previous live session immediately
    const release2 = manager.registerExternalSession('live_ws_2', () => {});
    assert.equal(externalStopped, true);
    assert.equal(manager.getDiagnostics().sessionId, 'live_ws_2');
    assert.equal(manager.getDiagnostics().activeAudioSessions, 1);

    release();
    assert.equal(manager.getDiagnostics().sessionId, 'live_ws_2');
    release2();
    assert.equal(manager.getDiagnostics().activeAudioSessions, 0);
  });

  it('11. plays streaming chunks sequentially without overlap and never falls back on chunk failure', async () => {
    let chunkCall = 0;
    let errorMsg = '';

    manager.setTransportForTesting({
      speakTextStream: async ({ onPcmChunk }) => {
        chunkCall += 1;
        if (chunkCall === 2) {
          throw new Error('Chunk 2 network drop');
        }
        onPcmChunk(makePcmBase64(480), 24000);
        return true;
      },
      speakText: async () => {
        throw new Error('No unary fallback inside stream queue');
      },
    });

    const queue = manager.createSpeechStreamQueue({
      voiceId: 'Kore',
      responseId: 'stream-seq-1',
      modeLabel: 'Chat Stream',
      onError: (e) => {
        errorMsg = e;
      },
    });

    queue.pushDelta('First complete sentence plays cleanly. ');
    queue.pushDelta('Second sentence fails without robotic fallback. ');
    await queue.flushAndWait();

    assert.equal(mocks.sources.length, 1);
    assert.equal(mocks.getBrowserSpeakCalls(), 0);
    assert.equal(errorMsg, '');
    assert.equal(manager.getDiagnostics().concurrentTtsEngines, 0);

    // Now test stream where ALL chunks fail — must stay silent & call onError
    chunkCall = 1; // forces throw on next call
    const failQueue = manager.createSpeechStreamQueue({
      voiceId: 'Kore',
      responseId: 'stream-seq-2',
      onError: (e) => {
        errorMsg = e;
      },
    });
    failQueue.pushDelta('This sentence will fail completely.');
    await failQueue.flushAndWait();

    assert.equal(mocks.getBrowserSpeakCalls(), 0);
    assert.match(errorMsg, /Robotic fallback is disabled/i);
  });

  it('enforces zero robotic TTS calls across web & Android source files', () => {
    const root = process.cwd();
    const checkedFiles = [
      'src/services/voice/speechSynthesis.ts',
      'android/app/src/main/java/com/faiza/ai/FaizaSpeechEngine.kt',
      'android/app/src/main/java/com/faiza/ai/FaizaFloatingOverlayService.kt',
      'android/app/src/main/java/com/faiza/ai/FaizaReminderReceiver.kt',
      'android/app/src/main/java/com/faiza/ai/FaizaAutomationPlugin.java',
    ];

    for (const rel of checkedFiles) {
      const content = fs.readFileSync(path.join(root, rel), 'utf8');
      assert.equal(
        /speechSynthesis\.speak\s*\(/.test(content),
        false,
        `Forbidden speechSynthesis.speak() found in ${rel}`
      );
      assert.equal(
        /new\s+SpeechSynthesisUtterance/.test(content),
        false,
        `Forbidden SpeechSynthesisUtterance found in ${rel}`
      );
      assert.equal(
        /import\s+android\.speech\.tts\.TextToSpeech/.test(content),
        false,
        `Forbidden Android TextToSpeech import found in ${rel}`
      );
      assert.equal(
        /TextToSpeech\s*\(/.test(content),
        false,
        `Forbidden Android TextToSpeech instantiation found in ${rel}`
      );
    }

    const speechEngineKt = fs.readFileSync(
      path.join(root, 'android/app/src/main/java/com/faiza/ai/FaizaSpeechEngine.kt'),
      'utf8'
    );
    assert.equal(
      speechEngineKt.includes('applyTtsLanguage('),
      false,
      'Dangling applyTtsLanguage() call must not exist in FaizaSpeechEngine.kt'
    );
  });
});
