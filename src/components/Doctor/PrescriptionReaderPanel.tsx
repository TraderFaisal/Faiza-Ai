import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellPlus,
  BookmarkCheck,
  CheckCircle2,
  ExternalLink,
  GitCompare,
  MessageSquare,
  Printer,
  ScanText,
  ShieldAlert,
  Upload,
  Volume2,
} from 'lucide-react';
import { doctorClient } from '../../services/doctor/doctorClient.ts';
import { canCreateReminderFromRow } from '../../services/doctor/doctorMedicalIntelligence.ts';
import type {
  DoctorCharacterState,
  DoctorImageRegion,
  DoctorLanguage,
  DoctorPrescriptionAnalysis,
  DoctorPrescriptionComparison,
  DoctorPrescriptionRow,
  DoctorReminderItem,
  DoctorReportSummaryRecord,
} from '../../types/doctor.ts';

interface PrescriptionReaderPanelProps {
  language: DoctorLanguage;
  onCharacterStateChange: (state: DoctorCharacterState) => void;
  onSpeakReply?: (text: string) => void;
  onAttachToChat?: (label: string, summary: string) => void;
  onReportsUpdated?: (reports: DoctorReportSummaryRecord[]) => void;
  onRemindersUpdated?: (reminders: DoctorReminderItem[]) => void;
}

/**
 * Renders a genuine cropped region of the user-uploaded prescription image
 * so uncertain handwriting can be inspected directly beside the AI reading.
 */
const CroppedImageRegionPreview: React.FC<{
  imageDataUrl: string;
  region: DoctorImageRegion;
  label: string;
}> = ({ imageDataUrl, region, label }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageDataUrl) return;
    const img = new Image();
    img.onload = () => {
      const sx = (region.x / 100) * img.naturalWidth;
      const sy = (region.y / 100) * img.naturalHeight;
      const sw = Math.max(24, (region.w / 100) * img.naturalWidth);
      const sh = Math.max(18, (region.h / 100) * img.naturalHeight);
      // Add slight padding around the detected line
      const padX = sw * 0.08;
      const padY = sh * 0.25;
      const rx = Math.max(0, sx - padX);
      const ry = Math.max(0, sy - padY);
      const rw = Math.min(img.naturalWidth - rx, sw + padX * 2);
      const rh = Math.min(img.naturalHeight - ry, sh + padY * 2);

      const maxWidth = 420;
      const scale = Math.min(2, maxWidth / Math.max(1, rw));
      canvas.width = Math.max(120, Math.round(rw * scale));
      canvas.height = Math.max(40, Math.round(rh * scale));
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, rx, ry, rw, rh, 0, 0, canvas.width, canvas.height);
      }
    };
    img.src = imageDataUrl;
  }, [imageDataUrl, region]);

  return (
    <div className="mt-2 rounded-lg border border-amber-300/80 bg-white dark:border-amber-400/35 dark:bg-[#060D1A] p-2 space-y-1">
      <div className="text-[10px] font-medium uppercase tracking-wider text-amber-800 dark:text-amber-300">
        Original Crop · {label}
      </div>
      <canvas
        ref={canvasRef}
        className="max-h-24 w-auto max-w-full rounded border border-slate-200 dark:border-slate-700"
      />
    </div>
  );
};

interface UploadedFileState {
  fileName: string;
  mimeType: string;
  base64Data: string;
  previewUrl?: string;
}

