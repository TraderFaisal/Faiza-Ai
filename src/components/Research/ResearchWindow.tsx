import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronDown,
  Copy,
  FileDown,
  History,
  Maximize2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Send,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {
  getResearchThemePalette,
  type ResearchAnimationIntensity,
  type ResearchFollowUpMessage,
  type ResearchReport,
  type ResearchSource,
  type ResearchThemeId,
  type ResearchWindowTab,
} from '../../types/research.ts';
import {
  exportResearchReportToPdf,
  formatResearchReportAsText,
  tokenizeHighlightedText,
} from '../../utils/researchExport.ts';
import { ResearchImageGallery } from './ResearchImageGallery.tsx';
import { ResearchFactCard } from './ResearchFactCard.tsx';
import { ResearchSourceCard } from './ResearchSourceCard.tsx';
import { SharinganCore } from './SharinganCore.tsx';
import { SharinganFoldingButton } from './SharinganFoldingButton.tsx';

interface ResearchWindowProps {
  report: ResearchReport;
  theme: ResearchThemeId;
  panelOpacity: number;
  minimized: boolean;
  isSaved: boolean;
  isSpeaking: boolean;
  animationIntensity?: ResearchAnimationIntensity;
  reducedMotion?: boolean;
  audioLevel?: number;
  liveTranscript?: string;
  followUps: ResearchFollowUpMessage[];
  followUpLoading: boolean;
  followUpError: string | null;
  onToggleMinimize: () => void;
  onClose: () => void;
  onSaveReport: (report: ResearchReport) => void;
  onSelectRelatedTopic: (topic: string) => void;
  onAskFollowUp: (question: string) => void;
  onSpeakReport: (text: string) => void;
  onStopSpeaking: () => void;
  onNewResearch?: () => void;
  onRefreshResearch?: () => void;
  onOpenHistory?: () => void;
}

const HighlightedText: React.FC<{ text: string; topic: string; accent: string }> = ({
  text,
  topic,
  accent,
}) => {
  const tokens = useMemo(() => tokenizeHighlightedText(text, topic), [text, topic]);
  return (
    <>
      {tokens.map((tok, i) =>
        tok.highlight ? (
          <strong
            key={i}
            className="font-semibold"
            style={{ color: accent }}
          >
            {tok.text}
          </strong>
        ) : (
          <React.Fragment key={i}>{tok.text}</React.Fragment>
        )
      )}
    </>
  );
};

