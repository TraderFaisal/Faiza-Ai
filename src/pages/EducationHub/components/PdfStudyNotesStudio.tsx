import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  Layers,
  ListChecks,
  MessageSquare,
  RotateCw,
  Send,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { NCTB_SUBJECTS } from '../../../data/nctbCurriculum.ts';
import { eduHubClient } from '../../../services/eduHubClient.ts';
import type {
  EduExplanationLanguage,
  EduPdfDocument,
} from '../../../types/eduHub.ts';
import {
  downloadBlob,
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
} from './eduUi.tsx';

interface PdfStudyNotesStudioProps {
  defaultLanguage: EduExplanationLanguage;
  onDataChanged: () => void;
}

type ArtifactTab =
  | 'summary'
  | 'shortNotes'
  | 'detailedNotes'
  | 'definitions'
  | 'formulas'
  | 'revisionSheet'
  | 'flashcards'
  | 'mcqs';

const ARTIFACT_TABS: Array<{ id: ArtifactTab; label: string }> = [
  { id: 'summary', label: 'Summary' },
  { id: 'shortNotes', label: 'Short Notes' },
  { id: 'detailedNotes', label: 'Detailed Notes' },
  { id: 'definitions', label: 'Definitions' },
  { id: 'formulas', label: 'Formulas' },
  { id: 'revisionSheet', label: 'Revision Sheet' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'mcqs', label: 'MCQs' },
];