function readFile(file: File): Promise<UploadedFileState> {
  return new Promise((resolve, reject) => {
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      reject(new Error('Upload a PDF, PNG, JPG, or WebP prescription file.'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('Prescription file must be 8 MB or smaller.'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      resolve({
        fileName: file.name,
        mimeType: file.type,
        base64Data,
        previewUrl: file.type.startsWith('image/') ? dataUrl : undefined,
      });
    };
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export const PrescriptionReaderPanel: React.FC<PrescriptionReaderPanelProps> = ({
  language,
  onCharacterStateChange,
  onSpeakReply,
  onAttachToChat,
  onReportsUpdated,
  onRemindersUpdated,
}) => {
  const [subMode, setSubMode] = useState<'read' | 'compare'>('read');
  const [fileState, setFileState] = useState<UploadedFileState | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<DoctorPrescriptionAnalysis | null>(null);
  const [rows, setRows] = useState<DoctorPrescriptionRow[]>([]);
  const [savingReport, setSavingReport] = useState(false);
  const [savingReminderId, setSavingReminderId] = useState<string | null>(null);

  // Comparison state
  const [leftFile, setLeftFile] = useState<UploadedFileState | null>(null);
  const [rightFile, setRightFile] = useState<UploadedFileState | null>(null);
  const [comparison, setComparison] = useState<DoctorPrescriptionComparison | null>(null);
  const [comparing, setComparing] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const leftInputRef = useRef<HTMLInputElement | null>(null);
  const rightInputRef = useRef<HTMLInputElement | null>(null);

  const handleAnalyzeFile = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setNotice(null);
    try {
      const loaded = await readFile(file);
      setFileState(loaded);
      setLoading(true);
      onCharacterStateChange('ANALYZING');
      const result = await doctorClient.analyzePrescription({
        fileName: loaded.fileName,
        mimeType: loaded.mimeType,
        base64Data: loaded.base64Data,
        language,
      });
      setAnalysis(result);
      setRows(result.rows);
      onCharacterStateChange('SUCCESS');
      setTimeout(() => onCharacterStateChange('IDLE'), 1400);
      if (result.savedToReports && onReportsUpdated) {
        const list = await doctorClient.listReports().catch(() => null);
        if (list) onReportsUpdated(list);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze prescription.');
      onCharacterStateChange('ERROR');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleConfirmRow = (rowId: string) => {
    setRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, confirmedByUser: !r.confirmedByUser } : r))
    );
  };

  const handleSaveReminder = async (row: DoctorPrescriptionRow) => {
    if (!canCreateReminderFromRow(row)) {
      setError(
        'Safety block: Verify uncertain handwriting on the original paper and click "Confirm Verified" before adding a reminder.'
      );
      return;
    }
    setError(null);
    setNotice(null);
    setSavingReminderId(row.id);
    try {
      const updated = await doctorClient.saveReminder({
        medicineName: row.medicineName,
        strength: row.strength,
        writtenInstruction: `${row.writtenDosage} · ${row.frequency} · ${row.duration}`.trim(),
        scheduleNote: row.instructions || 'Confirm timing with pharmacist.',
        confirmedByUser: true,
        uncertain: false,
      });
      onRemindersUpdated?.(updated);
      setNotice(`Saved reminder note for "${row.medicineName}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save reminder.');
    } finally {
      setSavingReminderId(null);
    }
  };

  const handleSaveSummary = async () => {
    if (!analysis || savingReport) return;
    setSavingReport(true);
    setError(null);
    try {
      const uncertainCount = rows.filter((r) => r.uncertain && !r.confirmedByUser).length;
      const summary = `${rows.length} medicines read from ${analysis.fileName} (${uncertainCount} unconfirmed uncertain). Always verify with your doctor or pharmacist.`;
      const reports = await doctorClient.saveReportSummary({
        id: analysis.id,
        fileName: analysis.fileName,
        documentType: 'Prescription',
        summary,
        abnormalCount: uncertainCount,
        kind: 'prescription',
      });
      onReportsUpdated?.(reports);
      setNotice('Saved prescription summary privately to Saved Reports.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save report summary.');
    } finally {
      setSavingReport(false);
    }
  };

  const handleSpeakSummary = () => {
    if (!analysis || !onSpeakReply) return;
    const spokenLines = [
      `Prescription summary for ${analysis.fileName}.`,
      ...rows.slice(0, 6).map((r) => {
        if (r.uncertain && !r.confirmedByUser) {
          return `${r.medicineName}: marked uncertain. Please check the original paper directly with your pharmacist.`;
        }
        return `${r.medicineName} ${r.strength}, written dosage ${r.writtenDosage}, ${r.frequency}, ${r.duration}.`;
      }),
      ...analysis.medicines
        .slice(0, 3)
        .filter((m) => m.banglaExplanation)
        .map((m) => `${m.brandName}: ${m.banglaExplanation}`),
      'Please verify every medicine and dose with your prescribing doctor or pharmacist.',
    ];
    onSpeakReply(spokenLines.join(' '));
  };

  const handleCompare = async () => {
    setError(null);
    setComparison(null);
    const useCurrentAsLeft = !leftFile && analysis && rows.length > 0;
    if (!useCurrentAsLeft && !leftFile) {
      setError('Upload the first prescription (or read one first).');
      return;
    }
    if (!rightFile) {
      setError('Upload the second prescription to compare.');
      return;
    }
    setComparing(true);
    onCharacterStateChange('ANALYZING');
    try {
      const result = await doctorClient.comparePrescriptions({
        leftLabel: leftFile ? leftFile.fileName : analysis?.fileName || 'Current Prescription',
        rightLabel: rightFile.fileName,
        leftFile: leftFile
          ? { fileName: leftFile.fileName, mimeType: leftFile.mimeType, base64Data: leftFile.base64Data }
          : undefined,
        leftRows: useCurrentAsLeft ? rows : undefined,
        rightFile: {
          fileName: rightFile.fileName,
          mimeType: rightFile.mimeType,
          base64Data: rightFile.base64Data,
        },
        language,
      });
      setComparison(result);
      onCharacterStateChange('SUCCESS');
      setTimeout(() => onCharacterStateChange('IDLE'), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compare prescriptions.');
      onCharacterStateChange('ERROR');
    } finally {
      setComparing(false);
    }
  };

  const severityTone = (severity: string) => {
    if (severity === 'HIGH') {
      return 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-400/35 dark:bg-rose-950/45 dark:text-rose-100';
    }
    if (severity === 'MODERATE') {
      return 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-400/35 dark:bg-amber-950/40 dark:text-amber-100';
    }
    return 'border-cyan-200 bg-cyan-50/70 text-slate-900 dark:border-cyan-400/25 dark:bg-cyan-950/30 dark:text-cyan-100';
  };

  const uncertainRows = rows.filter((r) => r.uncertain && !r.confirmedByUser);

  return (
    <div className="space-y-4">
      {/* Header & mode switch */}
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 sm:p-5 shadow-sm dark:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
              <ScanText className="h-5 w-5 text-cyan-700 dark:text-cyan-300" />
              Prescription Reader & Intelligence
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              OCR handwriting reader, uncertain-text crop verification, Bangla explanations, interaction alerts, and verified web citations.
            </p>
          </div>
          <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-1 dark:border-cyan-400/20 dark:bg-[#060D1A]">
            <button
              type="button"
              onClick={() => setSubMode('read')}
              className={`min-h-[34px] rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                subMode === 'read'
                  ? 'bg-white text-cyan-800 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-100'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Read Prescription
            </button>
            <button
              type="button"
              onClick={() => setSubMode('compare')}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                subMode === 'compare'
                  ? 'bg-white text-cyan-800 shadow-sm dark:bg-cyan-500/20 dark:text-cyan-100'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <GitCompare className="h-3.5 w-3.5" />
              Compare Two
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-400/30 dark:bg-rose-950/45 dark:text-rose-200">
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-950/40 dark:text-emerald-200">
            {notice}
          </div>
        )}

        {subMode === 'read' ? (
          <div className="mt-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                void handleAnalyzeFile(e.target.files?.[0] || null);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[112px] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-cyan-400/60 bg-cyan-50/40 px-4 py-6 text-center hover:bg-cyan-50 dark:border-cyan-400/35 dark:bg-[#060D1A]/70 dark:hover:bg-cyan-500/10 transition-colors disabled:opacity-60"
            >
              <Upload className="h-6 w-6 text-cyan-700 dark:text-cyan-300" />
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {loading ? 'Scanning prescription carefully…' : 'Upload Prescription Photo or PDF'}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                PNG, JPG, WebP, or PDF · Max 8 MB · Raw file is never stored on the server
              </span>
            </button>

            {loading && (
              <div className="mt-3 overflow-hidden rounded-xl border border-cyan-300/60 bg-cyan-50/70 dark:border-cyan-400/30 dark:bg-[#060D1A] p-3">
                <div className="relative h-2 w-full overflow-hidden rounded-full bg-cyan-200/70 dark:bg-cyan-950">
                  <div className="animate-pulse h-full w-2/3 rounded-full bg-cyan-600 dark:bg-cyan-400" />
                </div>
                <p className="mt-2 text-xs text-cyan-900 dark:text-cyan-200">
                  Reading handwriting, isolating uncertain lines, checking duplicate ingredients, and looking up verified references…
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50/80 dark:border-cyan-400/20 dark:bg-[#060D1A]/70 p-3 space-y-2">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Prescription A (Older)</p>
                <input
                  ref={leftInputRef}
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      try {
                        setLeftFile(await readFile(f));
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Invalid file.');
                      }
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => leftInputRef.current?.click()}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:border-cyan-500 dark:border-cyan-400/25 dark:bg-[#0B162B] dark:text-slate-200"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span className="truncate">
                    {leftFile
                      ? leftFile.fileName
                      : analysis
                        ? `Using current: ${analysis.fileName}`
                        : 'Select Prescription A'}
                  </span>
                </button>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/80 dark:border-cyan-400/20 dark:bg-[#060D1A]/70 p-3 space-y-2">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Prescription B (Newer)</p>
                <input
                  ref={rightInputRef}
                  type="file"
                  accept="application/pdf,image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      try {
                        setRightFile(await readFile(f));
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Invalid file.');
                      }
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => rightInputRef.current?.click()}
                  className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:border-cyan-500 dark:border-cyan-400/25 dark:bg-[#0B162B] dark:text-slate-200"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span className="truncate">{rightFile ? rightFile.fileName : 'Select Prescription B'}</span>
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={comparing}
              onClick={() => void handleCompare()}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-cyan-600 bg-cyan-600 px-4 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50 dark:border-cyan-400/45 dark:bg-cyan-500/25 dark:text-cyan-50"
            >
              <GitCompare className="h-4 w-4" />
              {comparing ? 'Comparing prescriptions…' : 'Compare Prescriptions'}
            </button>
          </div>
        )}
      </div>

      {/* Comparison output */}
      {subMode === 'compare' && comparison && (
        <div className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {comparison.leftLabel} vs {comparison.rightLabel}
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">{comparison.summary}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 dark:border-emerald-400/25 dark:bg-emerald-950/30 p-3 space-y-1.5">
              <h4 className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                Added ({comparison.added.length})
              </h4>
              {comparison.added.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">None detected</p>
              ) : (
                comparison.added.map((a, i) => (
                  <div key={i} className="text-xs text-slate-800 dark:text-slate-200">
                    <span className="font-semibold">{a.medicineName}</span> {a.strength}
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-rose-200 bg-rose-50/70 dark:border-rose-400/25 dark:bg-rose-950/30 p-3 space-y-1.5">
              <h4 className="text-xs font-semibold text-rose-900 dark:text-rose-200">
                Removed ({comparison.removed.length})
              </h4>
              {comparison.removed.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">None detected</p>
              ) : (
                comparison.removed.map((r, i) => (
                  <div key={i} className="text-xs text-slate-800 dark:text-slate-200">
                    <span className="font-semibold">{r.medicineName}</span> {r.strength}
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 dark:border-amber-400/25 dark:bg-amber-950/30 p-3 space-y-1.5">
              <h4 className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                Changed ({comparison.changed.length})
              </h4>
              {comparison.changed.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">None detected</p>
              ) : (
                comparison.changed.map((c, i) => (
                  <div key={i} className="text-xs text-slate-800 dark:text-slate-200 space-y-0.5">
                    <div className="font-semibold">{c.medicineName}</div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      Before: {c.before}
                    </div>
                    <div className="text-[11px] text-slate-900 dark:text-cyan-200">
                      After: {c.after}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">{comparison.disclaimer}</p>
        </div>
      )}

      {/* Full prescription analysis */}
      {subMode === 'read' && analysis && (
        <div className="space-y-4">
          {/* Action bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 px-4 py-3 print:hidden">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-100">{analysis.fileName}</span>
              <span className="mx-1.5">·</span>
              <span>Date: {analysis.prescriptionDate}</span>
              <span className="mx-1.5">·</span>
              <span>Doctor: {analysis.doctorName}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onSpeakReply && (
                <button
                  type="button"
                  onClick={handleSpeakSummary}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 hover:border-cyan-400 dark:border-cyan-400/20 dark:bg-[#060D1A] dark:text-cyan-100"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Read Aloud
                </button>
              )}
              {onAttachToChat && (
                <button
                  type="button"
                  onClick={() =>
                    onAttachToChat(
                      `Prescription: ${analysis.fileName}`,
                      [
                        `Doctor: ${analysis.doctorName} | Date: ${analysis.prescriptionDate}`,
                        ...rows.map(
                          (r) =>
                            `${r.medicineName} ${r.strength} | ${r.writtenDosage} | ${r.frequency} | ${r.duration}${r.uncertain ? ' (UNCERTAIN)' : ''}`
                        ),
                      ].join('\n')
                    )
                  }
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 hover:border-cyan-400 dark:border-cyan-400/20 dark:bg-[#060D1A] dark:text-cyan-100"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Ask in Chat
                </button>
              )}
              <button
                type="button"
                disabled={savingReport}
                onClick={() => void handleSaveSummary()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-medium text-emerald-900 hover:bg-emerald-100 dark:border-emerald-400/30 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                <BookmarkCheck className="h-3.5 w-3.5" />
                Save Summary
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 hover:border-cyan-400 dark:border-cyan-400/20 dark:bg-[#060D1A] dark:text-cyan-100"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / PDF
              </button>
            </div>
          </div>

          {/* Uncertain handwriting safety callout */}
          {uncertainRows.length > 0 && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:border-amber-400/40 dark:bg-amber-950/35 p-4 flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300 mt-0.5" />
              <div className="text-xs leading-relaxed text-amber-950 dark:text-amber-100">
                <p className="font-semibold">
                  {uncertainRows.length} medicine line(s) marked Uncertain — reminders blocked until verified
                </p>
                <p className="mt-0.5">
                  Doctor FAIZA will never guess unclear handwriting. Compare each highlighted crop below with your original paper prescription or ask a licensed pharmacist.
                </p>
              </div>
            </div>
          )}

          {/* Section 1: Original OCR Prescription Table (separated clearly from AI explanations) */}
          <div className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 overflow-hidden shadow-sm dark:shadow-none">
            <div className="border-b border-slate-200 dark:border-cyan-400/15 bg-slate-50 dark:bg-[#060D1A]/60 px-4 py-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-cyan-200">
                1. Original Prescription Transcription (OCR)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="border-b border-slate-200 dark:border-cyan-400/15 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Medicine</th>
                    <th className="px-3 py-2.5">Strength</th>
                    <th className="px-3 py-2.5">Written Dosage</th>
                    <th className="px-3 py-2.5">Frequency</th>
                    <th className="px-3 py-2.5">Duration</th>
                    <th className="px-3 py-2.5">Instructions</th>
                    <th className="px-3 py-2.5 print:hidden">Verify / Reminder</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-cyan-400/10">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-slate-500 dark:text-slate-400">
                        No structured medicine lines could be reliably read. Check image lighting and clarity.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => {
                      const needsVerify = row.uncertain && !row.confirmedByUser;
                      const reminderReady = canCreateReminderFromRow(row);
                      return (
                        <tr
                          key={row.id}
                          className={
                            needsVerify
                              ? 'bg-amber-50/70 dark:bg-amber-950/20'
                              : 'hover:bg-slate-50/80 dark:hover:bg-white/[0.02]'
                          }
                        >
                          <td className="px-4 py-3 align-top">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {row.medicineName}
                            </div>
                            {row.uncertain && (
                              <div className="mt-1 flex items-center gap-1 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                                {row.confirmedByUser ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-300" />
                                ) : (
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                )}
                                <span>
                                  {row.confirmedByUser ? 'Verified by you' : 'Uncertain'}
                                </span>
                              </div>
                            )}
                            {row.uncertain && !row.confirmedByUser && row.uncertaintyReason && (
                              <p className="mt-0.5 text-[11px] text-amber-900/80 dark:text-amber-200/80">
                                {row.uncertaintyReason}
                              </p>
                            )}
                            {row.uncertain && row.imageRegion && fileState?.previewUrl && (
                              <CroppedImageRegionPreview
                                imageDataUrl={fileState.previewUrl}
                                region={row.imageRegion}
                                label={row.medicineName}
                              />
                            )}
                          </td>
                          <td className="px-3 py-3 align-top font-mono tabular-nums text-slate-800 dark:text-slate-200">
                            {row.strength}
                          </td>
                          <td className="px-3 py-3 align-top text-slate-800 dark:text-slate-200">
                            {row.writtenDosage}
                          </td>
                          <td className="px-3 py-3 align-top text-slate-800 dark:text-slate-200">
                            {row.frequency}
                          </td>
                          <td className="px-3 py-3 align-top text-slate-800 dark:text-slate-200">
                            {row.duration}
                          </td>
                          <td className="px-3 py-3 align-top text-slate-600 dark:text-slate-300">
                            {row.instructions || row.route || '—'}
                          </td>
                          <td className="px-3 py-3 align-top space-y-1.5 print:hidden">
                            {row.uncertain && (
                              <button
                                type="button"
                                onClick={() => handleToggleConfirmRow(row.id)}
                                className={`flex min-h-[32px] w-full items-center justify-center gap-1 rounded-lg border px-2 text-[11px] font-medium whitespace-nowrap ${
                                  row.confirmedByUser
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-400/35 dark:bg-emerald-950/40 dark:text-emerald-200'
                                    : 'border-amber-400 bg-amber-100 text-amber-950 hover:bg-amber-200 dark:border-amber-400/40 dark:bg-amber-500/20 dark:text-amber-100'
                                }`}
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                {row.confirmedByUser ? 'Confirmed' : 'Confirm Verified'}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={!reminderReady || savingReminderId === row.id}
                              onClick={() => void handleSaveReminder(row)}
                              className="flex min-h-[32px] w-full items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 hover:border-cyan-400 disabled:opacity-45 dark:border-cyan-400/20 dark:bg-[#060D1A] dark:text-cyan-100 whitespace-nowrap"
                            >
                              <BellPlus className="h-3 w-3" />
                              Add Reminder
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {analysis.rawOcrText && (
              <div className="border-t border-slate-200 dark:border-cyan-400/15 px-4 py-3 bg-slate-50/70 dark:bg-[#060D1A]/40">
                <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Raw OCR Text</p>
                <pre className="mt-1 whitespace-pre-wrap font-mono text-[11px] text-slate-700 dark:text-slate-300">
                  {analysis.rawOcrText}
                </pre>
              </div>
            )}
          </div>

          {/* Multi-medicine interaction & duplicate active ingredient alerts */}
          {analysis.interactions.length > 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 space-y-3">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700 dark:text-amber-200">
                <ShieldAlert className="h-4 w-4 text-amber-600 dark:text-amber-300" />
                2. Multi-Medicine Checks & Interaction Notes
              </h3>
              <div className="space-y-2.5">
                {analysis.interactions.map((alert, idx) => (
                  <div key={idx} className={`rounded-xl border p-3 text-xs space-y-1 ${severityTone(alert.severity)}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                      <span>{alert.medicines.join(' + ') || 'Prescription combination'}</span>
                      <span className="font-mono text-[11px]">{alert.severity} · {alert.type.replace('_', ' ')}</span>
                    </div>
                    <p>{alert.summary}</p>
                    {alert.evidence && <p className="opacity-85 text-[11px]">Evidence: {alert.evidence}</p>}
                    <p className="font-medium text-[11px]">{alert.advice}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Section 3: AI Medicine Educational Cards */}
          {analysis.medicines.length > 0 && (
            <div className="space-y-3">
              <h3 className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-cyan-200">
                3. AI Educational Explanations (Not Original Prescription Text)
              </h3>
              <div className="grid grid-cols-1 gap-4">
                {analysis.medicines.map((med, idx) => (
                  <article
                    key={`${med.brandName}_${idx}`}
                    className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 sm:p-5 space-y-3 shadow-sm dark:shadow-none"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 dark:border-cyan-400/10 pb-2.5">
                      <div>
                        <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          {med.brandName}{' '}
                          {med.strength && (
                            <span className="font-mono text-sm font-normal text-slate-500 dark:text-slate-400">
                              {med.strength}
                            </span>
                          )}
                        </h4>
                        <p className="text-xs text-cyan-800 dark:text-cyan-300">
                          Generic: {med.genericName}
                          {med.activeIngredient ? ` · Active: ${med.activeIngredient}` : ''}
                          {med.drugClass ? ` · ${med.drugClass}` : ''}
                          {med.dosageForm ? ` · ${med.dosageForm}` : ''}
                        </p>
                      </div>
                    </div>

                    {med.banglaExplanation && (
                      <div
                        dir="auto"
                        className="rounded-xl border border-teal-200 bg-teal-50/70 dark:border-teal-400/25 dark:bg-teal-950/30 px-3.5 py-2.5 text-xs leading-relaxed text-teal-950 dark:text-teal-100"
                      >
                        <span className="font-semibold">সহজ বাংলায়: </span>
                        {med.banglaExplanation}
                      </div>
                    )}

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                      {med.purpose && (
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">Purpose: </span>
                          {med.purpose}
                        </div>
                      )}
                      {med.howItWorks && (
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">How it works: </span>
                          {med.howItWorks}
                        </div>
                      )}
                      {med.commonSideEffects.length > 0 && (
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">Common side effects: </span>
                          {med.commonSideEffects.join(', ')}
                        </div>
                      )}
                      {med.seriousWarnings.length > 0 && (
                        <div className="text-rose-800 dark:text-rose-200">
                          <span className="font-semibold">Serious warnings: </span>
                          {med.seriousWarnings.join('; ')}
                        </div>
                      )}
                      {med.contraindications.length > 0 && (
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">Contraindications: </span>
                          {med.contraindications.join(', ')}
                        </div>
                      )}
                      {med.interactions.length > 0 && (
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">Interactions: </span>
                          {med.interactions.join(', ')}
                        </div>
                      )}
                      {med.foodInteractions.length > 0 && (
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">Food precautions: </span>
                          {med.foodInteractions.join(', ')}
                        </div>
                      )}
                      {med.pregnancyBreastfeeding && (
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">Pregnancy & breastfeeding: </span>
                          {med.pregnancyBreastfeeding}
                        </div>
                      )}
                    </div>

                    {med.sources.length > 0 && (
                      <div className="border-t border-slate-100 dark:border-cyan-400/10 pt-2.5">
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                          Verified Web References
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {med.sources.map((src) => (
                            <a
                              key={src.id}
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-cyan-800 hover:border-cyan-400 dark:border-cyan-400/20 dark:bg-[#060D1A] dark:text-cyan-300"
                            >
                              <span>{src.organization}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* Questions & disclaimer */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 dark:border-cyan-400/15 dark:bg-[#060D1A]/75 p-4 space-y-2 text-xs">
            {analysis.questionsForDoctor.length > 0 && (
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">Questions to ask your doctor/pharmacist:</p>
                <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                  {analysis.questionsForDoctor.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{analysis.disclaimer}</p>
          </div>
        </div>
      )}
    </div>
  );
};
