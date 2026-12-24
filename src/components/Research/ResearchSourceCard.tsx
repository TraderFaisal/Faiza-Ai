import React from 'react';
import { ExternalLink, Globe } from 'lucide-react';
import {
  getResearchThemePalette,
  type ResearchSource,
  type ResearchThemeId,
} from '../../types/research.ts';

interface ResearchSourceCardProps {
  source: ResearchSource;
  index: number;
  theme: ResearchThemeId;
  highlighted?: boolean;
  citationCount?: number;
}

export const ResearchSourceCard: React.FC<ResearchSourceCardProps> = ({
  source,
  index,
  theme,
  highlighted = false,
  citationCount = 0,
}) => {
  const palette = getResearchThemePalette(theme);
  const hasValidUrl = /^https?:\/\//i.test(source.url);
  const safeHref = hasValidUrl ? source.url : '#';

  // Honest retrieval status — never claims independent fact-check verification
  const statusLabel =
    source.verificationStatus === 'retrieved' && hasValidUrl
      ? 'Retrieved live'
      : hasValidUrl
        ? 'Link provided'
        : 'Unverified URL';

  const relevanceLabel =
    citationCount >= 2 || source.relevance === 'high'
      ? 'High relevance'
      : citationCount === 1 || source.relevance === 'medium'
        ? 'Medium relevance'
        : 'Reference';

  return (
    <a
      href={safeHref}
      target={hasValidUrl ? '_blank' : undefined}
      rel={hasValidUrl ? 'noopener noreferrer' : undefined}
      className="group block p-3.5 border transition-colors hover:bg-white/[0.04]"
      style={{
        backgroundColor: highlighted ? palette.accentSoft : palette.surfaceBg,
        borderColor: highlighted ? palette.accent : palette.border,
      }}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            className="font-mono text-[11px] font-semibold mt-0.5 shrink-0 tabular-nums"
            style={{ color: palette.accent }}
          >
            [{index + 1}]
          </span>
          <div className="min-w-0">
            <p
              className="text-sm font-medium leading-snug line-clamp-2 group-hover:underline"
              style={{ color: palette.textPrimary }}
            >
              {source.title}
            </p>
            <p
              className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px]"
              style={{ color: palette.textMuted }}
            >
              <Globe className="w-3 h-3 shrink-0" />
              <span className="truncate max-w-[160px]">{source.domain}</span>
              {source.publishedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{source.publishedAt}</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{relevanceLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{statusLabel}</span>
            </p>
          </div>
        </div>
        {hasValidUrl && (
          <ExternalLink
            className="w-3.5 h-3.5 shrink-0 mt-1 opacity-65 group-hover:opacity-100 transition-opacity"
            style={{ color: palette.accent }}
          />
        )}
      </div>

      {source.snippet && (
        <p
          className="mt-2 text-xs leading-relaxed line-clamp-3"
          style={{ color: palette.textPrimary, opacity: 0.8 }}
        >
          {source.snippet}
        </p>
      )}
    </a>
  );
};
