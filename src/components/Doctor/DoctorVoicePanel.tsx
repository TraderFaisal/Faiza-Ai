import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Square, Volume2, VolumeX } from 'lucide-react';
import { startVoiceCapture, type RecognitionSession } from '../../services/voice/speechRecognition.ts';
import { faizaVoicePlayer } from '../../services/voice/speechSynthesis.ts';
import type { DoctorLanguage } from '../../types/doctor.ts';

interface DoctorVoicePanelProps {
  language: DoctorLanguage;
  voiceName: string;
  voiceRate: number;
  isSpeaking: boolean;
  onLanguageChange: (lang: DoctorLanguage) => void;
  onTranscriptFinal: (text: string) => void;
  onListeningChange: (listening: boolean) => void;
  onAudioLevelChange: (level: number) => void;
  onSpeakingChange: (speaking: boolean) => void;
  lastAssistantText?: string;
}

export const DoctorVoicePanel: React.FC<DoctorVoicePanelProps> = ({
  language,
  voiceName,
  voiceRate,
  isSpeaking,
  onLanguageChange,
  onTranscriptFinal,
  onListeningChange,
  onAudioLevelChange,
  onSpeakingChange,
  lastAssistantText,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const sessionRef = useRef<RecognitionSession | null>(null);

  useEffect(() => {
    return () => {
      sessionRef.current?.abort();
      faizaVoicePlayer.stop();
    };
  }, []);

  const stopListening = () => {
    sessionRef.current?.stop();
    sessionRef.current = null;
    setIsListening(false);
    setLevel(0);
    onListeningChange(false);
    onAudioLevelChange(0);
  };

  const toggleListening = async () => {
    setError(null);
    if (isListening) {
      stopListening();
      return;
    }

    // Interrupt any ongoing speech before opening the mic
    if (isSpeaking) {
      faizaVoicePlayer.stop();
      onSpeakingChange(false);
    }

    try {
      faizaVoicePlayer.unlockAudio();
      const langLabel = language === 'bn' ? 'Bangla' : language === 'en' ? 'English' : 'Auto';
      setInterimText('');
      setIsListening(true);
      onListeningChange(true);

      const session = await startVoiceCapture({
        language: langLabel,
        onInterim: (txt) => setInterimText(txt),
        onTranscribingStart: () => setIsTranscribing(true),
        onTranscribingEnd: () => setIsTranscribing(false),
        onLevel: (lvl) => {
          setLevel(lvl);
          onAudioLevelChange(lvl);
        },
        onFinal: (txt) => {
          setInterimText('');
          const clean = txt.trim();
          if (clean) {
            onTranscriptFinal(clean);
          }
        },
        onError: (msg) => {
          setError(msg || 'Microphone error. Please check browser permission.');
          setIsListening(false);
          setIsTranscribing(false);
          onListeningChange(false);
          onAudioLevelChange(0);
        },
        onEnd: () => {
          setIsListening(false);
          setIsTranscribing(false);
          setLevel(0);
          onListeningChange(false);
          onAudioLevelChange(0);
        },
      });
      sessionRef.current = session;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start microphone capture.');
      setIsListening(false);
      onListeningChange(false);
    }
  };

  const handleInterruptSpeech = () => {
    faizaVoicePlayer.stop((lvl) => {
      setLevel(lvl);
      onAudioLevelChange(lvl);
    });
    onSpeakingChange(false);
  };

  const handleReadLastReply = () => {
    if (!lastAssistantText?.trim()) return;
    setError(null);
    faizaVoicePlayer.unlockAudio();
    void faizaVoicePlayer.speak({
      text: lastAssistantText,
      voiceId: voiceName || 'Kore',
      speed: voiceRate || 1,
      allowReplay: true,
      modeLabel: 'Doctor FAIZA',
      onStart: () => onSpeakingChange(true),
      onLevel: (lvl) => {
        setLevel(lvl);
        onAudioLevelChange(lvl);
      },
      onEnd: () => {
        onSpeakingChange(false);
        setLevel(0);
        onAudioLevelChange(0);
      },
      onError: (msg) => {
        setError(msg || 'Custom FAIZA voice playback failed. Robotic fallback is disabled.');
        onSpeakingChange(false);
      },
    });
  };

  return (
    <div className="rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 backdrop-blur-md space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-100">Voice Consultation</h3>
          <p className="text-xs text-slate-400">
            Speak in Bengali or English. Tap the button to start or interrupt speech.
          </p>
        </div>

        <select
          aria-label="Voice language"
          value={language}
          onChange={(e) => onLanguageChange(e.target.value as DoctorLanguage)}
          className="rounded-lg border border-cyan-400/20 bg-[#060D1A] px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-cyan-400/60"
        >
          <option value="auto">Auto Detect</option>
          <option value="en">English</option>
          <option value="bn">বাংলা (Bengali)</option>
          <option value="banglish">Banglish</option>
        </select>
      </div>

      {/* Live level bar */}
      <div className="flex items-center gap-1.5 h-8 px-3 rounded-xl border border-cyan-400/15 bg-[#060D1A]/75">
        {Array.from({ length: 18 }).map((_, idx) => {
          const factor = 0.35 + ((idx * 7) % 10) / 14;
          const activeHeight =
            isListening || isSpeaking ? Math.max(4, Math.round(6 + level * 22 * factor)) : 4;
          return (
            <span
              key={idx}
              className={`flex-1 rounded-full transition-[height,background-color] duration-100 ${
                isListening
                  ? 'bg-sky-400/85'
                  : isSpeaking
                    ? 'bg-teal-300/85'
                    : 'bg-slate-700/70'
              }`}
              style={{ height: `${activeHeight}px` }}
            />
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => void toggleListening()}
          className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors whitespace-nowrap ${
            isListening
              ? 'border border-rose-400/50 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30'
              : 'border border-cyan-400/40 bg-cyan-500/20 text-cyan-100 hover:bg-cyan-500/30'
          }`}
        >
          {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          {isListening ? 'Stop Listening' : isTranscribing ? 'Transcribing…' : 'Start Voice Input'}
        </button>

        {isSpeaking ? (
          <button
            type="button"
            onClick={handleInterruptSpeech}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-500/15 px-4 text-sm font-medium text-amber-100 hover:bg-amber-500/25 whitespace-nowrap"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop Speaking
          </button>
        ) : (
          <button
            type="button"
            disabled={!lastAssistantText?.trim()}
            onClick={handleReadLastReply}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-teal-400/30 bg-teal-500/15 px-4 text-sm font-medium text-teal-100 hover:bg-teal-500/25 disabled:opacity-40 whitespace-nowrap"
          >
            {lastAssistantText?.trim() ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            Read Last Reply
          </button>
        )}
      </div>

      {interimText && (
        <div
          dir="auto"
          className="rounded-lg border border-sky-400/20 bg-sky-950/35 px-3 py-2 text-xs text-sky-100"
        >
          {interimText}
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-rose-400/30 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {error}
        </p>
      )}

      <p className="text-[11px] leading-relaxed text-slate-500">
        Active only while you press the button — background listening and offline wake-word activation are not supported in this build.
      </p>
    </div>
  );
};
