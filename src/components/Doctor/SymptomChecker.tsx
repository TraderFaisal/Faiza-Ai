import React, { useState } from 'react';
import { Loader2, Stethoscope } from 'lucide-react';
import { doctorClient } from '../../services/doctor/doctorClient.ts';
import { detectMedicalEmergency } from '../../services/doctor/doctorSafety.ts';
import type {
  DoctorCharacterState,
  DoctorEmergencyAssessment,
  DoctorLanguage,
  DoctorSymptomAnalysis,
} from '../../types/doctor.ts';
import { MedicalEmergencyBanner } from './MedicalEmergencyBanner.tsx';

interface SymptomCheckerProps {
  language: DoctorLanguage;
  onCharacterStateChange: (state: DoctorCharacterState) => void;
  onEmergencyChange: (em: DoctorEmergencyAssessment | null) => void;
}

const BODY_LOCATIONS = [
  'Head / Face',
  'Eyes / Ears / Throat',
  'Chest / Heart',
  'Lungs / Breathing',
  'Stomach / Abdomen',
  'Back / Joints',
  'Skin / Hair',
  'Whole Body / General',
];

const COMMON_SYMPTOMS = [
  'Fever',
  'Headache',
  'Cough',
  'Sore throat',
  'Fatigue',
  'Dizziness',
  'Nausea',
  'Stomach pain',
  'Skin rash',
  'Body ache',
  'Chest pain',
  'Shortness of breath',
  'Loss of appetite',
  'Insomnia',
];

const DURATIONS = [
  'Started today',
  '1–2 days',
  '3–7 days',
  '1–2 weeks',
  'More than 2 weeks',
];