export const PdfStudyNotesStudio: React.FC<PdfStudyNotesStudioProps> = ({
  defaultLanguage,
  onDataChanged,
}) => {
  const [docs, setDocs] = useState<EduPdfDocument[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [generatingKind, setGeneratingKind] = useState<ArtifactTab | null>(null);
  const [asking, setAsking] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [language, setLanguage] = useState<EduExplanationLanguage>(defaultLanguage);
  const [activeTab, setActiveTab] = useState<ArtifactTab>('summary');
  const [title, setTitle] = useState('');
  const [subjectName, setSubjectName] = useState(NCTB_SUBJECTS[9].nameBn);
  const [chapterTitle, setChapterTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [flippedCardIds, setFlippedCardIds] = useState<Record<string, boolean>>({});
  const [revealedMcqIds, setRevealedMcqIds] = useState<Record<string, number>>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeDoc = docs.find((d) => d.id === selectedId) || null;

  const loadDocs = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await eduHubClient.listPdfDocs();
      setDocs(res.docs);
      if (res.docs.length > 0 && !selectedId) {
        setSelectedId(res.docs[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load PDF documents.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDocs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUpload = async (file: File | null) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setError('Please upload a valid PDF file.');
      return;
    }
    if (file.size > 14 * 1024 * 1024) {
      setError('PDF file size must be 14 MB or smaller.');
      return;
    }
    setUploading(true);
    setError(null);
    try {
      const res = await eduHubClient.uploadPdf({
        pdf: file,
        title: title.trim() || file.name.replace(/\.pdf$/i, ''),
        subjectName,
        chapterTitle: chapterTitle.trim(),
      });
      setDocs((prev) => [res.doc, ...prev]);
      setSelectedId(res.doc.id);
      setTitle('');
      setChapterTitle('');
      setActiveTab('summary');
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to process uploaded PDF.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleGenerate = async (kind: ArtifactTab) => {
    if (!activeDoc) return;
    setGeneratingKind(kind);
    setError(null);
    try {
      const res = await eduHubClient.generatePdfArtifact(activeDoc.id, kind, language);
      setDocs((prev) => prev.map((d) => (d.id === res.doc.id ? res.doc : d)));
      setActiveTab(kind);
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate study material.');
    } finally {
      setGeneratingKind(null);
    }
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDoc || !question.trim()) return;
    setAsking(true);
    setError(null);
    try {
      const res = await eduHubClient.askPdf(activeDoc.id, question.trim(), language);
      setDocs((prev) => prev.map((d) => (d.id === res.doc.id ? res.doc : d)));
      setQuestion('');
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to answer question from PDF.');
    } finally {
      setAsking(false);
    }
  };

  const handleExportPdf = async () => {
    if (!activeDoc) return;
    setExporting(true);
    setError(null);
    try {
      const blob = await eduHubClient.exportPdfNotes(activeDoc.id);
      const safeName = activeDoc.title.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48) || 'study_notes';
      downloadBlob(blob, `${safeName}_notes.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export notes PDF.');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await eduHubClient.deletePdfDoc(id);
      setDocs((prev) => {
        const next = prev.filter((d) => d.id !== id);
        if (selectedId === id) setSelectedId(next[0]?.id || null);
        return next;
      });
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete PDF document.');
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const renderArtifactContent = () => {
    if (!activeDoc) return null;
    const isGeneratingThis = generatingKind === activeTab;

    const generateHeader = (label: string, hasContent: boolean) => (
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-white/10">
        <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EEF4F0]">
          {label}
        </h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={Boolean(generatingKind)}
            onClick={() => void handleGenerate(activeTab)}
            className={EDU_BTN_PRIMARY + ' text-xs px-3 py-1.5'}
          >
            {isGeneratingThis ? (
              <EduInlineSpinner label="Generating..." />
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>{hasContent ? 'Regenerate' : `Generate ${label}`}</span>
              </>
            )}
          </button>
        </div>
      </div>
    );

    if (activeTab === 'summary' || activeTab === 'shortNotes' || activeTab === 'detailedNotes' || activeTab === 'revisionSheet') {
      const text = activeDoc[activeTab];
      const meta = ARTIFACT_TABS.find((t) => t.id === activeTab)!;
      return (
        <div className="space-y-4">
          {generateHeader(meta.label, Boolean(text))}
          {text ? (
            <div className="space-y-3">
              <div className="flex justify-end">
                <EduCopyButton text={text} label="Copy Notes" />
              </div>
              <div className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-4 max-h-[420px] overflow-y-auto">
                <EduMarkdown content={text} />
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              Click &ldquo;Generate {meta.label}&rdquo; to build page-grounded study notes from this PDF.
            </p>
          )}
        </div>
      );
    }

    if (activeTab === 'definitions') {
      const items = activeDoc.definitions || [];
      return (
        <div className="space-y-4">
          {generateHeader('Definitions', items.length > 0)}
          {items.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[420px] overflow-y-auto pr-1">
              {items.map((item, idx) => (
                <div
                  key={`${item.term}-${idx}`}
                  className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-3.5 space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-[#EEF4F0]">
                      {item.term}
                    </h4>
                    {item.pageNumber !== null && (
                      <span className="text-[11px] text-emerald-700 dark:text-[#4ADE80] tabular-nums shrink-0">
                        Page {item.pageNumber}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {item.definition}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              Generate key definitions with textbook page citations.
            </p>
          )}
        </div>
      );
    }

    if (activeTab === 'formulas') {
      const items = activeDoc.formulas || [];
      return (
        <div className="space-y-4">
          {generateHeader('Formulas', items.length > 0)}
          {items.length > 0 ? (
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
              {items.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-[#EEF4F0]">
                      {item.name}
                    </h4>
                    {item.pageNumber !== null && (
                      <span className="text-[11px] text-emerald-700 dark:text-[#4ADE80] tabular-nums">
                        Page {item.pageNumber}
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-sm text-emerald-700 dark:text-[#4ADE80] break-words">
                    {item.formula}
                  </p>
                  {item.note && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              Extract formulas, laws, and equations mentioned in this document.
            </p>
          )}
        </div>
      );
    }

    if (activeTab === 'flashcards') {
      const cards = activeDoc.flashcards || [];
      return (
        <div className="space-y-4">
          {generateHeader('Flashcards', cards.length > 0)}
          {cards.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[440px] overflow-y-auto pr-1">
              {cards.map((card) => {
                const flipped = Boolean(flippedCardIds[card.id]);
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() =>
                      setFlippedCardIds((prev) => ({ ...prev, [card.id]: !prev[card.id] }))
                    }
                    className={`text-left rounded-xl border p-4 min-h-[124px] flex flex-col justify-between transition-colors cursor-pointer ${
                      flipped
                        ? 'border-emerald-500/50 bg-emerald-50/70 dark:bg-emerald-500/10'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 hover:border-emerald-500/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-emerald-700 dark:text-[#4ADE80]">
                        {flipped ? 'Answer' : 'Question'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        {card.pageNumber !== null && `p.${card.pageNumber}`}
                        <RotateCw className="w-3 h-3" />
                      </span>
                    </div>
                    <p className="text-sm text-slate-900 dark:text-[#EEF4F0] leading-relaxed mt-2">
                      {flipped ? card.back : card.front}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              Generate interactive flip flashcards for fast exam revision.
            </p>
          )}
        </div>
      );
    }

    // MCQs tab
    const mcqs = activeDoc.generatedMcqs || [];
    return (
      <div className="space-y-4">
        {generateHeader('MCQs', mcqs.length > 0)}
        {mcqs.length > 0 ? (
          <div className="space-y-3 max-h-[440px] overflow-y-auto pr-1">
            {mcqs.map((q, idx) => {
              const picked = revealedMcqIds[q.id];
              return (
                <div
                  key={q.id}
                  className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-4 space-y-2.5"
                >
                  <p className="text-sm font-medium text-slate-900 dark:text-[#EEF4F0]">
                    {idx + 1}. {q.question}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => {
                      const isPicked = picked === optIdx;
                      const isCorrect = q.correctIndex === optIdx;
                      let cls =
                        'border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.03] text-slate-800 dark:text-slate-200 hover:border-emerald-500/40';
                      if (picked !== undefined) {
                        if (isCorrect) {
                          cls = 'border-emerald-500 bg-emerald-500/15 text-emerald-900 dark:text-emerald-200';
                        } else if (isPicked) {
                          cls = 'border-rose-500 bg-rose-500/15 text-rose-900 dark:text-rose-200';
                        }
                      }
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() =>
                            setRevealedMcqIds((prev) => ({ ...prev, [q.id]: optIdx }))
                          }
                          className={`text-left text-xs rounded-lg border px-3 py-2 transition-colors cursor-pointer ${cls}`}
                        >
                          {String.fromCharCode(65 + optIdx)}. {opt}
                        </button>
                      );
                    })}
                  </div>
                  {picked !== undefined && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
                      <strong>Explanation:</strong> {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
            Generate practice MCQs directly from this PDF document.
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Header & Upload Panel */}
      <section className={`${EDU_CARD} p-5 space-y-4`}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-[#EEF4F0] flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-600 dark:text-[#4ADE80]" />
              AI PDF Study Notes
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Upload textbook chapters (up to 14 MB, 24 pages indexed per file) for page-cited Q&amp;A, summaries, flashcards, formulas &amp; MCQs.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as EduExplanationLanguage)}
              className={`${EDU_SELECT} w-auto py-2 text-xs`}
              aria-label="Output language"
            >
              <option value="bangla">Bangla</option>
              <option value="banglish">Banglish</option>
              <option value="english">English</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            className={EDU_INPUT}
            placeholder="Document title (optional)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <select
            className={EDU_SELECT}
            value={subjectName}
            onChange={(e) => setSubjectName(e.target.value)}
          >
            {NCTB_SUBJECTS.map((s) => (
              <option key={s.id} value={s.nameBn}>
                {s.nameBn}
              </option>
            ))}
          </select>
          <input
            className={EDU_INPUT}
            placeholder="Chapter (optional)"
            value={chapterTitle}
            onChange={(e) => setChapterTitle(e.target.value)}
          />
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => void handleUpload(e.target.files?.[0] || null)}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className={`${EDU_BTN_PRIMARY} w-full`}
            >
              {uploading ? (
                <EduInlineSpinner label="Indexing PDF..." />
              ) : (
                <>
                  <Upload className="w-4 h-4" />
                  <span>Upload PDF</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {error && <EduErrorBanner message={error} onDismiss={() => setError(null)} />}

      {loading ? (
        <EduSkeleton rows={4} />
      ) : docs.length === 0 ? (
        <EduEmptyState
          icon={BookOpen}
          title="No PDF documents yet"
          description="Upload a textbook chapter or class note PDF above to unlock page-cited Q&A, smart notes, flashcards, and printable revision sheets."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Document List */}
          <aside className={`${EDU_CARD} p-4 lg:col-span-4 space-y-2.5 h-fit`}>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EEF4F0] px-1">
              Uploaded Library ({docs.length})
            </h3>
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {docs.map((doc) => {
                const isActive = doc.id === activeDoc?.id;
                return (
                  <div
                    key={doc.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      isActive
                        ? 'border-emerald-500/60 bg-emerald-50/70 dark:bg-emerald-500/10'
                        : 'border-slate-200/70 dark:border-white/10 bg-slate-50/50 dark:bg-white/[0.02] hover:border-emerald-500/30'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedId(doc.id);
                          setFlippedCardIds({});
                          setRevealedMcqIds({});
                        }}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <p className="text-sm font-medium text-slate-900 dark:text-[#EEF4F0] truncate">
                          {doc.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {doc.subjectName}
                          {doc.chapterTitle ? ` · ${doc.chapterTitle}` : ''}
                        </p>
                        <p className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums mt-1">
                          {doc.pageCount} pages · {formatBytes(doc.sizeBytes)}
                        </p>
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${doc.title}`}
                        onClick={() => void handleDelete(doc.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          {/* Active Document Workspace */}
          {activeDoc && (
            <div className="lg:col-span-8 space-y-5 min-w-0">
              <section className={`${EDU_CARD} p-5 space-y-4`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-[#EEF4F0] truncate">
                      {activeDoc.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {activeDoc.subjectName} · {activeDoc.pageCount} pages indexed ({activeDoc.chunkCount} sections)
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => void handleExportPdf()}
                    className={EDU_BTN_SECONDARY + ' text-xs'}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{exporting ? 'Exporting...' : 'Export Notes PDF'}</span>
                  </button>
                </div>

                {/* Artifact Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {ARTIFACT_TABS.map((tab) => {
                    const active = activeTab === tab.id;
                    const Icon =
                      tab.id === 'flashcards'
                        ? Layers
                        : tab.id === 'mcqs'
                          ? ListChecks
                          : BookOpen;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-600 text-white dark:bg-[#22C55E] dark:text-[#04140B]'
                            : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {renderArtifactContent()}
              </section>

              {/* Grounded Q&A with page citations */}
              <section className={`${EDU_CARD} p-5 space-y-4`}>
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF4F0] flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-emerald-600 dark:text-[#4ADE80]" />
                    Ask This PDF (Page-Cited Q&amp;A)
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Answers retrieve relevant passages from the indexed pages and cite exact page numbers.
                  </p>
                </div>

                <form onSubmit={(e) => void handleAsk(e)} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    className={EDU_INPUT}
                    placeholder="Ask a question about this PDF chapter..."
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                  />
                  <button
                    type="submit"
                    disabled={asking || !question.trim()}
                    className={EDU_BTN_PRIMARY}
                  >
                    {asking ? <EduInlineSpinner label="Searching..." /> : <><Send className="w-4 h-4" /><span>Ask</span></>}
                  </button>
                </form>

                {activeDoc.qaHistory.length > 0 && (
                  <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                    {activeDoc.qaHistory.map((qa) => (
                      <div
                        key={qa.id}
                        className="rounded-xl border border-slate-200/70 dark:border-white/10 bg-slate-50/70 dark:bg-[#070B14]/70 p-4 space-y-2"
                      >
                        <p className="text-xs font-semibold text-emerald-700 dark:text-[#4ADE80]">
                          Q: {qa.question}
                        </p>
                        <EduMarkdown content={qa.answer} />
                        {qa.citations.length > 0 && (
                          <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 space-y-1.5">
                            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              Referenced pages:
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {qa.citations.map((c, i) => (
                                <div
                                  key={`${qa.id}-c-${i}`}
                                  className="rounded-lg bg-white/80 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/10 p-2 text-[11px] text-slate-600 dark:text-slate-300"
                                >
                                  <span className="font-semibold text-emerald-700 dark:text-[#4ADE80] tabular-nums">
                                    [Page {c.pageNumber}]
                                  </span>{' '}
                                  {c.snippet}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
