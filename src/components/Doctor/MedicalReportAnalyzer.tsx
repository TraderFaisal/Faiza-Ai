import React, { useRef, useState } from 'react';
import {
  BookmarkCheck,
  FileText,
  Loader2,
  MessageSquare,
  Printer,
  Upload,
} from 'lucide-react';
import { doctorClient } from '../../services/doctor/doctorClient.ts';
import type {
  DoctorCharacterState,
  DoctorEmergencyAssessment,
  DoctorLanguage,
  DoctorReportAnalysis,
  DoctorReportSummaryRecord,
} from '../../types/doctor.ts';
import { MedicalEmergencyBanner } from './MedicalEmergencyBanner.tsx';

interface MedicalReportAnalyzerProps {
  language: DoctorLanguage;
  onCharacterStateChange: (state: DoctorCharacterState) => void;
  onEmergencyChange: (em: DoctorEmergencyAssessment | null) => void;
  onAttachToChat?: (label: string, summary: string) => void;
  onReportsUpdated?: (reports: DoctorReportSummaryRecord[]) => void;
}

const FLAG_STYLES: Record<string, string> = {
  HIGH: 'text-rose-700 dark:text-rose-300 font-semibold',
  LOW: 'text-amber-700 dark:text-amber-300 font-semibold',
  ABNORMAL: 'text-rose-700 dark:text-rose-300 font-semibold',
  NORMAL: 'text-emerald-700 dark:text-emerald-300 font-medium',
  UNKNOWN: 'text-slate-500 dark:text-slate-400',
};

