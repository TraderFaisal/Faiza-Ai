import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Mic,
  MicOff,
  Send,
  Trash2,
  Volume2,
} from 'lucide-react';
import { eduHubClient } from '../../../services/eduHubClient.ts';
import type {
  EduEnglishLevel,
  EduEnglishMode,
  EduEnglishTurn,
} from '../../../types/eduHub.ts';
import {
  EDU_BTN_PRIMARY,
  EDU_BTN_SECONDARY,
  EDU_CARD,
  EDU_INPUT,
  EDU_SELECT,
  EduEmptyState,
  EduErrorBanner,
  EduInlineSpinner,
  EduSkeleton,
  speakText,
  useEduVoiceInput,
} from './eduUi.tsx';

interface EnglishSpeakingStudioProps {
  onDataChanged: () => void;
}

const DAILY_CHALLENGES: Record<EduEnglishLevel, string[]> = {
  beginner: [
    'Introduce yourself, your school, and your favorite subject in 3–4 simple sentences.',
    'Describe your morning routine before coming to school.',
    'Talk about your best friend and why you enjoy spending time together.',
  ],
  intermediate: [
    'Explain how technology helps students learn more effectively today.',
    'Describe a memorable festival or family event you celebrated recently.',
    'Compare studying in a quiet library versus studying in a group.',
  ],
  advanced: [
    'Discuss whether social media brings more benefits or challenges to teenagers in Bangladesh.',
    'IELTS Part 2: Describe a skill you learned outside school that changed how you solve problems.',
    'Evaluate how renewable energy can shape the future economy of developing nations.',
  ],
};

