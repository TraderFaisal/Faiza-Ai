import { auth } from '../../lib/firebase.ts';
import { getStoredDeviceCredentials } from '../deviceClient.ts';
import { resolveWsUrl } from '../../utils/nativeRuntime.ts';
import { faizaVoiceManager } from './speechSynthesis.ts';
import type {
  ChatMessage,
  ClientActionCommand,
  Conversation,
  MadhhabPreference,
  ToolExecutionRecord,
} from '../../types/faiza.ts';

export interface LiveVoiceController {
  setMuted: (muted: boolean) => void;
  setOutputMuted: (muted: boolean) => void;
  interruptOutput: () => void;
  sendText: (text: string) => void;
  destroy: () => void;
}

export type LiveSessionResult =
  | { mode: 'live'; model: string; controller: LiveVoiceController }
  | { mode: 'fallback'; reason: string };

function downsampleTo16k(input: Float32Array, inputSampleRate: number): Int16Array {
  if (inputSampleRate === 16000) {
    const out = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    return out;
  }

  const ratio = inputSampleRate / 16000;
  const newLen = Math.max(1, Math.floor(input.length / ratio));
  const out = new Int16Array(newLen);
  for (let i = 0; i < newLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(input.length - 1, idx + 1)] ?? s0;
    const sample = Math.max(-1, Math.min(1, s0 + (s1 - s0) * frac));
    out[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
  }
  return out;
}

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToFloat32Pcm24k(b64: string): Float32Array {
  const binary = atob(b64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 0x8000;
  }
  return float32;
}

