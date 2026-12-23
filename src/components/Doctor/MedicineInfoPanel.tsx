import React, { useState } from 'react';
import { ExternalLink, Loader2, Pill, Search } from 'lucide-react';
import { doctorClient } from '../../services/doctor/doctorClient.ts';
import type {
  DoctorCharacterState,
  DoctorLanguage,
  DoctorMedicineInfoExtended,
} from '../../types/doctor.ts';

interface MedicineInfoPanelProps {
  language: DoctorLanguage;
  onCharacterStateChange: (state: DoctorCharacterState) => void;
}

export const MedicineInfoPanel: React.FC<MedicineInfoPanelProps> = ({
  language,
  onCharacterStateChange,
}) => {
  const [query, setQuery] = useState('');
  const [labelText, setLabelText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<DoctorMedicineInfoExtended | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() && !labelText.trim()) {
      setError('Enter a medicine name or paste prescription label text.');
      return;
    }
    setError(null);
    setLoading(true);
    onCharacterStateChange('THINKING');
    try {
      const data = await doctorClient.lookupMedicine({
        query: query.trim(),
        labelText: labelText.trim() || undefined,
        language,
      });
      setInfo(data);
      onCharacterStateChange('SUCCESS');
      setTimeout(() => onCharacterStateChange('IDLE'), 1400);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to retrieve medicine information.');
      onCharacterStateChange('ERROR');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => void handleLookup(e)}
        className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 sm:p-5 backdrop-blur-md space-y-4 shadow-sm dark:shadow-none"
      >
        <div className="flex items-center gap-2.5">
          <Pill className="h-5 w-5 text-sky-700 dark:text-sky-300" />
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100">
              Medicine Search & Reference
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Search brand, generic, or active ingredient with verified web citations and simple বাংলা explanations.
            </p>
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="med-query" className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Medicine, generic, or active ingredient
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="med-query"
              dir="auto"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., Napa, Paracetamol, Omeprazole, Metformin"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 dark:border-cyan-400/20 dark:bg-[#060D1A] pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-cyan-500 dark:focus:border-cyan-400/55"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="med-label" className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Prescription label instructions to explain (optional)
          </label>
          <textarea
            id="med-label"
            dir="auto"
            rows={2}
            value={labelText}
            onChange={(e) => setLabelText(e.target.value)}
            placeholder="Paste text written on a medicine strip or label to understand abbreviations…"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 dark:border-cyan-400/20 dark:bg-[#060D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-cyan-500 dark:focus:border-cyan-400/55"
          />
        </div>

        {error && (
          <p className="rounded-lg border border-rose-300 bg-rose-50 dark:border-rose-400/30 dark:bg-rose-950/45 px-3 py-2 text-xs text-rose-900 dark:text-rose-200">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-sky-600 bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50 dark:border-sky-400/45 dark:bg-sky-500/20 dark:text-sky-50 dark:hover:bg-sky-500/30 transition-colors"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {loading ? 'Searching verified sources…' : 'Search Medicine Info'}
        </button>
      </form>

      {info && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 sm:p-5 shadow-sm dark:shadow-none">
          <div className="border-b border-slate-200 dark:border-cyan-400/15 pb-3 space-y-0.5">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {info.medicineName}
            </h3>
            <p className="text-xs text-cyan-800 dark:text-cyan-300">
              Generic: {info.genericName}
              {info.activeIngredient ? ` · Active: ${info.activeIngredient}` : ''}
              {info.drugClass ? ` · ${info.drugClass}` : ''}
              {info.dosageForm ? ` · ${info.dosageForm}` : ''}
            </p>
          </div>

          {info.banglaExplanation && (
            <div
              dir="auto"
              className="rounded-xl border border-teal-200 bg-teal-50/75 dark:border-teal-400/25 dark:bg-teal-950/30 px-3.5 py-2.5 text-xs leading-relaxed text-teal-950 dark:text-teal-100"
            >
              <span className="font-semibold">সহজ বাংলায়: </span>
              {info.banglaExplanation}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {info.commonUses.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/75 dark:border-cyan-400/15 dark:bg-[#060D1A]/75 p-3 space-y-1.5">
                <h4 className="text-xs font-semibold text-cyan-800 dark:text-cyan-200">Common Uses</h4>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-200">
                  {info.commonUses.map((u, i) => (
                    <li key={i} dir="auto">{u}</li>
                  ))}
                </ul>
              </div>
            )}

            {info.commonSideEffects.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/75 dark:border-cyan-400/15 dark:bg-[#060D1A]/75 p-3 space-y-1.5">
                <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Possible Side Effects
                </h4>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  {info.commonSideEffects.map((s, i) => (
                    <li key={i} dir="auto">{s}</li>
                  ))}
                </ul>
              </div>
            )}

            {info.seriousWarnings.length > 0 && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/80 dark:border-rose-400/25 dark:bg-rose-950/25 p-3 space-y-1.5">
                <h4 className="text-xs font-semibold text-rose-800 dark:text-rose-300">
                  Warnings & Precautions
                </h4>
                <ul className="list-disc pl-4 space-y-1 text-xs text-rose-900 dark:text-rose-100/90">
                  {info.seriousWarnings.map((w, i) => (
                    <li key={i} dir="auto">{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {info.interactions.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 dark:border-amber-400/25 dark:bg-amber-950/20 p-3 space-y-1.5">
                <h4 className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                  Possible Interactions
                </h4>
                <ul className="list-disc pl-4 space-y-1 text-xs text-amber-950 dark:text-amber-100/90">
                  {info.interactions.map((x, i) => (
                    <li key={i} dir="auto">{x}</li>
                  ))}
                </ul>
              </div>
            )}

            {info.foodInteractions && info.foodInteractions.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/75 dark:border-cyan-400/15 dark:bg-[#060D1A]/75 p-3 space-y-1.5">
                <h4 className="text-xs font-semibold text-slate-800 dark:text-cyan-200">
                  Food & Drink Precautions
                </h4>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                  {info.foodInteractions.map((f, i) => (
                    <li key={i} dir="auto">{f}</li>
                  ))}
                </ul>
              </div>
            )}

            {info.pregnancyBreastfeeding && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/75 dark:border-cyan-400/15 dark:bg-[#060D1A]/75 p-3 space-y-1.5">
                <h4 className="text-xs font-semibold text-slate-800 dark:text-cyan-200">
                  Pregnancy & Breastfeeding
                </h4>
                <p dir="auto" className="text-xs text-slate-700 dark:text-slate-300">
                  {info.pregnancyBreastfeeding}
                </p>
              </div>
            )}
          </div>

          {info.labelGuidance.length > 0 && (
            <div className="rounded-xl border border-teal-200 bg-teal-50/60 dark:border-teal-400/20 dark:bg-[#060D1A]/75 p-3 space-y-1.5">
              <h4 className="text-xs font-semibold text-teal-800 dark:text-teal-300">Label Explanation</h4>
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-800 dark:text-slate-200">
                {info.labelGuidance.map((g, i) => (
                  <li key={i} dir="auto">{g}</li>
                ))}
              </ul>
            </div>
          )}

          {info.sources && info.sources.length > 0 && (
            <div className="border-t border-slate-200 dark:border-cyan-400/15 pt-3 space-y-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-cyan-300">
                Verified References
              </h4>
              <div className="flex flex-wrap gap-2">
                {info.sources.map((src) => (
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

          <p className="text-[11px] text-slate-500 dark:text-slate-400">Source note: {info.sourceNote}</p>
          <p className="border-t border-slate-200 dark:border-cyan-400/15 pt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
            {info.disclaimer}
          </p>
        </div>
      )}
    </div>
  );
};
