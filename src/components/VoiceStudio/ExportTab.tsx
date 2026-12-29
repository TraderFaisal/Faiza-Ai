import React, { useState } from 'react';
import { Download, Film, FileText, Loader2, ShieldCheck, Subtitles } from 'lucide-react';
import type {
  VoiceStudioCaptionStyle,
  VoiceStudioExportFormat,
  VoiceStudioExportRecord,
  VoiceStudioTranscriptMode,
  VoiceStudioTranslation,
} from '../../types/voiceStudio.ts';
import { formatBytes } from '../../services/voiceStudioClient.ts';

interface ExportTabProps {
  hasTranscript: boolean;
  hasCorrectedTranscript: boolean;
  hasMedia: boolean;
  hasVideo: boolean;
  captionStyle: VoiceStudioCaptionStyle;
  translations: VoiceStudioTranslation[];
  exportsHistory: VoiceStudioExportRecord[];
  retentionHours: number;
  exportingFormat: VoiceStudioExportFormat | null;
  bengaliFontAvailable: boolean;
  onExport: (params: {
    format: VoiceStudioExportFormat;
    language?: string | null;
    includeSpeakers?: boolean;
    useOriginal?: boolean;
    useCorrected?: boolean;
  }) => Promise<void>;
  onDownloadHistoryItem: (item: VoiceStudioExportRecord) => Promise<void>;
  onUpdateRetention: (hours: number) => Promise<void>;
}

const EXPORT_ITEMS: Array<{
  format: VoiceStudioExportFormat;
  title: string;
  ext: string;
  desc: string;
}> = [
  { format: 'txt', title: 'Plain Text', ext: 'TXT', desc: 'Clean UTF-8 transcript ready for scripts.' },
  { format: 'txt_timestamps', title: 'Text + Timestamps', ext: 'TXT', desc: 'Includes [mm:ss - mm:ss] markers.' },
  { format: 'txt_speakers', title: 'Speaker Script', ext: 'TXT', desc: 'Speaker labels + timestamps per turn.' },
  { format: 'srt', title: 'SubRip Subtitles', ext: 'SRT', desc: 'YouTube, Premiere & CapCut standard.' },
  { format: 'vtt', title: 'WebVTT Captions', ext: 'VTT', desc: 'HTML5 web captions with speaker tags.' },
  { format: 'csv', title: 'Spreadsheet CSV', ext: 'CSV', desc: 'Formula-safe UTF-8 CSV with confidence.' },
  { format: 'docx', title: 'Word Document', ext: 'DOCX', desc: 'Formatted DOCX with Bengali font support.' },
  { format: 'pdf', title: 'PDF Transcript', ext: 'PDF', desc: 'A4 PDF with embedded Noto Bengali font.' },
  { format: 'json', title: 'Structured JSON', ext: 'JSON', desc: 'Full segments, words, highlights & AI kit.' },
  { format: 'chapters_txt', title: 'Chapters File', ext: 'TXT', desc: 'YouTube-ready chapter timestamp list.' },
  { format: 'summary_txt', title: 'Podcast Summary', ext: 'TXT', desc: 'Full grounded notes, Q&A, SEO & quotes.' },
];

