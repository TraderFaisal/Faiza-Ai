import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  getResearchThemePalette,
  type ResearchFact,
  type ResearchSource,
  type ResearchThemeId,
} from '../../types/research.ts';

interface ResearchFactCardProps {
  fact: ResearchFact;
  sources: ResearchSource[];
  theme: ResearchThemeId;
  onSelectSource?: (source: ResearchSource) => void;
  forceExpanded?: boolean | null;
  forceVersion?: number;
}

export const ResearchFactCard: React.FC<ResearchFactCardProps> = ({
  fact,
  sources,
  theme,
  onSelectSource,
  forceExpanded = null,
  forceVersion = 0,
}) => {
  const palette = getResearchThemePalette(theme);
  const [expanded, setExpanded] = useState(Boolean(fact.highlight));

  useEffect(() => {
    if (forceExpanded !== null) {
      setExpanded(forceExpanded);
    }
  }, [forceExpanded, forceVersion]);

  const linkedSources = fact.sourceIds
    .map((id) => ({
      id,
      index: sources.findIndex((s) => s.id === id),
      source: sources.find((s) => s.id === id),
    }))
    .filter((entry): entry is { id: string; index: number; source: ResearchSource } =>
      Boolean(entry.source)
    );

  // Honest confidence description grounded strictly in linked live sources
  const confidenceText =
    linkedSources.length >= 2
      ? `${linkedSources.length} linked sources`
      : linkedSources.length === 1
        ? '1 linked source'
        : 'Summary synthesis';

  const hasMoreContent = Boolean(fact.detail || linkedSources.length > 0);

  return (
    <div
      className={fact.highlight ? 'itachi-glow-panel' : ''}
      style={{ '--hud-glow': palette.accentGlow } as React.CSSProperties}
    >
      <div
        className="itachi-chamfer-sm p-[1px] transition-all h-full"
        style={{
          background: fact.highlight
            ? `linear-gradient(135deg, ${palette.accent}, rgba(255,255,255,0.38) 52%, ${palette.coreIris})`
            : `linear-gradient(135deg, ${palette.border}, rgba(255,255,255,0.14) 55%, rgba(0,0,0,0.4))`,
        }}
      >
        <article
          className="itachi-chamfer-sm h-full px-3.5 py-3 flex flex-col justify-between"
          style={{
            background: fact.highlight
              ? `linear-gradient(135deg, rgba(${palette.panelBg}, 0.96) 0%, ${palette.accentSoft} 100%)`
              : `rgba(${palette.panelBg}, 0.92)`,
          }}
        >
          <button
            type="button"
            onClick={() => hasMoreContent && setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="w-full text-left flex items-start justify-between gap-2 focus:outline-none focus-visible:ring-1"
          >
            <div className="min-w-0">
              <p className="text-[11px] font-medium" style={{ color: palette.textMuted }}>
                {fact.label}
                <span aria-hidden="true"> · </span>
                <span className="font-normal opacity-80">{confidenceText}</span>
              </p>
              {fact.value && (
                <p
                  className="mt-1 text-base font-bold leading-snug tracking-tight"
                  style={{ color: fact.highlight ? '#FFFFFF' : palette.textPrimary }}
                >
                  {fact.value}
                </p>
              )}
            </div>
            {hasMoreContent && (
              <ChevronDown
                className={`w-4 h-4 shrink-0 mt-0.5 text-white/60 transition-transform duration-200 ${
                  expanded ? 'rotate-180' : ''
                }`}
              />
            )}
          </button>

          {expanded && hasMoreContent && (
            <div className="mt-2 pt-2 border-t border-white/10 space-y-2">
              {fact.detail && (
                <p
                  className="text-xs leading-relaxed"
                  style={{ color: palette.textPrimary, opacity: 0.85 }}
                >
                  {fact.detail}
                </p>
              )}
              {linkedSources.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px]">
                  {linkedSources.map(({ source, index }) => (
                    <button
                      key={source.id}
                      type="button"
                      onClick={() => onSelectSource?.(source)}
                      className="underline decoration-dotted underline-offset-2 opacity-85 hover:opacity-100 transition-opacity truncate max-w-[180px]"
                      style={{ color: palette.accent }}
                      title={source.title}
                    >
                      [{index >= 0 ? index + 1 : 1}] {source.domain}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </article>
      </div>
    </div>
  );
};
