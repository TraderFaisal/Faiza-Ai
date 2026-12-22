import React, { useRef, useState } from 'react';
import { FileText, Loader2, Upload } from 'lucide-react';
import { doctorClient } from '../../services/doctor/doctorClient.ts';
import type {
  DoctorCharacterState,
  DoctorEmergencyAssessment,
  DoctorLanguage,
  DoctorReportAnalysis,
} from '../../types/doctor.ts';
import { MedicalEmergencyBanner } from './MedicalEmergencyBanner.tsx';

interface MedicalReportAnalyzerProps {
  language: DoctorLanguage;
  onCharacterStateChange: (state: DoctorCharacterState) => void;
  onEmergencyChange: (em: DoctorEmergencyAssessment | null) => void;
}

const FLAG_STYLES: Record<string, string> = {
  HIGH: 'text-rose-300 font-semibold',
  LOW: 'text-amber-300 font-semibold',
  ABNORMAL: 'text-rose-300 font-semibold',
  NORMAL: 'text-emerald-300',
  UNKNOWN: 'text-slate-400',
};

export const MedicalReportAnalyzer: React.FC<MedicalReportAnalyzerProps> = ({
  language,
  onCharacterStateChange,
  onEmergencyChange,
}) => {
  const [selectedFile, setSelectedFile] = useState<{
    fileName: string;
    mimeType: string;
    base64Data: string;
    sizeKb: number;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
      onCharacterStateChange('SUCCESS');
      setTimeout(() => onCharacterStateChange('IDLE'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze this health report.');
      onCharacterStateChange('ERROR');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 sm:p-5 backdrop-blur-md space-y-4">
        <div className="flex items-center gap-2.5">
          <FileText className="h-5 w-5 text-teal-300" />
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Health Report Analyzer</h2>
            <p className="text-xs text-slate-400">
              Upload a lab report (PDF, PNG, JPG, or WebP up to 8 MB). Raw files are never stored on the server.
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
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-cyan-400/35 bg-[#060D1A]/75 px-4 py-8 text-center hover:border-cyan-400/60 hover:bg-cyan-500/5 transition-colors"
        >
          <Upload className="h-7 w-7 text-cyan-300" />
          {selectedFile ? (
            <>
              <p className="text-sm font-medium text-slate-100">{selectedFile.fileName}</p>
              <p className="font-mono text-xs tabular-nums text-slate-400">
                {selectedFile.sizeKb} KB · Click to choose a different file
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-slate-200">Drop a lab report here or tap to browse</p>
              <p className="text-xs text-slate-400">PDF · PNG · JPG · WebP (max 8 MB)</p>
            </>
          )}
        </div>

        {error && (
          <p className="rounded-lg border border-rose-400/30 bg-rose-950/45 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={!selectedFile || loading}
          onClick={() => void handleAnalyze()}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-teal-400/45 bg-teal-500/20 px-4 text-sm font-semibold text-teal-50 hover:bg-teal-500/30 disabled:opacity-45 transition-colors"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
          {loading ? 'Reading report values…' : 'Analyze Report'}
        </button>
      </div>

      {report && (
        <div className="space-y-4 rounded-2xl border border-cyan-400/20 bg-[#0B162B]/90 p-4 sm:p-5">
          {report.emergency?.isEmergency && <MedicalEmergencyBanner emergency={report.emergency} />}

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-400/15 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">{report.documentType}</h3>
              <p className="text-xs text-slate-400">{report.fileName}</p>
            </div>
            <span className="text-[11px] text-teal-300">
              {report.savedToHistory ? 'Summary saved (consent on)' : 'Raw file not stored'}
            </span>
          </div>

          <p dir="auto" className="text-xs leading-relaxed text-slate-200">
            {report.summary}
          </p>

          {report.abnormalHighlights.length > 0 && (
            <div className="rounded-xl border border-amber-400/25 bg-amber-950/25 p-3 space-y-1.5">
              <h4 className="text-xs font-semibold text-amber-200">Values to Discuss With Your Doctor</h4>
              <ul className="list-disc pl-4 space-y-1 text-xs text-amber-100/90">
                {report.abnormalHighlights.map((item, idx) => (
                  <li key={idx} dir="auto">{item}</li>
                ))}
              </ul>
            </div>
          )}

          {report.metrics.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-cyan-400/15">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="bg-[#060D1A]/90 text-slate-400 border-b border-cyan-400/15">
                  <tr>
                    <th className="px-3 py-2.5 font-medium">Test</th>
                    <th className="px-3 py-2.5 font-medium">Value</th>
                    <th className="px-3 py-2.5 font-medium">Printed Range</th>
                    <th className="px-3 py-2.5 font-medium">Flag</th>
                    <th className="px-3 py-2.5 font-medium">Explanation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cyan-400/10">
                  {report.metrics.map((m, idx) => (
                    <tr key={idx} className="bg-[#0B162B]/60">
                      <td className="px-3 py-2.5 font-medium text-slate-100">{m.testName}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-cyan-200 whitespace-nowrap">
                        {m.value} {m.unit}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                        {m.referenceRange}
                      </td>
                      <td className={`px-3 py-2.5 whitespace-nowrap ${FLAG_STYLES[m.flag] || 'text-slate-400'}`}>
                        {m.flag}
                      </td>
                      <td dir="auto" className="px-3 py-2.5 text-slate-300">
                        {m.plainExplanation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {report.questionsForDoctor.length > 0 && (
            <div className="rounded-xl border border-cyan-400/15 bg-[#060D1A]/75 p-3 space-y-1.5">
              <h4 className="text-xs font-semibold text-cyan-200">Questions to Ask Your Doctor</h4>
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-200">
                {report.questionsForDoctor.map((q, idx) => (
                  <li key={idx} dir="auto">{q}</li>
                ))}
              </ul>
            </div>
          )}

          {report.limitations.length > 0 && (
            <div className="text-[11px] text-slate-400 space-y-0.5">
              <span className="font-medium text-slate-300">Limitations:</span>{' '}
              {report.limitations.join(' · ')}
            </div>
          )}

          <p className="border-t border-cyan-400/15 pt-2.5 text-[11px] text-slate-400">
            {report.disclaimer}
          </p>
        </div>
      )}
    </div>
  );
};