export const SymptomChecker: React.FC<SymptomCheckerProps> = ({
  language,
  onCharacterStateChange,
  onEmergencyChange,
}) => {
  const [selectedSymptoms, setSelectedSymptoms] = useState<string[]>([]);
  const [customSymptom, setCustomSymptom] = useState('');
  const [bodyLocation, setBodyLocation] = useState('Whole Body / General');
  const [duration, setDuration] = useState('1–2 days');
  const [severity, setSeverity] = useState(4);
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DoctorSymptomAnalysis | null>(null);

  const toggleSymptom = (symptom: string) => {
    setSelectedSymptoms((prev) =>
      prev.includes(symptom) ? prev.filter((s) => s !== symptom) : [...prev, symptom]
    );
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSymptoms.length === 0 && !customSymptom.trim()) {
      setError('Select at least one symptom or describe what you are feeling.');
      return;
    }

    const previewText = [...selectedSymptoms, customSymptom, additionalNotes].join(' ');
    const instant = detectMedicalEmergency(previewText);
    if (instant.isEmergency) {
      onEmergencyChange(instant);
    }

    setError(null);
    setLoading(true);
    onCharacterStateChange('ANALYZING');
    try {
      const analysis = await doctorClient.analyzeSymptoms({
        symptoms: selectedSymptoms,
        customSymptom,
        bodyLocation,
        duration,
        severity,
        additionalNotes,
        language,
      });
      setResult(analysis);
      if (analysis.emergency?.isEmergency) {
        onEmergencyChange(analysis.emergency);
      }
      onCharacterStateChange('SUCCESS');
      setTimeout(() => onCharacterStateChange('IDLE'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review symptoms right now.');
      onCharacterStateChange('ERROR');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => void handleAnalyze(e)}
        className="rounded-2xl border border-cyan-400/20 bg-[#0B162B]/85 p-4 sm:p-5 backdrop-blur-md space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <Stethoscope className="h-5 w-5 text-cyan-300" />
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Symptom Information Assistant</h2>
            <p className="text-xs text-slate-400">
              Educational possibilities and care guidance — not a confirmed diagnosis.
            </p>
          </div>
        </div>

        {/* Common symptom chips */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-slate-300">Select symptoms</label>
          <div className="flex flex-wrap gap-2">
            {COMMON_SYMPTOMS.map((symptom) => {
              const active = selectedSymptoms.includes(symptom);
              return (
                <button
                  key={symptom}
                  type="button"
                  onClick={() => toggleSymptom(symptom)}
                  className={`rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-500/25 text-cyan-50'
                      : 'border-cyan-400/15 bg-[#060D1A]/80 text-slate-300 hover:border-cyan-400/35'
                  }`}
                >
                  {symptom}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body location + Duration */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label htmlFor="symptom-location" className="text-xs font-medium text-slate-300">
              Body location
            </label>
            <select
              id="symptom-location"
              value={bodyLocation}
              onChange={(e) => setBodyLocation(e.target.value)}
              className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2.5 text-xs text-slate-100 outline-none focus:border-cyan-400/55"
            >
              {BODY_LOCATIONS.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="symptom-duration" className="text-xs font-medium text-slate-300">
              Duration
            </label>
            <select
              id="symptom-duration"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2.5 text-xs text-slate-100 outline-none focus:border-cyan-400/55"
            >
              {DURATIONS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Severity scale */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="symptom-severity" className="font-medium text-slate-300">
              Severity level
            </label>
            <span className="font-mono tabular-nums text-cyan-300">{severity} / 10</span>
          </div>
          <input
            id="symptom-severity"
            type="range"
            min={1}
            max={10}
            value={severity}
            onChange={(e) => setSeverity(Number(e.target.value))}
            className="w-full accent-cyan-400"
          />
          <div className="flex justify-between text-[10px] text-slate-500">
            <span>Mild</span>
            <span>Moderate</span>
            <span>Severe</span>
          </div>
        </div>

        {/* Custom description */}
        <div className="space-y-1.5">
          <label htmlFor="symptom-custom" className="text-xs font-medium text-slate-300">
            Additional symptom details (English / বাংলা / Banglish)
          </label>
          <textarea
            id="symptom-custom"
            dir="auto"
            rows={2}
            value={customSymptom}
            onChange={(e) => setCustomSymptom(e.target.value)}
            placeholder="Describe any other symptoms or triggers…"
            className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="symptom-notes" className="text-xs font-medium text-slate-300">
            Helpful context (optional)
          </label>
          <input
            id="symptom-notes"
            dir="auto"
            type="text"
            value={additionalNotes}
            onChange={(e) => setAdditionalNotes(e.target.value)}
            placeholder="e.g., started after travel, worse at night"
            className="w-full rounded-xl border border-cyan-400/20 bg-[#060D1A] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 outline-none focus:border-cyan-400/55"
          />
        </div>

        {error && (
          <p className="rounded-lg border border-rose-400/30 bg-rose-950/45 px-3 py-2 text-xs text-rose-200">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-500/25 px-4 text-sm font-semibold text-cyan-50 hover:bg-cyan-500/35 disabled:opacity-50 transition-colors"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Stethoscope className="h-4 w-4" />}
          {loading ? 'Reviewing symptoms…' : 'Review Symptoms'}
        </button>
      </form>

      {/* Results */}
      {result && (
        <div className="space-y-3 rounded-2xl border border-cyan-400/20 bg-[#0B162B]/90 p-4 sm:p-5">
          {result.emergency?.isEmergency && (
            <MedicalEmergencyBanner emergency={result.emergency} />
          )}

          <div dir="auto" className="space-y-1">
            <h3 className="text-sm font-semibold text-cyan-200">Summary</h3>
            <p className="text-xs leading-relaxed text-slate-200">{result.summary}</p>
          </div>

          {result.possibleExplanations.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Possible Explanations (Not a Diagnosis)
              </h4>
              <div className="grid grid-cols-1 gap-2">
                {result.possibleExplanations.map((item, i) => (
                  <div
                    key={i}
                    dir="auto"
                    className="rounded-xl border border-cyan-400/15 bg-[#060D1A]/75 p-3 space-y-1"
                  >
                    <p className="text-xs font-semibold text-slate-100">{item.condition}</p>
                    <p className="text-xs text-slate-300">{item.whyItFits}</p>
                    {item.generalNote && <p className="text-[11px] text-teal-300/90">{item.generalNote}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {result.recommendedNextSteps.length > 0 && (
              <div className="rounded-xl border border-teal-400/20 bg-[#060D1A]/70 p-3 space-y-1.5">
                <h4 className="text-xs font-semibold text-teal-300">Recommended Next Steps</h4>
                <ul className="space-y-1 text-xs text-slate-200 list-disc pl-4">
                  {result.recommendedNextSteps.map((step, i) => (
                    <li key={i} dir="auto">{step}</li>
                  ))}
                </ul>
              </div>
            )}

            {result.whenToSeekUrgentCare.length > 0 && (
              <div className="rounded-xl border border-rose-400/25 bg-rose-950/25 p-3 space-y-1.5">
                <h4 className="text-xs font-semibold text-rose-300">When to Seek Urgent Care</h4>
                <ul className="space-y-1 text-xs text-rose-100/90 list-disc pl-4">
                  {result.whenToSeekUrgentCare.map((warn, i) => (
                    <li key={i} dir="auto">{warn}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {result.relatedSymptomsToCheck.length > 0 && (
            <div className="space-y-1">
              <h4 className="text-xs font-semibold text-slate-300">Related Symptoms to Note</h4>
              <p dir="auto" className="text-xs text-slate-300">
                {result.relatedSymptomsToCheck.join(' · ')}
              </p>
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