export async function connectLiveVoiceSession(options: {
  conversationId?: string | null;
  quietMode?: boolean;
  islamicMode?: boolean;
  businessMode?: boolean;
  savageMode?: boolean;
  girlfriendMode?: boolean;
  ultronMode?: boolean;
  jinnMode?: boolean;
  gfNickname?: string;
  gfPreset?: string;
  savageIntensity?: number;
  savageStyle?: string;
  savageVoicePersonality?: string;
  madhhabPreference?: MadhhabPreference;
  includeTransliteration?: boolean;
  onLevel: (level: number) => void;
  onInputTranscript: (text: string) => void;
  onOutputTranscript: (text: string) => void;
  onSpeakingChange: (speaking: boolean) => void;
  onInterrupted: () => void;
  onTurnComplete: () => void;
  onConversation?: (conv: Conversation) => void;
  onSavedTurn?: (payload: {
    conversationId: string;
    userMessage: ChatMessage | null;
    assistantMessage: ChatMessage | null;
  }) => void;
  onTool?: (tool: ToolExecutionRecord) => void;
  onAction?: (action: ClientActionCommand) => void;
  onStatus?: (state: string) => void;
  onDisconnected?: (reason: string) => void;
  onError: (msg: string) => void;
}): Promise<LiveSessionResult> {
  const user = auth.currentUser;
  if (!user) {
    return { mode: 'fallback', reason: 'Sign-in required for live session.' };
  }

  let token = '';
  try {
    token = await user.getIdToken();
  } catch {
    return { mode: 'fallback', reason: 'Failed to retrieve auth token.' };
  }

  let stream: MediaStream;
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
        ? 'Microphone permission denied. Please enable microphone access.'
        : 'Unable to access microphone.';
    options.onError(msg);
    return { mode: 'fallback', reason: msg };
  }

  const params = new URLSearchParams({ token });
  const devCreds = getStoredDeviceCredentials(user.uid);
  if (devCreds.deviceId) params.set('deviceId', devCreds.deviceId);
  if (devCreds.deviceProof) params.set('deviceProof', devCreds.deviceProof);
  if (options.conversationId) params.set('conversationId', options.conversationId);
  if (options.businessMode) {
    params.set('businessMode', '1');
  } else if (options.islamicMode) {
    params.set('islamicMode', '1');
    if (options.madhhabPreference) params.set('madhhab', options.madhhabPreference);
    params.set('translit', options.includeTransliteration === false ? '0' : '1');
  } else if (options.savageMode) {
    params.set('savageMode', '1');
    if (options.savageIntensity) params.set('savageIntensity', String(options.savageIntensity));
    if (options.savageStyle) params.set('savageStyle', options.savageStyle);
    if (options.savageVoicePersonality) {
      params.set('savageVoicePersonality', options.savageVoicePersonality);
    }
  } else if (options.girlfriendMode) {
    params.set('girlfriendMode', '1');
    if (options.gfNickname) params.set('gfNickname', options.gfNickname);
    if (options.gfPreset) params.set('gfPreset', options.gfPreset);
  } else if (options.ultronMode) {
    params.set('ultronMode', '1');
  } else if (options.jinnMode) {
    params.set('jinnMode', '1');
  }
  const wsUrl = resolveWsUrl(`/ws/live?${params.toString()}`);

  const AudioContextCtor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  const createAudioContext = (preferredRate: number): AudioContext => {
    try {
      return new AudioContextCtor({ sampleRate: preferredRate });
    } catch {
      return new AudioContextCtor();
    }
  };

  const inputAudioCtx = createAudioContext(16000);
  const outputAudioCtx = createAudioContext(24000);
  if (inputAudioCtx.state === 'suspended') void inputAudioCtx.resume().catch(() => {});
  if (outputAudioCtx.state === 'suspended') void outputAudioCtx.resume().catch(() => {});

  let destroyed = false;
  let micMuted = false;
  let outputMuted = Boolean(options.quietMode);
  let ws: WebSocket | null = null;
  let processor: ScriptProcessorNode | null = null;
  let silentGain: GainNode | null = null;
  let sourceNode: MediaStreamAudioSourceNode | null = null;
  let nextStartTime = 0;
  const activeSources = new Set<AudioBufferSourceNode>();
  let speaking = false;

  const stopAllOutput = () => {
    for (const src of activeSources) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    }
    activeSources.clear();
    nextStartTime = outputAudioCtx.currentTime;
    if (speaking) {
      speaking = false;
      options.onSpeakingChange(false);
    }
  };

  const cleanup = () => {
    if (destroyed) return;
    destroyed = true;
    stopAllOutput();
    if (processor) {
      try {
        processor.disconnect();
      } catch {
        // ignore
      }
      processor.onaudioprocess = null;
      processor = null;
    }
    if (silentGain) {
      try {
        silentGain.disconnect();
      } catch {
        // ignore
      }
      silentGain = null;
    }
    if (sourceNode) {
      try {
        sourceNode.disconnect();
      } catch {
        // ignore
      }
      sourceNode = null;
    }
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      try {
        ws.close();
      } catch {
        // ignore
      }
    }
    if (inputAudioCtx.state !== 'closed') void inputAudioCtx.close().catch(() => {});
    if (outputAudioCtx.state !== 'closed') void outputAudioCtx.close().catch(() => {});
    stream.getTracks().forEach((t) => t.stop());
    releaseExternalVoiceSession?.();
    releaseExternalVoiceSession = null;
    options.onLevel(0);
  };

  let releaseExternalVoiceSession: (() => void) | null = null;
  const liveSessionId = `live_${Date.now().toString(36)}`;

  return new Promise<LiveSessionResult>((resolve) => {
    let settled = false;
    const handshakeTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve({ mode: 'fallback', reason: 'Live voice handshake timed out.' });
      }
    }, 5000);

    try {
      ws = new WebSocket(wsUrl);
    } catch {
      clearTimeout(handshakeTimer);
      cleanup();
      resolve({ mode: 'fallback', reason: 'WebSocket connection unavailable.' });
      return;
    }

    ws.onmessage = (event) => {
      if (destroyed) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(event.data as string) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'ready') {
        if (!settled) {
          settled = true;
          clearTimeout(handshakeTimer);
          // Enforce single exclusive audio session: stop any active TTS before live audio starts
          releaseExternalVoiceSession = faizaVoiceManager.registerExternalSession(
            liveSessionId,
            stopAllOutput
          );

          sourceNode = inputAudioCtx.createMediaStreamSource(stream);
          processor = inputAudioCtx.createScriptProcessor(1024, 1, 1);
          silentGain = inputAudioCtx.createGain();
          silentGain.gain.value = 0;
          sourceNode.connect(processor);
          processor.connect(silentGain);
          silentGain.connect(inputAudioCtx.destination);

          processor.onaudioprocess = (e) => {
            if (destroyed || micMuted || !ws || ws.readyState !== WebSocket.OPEN) {
              if (micMuted) options.onLevel(0);
              return;
            }
            const channel = e.inputBuffer.getChannelData(0);
            let sumSq = 0;
            for (let i = 0; i < channel.length; i++) {
              sumSq += channel[i] * channel[i];
            }
            const rms = Math.sqrt(sumSq / channel.length);
            if (!speaking) {
              options.onLevel(Math.min(1, rms * 6));
            }
            const pcm16 = downsampleTo16k(channel, inputAudioCtx.sampleRate);
            ws.send(JSON.stringify({ type: 'audio', data: int16ToBase64(pcm16) }));
          };

          resolve({
            mode: 'live',
            model: typeof msg.model === 'string' ? msg.model : 'gemini-live',
            controller: {
              setMuted: (m) => {
                micMuted = m;
                if (m) options.onLevel(0);
              },
              setOutputMuted: (m) => {
                outputMuted = m;
                if (m) stopAllOutput();
              },
              interruptOutput: stopAllOutput,
              sendText: (text) => {
                if (ws && ws.readyState === WebSocket.OPEN && text.trim()) {
                  ws.send(JSON.stringify({ type: 'text', text: text.trim() }));
                }
              },
              destroy: cleanup,
            },
          });
        }
        return;
      }

      if (msg.type === 'fallback') {
        const reason = typeof msg.error === 'string' ? msg.error : 'Live voice model unavailable.';
        if (!settled) {
          settled = true;
          clearTimeout(handshakeTimer);
          cleanup();
          resolve({ mode: 'fallback', reason });
        } else {
          options.onError(reason);
        }
        return;
      }

      if (msg.type === 'audio' && typeof msg.data === 'string') {
        if (outputMuted) return;
        try {
          if (outputAudioCtx.state === 'suspended') {
            void outputAudioCtx.resume().catch(() => {});
          }
          const samples = base64ToFloat32Pcm24k(msg.data);
          if (samples.length === 0) return;

          const buffer = outputAudioCtx.createBuffer(1, samples.length, 24000);
          buffer.getChannelData(0).set(samples);

          const node = outputAudioCtx.createBufferSource();
          node.buffer = buffer;
          node.connect(outputAudioCtx.destination);

          const now = outputAudioCtx.currentTime;
          const startAt = Math.max(now + (activeSources.size === 0 ? 0.015 : 0), nextStartTime);
          nextStartTime = startAt + buffer.duration;

          activeSources.add(node);
          if (!speaking) {
            speaking = true;
            options.onSpeakingChange(true);
          }

          let sumSq = 0;
          for (let i = 0; i < samples.length; i += 8) {
            sumSq += samples[i] * samples[i];
          }
          const level = Math.min(1, Math.sqrt(sumSq / Math.max(1, samples.length / 8)) * 4.2);
          options.onLevel(level);

          node.onended = () => {
            activeSources.delete(node);
            if (activeSources.size === 0 && !destroyed) {
              speaking = false;
              options.onSpeakingChange(false);
              options.onLevel(0);
            }
          };

          node.start(startAt);
        } catch {
          // ignore bad audio frame
        }
        return;
      }

      if (msg.type === 'input_transcript' && typeof msg.text === 'string') {
        options.onInputTranscript(msg.text);
        return;
      }
      if (msg.type === 'output_transcript' && typeof msg.text === 'string') {
        options.onOutputTranscript(msg.text);
        return;
      }
      if (msg.type === 'interrupted') {
        stopAllOutput();
        options.onInterrupted();
        return;
      }
      if (msg.type === 'turn_complete') {
        options.onTurnComplete();
        return;
      }
      if (msg.type === 'conversation' && msg.conversation) {
        options.onConversation?.(msg.conversation as Conversation);
        return;
      }
      if (msg.type === 'saved_turn') {
        options.onSavedTurn?.({
          conversationId: String(msg.conversationId || ''),
          userMessage: (msg.userMessage as ChatMessage) || null,
          assistantMessage: (msg.assistantMessage as ChatMessage) || null,
        });
        return;
      }
      if (msg.type === 'tool' && msg.tool) {
        options.onTool?.(msg.tool as ToolExecutionRecord);
        return;
      }
      if (msg.type === 'action' && msg.action) {
        options.onAction?.(msg.action as ClientActionCommand);
        return;
      }
      if (msg.type === 'status' && typeof msg.state === 'string') {
        options.onStatus?.(msg.state);
        return;
      }
      if (msg.type === 'error' && typeof msg.error === 'string') {
        options.onError(msg.error);
      }
    };

    ws.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(handshakeTimer);
        cleanup();
        resolve({ mode: 'fallback', reason: 'Live WebSocket connection error.' });
      }
    };

    ws.onclose = (ev) => {
      if (!settled) {
        settled = true;
        clearTimeout(handshakeTimer);
        cleanup();
        resolve({ mode: 'fallback', reason: 'Live voice session closed before ready.' });
      } else if (!destroyed) {
        cleanup();
        options.onDisconnected?.(ev.reason || 'Live voice connection ended.');
      }
    };
  });
}