export const EnglishSpeakingStudio: React.FC<EnglishSpeakingStudioProps> = ({
  onDataChanged,
}) => {
  const [turns, setTurns] = useState<EduEnglishTurn[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [level, setLevel] = useState<EduEnglishLevel>('intermediate');
  const [mode, setMode] = useState<EduEnglishMode>('conversation');
  const [selectedPrompt, setSelectedPrompt] = useState(DAILY_CHALLENGES.intermediate[0]);
  const [userText, setUserText] = useState('');

  const voice = useEduVoiceInput('en-US');

  const loadHistory = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await eduHubClient.listEnglishHistory();
      setTurns(res.turns);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load English practice history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  useEffect(() => {
    setSelectedPrompt(DAILY_CHALLENGES[level][0]);
  }, [level]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userText.trim()) return;
    setSending(true);
    setError(null);
    try {
      const res = await eduHubClient.practiceEnglish({
        userText: userText.trim(),
        level,
        mode,
        dailyPrompt: mode === 'conversation' ? undefined : selectedPrompt,
      });
      setTurns((prev) => [res.turn, ...prev]);
      setUserText('');
      speakText(res.turn.replyText, 'en-US');
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze English response.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await eduHubClient.deleteEnglishTurn(id);
      setTurns((prev) => prev.filter((t) => t.id !== id));
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete entry.');
    }
  };

  const latestTurn = turns[0] || null;

  return (
    <div className="space-y-5 pb-8">
      <section className={`${EDU_CARD} p-5 space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-[#EEF4F0] flex items-center gap-2">
              <Mic className="w-5 h-5 text-emerald-600 dark:text-[#4ADE80]" />
              AI English Speaking Coach
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Practice natural spoken English with supportive corrections, pronunciation tips, vocabulary upgrades, and Bangla grammar notes.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value as EduEnglishLevel)}
              className={`${EDU_SELECT} w-auto py-2 text-xs`}
              aria-label="Speaking level"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as EduEnglishMode)}
              className={`${EDU_SELECT} w-auto py-2 text-xs`}
              aria-label="Practice mode"
            >
              <option value="conversation">Free Conversation</option>
              <option value="daily_challenge">Daily Challenge</option>
              <option value="ielts">IELTS Speaking Mode</option>
            </select>
          </div>
        </div>

        {/* Daily Challenge / IELTS Prompts */}
        {mode !== 'conversation' && (
          <div className="space-y-2">
            <p className="text-xs font-medium text-emerald-700 dark:text-[#4ADE80]">
              {mode === 'ielts' ? 'Choose a Speaking Prompt' : 'Daily Speaking Challenge'}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {DAILY_CHALLENGES[level].map((prompt, idx) => {
                const active = selectedPrompt === prompt;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedPrompt(prompt)}
                    className={`text-left rounded-xl border p-3 text-xs leading-relaxed transition-colors cursor-pointer ${
                      active
                        ? 'border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-500/10 text-slate-900 dark:text-[#EEF4F0]'
                        : 'border-slate-200/70 dark:border-white/10 bg-slate-50/60 dark:bg-[#070B14]/60 text-slate-600 dark:text-slate-300 hover:border-emerald-500/35'
                    }`}
                  >
                    {prompt}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <textarea
            rows={3}
            className={`${EDU_INPUT} resize-y`}
            placeholder={
              mode === 'conversation'
                ? 'Speak using the microphone or type your English sentence here...'
                : `Respond to: "${selectedPrompt}"`
            }
            value={userText}
            onChange={(e) => setUserText(e.target.value)}
          />
          {voice.error && <p className="text-xs text-rose-500">{voice.error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={!voice.supported}
              onClick={() =>
                voice.toggle((transcript) =>
                  setUserText((prev) => (prev ? `${prev} ${transcript}` : transcript))
                )
              }
              className={`${EDU_BTN_SECONDARY} text-xs ${
                voice.listening ? 'border-emerald-500 text-emerald-700 dark:text-[#4ADE80]' : ''
              }`}
            >
              {voice.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>
                {!voice.supported
                  ? 'Voice Unavailable'
                  : voice.listening
                    ? 'Stop Listening'
                    : 'Speak English'}
              </span>
            </button>
            <button
              type="submit"
              disabled={sending || !userText.trim()}
              className={EDU_BTN_PRIMARY}
            >
              {sending ? (
                <EduInlineSpinner label="Reviewing..." />
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Get Coaching Feedback</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {error && <EduErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <EduSkeleton rows={3} />
      ) : !latestTurn ? (
        <EduEmptyState
          icon={Mic}
          title="Start your first speaking session"
          description="Speak or type a few sentences in English. AI Sir will reply naturally, highlight gentle grammar tips in Bangla, and suggest stronger vocabulary."
        />
      ) : (
        <div className="space-y-5">
          {/* Latest Feedback Focus */}
          <section className={`${EDU_CARD} p-5 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200/70 dark:border-white/10">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF4F0]">
                  Latest Coaching Feedback
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                  {latestTurn.level} · {latestTurn.mode.replace('_', ' ')}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => speakText(latestTurn.replyText, 'en-US')}
                  className={EDU_BTN_SECONDARY + ' text-xs'}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Listen Reply</span>
                </button>
                <button
                  type="button"
                  onClick={() => speakText(latestTurn.correctedText, 'en-US')}
                  className={EDU_BTN_SECONDARY + ' text-xs'}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Corrected Audio</span>
                </button>
              </div>
            </div>

            {/* Coach Reply */}
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 space-y-1">
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-[#4ADE80]">
                AI Sir Reply
              </p>
              <p className="text-sm text-slate-900 dark:text-[#EEF4F0] leading-relaxed">
                {latestTurn.replyText}
              </p>
            </div>

            {/* Original vs Improved */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-3.5 space-y-1">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  What You Said
                </p>
                <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                  {latestTurn.userText}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-50/50 dark:bg-emerald-500/[0.06] p-3.5 space-y-1">
                <p className="text-[11px] font-medium text-emerald-700 dark:text-[#4ADE80]">
                  Natural Improved Version
                </p>
                <p className="text-sm text-slate-900 dark:text-[#EEF4F0] leading-relaxed">
                  {latestTurn.correctedText}
                </p>
              </div>
            </div>

            {/* Fluency Meter */}
            <div className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Fluency Score
                </span>
                <span className="font-semibold text-emerald-700 dark:text-[#4ADE80] tabular-nums">
                  {latestTurn.fluencyScore}/100
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, latestTurn.fluencyScore))}%` }}
                />
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {latestTurn.fluencyAdvice}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-3.5 space-y-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-[#EEF4F0]">
                  Pronunciation Tips
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {latestTurn.pronunciationFeedback}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-3.5 space-y-1">
                <p className="text-xs font-semibold text-slate-900 dark:text-[#EEF4F0]">
                  Grammar Notes (Bangla)
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {latestTurn.grammarNotesBn}
                </p>
              </div>
            </div>

            {latestTurn.vocabularyUpgrades.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-slate-900 dark:text-[#EEF4F0]">
                  Vocabulary Upgrades
                </p>
                <div className="overflow-x-auto rounded-xl border border-slate-200/70 dark:border-white/10">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100/80 dark:bg-white/[0.04] text-slate-600 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2 font-medium">Basic</th>
                        <th className="px-3 py-2 font-medium">Stronger Word</th>
                        <th className="px-3 py-2 font-medium">Bangla Meaning</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                      {latestTurn.vocabularyUpgrades.map((v, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{v.basic}</td>
                          <td className="px-3 py-2 font-semibold text-emerald-700 dark:text-[#4ADE80]">
                            {v.better}
                          </td>
                          <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                            {v.meaningBn}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <p className="flex items-start gap-2 text-xs text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-[#4ADE80]" />
              <span>{latestTurn.encouragement}</span>
            </p>
          </section>

          {/* Practice History */}
          {turns.length > 1 && (
            <section className={`${EDU_CARD} p-5 space-y-3`}>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EEF4F0]">
                Earlier Practice Turns ({turns.length - 1})
              </h3>
              <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                {turns.slice(1).map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-3.5 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400 capitalize tabular-nums">
                        {t.level} · {t.mode.replace('_', ' ')} · Fluency {t.fluencyScore}/100
                      </p>
                      <p className="text-sm text-slate-800 dark:text-slate-200">{t.userText}</p>
                      <p className="text-xs text-emerald-700 dark:text-[#4ADE80]">
                        Improved: {t.correctedText}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Delete practice turn"
                      onClick={() => void handleDelete(t.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
