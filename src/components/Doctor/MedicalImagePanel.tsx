import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Loader2, Upload } from 'lucide-react';
import { doctorClient } from '../../services/doctor/doctorClient.ts';
import type {
  DoctorCharacterState,
  DoctorEmergencyAssessment,
  DoctorImageAnalysis,
  DoctorLanguage,
} from '../../types/doctor.ts';
import { MedicalEmergencyBanner } from './MedicalEmergencyBanner.tsx';

interface MedicalImagePanelProps {
  language: DoctorLanguage;
  onCharacterStateChange: (state: DoctorCharacterState) => void;
  onEmergencyChange: (em: DoctorEmergencyAssessment | null) => void;
}

export const MedicalImagePanel: React.FC<MedicalImagePanelProps> = ({
  language,
  onCharacterStateChange,
  onEmergencyChange,
}) => {
  const [file, setFile] = useState<{
    fileName: string;
    mimeType: string;
    base64Data: string;
    previewUrl: string;
  } | null>(null);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DoctorImageAnalysis | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleFile = (picked: File | null) => {
    if (!picked) return;
    const allowed = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowed.includes(picked.type)) {
      setError('Upload a PNG, JPG, or WebP image file.');
      return;
    }
    if (picked.size > 8 * 1024 * 1024) {
      setError('Image must be 8 MB or smaller.');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      setFile({
        fileName: picked.name,
        mimeType: picked.type,
        base64Data,
        previewUrl: dataUrl,
      });
    };
    reader.readAsDataURL(picked);
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setError(null);
    setLoading(true);
    onCharacterStateChange('ANALYZING');
    try {
      const data = await doctorClient.analyzeImage({
        fileName: file.fileName,
        mimeType: file.mimeType,
        base64Data: file.base64Data,
        question: question.trim() || undefined,
        language,
      });
      setResult(data);
      if (data.emergency?.isEmergency) {
        onEmergencyChange(data.emergency);
      }
      onCharacterStateChange('SUCCESS');
      setTimeout(() => onCharacterStateChange('IDLE'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review this image.');
      onCharacterStateChange('ERROR');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 sm:p-5 backdrop-blur-md space-y-4">
        <div className="flex items-center gap-2.5">
          <ImageIcon className="h-5 w-5 text-cyan-300" />
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Medical Image Information</h2>
            <p className="text-xs text-slate-400">
              Cautious educational observations for documents, skin photos, or health-related images. Never a definitive diagnosis.
            </p>
          </div>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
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
          className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-cyan-400/35 bg-[#060D1A]/75 p-6 text-center hover:border-cyan-400/60 transition-colors"
        >
          {file ? (
            <>
              <img
                src={file.previewUrl}
                alt="Selected upload preview"
                className="max-h-44 w-auto rounded-lg object-contain border border-cyan-400/20"
              />
              <p className="text-xs text-slate-300">{file.fileName} · Tap to replace</p>
            </>
          ) : (
            <>
              <Upload className="h-7 w-7 text-cyan-300" />
              <p className="text-sm font-medium text-slate-200">Select a health image to observe</p>
              <p className="text-xs text-slate-400">PNG · JPG · WebP (max 8 MB, not saved on server)</p>
            </>
          )}
        </div>

        <input
          dir="auto"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Optional question about this image…"
          className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
        />

        {error && (
          <p className="rounded-lg border border-rose-400/30 bg-rose-950/45 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={!file || loading}
          onClick={() => void handleAnalyze()}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/25 px-4 text-sm font-semibold text-cyan-50 hover:bg-cyan-500/35 disabled:opacity-45 transition-colors"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
          {loading ? 'Observing image…' : 'Get Educational Observations'}
        </button>
      </div>

      {result && (
        <div className="space-y-3 rounded-2xl border border-cyan-400/20 bg-[#0B162B]/90 p-4 sm:p-5">
          {result.emergency?.isEmergency && <MedicalEmergencyBanner emergency={result.emergency} />}

          <div>
            <h3 className="text-sm font-semibold text-cyan-200">{result.category}</h3>
            <p dir="auto" className="mt-1 text-xs leading-relaxed text-slate-200">
              {result.summary}
            </p>
          </div>

          {result.observations.length > 0 && (
            <div className="rounded-xl border border-cyan-400/15 bg-[#060D1A]/75 p-3 space-y-1.5">
              <h4 className="text-xs font-semibold text-slate-200">Visible Observations</h4>
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-300">
                {result.observations.map((o, i) => (
                  <li key={i} dir="auto">{o}</li>
                ))}
              </ul>
            </div>
          )}

          {result.whatToWatchFor.length > 0 && (
            <div className="rounded-xl border border-amber-400/25 bg-amber-950/20 p-3 space-y-1.5">
              <h4 className="text-xs font-semibold text-amber-200">What to Watch For</h4>
              <ul className="list-disc pl-4 space-y-1 text-xs text-amber-100/90">
                {result.whatToWatchFor.map((w, i) => (
                  <li key={i} dir="auto">{w}</li>
                ))}
              </ul>
            </div>
          )}

          {result.questionsForDoctor.length > 0 && (
            <div className="rounded-xl border border-teal-400/20 bg-[#060D1A]/75 p-3 space-y-1.5">
              <h4 className="text-xs font-semibold text-teal-300">Questions for a Doctor</h4>
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-200">
                {result.questionsForDoctor.map((q, i) => (
                  <li key={i} dir="auto">{q}</li>
                ))}
              </ul>
            </div>
          )}

          <p className="border-t border-cyan-400/15 pt-2.5 text-[11px] text-slate-400">
            {result.disclaimer}
          </p>
        </div>
      )}
    </div>
  );
};
