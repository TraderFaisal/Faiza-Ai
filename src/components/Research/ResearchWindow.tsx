import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Maximize2,
  Minus,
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
import { ResearchImageGallery } from './ResearchImageGallery.tsx';
import { ResearchFactCard } from './ResearchFactCard.tsx';
import { ResearchSourceCard } from './ResearchSourceCard.tsx';
import { SharinganCore } from './SharinganCore.tsx';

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
}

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
}) => {
  const palette = getResearchThemePalette(theme);
  const [activeTab, setActiveTab] = useState<ResearchWindowTab>('overview');
  const [followUpInput, setFollowUpInput] = useState('');
  const [highlightedSourceId, setHighlightedSourceId] = useState<string | null>(null);

  const tabs = useMemo(() => {
    const items: Array<{ id: ResearchWindowTab; label: string; count?: number }> = [
      { id: 'overview', label: 'Overview' },
    ];
    if (report.specifications.length > 0) {
      items.push({ id: 'specifications', label: 'Specifications', count: report.specifications.length });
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

  const buildVoiceText = () => {
    const parts = [
      `${report.topic}. ${report.summary}`,
      ...report.highlights.slice(0, 3),
    ];
    return parts.filter(Boolean).join(' ');
  };

  const opacityAlpha = Math.min(0.98, Math.max(0.45, panelOpacity / 100));

  // Combine compact top headline cards for the exact 2-column Screenshot 2 Overview look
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

  if (minimized) {
    return (
      <div
        className="itachi-chamfer-sm w-full max-w-md mx-auto p-[1px]"
        style={{
          background: `linear-gradient(135deg, ${palette.accent}, rgba(255,255,255,0.22), ${palette.coreIris})`,
          boxShadow: `0 0 28px ${palette.accentGlow}`,
        }}
      >
        <div
          className="itachi-chamfer-sm px-4 py-2.5 flex items-center justify-between gap-3 backdrop-blur-xl"
          style={{ backgroundColor: `rgba(${palette.panelBg}, ${Math.max(0.88, opacityAlpha)})` }}
        >
          <div className="min-w-0">
            <p className="text-[10px] font-mono uppercase tracking-[0.1em]" style={{ color: palette.accent }}>
              {report.category}
            </p>
            <p className="text-sm font-semibold truncate text-white">{report.topic}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onToggleMinimize}
              aria-label="Restore research window"
              className="p-1.5 text-white/85 hover:bg-white/10 transition-colors"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close research window"
              className="p-1.5 text-white/75 hover:bg-rose-500/20 hover:text-rose-200 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col items-center">
      {/* Main Chamfered Floating Glass Research Window (Screenshot 2) */}
      <div className="relative w-full pt-2 sm:pt-4">
        {/* Top Overlapping 4-Photo Strip */}
        <div className="relative z-20 px-3 sm:px-6 -mb-5 sm:-mb-6">
          <ResearchImageGallery
            images={report.images}
            topic={report.topic}
            theme={theme}
            variant="overlapping"
          />
        </div>

        {/* Outer glowing chamfer border shell */}
        <div
          className="itachi-glow-strong relative z-10"
          style={{ '--hud-glow': palette.accentGlow } as React.CSSProperties}
        >
          <div
            className="itachi-chamfer p-[1.5px]"
            style={{
              background: `linear-gradient(160deg, ${palette.accent} 0%, rgba(255,255,255,0.42) 32%, ${palette.coreIris} 68%, ${palette.accent} 100%)`,
            }}
          >
            <section
              aria-label={`Research dossier: ${report.topic}`}
              className="itachi-chamfer backdrop-blur-xl flex flex-col overflow-hidden pt-8 sm:pt-10 max-h-[62dvh] md:max-h-[66dvh]"
              style={{
                background: `linear-gradient(180deg, rgba(${palette.panelBg}, ${Math.min(0.95, opacityAlpha)}) 0%, rgba(10, 2, 4, ${Math.min(0.97, opacityAlpha + 0.04)}) 100%)`,
              }}
            >
            {/* Header row: Big bold title + subtitle + window actions */}
            <header className="shrink-0 px-4 sm:px-6 pb-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
                  {report.topic}
                </h2>
                <p className="mt-0.5 text-xs sm:text-[13px] text-white/75 leading-snug">
                  {report.category}
                  {report.summary ? ` · ${report.summary}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onToggleMinimize}
                  aria-label="Minimize research window"
                  className="p-1.5 text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close research window"
                  className="p-1.5 text-white/70 hover:text-rose-200 hover:bg-rose-500/20 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* Chamfered Tab Strip (Screenshot 2) */}
            <div className="shrink-0 px-4 sm:px-6 pb-3 overflow-x-auto no-scrollbar">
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
                              boxShadow: `0 0 14px ${palette.accentGlow}`,
                            }
                          : {
                              color: 'rgba(255,255,255,0.68)',
                              backgroundColor: 'rgba(0,0,0,0.35)',
                              borderColor: 'rgba(255,255,255,0.16)',
                            }
                      }
                    >
                      {tab.label}
                      {typeof tab.count === 'number' && tab.count > 0 && (
                        <span className="ml-1.5 font-mono text-[10px] opacity-75">{tab.count}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Inner Dossier Body */}
            <div className="flex-1 min-h-0 faiza-mobile-scroll px-4 sm:px-6 pb-4 space-y-3.5">
              {safeTab === 'overview' && (
                <div className="space-y-3.5">
                  {overviewCards.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {overviewCards.map((card) => (
                        <ResearchFactCard
                          key={card.id}
                          fact={card}
                          sources={report.sources}
                          theme={theme}
                          onSelectSource={handleJumpToSource}
                        />
                      ))}
                    </div>
                  )}

                  <div
                    className="itachi-chamfer-sm border px-4 py-3 space-y-2"
                    style={{
                      borderColor: 'rgba(255,255,255,0.12)',
                      backgroundColor: 'rgba(0,0,0,0.36)',
                    }}
                  >
                    {report.overview
                      .split(/\n{2,}/)
                      .map((p) => p.trim())
                      .filter(Boolean)
                      .map((paragraph, idx) => (
                        <p key={idx} className="text-xs sm:text-[13px] leading-relaxed text-white/88">
                          {paragraph}
                        </p>
                      ))}
                  </div>

                  {report.highlights.length > 0 && (
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {report.highlights.map((item, idx) => (
                        <li
                          key={idx}
                          className="itachi-chamfer-sm border px-3 py-2 text-xs text-white/88 flex items-start gap-2"
                          style={{ borderColor: palette.border, backgroundColor: palette.accentSoft }}
                        >
                          <span className="font-mono text-[10px] mt-0.5 shrink-0" style={{ color: palette.accent }}>
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="leading-relaxed">{item}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {safeTab === 'specifications' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                    />
                  ))}
                </div>
              )}

              {safeTab === 'findings' && (
                report.keyFindings.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {report.keyFindings.map((fact) => (
                      <ResearchFactCard
                        key={fact.id}
                        fact={fact}
                        sources={report.sources}
                        theme={theme}
                        onSelectSource={handleJumpToSource}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs py-6 text-center text-white/55">
                    No separate key findings were extracted for this topic.
                  </p>
                )
              )}

              {safeTab === 'facts' && (
                report.importantFacts.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {report.importantFacts.map((fact) => (
                      <ResearchFactCard
                        key={fact.id}
                        fact={fact}
                        sources={report.sources}
                        theme={theme}
                        onSelectSource={handleJumpToSource}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs py-6 text-center text-white/55">
                    No additional fact cards were returned for this topic.
                  </p>
                )
              )}

              {safeTab === 'sources' && (
                report.sources.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {report.sources.map((src, idx) => (
                      <ResearchSourceCard
                        key={src.id}
                        source={src}
                        index={idx}
                        theme={theme}
                        highlighted={highlightedSourceId === src.id}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs py-6 text-center text-white/55">
                    No external web citation URLs were attached to this response.
                  </p>
                )
              )}

              {/* Related topics quick jump row inside body */}
              {report.relatedTopics.length > 0 && (
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  <span className="text-[10px] font-mono uppercase tracking-[0.08em] text-white/45 mr-1">
                    Related:
                  </span>
                  {report.relatedTopics.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => onSelectRelatedTopic(topic)}
                      className="itachi-chamfer-sm px-2.5 py-1 text-[11px] border text-white/85 hover:bg-white/10 transition-colors"
                      style={{ borderColor: 'rgba(255,255,255,0.16)', backgroundColor: 'rgba(0,0,0,0.3)' }}
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              )}

              {followUps.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/10">
                  {followUps.map((msg) => (
                    <div
                      key={msg.id}
                      className="itachi-chamfer-sm px-3 py-2 text-xs leading-relaxed border"
                      style={{
                        borderColor: msg.role === 'user' ? 'rgba(255,255,255,0.12)' : palette.border,
                        backgroundColor: msg.role === 'user' ? 'rgba(255,255,255,0.04)' : palette.accentSoft,
                        color: '#FFFFFF',
                      }}
                    >
                      <span className="font-mono text-[10px] uppercase tracking-[0.08em] mr-2" style={{ color: msg.role === 'user' ? 'rgba(255,255,255,0.5)' : palette.accent }}>
                        {msg.role === 'user' ? 'You' : 'FAIZA'}
                      </span>
                      {msg.content}
                    </div>
                  ))}
                </div>
              )}

              {followUpError && (
                <p className="text-xs text-rose-200 bg-rose-500/15 border border-rose-500/35 px-3 py-2">
                  {followUpError}
                </p>
              )}

              {/* Subtle citation footer line (Screenshot 2 bottom left) */}
              <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[10px] text-white/50">
                <span>
                  Sources: {report.sources.length > 0 ? report.sources.slice(0, 3).map((s) => s.domain).join(', ') : report.providerLabel}
                  {report.sources.length > 3 ? ` +${report.sources.length - 3} more` : ''}
                </span>
                <span>{report.images.length} verified photos</span>
              </div>
            </div>
            </section>
          </div>
        </div>
      </div>

      {/* Bottom Flanking Wings + Centerpiece Sharingan Core with Radial Equalizer (Screenshot 2) */}
      <div className="relative z-20 w-full max-w-4xl -mt-3 sm:-mt-5 flex flex-col md:flex-row items-center justify-center gap-3 md:gap-0 px-2">
        {/* Left Wing: Live Transcript / Follow-up Input */}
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
              className="itachi-chamfer-sm flex items-center gap-2 px-3 py-2 backdrop-blur-xl md:pr-6"
              style={{ backgroundColor: `rgba(${palette.panelBg}, 0.94)` }}
            >
            <input
              type="text"
              value={followUpInput}
              onChange={(e) => setFollowUpInput(e.target.value)}
              placeholder={
                liveTranscript
                  ? liveTranscript
                  : `Ask FAIZA more about ${report.topic}...`
              }
              className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder:text-white/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!followUpInput.trim() || followUpLoading}
              aria-label="Send follow-up"
              className="p-1.5 text-white/85 hover:text-white disabled:opacity-35 shrink-0"
              style={{ color: palette.accent }}
            >
              <Send className="w-3.5 h-3.5" />
            </button>
            </form>
          </div>
        </div>

        {/* Centerpiece Bottom Sharingan Core with Radial Equalizer */}
        <div className="relative z-30 shrink-0 -my-2 md:my-0">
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

        {/* Right Wing: Voice / Save / Reply Status Bar */}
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
              className="itachi-chamfer-sm flex items-center justify-between md:justify-end gap-2 px-3 py-1.5 backdrop-blur-xl md:pl-7"
              style={{ backgroundColor: `rgba(${palette.panelBg}, 0.94)` }}
            >
            {latestReply ? (
              <span className="hidden lg:inline text-[11px] text-white/70 truncate max-w-[140px]">
                {latestReply.content}
              </span>
            ) : (
              <span className="hidden lg:inline text-[11px] font-mono uppercase tracking-[0.06em] text-white/45">
                {isSpeaking ? 'Speaking' : 'Dossier ready'}
              </span>
            )}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => (isSpeaking ? onStopSpeaking() : onSpeakReport(buildVoiceText()))}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border text-white hover:bg-white/10 transition-colors whitespace-nowrap"
                style={{ borderColor: palette.border }}
              >
                {isSpeaking ? <Square className="w-3 h-3 fill-current" /> : <Volume2 className="w-3 h-3" />}
                <span>{isSpeaking ? 'Stop' : 'Listen'}</span>
              </button>
              <button
                type="button"
                onClick={() => onSaveReport(report)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border transition-colors whitespace-nowrap"
                style={{
                  borderColor: isSaved ? palette.accent : palette.border,
                  backgroundColor: isSaved ? palette.accentSoft : 'transparent',
                  color: isSaved ? palette.accent : '#FFFFFF',
                }}
              >
                {isSaved ? <BookmarkCheck className="w-3 h-3" /> : <Bookmark className="w-3 h-3" />}
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>
            </div>
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};
