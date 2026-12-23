import React, { useState } from 'react';
import {
  BookmarkCheck,
  ExternalLink,
  FlaskConical,
  MessageSquare,
  Printer,
  Search,
} from 'lucide-react';
import { doctorClient } from '../../services/doctor/doctorClient.ts';
import type {
  DoctorCharacterState,
  DoctorLanguage,
  DoctorMedicalResearchReport,
  DoctorReportSummaryRecord,
} from '../../types/doctor.ts';

interface MedicalResearchPanelProps {
  language: DoctorLanguage;
  onCharacterStateChange: (state: DoctorCharacterState) => void;
  onAttachToChat?: (label: string, summary: string) => void;
  onReportsUpdated?: (reports: DoctorReportSummaryRecord[]) => void;
}

const SUGGESTED_TOPICS = [
  'Paracetamol vs Ibuprofen',
  'Metformin mechanism and precautions',
  'Dengue fever warning signs',
  'Vitamin D deficiency lab tests',
];

export const MedicalResearchPanel: React.FC<MedicalResearchPanelProps> = ({
  language,
  onCharacterStateChange,
  onAttachToChat,
  onReportsUpdated,
}) => {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [report, setReport] = useState<DoctorMedicalResearchReport | null>(null);
  const [saving, setSaving] = useState(false);

  const runResearch = async (overrideQuery?: string) => {
    const target = (overrideQuery ?? query).trim();
    if (target.length < 2) {
      setError('Enter a medicine name, lab marker, or medical topic to research.');
      return;
    }
    setError(null);
    setNotice(null);
    setQuery(target);
    setLoading(true);
    onCharacterStateChange('ANALYZING');
    try {
      const result = await doctorClient.researchMedicalTopic({ query: target, language });
      setReport(result);
      onCharacterStateChange('SUCCESS');
      setTimeout(() => onCharacterStateChange('IDLE'), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete medical research.');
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
      const reports = await doctorClient.saveReportSummary({
        id: report.id,
        fileName: report.query,
        documentType: 'Medical Research',
        summary: report.overview.slice(0, 500),
        abnormalCount: 0,
        kind: 'research',
      });
      onReportsUpdated?.(reports);
      setNotice('Saved research summary privately to Saved Reports.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save research summary.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 sm:p-5 space-y-4 shadow-sm dark:shadow-none">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
            <FlaskConical className="h-5 w-5 text-sky-700 dark:text-sky-300" />
            Medical Research Mode
          </h2>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            Live web-grounded medicine and condition references prioritizing MedlinePlus, FDA, NHS, WHO, DrugBank, PubMed, and DGDA.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void runResearch();
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            dir="auto"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search medicine, active ingredient, or condition…"
            className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 outline-none focus:border-cyan-500 dark:border-cyan-400/25 dark:bg-[#060D1A] dark:text-slate-100 dark:placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl border border-cyan-600 bg-cyan-600 px-5 text-xs font-semibold text-white hover:bg-cyan-700 disabled:opacity-50 dark:border-cyan-400/45 dark:bg-cyan-500/25 dark:text-cyan-50"
          >
            <Search className="h-4 w-4" />
            {loading ? 'Searching…' : 'Research'}
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {SUGGESTED_TOPICS.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => void runResearch(topic)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:border-cyan-400 hover:bg-cyan-50 dark:border-cyan-400/15 dark:bg-[#060D1A]/75 dark:text-slate-300 dark:hover:border-cyan-400/40"
            >
              {topic}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900 dark:border-rose-400/30 dark:bg-rose-950/45 dark:text-rose-200">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-950/40 dark:text-emerald-200">
            {notice}
          </div>
        )}
      </div>

      {report && (
        <div className="rounded-2xl border border-slate-200 bg-white dark:border-cyan-400/20 dark:bg-[#0B162B]/90 p-4 sm:p-5 space-y-4 shadow-sm dark:shadow-none">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-cyan-400/15 pb-3">
            <div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{report.query}</h3>
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {new Date(report.researchDate).toLocaleString()} · {report.sources.length} verified citation(s)
              </p>
            </div>
            <div className="flex flex-wrap gap-2 print:hidden">
              {onAttachToChat && (
                <button
                  type="button"
                  onClick={() => onAttachToChat(`Research: ${report.query}`, report.overview)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 hover:border-cyan-400 dark:border-cyan-400/20 dark:bg-[#060D1A] dark:text-cyan-100"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Discuss in Chat
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 text-xs font-medium text-emerald-900 dark:border-emerald-400/30 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                <BookmarkCheck className="h-3.5 w-3.5" />
                Save
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 dark:border-cyan-400/20 dark:bg-[#060D1A] dark:text-cyan-100"
              >
                <Printer className="h-3.5 w-3.5" />
                Print
              </button>
            </div>
          </div>

          {report.banglaSummary && (
            <div
              dir="auto"
              className="rounded-xl border border-teal-200 bg-teal-50/75 dark:border-teal-400/25 dark:bg-teal-950/30 p-3.5 text-sm leading-relaxed text-teal-950 dark:text-teal-100"
            >
              <span className="font-semibold">সহজ বাংলা সারসংক্ষেপ: </span>
              {report.banglaSummary}
            </div>
          )}

          <div className="space-y-2 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-cyan-300">
              Overview
            </h4>
            <p className="whitespace-pre-wrap">{report.overview}</p>
          </div>

          {report.mechanismOfAction && (
            <div className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              <span className="font-semibold text-slate-900 dark:text-slate-100">How it works: </span>
              {report.mechanismOfAction}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {[
              { title: 'Active Ingredients', items: report.activeIngredients },
              { title: 'Common Uses', items: report.uses },
              { title: 'Side Effects', items: report.sideEffects },
              { title: 'Contraindications', items: report.contraindications },
              { title: 'Interactions', items: report.interactions },
              { title: 'Precautions', items: report.precautions },
              { title: 'Key Findings', items: report.keyFindings },
            ]
              .filter((section) => section.items.length > 0)
              .map((section) => (
                <div
                  key={section.title}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 dark:border-cyan-400/15 dark:bg-[#060D1A]/65 p-3 space-y-1.5"
                >
                  <h4 className="font-semibold text-slate-900 dark:text-cyan-200">{section.title}</h4>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-700 dark:text-slate-300">
                    {section.items.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>

          {report.sources.length > 0 ? (
            <div className="space-y-2 border-t border-slate-100 dark:border-cyan-400/15 pt-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-cyan-300">
                Verified Sources
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {report.sources.map((src) => (
                  <a
                    key={src.id}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 hover:border-cyan-400 dark:border-cyan-400/20 dark:bg-[#060D1A]/75 transition-colors space-y-1"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-cyan-800 dark:text-cyan-200 line-clamp-1">
                        {src.title}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{src.organization}</p>
                    {src.snippet && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2">{src.snippet}</p>
                    )}
                  </a>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-amber-800 dark:text-amber-300">
              No live web citation links were returned for this query — verify critical clinical details with a pharmacist or doctor.
            </p>
          )}

          <p className="text-[11px] text-slate-500 dark:text-slate-400">{report.disclaimer}</p>
        </div>
      )}
    </div>
  );
};
