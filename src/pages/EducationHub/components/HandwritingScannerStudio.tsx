import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, Download, ScanText, Trash2, Upload, X } from 'lucide-react';
import { eduHubClient } from '../../../services/eduHubClient.ts';
import type { EduOcrScan } from '../../../types/eduHub.ts';
import {
  downloadBlob,
  downloadTextFile,
  EDU_BTN_PRIMARY,
  EDU_BTN_SECONDARY,
  EDU_CARD,
  EDU_INPUT,
  EduCopyButton,
  EduEmptyState,
  EduErrorBanner,
  EduInlineSpinner,
  EduSkeleton,
} from './eduUi.tsx';

interface HandwritingScannerStudioProps {
  onDataChanged: () => void;
}

export const HandwritingScannerStudio: React.FC<HandwritingScannerStudioProps> = ({
  onDataChanged,
}) => {
  const [scans, setScans] = useState<EduOcrScan[]>([]);
  const [active, setActive] = useState<EduOcrScan | null>(null);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [proofreading, setProofreading] = useState(false);
  const [viewMode, setViewMode] = useState<'formatted' | 'raw'>('formatted');
  const [error, setError] = useState<string | null>(null);

  const uploadRef = useRef<HTMLInputElement | null>(null);
  const cameraRef = useRef<HTMLInputElement | null>(null);

  const loadScans = async () => {
    setLoading(true);
    try {
      const data = await eduHubClient.listOcrScans();
      setScans(data.scans);
      if (data.scans[0] && !active) setActive(data.scans[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load OCR scans.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadScans();
  }, []);

  const handleFile = async (file: File | undefined, sourceMode: 'upload' | 'camera') => {
    if (!file) return;
    setScanning(true);
    setError(null);
    try {
      const { scan } = await eduHubClient.scanHandwriting({
        image: file,
        sourceMode,
        title: title.trim() || undefined,
      });
      setScans((prev) => [scan, ...prev]);
      setActive(scan);
      setTitle('');
      setViewMode('formatted');
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to scan image.');
    } finally {
      setScanning(false);
      if (uploadRef.current) uploadRef.current.value = '';
      if (cameraRef.current) cameraRef.current.value = '';
    }
  };

  const handleProofread = async () => {
    if (!active) return;
    setProofreading(true);
    setError(null);
    try {
      const { scan } = await eduHubClient.proofreadOcrScan(active.id);
      setActive(scan);
      setScans((prev) => prev.map((s) => (s.id === scan.id ? scan : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to suggest corrections.');
    } finally {
      setProofreading(false);
    }
  };

  const handleDecision = async (decision: 'approve' | 'reject') => {
    if (!active) return;
    try {
      const { scan } = await eduHubClient.applyOcrDecision(active.id, decision);
      setActive(scan);
      setScans((prev) => prev.map((s) => (s.id === scan.id ? scan : s)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save decision.');
    }
  };

  const handleExportPdf = async () => {
    if (!active) return;
    try {
      const blob = await eduHubClient.exportOcrPdf(active.id, viewMode === 'raw' ? 'raw' : 'active');
      downloadBlob(blob, `${active.title.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 48)}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export PDF.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await eduHubClient.deleteOcrScan(id);
      const next = scans.filter((s) => s.id !== id);
      setScans(next);
      if (active?.id === id) setActive(next[0] || null);
      onDataChanged();
    } catch {
      // ignore
    }
  };

  const displayedText = active ? (viewMode === 'raw' ? active.rawText : active.activeText) : '';

  return (
    <div className="space-y-4 pb-8">
      {error && <EduErrorBanner message={error} onDismiss={() => setError(null)} />}

      <div className="grid grid-cols-1 lg:grid-cols-[330px_1fr] gap-4 items-start">
        <div className="space-y-4">
          <div className={`${EDU_CARD} p-4 space-y-3`}>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF6F0]">
              Scan Handwritten Notes
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Recognizes Bengali handwriting, English notes, and math formulas without silently altering your original words.
            </p>
            <input className={`${EDU_INPUT} py-2 text-xs`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Scan title (optional)" />
            <input ref={uploadRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void handleFile(e.target.files?.[0], 'upload')} />
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => void handleFile(e.target.files?.[0], 'camera')} />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={scanning} onClick={() => uploadRef.current?.click()} className={`${EDU_BTN_PRIMARY} text-xs`}>
                <Upload className="w-3.5 h-3.5" /> Upload
              </button>
              <button type="button" disabled={scanning} onClick={() => cameraRef.current?.click()} className={`${EDU_BTN_SECONDARY} text-xs`}>
                <Camera className="w-3.5 h-3.5" /> Camera
              </button>
            </div>
          </div>

          <div className={`${EDU_CARD} p-4 space-y-2.5`}>
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">Scan History ({scans.length})</h3>
            {loading ? <EduSkeleton rows={2} /> : scans.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">No scans yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {scans.map((s) => (
                  <div
                    key={s.id}
                    className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${
                      active?.id === s.id ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-transparent hover:bg-slate-100 dark:hover:bg-white/5'
                    }`}
                  >
                    <button type="button" onClick={() => setActive(s)} className="flex-1 min-w-0 text-left cursor-pointer">
                      <p className="text-xs font-medium text-slate-900 dark:text-[#EEF6F0] truncate">{s.title}</p>
                      <p className="text-[11px] text-slate-500">{s.detectedLanguage} · {s.sourceMode}</p>
                    </button>
                    <button type="button" onClick={() => void handleDelete(s.id)} aria-label="Delete" className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className={`${EDU_CARD} p-5 space-y-4`}>
          {scanning ? (
            <div className="py-12 text-center"><EduInlineSpinner label="Extracting handwriting, headings & formulas verbatim..." /></div>
          ) : !active ? (
            <EduEmptyState
              icon={ScanText}
              title="No Scan Selected"
              description="Upload a notebook page or capture with your camera to extract Bengali, English, and math equations accurately."
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-white/10">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-[#EEF6F0]">{active.title}</h2>
                  <p className="text-xs text-slate-500">Language: {active.detectedLanguage} · Corrections: {active.correctionStatus}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#070B14] border border-slate-200 dark:border-white/10">
                    <button type="button" onClick={() => setViewMode('formatted')} className={`px-2.5 py-1 text-xs rounded-md cursor-pointer ${viewMode === 'formatted' ? 'bg-emerald-600 text-white dark:bg-[#22C55E] dark:text-[#04140B] font-semibold' : 'text-slate-600 dark:text-slate-300'}`}>
                      Formatted
                    </button>
                    <button type="button" onClick={() => setViewMode('raw')} className={`px-2.5 py-1 text-xs rounded-md cursor-pointer ${viewMode === 'raw' ? 'bg-emerald-600 text-white dark:bg-[#22C55E] dark:text-[#04140B] font-semibold' : 'text-slate-600 dark:text-slate-300'}`}>
                      Original Raw
                    </button>
                  </div>
                  <EduCopyButton text={displayedText} />
                  <button type="button" onClick={() => downloadTextFile(displayedText, `${active.title.slice(0, 40)}.txt`)} className={`${EDU_BTN_SECONDARY} text-xs px-3 py-1.5`}>
                    TXT
                  </button>
                  <button type="button" onClick={() => void handleExportPdf()} className={`${EDU_BTN_PRIMARY} text-xs px-3 py-1.5`}>
                    <Download className="w-3.5 h-3.5" /> PDF
                  </button>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070B14] p-4">
                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-900 dark:text-[#EEF6F0] leading-relaxed">
                  {displayedText}
                </pre>
              </div>

              {active.mathFormulas.length > 0 && (
                <div className="space-y-1.5">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">Detected Mathematical Formulas</h3>
                  <div className="flex flex-wrap gap-2">
                    {active.mathFormulas.map((f, i) => (
                      <code key={i} className="rounded-lg bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 text-xs font-mono text-emerald-800 dark:text-[#4ADE80]">
                        {f}
                      </code>
                    ))}
                  </div>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 dark:border-white/10 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                      Optional Spelling Proofread (Approval Required)
                    </h3>
                    <p className="text-xs text-slate-500">Original extracted text is always preserved under “Original Raw”.</p>
                  </div>
                  <button type="button" disabled={proofreading} onClick={() => void handleProofread()} className={`${EDU_BTN_SECONDARY} text-xs`}>
                    {proofreading ? 'Checking...' : 'Check Spelling'}
                  </button>
                </div>

                {active.correctionStatus === 'suggested' && active.suggestedCorrections && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10">
                    {active.correctionSummary && (
                      <p className="text-xs text-emerald-700 dark:text-[#4ADE80]">{active.correctionSummary}</p>
                    )}
                    <pre className="whitespace-pre-wrap font-sans text-xs bg-white dark:bg-[#070B14] border border-emerald-500/30 rounded-xl p-3 text-slate-800 dark:text-slate-200">
                      {active.suggestedCorrections}
                    </pre>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => void handleDecision('approve')} className={`${EDU_BTN_PRIMARY} text-xs px-3 py-1.5`}>
                        <Check className="w-3.5 h-3.5" /> Apply Corrections
                      </button>
                      <button type="button" onClick={() => void handleDecision('reject')} className={`${EDU_BTN_SECONDARY} text-xs px-3 py-1.5`}>
                        <X className="w-3.5 h-3.5" /> Keep Original
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
