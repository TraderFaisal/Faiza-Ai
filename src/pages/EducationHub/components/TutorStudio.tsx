import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  FilePlus2,
  ImagePlus,
  Mic,
  MicOff,
  Plus,
  Send,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { getSubjectById, NCTB_SUBJECTS } from '../../../data/nctbCurriculum.ts';
import { eduHubClient } from '../../../services/eduHubClient.ts';
import type {
  EduClassLevel,
  EduExplanationLanguage,
  EduTutorSession,
} from '../../../types/eduHub.ts';
import {
  EDU_BTN_PRIMARY,
  EDU_BTN_SECONDARY,
  EDU_CARD,
  EDU_INPUT,
  EDU_SELECT,
  EduCopyButton,
  EduEmptyState,
  EduErrorBanner,
  EduInlineSpinner,
  EduMarkdown,
  EduSkeleton,
  speakText,
  useEduVoiceInput,
} from './eduUi.tsx';

interface TutorStudioProps {
  defaultClassLevel: EduClassLevel;
  defaultLanguage: EduExplanationLanguage;
  initialSubjectId?: string;
  initialSessionId?: string;
  onDataChanged: () => void;
}

export const TutorStudio: React.FC<TutorStudioProps> = ({
  defaultClassLevel,
  defaultLanguage,
  initialSubjectId,
  initialSessionId,
  onDataChanged,
}) => {
  const [sessions, setSessions] = useState<EduTutorSession[]>([]);
  const [active, setActive] = useState<EduTutorSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [classLevel, setClassLevel] = useState<EduClassLevel>(defaultClassLevel);
  const [subjectId, setSubjectId] = useState(initialSubjectId || 'mathematics');
  const [chapterTitle, setChapterTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [language, setLanguage] = useState<EduExplanationLanguage>(defaultLanguage);
  const [beginnerMode, setBeginnerMode] = useState(true);
  const [creating, setCreating] = useState(false);

  const [question, setQuestion] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [asking, setAsking] = useState(false);
  const [generatingNotes, setGeneratingNotes] = useState(false);
  const [showNotes, setShowNotes] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const msgEndRef = useRef<HTMLDivElement | null>(null);
  const voice = useEduVoiceInput(language === 'english' ? 'en-US' : 'bn-BD');

  const selectedSubject = getSubjectById(subjectId);

  useEffect(() => {
    setChapterTitle(selectedSubject.chapters[0]?.title || 'General Study');
  }, [selectedSubject.id]);

  const loadSessions = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await eduHubClient.listTutorSessions();
      setSessions(data.sessions);
      if (initialSessionId) {
        const match = data.sessions.find((s) => s.id === initialSessionId);
        if (match) setActive(match);
        else if (data.sessions[0]) setActive(data.sessions[0]);
      } else if (data.sessions[0] && !active) {
        setActive(data.sessions[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tutor sessions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadSessions();
  }, [initialSessionId]);

  useEffect(() => {
    msgEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [active?.messages.length, asking]);

  const handleCreateSession = async () => {
    setCreating(true);
    setError(null);
    try {
      const { session } = await eduHubClient.createTutorSession({
        subjectId: selectedSubject.id,
        classLevel,
        chapterTitle: chapterTitle || selectedSubject.chapters[0]?.title || 'General',
        topic: topic.trim(),
        language,
      });
      setSessions((prev) => [session, ...prev]);
      setActive(session);
      setTopic('');
      setShowNotes(false);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start tutor session.');
    } finally {
      setCreating(false);
    }
  };

  const handleAsk = async () => {
    if (!active || (!question.trim() && !imageFile) || asking) return;
    setAsking(true);
    setError(null);
    try {
      const { session } = await eduHubClient.askTutor(active.id, {
        question: question.trim(),
        language,
        beginnerMode,
        image: imageFile,
      });
      setActive(session);
      setSessions((prev) => [session, ...prev.filter((s) => s.id !== session.id)]);
      setQuestion('');
      setImageFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI Sir could not answer right now.');
    } finally {
      setAsking(false);
    }
  };

  const handleGenerateNotes = async () => {
    if (!active || generatingNotes) return;
    setGeneratingNotes(true);
    setError(null);
    try {
      const { session } = await eduHubClient.generateTutorNotes(active.id);
      setActive(session);
      setSessions((prev) => prev.map((s) => (s.id === session.id ? session : s)));
      setShowNotes(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate study notes.');
    } finally {
      setGeneratingNotes(false);
    }
  };

  const handleDeleteSession = async (id: string) => {
    try {
      await eduHubClient.deleteTutorSession(id);
      const next = sessions.filter((s) => s.id !== id);
      setSessions(next);
      if (active?.id === id) setActive(next[0] || null);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete session.');
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {error && <EduErrorBanner message={error} onDismiss={() => setError(null)} onRetry={() => void loadSessions()} />}

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-4 items-start">
        {/* Left panel: New session builder + saved sessions */}
        <div className="space-y-4">
          <div className={`${EDU_CARD} p-4 space-y-3`}>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF6F0] flex items-center gap-2">
              <Plus className="w-4 h-4 text-emerald-600 dark:text-[#4ADE80]" />
              New NCTB Lesson
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Class</label>
                <select className={`${EDU_SELECT} py-2 text-xs`} value={classLevel} onChange={(e) => setClassLevel(e.target.value as EduClassLevel)}>
                  <option value="9">Class 9</option>
                  <option value="10">Class 10</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Language</label>
                <select className={`${EDU_SELECT} py-2 text-xs`} value={language} onChange={(e) => setLanguage(e.target.value as EduExplanationLanguage)}>
                  <option value="bangla">বাংলা (Easy)</option>
                  <option value="banglish">Banglish</option>
                  <option value="english">English</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Subject (13 NCTB Subjects)</label>
              <select className={`${EDU_SELECT} py-2 text-xs`} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                {NCTB_SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>{s.nameBn}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Chapter</label>
              <select className={`${EDU_SELECT} py-2 text-xs`} value={chapterTitle} onChange={(e) => setChapterTitle(e.target.value)}>
                {selectedSubject.chapters.map((ch) => (
                  <option key={ch.id} value={ch.title}>{ch.number}. {ch.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-1">Specific Topic (Optional)</label>
              <input className={`${EDU_INPUT} py-2 text-xs`} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Pythagoras theorem proof" />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input type="checkbox" checked={beginnerMode} onChange={(e) => setBeginnerMode(e.target.checked)} className="accent-emerald-500" />
              <span>Beginner-friendly analogies &amp; examples</span>
            </label>
            <button type="button" disabled={creating} onClick={() => void handleCreateSession()} className={`${EDU_BTN_PRIMARY} w-full text-xs`}>
              {creating ? 'Starting...' : 'Start Lesson with AI Sir'}
            </button>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
              {selectedSubject.editionNote}
            </p>
          </div>

          <div className={`${EDU_CARD} p-4 space-y-2.5`}>
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Saved Sessions ({sessions.length})
            </h3>
            {loading ? (
              <EduSkeleton rows={2} />
            ) : sessions.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No sessions yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-72 overflow-y-auto pr-0.5">
                {sessions.map((s) => (
                  <div
                    key={s.id}
                    className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                      active?.id === s.id
                        ? 'border-emerald-500/50 bg-emerald-500/10'
                        : 'border-transparent hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <button type="button" onClick={() => { setActive(s); setShowNotes(false); }} className="flex-1 min-w-0 text-left cursor-pointer">
                      <p className="text-xs font-medium text-slate-900 dark:text-[#EEF6F0] truncate">{s.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">Class {s.classLevel} · {s.messages.length} msgs</p>
                    </button>
                    <button type="button" onClick={() => void handleDeleteSession(s.id)} aria-label="Delete session" className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right panel: Active conversation or Study Notes */}
        <div className={`${EDU_CARD} flex flex-col min-h-[540px] overflow-hidden`}>
          {!active ? (
            <div className="p-6 my-auto">
              <EduEmptyState
                icon={BookOpen}
                title="Start Your NCTB Lesson"
                description="Choose a subject and chapter on the left to open an interactive tutoring conversation with AI Sir in Bangla, Banglish, or English."
              />
            </div>
          ) : (
            <>
              <div className="p-4 border-b border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF6F0] truncate">
                    {active.title}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Class {active.classLevel} · {active.curriculumEdition}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setShowNotes((v) => !v)} className={`${EDU_BTN_SECONDARY} text-xs px-3 py-1.5`}>
                    <span>{showNotes ? 'Back to Chat' : `Study Notes (${active.studyNotes.length})`}</span>
                  </button>
                  <button type="button" disabled={generatingNotes} onClick={() => void handleGenerateNotes()} className={`${EDU_BTN_PRIMARY} text-xs px-3 py-1.5`}>
                    <FilePlus2 className="w-3.5 h-3.5" />
                    <span>{generatingNotes ? 'Creating...' : 'Save Notes'}</span>
                  </button>
                </div>
              </div>

              {showNotes ? (
                <div className="flex-1 p-4 space-y-3 overflow-y-auto">
                  {active.studyNotes.length === 0 ? (
                    <EduEmptyState
                      icon={FilePlus2}
                      title="No study notes saved yet"
                      description="Click 'Save Notes' after discussing a chapter to generate a clean revision summary."
                    />
                  ) : (
                    active.studyNotes.map((n) => (
                      <div key={n.id} className="rounded-xl border border-slate-200 dark:border-white/10 p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EEF6F0]">{n.title}</h3>
                          <EduCopyButton text={n.content} />
                        </div>
                        <EduMarkdown content={n.content} />
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <>
                  <div className="flex-1 p-4 space-y-3 overflow-y-auto max-h-[460px]">
                    {active.messages.length === 0 && (
                      <div className="text-center py-10 space-y-2">
                        <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                          Ask AI Sir anything about {active.chapterTitle}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Type a question, tap the microphone to speak, or attach a photo from your textbook or notebook.
                        </p>
                      </div>
                    )}
                    {active.messages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm ${
                            m.role === 'user'
                              ? 'bg-emerald-600 text-white dark:bg-[#22C55E] dark:text-[#04140B]'
                              : 'bg-slate-100 dark:bg-white/[0.06] text-slate-900 dark:text-[#EEF6F0]'
                          }`}
                        >
                          {m.role === 'assistant' ? (
                            <EduMarkdown content={m.text} />
                          ) : (
                            <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                          )}
                          {m.imageAttached && (
                            <p className="text-[11px] opacity-80 mt-1">Image attached</p>
                          )}
                        </div>
                        {m.role === 'assistant' && (
                          <div className="flex items-center gap-2 mt-1 px-1">
                            <button
                              type="button"
                              onClick={() => speakText(m.text.slice(0, 500), m.language === 'english' ? 'en-US' : 'bn-BD')}
                              className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-emerald-600 dark:hover:text-[#4ADE80] cursor-pointer"
                            >
                              <Volume2 className="w-3 h-3" /> Read aloud
                            </button>
                            <span className="text-[11px] text-slate-400">·</span>
                            <EduCopyButton text={m.text} label="Copy" className="border-0 bg-transparent px-1 py-0 text-[11px]" />
                            {m.provider && <span className="text-[10px] text-slate-400">· {m.provider}</span>}
                          </div>
                        )}
                      </div>
                    ))}
                    {asking && (
                      <div className="py-2">
                        <EduInlineSpinner label="AI Sir is preparing your explanation..." />
                      </div>
                    )}
                    <div ref={msgEndRef} />
                  </div>

                  <div className="p-3 border-t border-slate-200/70 dark:border-white/10 space-y-2">
                    {imageFile && (
                      <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 text-xs text-emerald-800 dark:text-emerald-200">
                        <span className="truncate">Attached: {imageFile.name}</span>
                        <button type="button" onClick={() => setImageFile(null)} className="cursor-pointer">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                    {voice.error && <p className="text-xs text-rose-500">{voice.error}</p>}
                    <div className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        title="Attach textbook or notebook image"
                        className={`${EDU_BTN_SECONDARY} px-2.5 py-2.5`}
                      >
                        <ImagePlus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => voice.toggle((t) => setQuestion((prev) => `${prev} ${t}`.trim()))}
                        title={voice.listening ? 'Stop listening' : 'Ask with voice'}
                        className={`${EDU_BTN_SECONDARY} px-2.5 py-2.5 ${voice.listening ? 'border-rose-500 text-rose-500' : ''}`}
                      >
                        {voice.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      </button>
                      <input
                        type="text"
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.shiftKey) {
                            e.preventDefault();
                            void handleAsk();
                          }
                        }}
                        placeholder="Ask AI Sir a question (text, voice, or photo)..."
                        className={`${EDU_INPUT} py-2.5 flex-1`}
                      />
                      <button
                        type="button"
                        disabled={asking || (!question.trim() && !imageFile)}
                        onClick={() => void handleAsk()}
                        className={`${EDU_BTN_PRIMARY} px-3.5 py-2.5`}
                      >
                        <Send className="w-4 h-4" />
                        <span className="hidden sm:inline">Ask</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