export const ExportTab: React.FC<ExportTabProps> = ({
  hasTranscript,
  hasCorrectedTranscript,
  hasMedia,
  hasVideo,
  captionStyle,
  translations,
  exportsHistory,
  retentionHours,
  exportingFormat,
  bengaliFontAvailable,
  onExport,
  onDownloadHistoryItem,
  onUpdateRetention,
}) => {
  const [selectedLanguage, setSelectedLanguage] = useState<string>('');
  const [includeSpeakers, setIncludeSpeakers] = useState(true);
  const [sourceMode, setSourceMode] = useState<VoiceStudioTranscriptMode>('edited');

  const useOriginal = sourceMode === 'original';
  const useCorrected = sourceMode === 'corrected';

  return (
    <div className="space-y-5">
      {/* Options Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[#121715] p-3.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-zinc-200 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSpeakers}
              onChange={(e) => setIncludeSpeakers(e.target.checked)}
              className="accent-emerald-500 w-4 h-4"
            />
            Speaker names
          </label>

          <select
            value={sourceMode}
            onChange={(e) => setSourceMode(e.target.value as VoiceStudioTranscriptMode)}
            className="rounded-lg border border-zinc-800 bg-[#0D1210] px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500/60"
            aria-label="Transcript version to export"
          >
            <option value="edited" className="bg-zinc-900">Source: Edited Transcript</option>
            <option value="original" className="bg-zinc-900">Source: Original Verbatim</option>
            <option value="corrected" disabled={!hasCorrectedTranscript} className="bg-zinc-900">
              Source: AI-Corrected {!hasCorrectedTranscript ? '(run in Editor)' : ''}
            </option>
          </select>

          {translations.length > 0 && (
            <select
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="rounded-lg border border-zinc-800 bg-[#0D1210] px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-emerald-500/60"
              aria-label="Export language"
            >
              <option value="" className="bg-zinc-900">Default Language</option>
              {translations.map((t) => (
                <option key={t.id} value={t.targetLanguage} className="bg-zinc-900">
                  Translation: {t.targetLanguage.toUpperCase()}
                </option>
              ))}
            </select>
          )}
        </div>

        <label className="inline-flex flex-wrap items-center gap-2 text-zinc-400">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Auto-delete media after</span>
          <select
            value={retentionHours}
            onChange={(e) => void onUpdateRetention(Number(e.target.value))}
            className="rounded border border-zinc-800 bg-[#0D1210] px-2 py-1 text-xs text-zinc-100"
            aria-label="Media retention period"
          >
            <option value={1} className="bg-zinc-900">1 hour</option>
            <option value={12} className="bg-zinc-900">12 hours</option>
            <option value={24} className="bg-zinc-900">24 hours</option>
            <option value={48} className="bg-zinc-900">48 hours</option>
            <option value={168} className="bg-zinc-900">7 days</option>
          </select>
        </label>
      </div>

      {!bengaliFontAvailable && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
          Note: Server Bengali TTF font was not detected; TXT/SRT/VTT/CSV/JSON/DOCX preserve full UTF-8 Bengali text, while PDF uses fallback font glyphs.
        </div>
      )}

      {/* Format Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {EXPORT_ITEMS.map((item) => {
          const busy = exportingFormat === item.format;
          return (
            <button
              key={item.format}
              type="button"
              disabled={!hasTranscript || exportingFormat !== null}
              onClick={() =>
                void onExport({
                  format: item.format,
                  language: selectedLanguage || null,
                  includeSpeakers,
                  useOriginal,
                  useCorrected,
                })
              }
              className="group text-left rounded-xl border border-zinc-800 bg-[#121715] p-3.5 hover:border-emerald-500/60 transition-colors disabled:opacity-45 disabled:hover:border-zinc-800 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                    <FileText className="w-3.5 h-3.5 text-emerald-400" />
                    {item.title}
                  </span>
                  <span className="font-mono text-[11px] text-emerald-400">{item.ext}</span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-400 group-hover:text-emerald-300">
                {busy ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Download className="w-3.5 h-3.5" />
                    Download {item.ext}
                  </>
                )}
              </span>
            </button>
          );
        })}

        {translations.length > 0 && (
          <button
            type="button"
            disabled={!hasTranscript || exportingFormat !== null}
            onClick={() =>
              void onExport({
                format: 'txt_translated',
                language: selectedLanguage || translations[0].targetLanguage,
                includeSpeakers,
              })
            }
            className="text-left rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-3.5 hover:border-emerald-400 transition-colors disabled:opacity-45 flex flex-col justify-between gap-3"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-100">Translated TXT</span>
                <span className="font-mono text-[11px] text-emerald-400">TXT</span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-1.5">
                UTF-8 export of {(selectedLanguage || translations[0].targetLanguage).toUpperCase()} translation.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
              {exportingFormat === 'txt_translated' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  Download Translation
                </>
              )}
            </span>
          </button>
        )}

        <button
          type="button"
          disabled={!hasTranscript || !hasMedia || exportingFormat !== null}
          onClick={() =>
            void onExport({
              format: 'mp4_soft',
              language: selectedLanguage || null,
              includeSpeakers,
              useOriginal,
              useCorrected,
            })
          }
          className="text-left rounded-xl border border-zinc-800 bg-[#121715] p-3.5 hover:border-emerald-500/60 transition-colors disabled:opacity-45 flex flex-col justify-between gap-3"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                <Subtitles className="w-3.5 h-3.5 text-emerald-400" />
                Soft-Sub MP4
              </span>
              <span className="font-mono text-[11px] text-emerald-400">MP4</span>
            </div>
            <p className="text-[11px] text-zinc-400 mt-1.5">
              Fast lossless embed with toggleable subtitle track (mov_text).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
            {exportingFormat === 'mp4_soft' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Embedding...
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                Export Soft MP4
              </>
            )}
          </span>
        </button>

        <button
          type="button"
          disabled={!hasTranscript || !hasMedia || exportingFormat !== null}
          onClick={() =>
            void onExport({
              format: 'mp4_burned',
              language: selectedLanguage || null,
            })
          }
          className="text-left rounded-xl border border-zinc-800 bg-[#121715] p-3.5 hover:border-emerald-500/60 transition-colors disabled:opacity-45 flex flex-col justify-between gap-3"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-100">
                <Film className="w-3.5 h-3.5 text-emerald-400" />
                {hasVideo ? 'Burned Video' : 'Captioned MP4'}
              </span>
              <span className="font-mono text-[11px] text-emerald-400">MP4</span>
            </div>
            <p className="text-[11px] text-zinc-400 mt-1.5">
              Hard-burned styled captions ({captionStyle.aspectRatio.toUpperCase()} · {captionStyle.videoResolution} · {captionStyle.videoQuality}).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-400">
            {exportingFormat === 'mp4_burned' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Rendering MP4...
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                Export Burned MP4
              </>
            )}
          </span>
        </button>
      </div>

      {/* Recent Exports */}
      {exportsHistory.length > 0 && (
        <div className="rounded-xl border border-zinc-800 bg-[#121715] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-zinc-800 text-xs font-semibold text-zinc-300">
            Previous Exports ({exportsHistory.length})
          </div>
          <div className="divide-y divide-zinc-800/80">
            {exportsHistory.map((item) => (
              <div
                key={item.id}
                className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="text-zinc-100 truncate font-medium">{item.filename}</p>
                  <p className="text-[11px] text-zinc-500 font-mono tabular-nums">
                    {item.format.toUpperCase()} · {formatBytes(item.sizeBytes)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onDownloadHistoryItem(item)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-zinc-700 text-zinc-200 hover:border-emerald-500/60 hover:text-emerald-300 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
