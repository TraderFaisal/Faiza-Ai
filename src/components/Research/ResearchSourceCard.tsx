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
}

export const ResearchSourceCard: React.FC<ResearchSourceCardProps> = ({
  source,
  index,
  theme,
  highlighted = false,
}) => {
  const palette = getResearchThemePalette(theme);
  const safeHref = /^https?:\/\//i.test(source.url) ? source.url : '#';

  return (
    <a
      href={safeHref}
      target="_blank"
      rel="noopener noreferrer"
      className="group block rounded-xl p-3.5 border transition-colors hover:bg-white/[0.04]"
      style={{
        backgroundColor: highlighted ? palette.accentSoft : palette.surfaceBg,
        borderColor: highlighted ? palette.accent : palette.border,
      }}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            className="font-mono text-[11px] font-semibold mt-0.5 shrink-0"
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
              className="mt-0.5 flex items-center gap-1.5 text-[11px] truncate"
              style={{ color: palette.textMuted }}
            >
              <Globe className="w-3 h-3 shrink-0" />
              <span className="truncate">{source.domain}</span>
            </p>
          </div>
        </div>
        <ExternalLink
          className="w-3.5 h-3.5 shrink-0 mt-1 opacity-60 group-hover:opacity-100 transition-opacity"
          style={{ color: palette.accent }}
        />
      </div>

      {source.snippet && (
        <p
          className="mt-2 text-xs leading-relaxed line-clamp-2"
          style={{ color: palette.textPrimary, opacity: 0.78 }}
        >
          {source.snippet}
        </p>
      )}
    </a>
  );
};