export const ResearchWindow: React.FC<ResearchWindowProps> = ({
  report,
  theme,
  panelOpacity,
  minimized,
  isSaved,
  isSpeaking,
  animationIntensity = 'balanced',
  reducedMotion = false,
  audioLevel = 0,
  liveTranscript = '',
  followUps,
  followUpLoading,
  followUpError,
  onToggleMinimize,
  onClose,
  onSaveReport,
  onSelectRelatedTopic,
  onAskFollowUp,
  onSpeakReport,
  onStopSpeaking,
  onNewResearch,
  onRefreshResearch,
  onOpenHistory,
}) => {
  const palette = getResearchThemePalette(theme);
  const [activeTab, setActiveTab] = useState<ResearchWindowTab>('overview');
  const [followUpInput, setFollowUpInput] = useState('');
  const [highlightedSourceId, setHighlightedSourceId] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState('');
  const [copied, setCopied] = useState(false);
  const [allExpanded, setAllExpanded] = useState<boolean | null>(null);
  const [expandVersion, setExpandVersion] = useState(0);
  const [openSections, setOpenSections] = useState({
    overview: true,
    highlights: true,
    important: true,
    embeddedImages: true,
  });

  const tabs = useMemo(() => {
    const items: Array<{ id: ResearchWindowTab; label: string; count?: number }> = [
      { id: 'overview', label: 'Overview' },
    ];
    if (report.specifications.length > 0) {
      items.push({
        id: 'specifications',
        label: 'Specifications',
        count: report.specifications.length,
      });
    }
    if (report.history.length > 0 || report.importantDates.length > 0) {
      items.push({
        id: 'history',
        label: 'History',
        count: report.history.length + report.importantDates.length,
      });
    }
    items.push({ id: 'findings', label: 'Key Findings', count: report.keyFindings.length });
    items.push({ id: 'facts', label: 'Important Facts', count: report.importantFacts.length });
    items.push({ id: 'sources', label: 'Sources', count: report.sources.length });
    return items;
  }, [report]);

  const safeTab = tabs.some((t) => t.id === activeTab) ? activeTab : 'overview';

  // Count how many extracted items cite each source URL
  const sourceCitationCounts = useMemo(() => {
    const counts = new Map<string, number>();
    const bump = (ids?: string[]) => {
      if (!Array.isArray(ids)) return;
      for (const id of ids) {
        counts.set(id, (counts.get(id) || 0) + 1);
      }
    };
    report.keyFindings.forEach((f) => bump(f.sourceIds));
    report.importantFacts.forEach((f) => bump(f.sourceIds));
    report.specifications.forEach((s) => bump(s.sourceIds));
    report.history.forEach((h) => bump(h.sourceIds));
    report.importantDates.forEach((d) => bump(d.sourceIds));
    report.statistics.forEach((st) => bump(st.sourceIds));
    return counts;
  }, [report]);

  const filteredSources = useMemo(() => {
    const q = sourceFilter.trim().toLowerCase();
    if (!q) return report.sources;
    return report.sources.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.domain.toLowerCase().includes(q) ||
        s.snippet.toLowerCase().includes(q)
    );
  }, [report.sources, sourceFilter]);

  const handleJumpToSource = (source: ResearchSource) => {
    setHighlightedSourceId(source.id);
    setActiveTab('sources');
  };

  const handleSubmitFollowUp = (e: React.FormEvent) => {
    e.preventDefault();
    const q = followUpInput.trim();
    if (!q || followUpLoading) return;
    setFollowUpInput('');
    onAskFollowUp(q);
  };

  const handleCopyFindings = async () => {
    try {
      const text = formatResearchReportAsText(report);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked silently
    }
  };

  const handleExportPdf = () => {
    exportResearchReportToPdf(report);
  };

  const handleToggleExpandAll = () => {
    const next = allExpanded === true ? false : true;
    setAllExpanded(next);
    setExpandVersion((v) => v + 1);
    setOpenSections({
      overview: next,
      highlights: next,
      important: next,
      embeddedImages: next,
    });
  };

  const buildVoiceText = () => {
    const parts = [
      `${report.topic}. ${report.summary}`,
      ...report.highlights.slice(0, 3),
    ];
    return parts.filter(Boolean).join(' ');
  };

  const opacityAlpha = Math.min(0.98, Math.max(0.45, panelOpacity / 100));

  const overviewCards = useMemo(() => {
    const cards = report.statistics.map((stat, idx) => ({
      id: stat.id,
      label: stat.label,
      value: stat.value,
      detail: stat.context,
      highlight: idx === 1,
      sourceIds: stat.sourceIds,
    }));
    if (cards.length < 6) {
      for (const spec of report.specifications) {
        if (cards.length >= 6) break;
        cards.push({
          id: `ov_${spec.id}`,
          label: spec.name,
          value: spec.value,
          detail: '',
          highlight: cards.length === 1,
          sourceIds: spec.sourceIds,
        });
      }
    }
    if (cards.length < 6) {
      for (const f of report.keyFindings) {
        if (cards.length >= 6) break;
        cards.push({
          id: `ov_${f.id}`,
          label: f.label,
          value: f.value,
          detail: f.detail,
          highlight: Boolean(f.highlight) && cards.length === 1,
          sourceIds: f.sourceIds,
        });
      }
    }
    return cards.slice(0, 6);
  }, [report]);

  const latestReply = [...followUps].reverse().find((m) => m.role === 'assistant');
  const createdFormatted = useMemo(() => {
    const d = new Date(report.createdAt);
    return Number.isNaN(d.getTime())
      ? ''
      : d.toLocaleString([], {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        });
  }, [report.createdAt]);

  const statusLabel = report.cached
    ? 'Cached dossier'
    : report.fallbackUsed
      ? 'Fallback search active'
      : 'Live grounded';

  const depthLabel =
    report.researchDepth === 'quick'
      ? 'Quick'
      : report.researchDepth === 'deep'
        ? 'Deep'
        : 'Standard';

  if (minimized) {
    return (
      <div
        className="itachi-chamfer-sm w-full max-w-lg mx-auto p-[1px] animate-sharingan-enter"
        style={{
          background: `linear-gradient(135deg, ${palette.accent}, rgba(255,255,255,0.22), ${palette.coreIris})`,
          boxShadow: `0 0 28px ${palette.accentGlow}`,
        }}
      >
        <div
          className="itachi-chamfer-sm px-3.5 py-2.5 flex items-center justify-between gap-3 backdrop-blur-xl"
          style={{ backgroundColor: `rgba(${palette.panelBg}, ${Math.max(0.9, opacityAlpha)})` }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <SharinganFoldingButton
              expanded={false}
              onToggle={onToggleMinimize}
              theme={theme}
              reducedMotion={reducedMotion}
              size="sm"
            />
            <div className="min-w-0">
              <p className="text-[11px] truncate" style={{ color: palette.textMuted }}>
                {report.category}
                {report.sources.length > 0 ? ` · ${report.sources.length} sources` : ''}
              </p>
              <p className="text-sm font-semibold truncate text-white">{report.topic}</p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleMinimize}
              aria-label="Expand research window"
              className="p-2 text-white/85 hover:bg-white/10 transition-colors"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close research window"
              className="p-2 text-white/75 hover:bg-rose-500/20 hover:text-rose-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col items-center animate-sharingan-enter">
      <div className="relative w-full pt-1 sm:pt-2">
        {/* TOP SECTION: Horizontal Scrollable Image Gallery with Per-Image Info Panels */}
        <div className="relative z-20 px-1 sm:px-3 mb-2 sm:mb-3">
          <ResearchImageGallery
            images={report.images}
            topic={report.topic}
            theme={theme}
            variant="overlapping"
          />
        </div>

        {/* MAIN HUD RESEARCH WINDOW */}
        <div
          className="itachi-glow-strong relative z-10"
          style={{ '--hud-glow': palette.accentGlow } as React.CSSProperties}
        >
          <div
            className="itachi-chamfer p-[1.5px]"
            style={{
              background: `linear-gradient(160deg, ${palette.accent} 0%, rgba(255,255,255,0.34) 34%, ${palette.coreIris} 68%, ${palette.accent} 100%)`,
            }}
          >
            <section
              aria-label={`Research dossier: ${report.topic}`}
              className="itachi-chamfer backdrop-blur-xl flex flex-col overflow-hidden"
              style={{
                background: `linear-gradient(180deg, rgba(${palette.panelBg}, ${Math.min(0.96, opacityAlpha)}) 0%, rgba(8, 2, 4, ${Math.min(0.98, opacityAlpha + 0.04)}) 100%)`,
              }}
            >
              {/* RESEARCH TOPIC PANEL */}
              <header className="shrink-0 px-4 sm:px-6 pt-5 pb-4 border-b border-white/10">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-white/62">
                      <span style={{ color: palette.accent }}>{report.category}</span>
                      {createdFormatted && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{createdFormatted}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{statusLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{depthLabel} depth</span>
                      {report.aiProvider && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>AI: {report.aiProvider}</span>
                        </>
                      )}
                      {report.searchProvider && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Search: {report.searchProvider}</span>
                        </>
                      )}
                    </div>

                    <h2
                      className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white leading-tight"
                      style={{ textWrap: 'balance' }}
                    >
                      <HighlightedText text={report.topic} topic={report.topic} accent={palette.accent} />
                    </h2>

                    {report.summary && (
                      <p className="text-sm leading-relaxed text-white/84 max-w-3xl">
                        <HighlightedText
                          text={report.summary}
                          topic={report.topic}
                          accent={palette.accent}
                        />
                      </p>
                    )}

                    {report.fallbackUsed && report.fallbackReason && (
                      <p className="text-xs text-white/60 leading-snug">
                        {report.fallbackReason}
                      </p>
                    )}
                  </div>

                  {/* Signature Folding Sharingan Button + Close */}
                  <div className="flex items-center gap-2 shrink-0">
                    <SharinganFoldingButton
                      expanded={!minimized}
                      onToggle={onToggleMinimize}
                      theme={theme}
                      reducedMotion={reducedMotion}
                      size="sm"
                    />
                    <button
                      type="button"
                      onClick={onToggleMinimize}
                      aria-label="Minimize research window"
                      title="Minimize"
                      className="hidden sm:inline-flex p-2 text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close research window"
                      title="Close"
                      className="p-2 text-white/70 hover:text-rose-200 hover:bg-rose-500/20 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* INTERACTION ACTION BAR */}
                <div className="mt-4 flex flex-wrap items-center gap-1.5">
                  {onNewResearch && (
                    <ActionBtn icon={Plus} label="New Research" onClick={onNewResearch} palette={palette} />
                  )}
                  {onRefreshResearch && (
                    <ActionBtn icon={RefreshCw} label="Refresh" onClick={onRefreshResearch} palette={palette} />
                  )}
                  <ActionBtn
                    icon={copied ? Check : Copy}
                    label={copied ? 'Copied' : 'Copy Findings'}
                    onClick={() => void handleCopyFindings()}
                    active={copied}
                    palette={palette}
                  />
                  <ActionBtn icon={FileDown} label="Export PDF" onClick={handleExportPdf} palette={palette} />
                  {onOpenHistory && (
                    <ActionBtn icon={History} label="History" onClick={onOpenHistory} palette={palette} />
                  )}
                  <ActionBtn
                    icon={Search}
                    label="Source Explorer"
                    onClick={() => setActiveTab('sources')}
                    active={safeTab === 'sources'}
                    palette={palette}
                  />
                  <ActionBtn
                    icon={ChevronDown}
                    label={allExpanded === true ? 'Collapse All' : 'Expand All'}
                    onClick={handleToggleExpandAll}
                    palette={palette}
                  />
                  <ActionBtn
                    icon={isSpeaking ? Square : Volume2}
                    label={isSpeaking ? 'Stop Audio' : 'Listen'}
                    onClick={() => (isSpeaking ? onStopSpeaking() : onSpeakReport(buildVoiceText()))}
                    active={isSpeaking}
                    palette={palette}
                  />
                  <ActionBtn
                    icon={isSaved ? BookmarkCheck : Bookmark}
                    label={isSaved ? 'Saved' : 'Save'}
                    onClick={() => onSaveReport(report)}
                    active={isSaved}
                    palette={palette}
                  />
                </div>
              </header>

              {/* INTERACTIVE SECTION TABS */}
              <div className="shrink-0 px-4 sm:px-6 pt-3 pb-2.5 overflow-x-auto no-scrollbar border-b border-white/8">
                <div className="flex items-center gap-1.5" role="tablist" aria-label="Research sections">
                  {tabs.map((tab) => {
                    const active = safeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTab(tab.id)}
                        className="itachi-chamfer-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all border"
                        style={
                          active
                            ? {
                                color: '#FFFFFF',
                                backgroundColor: palette.accentSoft,
                                borderColor: palette.accent,
                                boxShadow: `0 0 12px ${palette.accentGlow}`,
                              }
                            : {
                                color: 'rgba(255,255,255,0.68)',
                                backgroundColor: 'rgba(0,0,0,0.32)',
                                borderColor: 'rgba(255,255,255,0.14)',
                              }
                        }
                      >
                        {tab.label}
                        {typeof tab.count === 'number' && tab.count > 0 && (
                          <span className="ml-1.5 font-mono text-[10.5px] opacity-75 tabular-nums">
                            {tab.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* BODY CONTENT */}
              <div className="px-4 sm:px-6 py-4 space-y-5 overflow-x-clip">
                {safeTab === 'overview' && (
                  <div className="space-y-5">
                    {/* Headline Statistics / Specs Grid */}
                    {overviewCards.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {overviewCards.map((card) => (
                          <ResearchFactCard
                            key={card.id}
                            fact={card}
                            sources={report.sources}
                            theme={theme}
                            onSelectSource={handleJumpToSource}
                            forceExpanded={allExpanded}
                            forceVersion={expandVersion}
                          />
                        ))}
                      </div>
                    )}

                    {/* Detailed Analysis (Expandable) */}
                    <ExpandableSection
                      title="Detailed Analysis"
                      open={openSections.overview}
                      onToggle={() =>
                        setOpenSections((s) => ({ ...s, overview: !s.overview }))
                      }
                      palette={palette}
                    >
                      <div className="space-y-3 text-sm leading-relaxed text-white/88 max-w-[75ch]">
                        {report.overview
                          .split(/\n{2,}/)
                          .map((p) => p.trim())
                          .filter(Boolean)
                          .map((paragraph, idx) => (
                            <p key={idx}>
                              <HighlightedText
                                text={paragraph}
                                topic={report.topic}
                                accent={palette.accent}
                              />
                            </p>
                          ))}
                      </div>

                      {report.sources.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                          <span className="text-white/50">Inline references:</span>
                          {report.sources.slice(0, 6).map((src, idx) => (
                            <button
                              key={src.id}
                              type="button"
                              onClick={() => handleJumpToSource(src)}
                              className="underline decoration-dotted underline-offset-2 hover:opacity-100 opacity-85"
                              style={{ color: palette.accent }}
                              title={src.title}
                            >
                              [{idx + 1}] {src.domain}
                            </button>
                          ))}
                        </div>
                      )}
                    </ExpandableSection>

                    {/* Key Discoveries & Highlights */}
                    {report.highlights.length > 0 && (
                      <ExpandableSection
                        title="Key Discoveries & Highlights"
                        open={openSections.highlights}
                        onToggle={() =>
                          setOpenSections((s) => ({ ...s, highlights: !s.highlights }))
                        }
                        palette={palette}
                      >
                        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {report.highlights.map((item, idx) => (
                            <li
                              key={idx}
                              className="itachi-chamfer-sm border px-3.5 py-2.5 text-xs sm:text-[13px] text-white/90 flex items-start gap-2.5"
                              style={{ borderColor: palette.border, backgroundColor: palette.accentSoft }}
                            >
                              <span
                                className="font-mono text-[11px] font-semibold mt-0.5 shrink-0 tabular-nums"
                                style={{ color: palette.accent }}
                              >
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="leading-relaxed">
                                <HighlightedText
                                  text={item}
                                  topic={report.topic}
                                  accent={palette.accent}
                                />
                              </span>
                            </li>
                          ))}
                        </ul>
                      </ExpandableSection>
                    )}

                    {/* IMPORTANT INFORMATION PANEL */}
                    {(report.importantFacts.length > 0 ||
                      (report.conclusions && report.conclusions.length > 0) ||
                      (report.warnings && report.warnings.length > 0)) && (
                      <ExpandableSection
                        title="Important Information"
                        open={openSections.important}
                        onToggle={() =>
                          setOpenSections((s) => ({ ...s, important: !s.important }))
                        }
                        palette={palette}
                        emphasized
                      >
                        <div className="space-y-4">
                          {report.warnings && report.warnings.length > 0 && (
                            <div className="border border-amber-400/35 bg-amber-500/10 px-3.5 py-3 space-y-1.5">
                              <p className="text-xs font-semibold text-amber-200">
                                Caveats &amp; Warnings
                              </p>
                              <ul className="space-y-1 text-xs text-amber-50/90 list-disc pl-4">
                                {report.warnings.map((w, idx) => (
                                  <li key={idx} className="leading-relaxed">{w}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {report.conclusions && report.conclusions.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-xs font-semibold text-white/90">
                                Main Conclusions
                              </p>
                              <ul className="space-y-1.5 text-xs sm:text-[13px] text-white/85 list-disc pl-4">
                                {report.conclusions.map((c, idx) => (
                                  <li key={idx} className="leading-relaxed">{c}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {report.importantFacts.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {report.importantFacts.slice(0, 6).map((fact) => (
                                <ResearchFactCard
                                  key={fact.id}
                                  fact={fact}
                                  sources={report.sources}
                                  theme={theme}
                                  onSelectSource={handleJumpToSource}
                                  forceExpanded={allExpanded}
                                  forceVersion={expandVersion}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      </ExpandableSection>
                    )}

                    {/* Embedded Relevant Images Strip */}
                    {report.images.length > 4 && (
                      <ExpandableSection
                        title={`Additional Research Imagery (${report.images.length})`}
                        open={openSections.embeddedImages}
                        onToggle={() =>
                          setOpenSections((s) => ({
                            ...s,
                            embeddedImages: !s.embeddedImages,
                          }))
                        }
                        palette={palette}
                      >
                        <ResearchImageGallery
                          images={report.images}
                          topic={report.topic}
                          theme={theme}
                          variant="strip"
                        />
                      </ExpandableSection>
                    )}
                  </div>
                )}

                {safeTab === 'specifications' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {report.specifications.map((spec, idx) => (
                      <ResearchFactCard
                        key={spec.id}
                        fact={{
                          id: spec.id,
                          label: `${spec.group} · ${spec.name}`,
                          value: spec.value,
                          detail: '',
                          highlight: idx === 1,
                          sourceIds: spec.sourceIds,
                        }}
                        sources={report.sources}
                        theme={theme}
                        onSelectSource={handleJumpToSource}
                        forceExpanded={allExpanded}
                        forceVersion={expandVersion}
                      />
                    ))}
                  </div>
                )}

                {safeTab === 'history' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[...report.history, ...report.importantDates].map((evt) => (
                      <ResearchFactCard
                        key={evt.id}
                        fact={{
                          id: evt.id,
                          label: evt.date,
                          value: evt.title,
                          detail: evt.description,
                          highlight: false,
                          sourceIds: evt.sourceIds,
                        }}
                        sources={report.sources}
                        theme={theme}
                        onSelectSource={handleJumpToSource}
                        forceExpanded={allExpanded}
                        forceVersion={expandVersion}
                      />
                    ))}
                  </div>
                )}

                {safeTab === 'findings' &&
                  (report.keyFindings.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {report.keyFindings.map((fact) => (
                        <ResearchFactCard
                          key={fact.id}
                          fact={fact}
                          sources={report.sources}
                          theme={theme}
                          onSelectSource={handleJumpToSource}
                          forceExpanded={allExpanded}
                          forceVersion={expandVersion}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs py-6 text-center text-white/55">
                      No separate key findings were extracted for this topic.
                    </p>
                  ))}

                {safeTab === 'facts' &&
                  (report.importantFacts.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {report.importantFacts.map((fact) => (
                        <ResearchFactCard
                          key={fact.id}
                          fact={fact}
                          sources={report.sources}
                          theme={theme}
                          onSelectSource={handleJumpToSource}
                          forceExpanded={allExpanded}
                          forceVersion={expandVersion}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs py-6 text-center text-white/55">
                      No additional fact cards were returned for this topic.
                    </p>
                  ))}

                {safeTab === 'sources' && (
                  <div className="space-y-3">
                    {report.sources.length > 0 && (
                      <div className="flex items-center gap-2 max-w-md border px-3 py-2 bg-black/45" style={{ borderColor: palette.border }}>
                        <Search className="w-3.5 h-3.5 shrink-0" style={{ color: palette.accent }} />
                        <input
                          type="text"
                          value={sourceFilter}
                          onChange={(e) => setSourceFilter(e.target.value)}
                          placeholder="Filter sources by title, site, or text..."
                          aria-label="Filter research sources"
                          className="w-full bg-transparent text-xs text-white placeholder:text-white/45 focus:outline-none"
                        />
                        {sourceFilter && (
                          <button
                            type="button"
                            onClick={() => setSourceFilter('')}
                            aria-label="Clear source filter"
                            className="text-white/50 hover:text-white"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {filteredSources.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {filteredSources.map((src) => {
                          const origIdx = report.sources.findIndex((s) => s.id === src.id);
                          return (
                            <ResearchSourceCard
                              key={src.id}
                              source={src}
                              index={origIdx >= 0 ? origIdx : 0}
                              theme={theme}
                              highlighted={highlightedSourceId === src.id}
                              citationCount={sourceCitationCounts.get(src.id) || 0}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs py-6 text-center text-white/55">
                        {report.sources.length === 0
                          ? 'No external web citation URLs were attached to this response.'
                          : 'No sources match your filter.'}
                      </p>
                    )}
                  </div>
                )}

                {/* Related Topics */}
                {report.relatedTopics.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-white/10">
                    <span className="text-[11px] text-white/50 mr-1">Related topics:</span>
                    {report.relatedTopics.map((topic) => (
                      <button
                        key={topic}
                        type="button"
                        onClick={() => onSelectRelatedTopic(topic)}
                        className="itachi-chamfer-sm px-2.5 py-1 text-xs border text-white/85 hover:bg-white/10 transition-colors"
                        style={{
                          borderColor: 'rgba(255,255,255,0.16)',
                          backgroundColor: 'rgba(0,0,0,0.35)',
                        }}
                      >
                        {topic}
                      </button>
                    ))}
                  </div>
                )}

                {/* Follow-up Thread */}
                {followUps.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-white/10">
                    {followUps.map((msg) => (
                      <div
                        key={msg.id}
                        className="itachi-chamfer-sm px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed border"
                        style={{
                          borderColor:
                            msg.role === 'user' ? 'rgba(255,255,255,0.12)' : palette.border,
                          backgroundColor:
                            msg.role === 'user' ? 'rgba(255,255,255,0.04)' : palette.accentSoft,
                          color: '#FFFFFF',
                        }}
                      >
                        <span
                          className="font-mono text-[11px] font-semibold mr-2"
                          style={{
                            color:
                              msg.role === 'user' ? 'rgba(255,255,255,0.55)' : palette.accent,
                          }}
                        >
                          {msg.role === 'user' ? 'You' : 'FAIZA'}
                        </span>
                        {msg.content}
                      </div>
                    ))}
                  </div>
                )}

                {followUpError && (
                  <p className="text-xs text-rose-100 bg-rose-950/75 border border-rose-500/45 px-3 py-2">
                    {followUpError}
                  </p>
                )}

                {/* Quiet citation summary footer */}
                <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/52">
                  <span>
                    {report.sources.length > 0
                      ? `${report.sources.length} sources retrieved (${report.sources
                          .slice(0, 3)
                          .map((s) => s.domain)
                          .join(', ')}${report.sources.length > 3 ? ` +${report.sources.length - 3}` : ''})`
                      : report.providerLabel}
                  </span>
                  <span className="tabular-nums">{report.images.length} images</span>
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* Bottom Flanking Follow-up Bar + Sharingan Core */}
      <div className="relative z-20 w-full max-w-4xl mt-3 sm:-mt-3 flex flex-col md:flex-row items-center justify-center gap-3 md:gap-0 px-1 sm:px-2">
        <div
          className="itachi-glow-sm w-full md:flex-1 md:mr-[-18px]"
          style={{ '--hud-glow': palette.accentGlow } as React.CSSProperties}
        >
          <div
            className="itachi-chamfer-sm p-[1px]"
            style={{
              background: `linear-gradient(90deg, ${palette.accent}, rgba(255,255,255,0.28))`,
            }}
          >
            <form
              onSubmit={handleSubmitFollowUp}
              className="itachi-chamfer-sm flex items-center gap-2 px-3 py-2.5 backdrop-blur-xl md:pr-7"
              style={{ backgroundColor: `rgba(${palette.panelBg}, 0.94)` }}
            >
              <input
                type="text"
                value={followUpInput}
                onChange={(e) => setFollowUpInput(e.target.value)}
                placeholder={
                  liveTranscript
                    ? liveTranscript
                    : `Ask a follow-up question about ${report.topic}...`
                }
                className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder:text-white/50 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!followUpInput.trim() || followUpLoading}
                aria-label="Send follow-up question"
                className="p-1.5 text-white/85 hover:text-white disabled:opacity-35 shrink-0"
                style={{ color: palette.accent }}
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        </div>

        <div className="relative z-30 shrink-0 hidden md:block">
          <SharinganCore
            theme={theme}
            active={isSpeaking || followUpLoading}
            size="md"
            animationIntensity={animationIntensity}
            reducedMotion={reducedMotion}
            showRadialSpectrum
            audioLevel={audioLevel}
          />
        </div>

        <div
          className="itachi-glow-sm w-full md:flex-1 md:ml-[-18px]"
          style={{ '--hud-glow': palette.accentGlow } as React.CSSProperties}
        >
          <div
            className="itachi-chamfer-sm p-[1px]"
            style={{
              background: `linear-gradient(270deg, ${palette.accent}, rgba(255,255,255,0.28))`,
            }}
          >
            <div
              className="itachi-chamfer-sm flex items-center justify-between md:justify-end gap-2 px-3 py-2 backdrop-blur-xl md:pl-7"
              style={{ backgroundColor: `rgba(${palette.panelBg}, 0.94)` }}
            >
              <span className="text-[11px] text-white/65 truncate max-w-[180px]">
                {latestReply
                  ? latestReply.content
                  : followUpLoading
                    ? 'Researching follow-up...'
                    : isSpeaking
                      ? 'Reading summary aloud'
                      : 'Dossier ready'}
              </span>
              <button
                type="button"
                onClick={onToggleMinimize}
                className="px-2.5 py-1 text-[11px] font-medium border text-white/90 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                style={{ borderColor: palette.border }}
              >
                Collapse
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ActionBtnProps {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  active?: boolean;
  palette: ReturnType<typeof getResearchThemePalette>;
}

const ActionBtn: React.FC<ActionBtnProps> = ({ icon: Icon, label, onClick, active = false, palette }) => (
  <button
    type="button"
    onClick={onClick}
    className="itachi-chamfer-sm inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11.5px] font-medium border transition-colors whitespace-nowrap shrink-0"
    style={{
      borderColor: active ? palette.accent : 'rgba(255,255,255,0.16)',
      backgroundColor: active ? palette.accentSoft : 'rgba(0,0,0,0.38)',
      color: active ? '#FFFFFF' : 'rgba(255,255,255,0.84)',
    }}
  >
    <Icon className="w-3.5 h-3.5 shrink-0" />
    <span>{label}</span>
  </button>
);

interface ExpandableSectionProps {
  title: string;
  open: boolean;
  onToggle: () => void;
  palette: ReturnType<typeof getResearchThemePalette>;
  emphasized?: boolean;
  children: React.ReactNode;
}

const ExpandableSection: React.FC<ExpandableSectionProps> = ({
  title,
  open,
  onToggle,
  palette,
  emphasized = false,
  children,
}) => (
  <div
    className="border transition-colors"
    style={{
      borderColor: emphasized ? palette.border : 'rgba(255,255,255,0.12)',
      backgroundColor: emphasized ? `rgba(${palette.panelBg}, 0.94)` : 'rgba(0,0,0,0.32)',
    }}
  >
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-white/[0.03] transition-colors"
    >
      <span
        className="text-sm font-semibold tracking-tight"
        style={{ color: emphasized ? palette.accent : '#FFFFFF' }}
      >
        {title}
      </span>
      <ChevronDown
        className={`w-4 h-4 text-white/60 transition-transform duration-200 ${
          open ? 'rotate-180' : ''
        }`}
      />
    </button>
    {open && <div className="px-4 pb-4 pt-1 border-t border-white/8">{children}</div>}
  </div>
);
