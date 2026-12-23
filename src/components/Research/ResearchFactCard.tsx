import React from 'react';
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
}

export const ResearchFactCard: React.FC<ResearchFactCardProps> = ({
  fact,
  sources,
  theme,
  onSelectSource,
}) => {
  const palette = getResearchThemePalette(theme);
  const linkedSources = fact.sourceIds
    .map((id) => ({ id, source: sources.find((s) => s.id === id) }))
    .filter((entry): entry is { id: string; source: ResearchSource } => Boolean(entry.source));

  return (
    <div
      className={fact.highlight ? 'itachi-glow-panel' : ''}
      style={{ '--hud-glow': palette.accentGlow } as React.CSSProperties}
    >
      <div
        className="itachi-chamfer-sm p-[1px] transition-all h-full"
        style={{
          background: fact.highlight
            ? `linear-gradient(135deg, ${palette.accent}, rgba(255,255,255,0.4) 52%, ${palette.coreIris})`
            : `linear-gradient(135deg, ${palette.border}, rgba(255,255,255,0.16) 55%, rgba(0,0,0,0.4))`,
        }}
      >
        <article
          className="itachi-chamfer-sm h-full px-3.5 py-3 sm:px-4 sm:py-3.5 flex flex-col justify-between"
          style={{
            background: fact.highlight
              ? `linear-gradient(125deg, rgba(${palette.panelBg}, 0.96) 0%, ${palette.accentSoft} 100%)`
              : `rgba(${palette.panelBg}, 0.9)`,
          }}
        >
        <div>
          <p
            className="text-[11px] font-medium tracking-[0.02em]"
            style={{ color: palette.textMuted }}
          >
            {fact.label}
          </p>

          {fact.value && (
            <p
              className="mt-1 text-base sm:text-[18px] font-bold leading-snug tracking-tight"
              style={{ color: fact.highlight ? '#FFFFFF' : palette.textPrimary }}
            >
              {fact.value}
            </p>
          )}

          {fact.detail && (
            <p
              className="mt-1 text-[11px] sm:text-xs leading-relaxed line-clamp-3"
              style={{ color: palette.textPrimary, opacity: 0.78 }}
            >
              {fact.detail}
            </p>
          )}
        </div>

        {linkedSources.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px]">
            {linkedSources.map(({ source }, idx) => (
              <button
                key={source.id}
                type="button"
                onClick={() => onSelectSource?.(source)}
                className="underline decoration-dotted underline-offset-2 opacity-80 hover:opacity-100 transition-opacity truncate max-w-[160px]"
                style={{ color: palette.accent }}
                title={source.title}
              >
                [{idx + 1}] {source.domain}
              </button>
            ))}
          </div>
        )}
        </article>
      </div>
    </div>
  );
};