export const MedicalReportAnalyzer: React.FC<MedicalReportAnalyzerProps> = ({
  language,
  onCharacterStateChange,
  onEmergencyChange,
  onAttachToChat,
  onReportsUpdated,
}) => {
  const [selectedFile, setSelectedFile] = useState<{
    fileName: string;
    mimeType: string;
    base64Data: string;
    sizeKb: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [report, setReport] = useState<DoctorReportAnalysis | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = (file: File | null) => {
    if (!file) return;
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setError('Unsupported file. Please select a PDF, PNG, JPG, or WebP report.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('File exceeds the 8 MB limit.');
      return;
    }
    setError(null);
    setNotice(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setSelectedFile({
        fileName: file.name,
        mimeType: file.type,
        base64Data,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
      });
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setError(null);
    setNotice(null);
    setLoading(true);
    onCharacterStateChange('ANALYZING');
    try {
      const data = await doctorClient.analyzeReport({
        fileName: selectedFile.fileName,
        mimeType: selectedFile.mimeType,
        base64Data: selectedFile.base64Data,
        language,
      });
      setReport(data);
      if (data.emergency?.isEmergency) {
        onEmergencyChange(data.emergency);
      }
      if (data.savedToHistory && onReportsUpdated) {
        const list = await doctorClient.listReports().catch(() => null);
        if (list) onReportsUpdated(list);
      }
      onCharacterStateChange('SUCCESS');
      setTimeout(() => onCharacterStateChange('IDLE'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze this health report.');
      onCharacterStateChange('ERROR');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!report || saving) return;
    setSaving(true);
    setError(null);
    try {
      const abnormalCount = report.metrics.filter(
        (m) => m.flag === 'HIGH' || m.flag === 'LOW' || m.flag === 'ABNORMAL'
      ).length;
      const list = await doctorClient.saveReportSummary({
        id: report.id,
        fileName: report.fileName,
        documentType: report.documentType,
        summary: report.summary.slice(0, 500),
        abnormalCount,
        kind: 'lab_report',
      });
      onReportsUpdated?.(list);
      setNotice('Saved report summary privately to Saved Reports.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save report summary.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 sm:p-5 backdrop-blur-md space-y-4 shadow-sm dark:shadow-none">
        <div className="flex items-center gap-2.5">
          <FileText className="h-5 w-5 text-teal-700 dark:text-teal-300" />
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              Medical Report Analyzer
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              CBC, glucose, lipid, LFT, KFT, thyroid, urine reports · Raw files are never stored on the server.
            </p>
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={(e) => {
            handleFile(e.target.files?.[0] || null);
            e.target.value = '';
          }}
        />

        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFile(e.dataTransfer.files?.[0] || null);
          }}
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-cyan-400/60 bg-cyan-50/40 dark:border-cyan-400/35 dark:bg-[#060D1A]/75 px-4 py-8 text-center hover:bg-cyan-50 dark:hover:bg-cyan-500/5 transition-colors"
        >
          <Upload className="h-7 w-7 text-cyan-700 dark:text-cyan-300" />
          {selectedFile ? (
            <>
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{selectedFile.fileName}</p>
              <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {selectedFile.sizeKb} KB · Click to choose a different file
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Drop a lab report here or tap to browse
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">PDF · PNG · JPG · WebP (max 8 MB)</p>
            </>
          )}
        </div>

        {error && (
          <p className="rounded-lg border border-rose-300 bg-rose-50 dark:border-rose-400/30 dark:bg-rose-950/45 px-3 py-2 text-xs text-rose-900 dark:text-rose-200">
            {error}
          </p>
        )}
        {notice && (
          <p className="rounded-lg border border-emerald-300 bg-emerald-50 dark:border-emerald-400/30 dark:bg-emerald-950/40 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200">
            {notice}
          </p>
        )}

        <button
          type="button"
          disabled={!selectedFile || loading}
          onClick={() => void handleAnalyze()}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-teal-600 bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-45 dark:border-teal-400/45 dark:bg-teal-500/20 dark:text-teal-50 dark:hover:bg-teal-500/30 transition-colors"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
          {loading ? 'Reading report values…' : 'Analyze Report'}
        </button>
      </div>

      {report && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 sm:p-5 shadow-sm dark:shadow-none">
          {report.emergency?.isEmergency && <MedicalEmergencyBanner emergency={report.emergency} />}

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-cyan-400/15 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{report.documentType}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{report.fileName}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 print:hidden">
              {onAttachToChat && (
                <button
                  type="button"
                  onClick={() =>
                    onAttachToChat(
                      `Lab Report: ${report.fileName}`,
                      [
                        report.summary,
                        ...report.metrics.map(
                          (m) => `${m.testName}: ${m.value} ${m.unit} (Ref: ${m.referenceRange}) [${m.flag}]`
                        ),
                      ].join('\n')
                    )
                  }
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 hover:border-cyan-400 dark:border-cyan-400/20 dark:bg-[#060D1A] dark:text-cyan-100"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Ask in Chat
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                <BookmarkCheck className="h-3.5 w-3.5" />
                Save
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-800 dark:border-cyan-400/20 dark:bg-[#060D1A] dark:text-cyan-100"
              >
                <Printer className="h-3.5 w-3.5" />
                Print / PDF
              </button>
            </div>
          </div>

          <p dir="auto" className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">
            {report.summary}
          </p>

          {report.abnormalHighlights.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 dark:border-amber-400/25 dark:bg-amber-950/25 p-3 space-y-1.5">
              <h4 className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                Values to Discuss With Your Doctor
              </h4>
              <ul className="list-disc pl-4 space-y-1 text-xs text-amber-950 dark:text-amber-100/90">
                {report.abnormalHighlights.map((item, idx) => (
                  <li key={idx} dir="auto">{item}</li>
                ))}
              </ul>
            </div>
          )}

          {report.metrics.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-cyan-400/15">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="bg-slate-50 dark:bg-[#060D1A]/90 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-cyan-400/15">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Test</th>
                    <th className="px-3 py-2.5 font-medium">Value</th>
                    <th className="px-3 py-2.5 font-medium">Printed Range</th>
                    <th className="px-3 py-2.5 font-medium">Flag</th>
                    <th className="px-3 py-2.5 font-medium">Explanation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-cyan-400/10">
                  {report.metrics.map((m, idx) => (
                    <tr key={idx} className="bg-white dark:bg-[#0B162B]/60">
                      <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                        {m.testName}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-cyan-800 dark:text-cyan-200 whitespace-nowrap">
                        {m.value} {m.unit}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {m.referenceRange}
                      </td>
                      <td className={`px-3 py-2.5 whitespace-nowrap ${FLAG_STYLES[m.flag] || 'text-slate-500'}`}>
                        {m.flag}
                      </td>
                      <td dir="auto" className="px-3 py-2.5 text-slate-700 dark:text-slate-300">
                        {m.plainExplanation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {report.questionsForDoctor.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-cyan-400/15 dark:bg-[#060D1A]/75 p-3 space-y-1.5">
              <h4 className="text-xs font-semibold text-cyan-800 dark:text-cyan-200">
                Questions to Ask Your Doctor
              </h4>
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-200">
                {report.questionsForDoctor.map((q, idx) => (
                  <li key={idx} dir="auto">{q}</li>
                ))}
              </ul>
            </div>
          )}

          {report.limitations.length > 0 && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
              <span className="font-medium text-slate-700 dark:text-slate-300">Limitations:</span>{' '}
              {report.limitations.join(' · ')}
            </div>
          )}

          <p className="border-t border-slate-200 dark:border-cyan-400/15 pt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
            {report.disclaimer}
          </p>
        </div>
      )}
    </div>
  );
};
