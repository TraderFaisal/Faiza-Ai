import React, { useEffect, useRef, useState } from 'react';
import { Check, Moon, Palette, Sliders, Sun } from 'lucide-react';
import { FAIZA_THEME_COLORS, getThemeColorMeta } from '../../constants/themes.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import type { AccentColorId } from '../../types/faiza.ts';

interface ThemeStudioPopoverProps {
  compact?: boolean;
  align?: 'right' | 'left';
}

export const ThemeStudioPopover: React.FC<ThemeStudioPopoverProps> = ({
  compact = false,
  align = 'right',
}) => {
  const { preferences, updatePreferences, setActivePage } = useFaiza();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeTheme = getThemeColorMeta(preferences.accentColor);
  const isDark = preferences.theme !== 'light';

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleSelectColor = (id: AccentColorId) => {
    void updatePreferences({ accentColor: id });
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Open Theme & Color Studio"
        aria-expanded={open}
        title={`Theme: ${activeTheme.name} (${isDark ? 'Dark' : 'Light'})`}
        className={`inline-flex items-center gap-1.5 rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
          compact
            ? 'min-w-[40px] min-h-[40px] md:min-h-[36px] px-2.5 py-1.5'
            : 'min-h-[36px] px-2.5 py-1.5'
        } border-slate-200 dark:border-white/12 bg-white/90 dark:bg-[#0B101D] text-slate-700 dark:text-[#E2E8F5] hover:border-[var(--faiza-accent)]`}
      >
        <span
          className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/15 dark:border-white/25 shadow-sm"
          style={{
            background: `linear-gradient(135deg, ${activeTheme.primaryHex}, ${activeTheme.secondaryHex})`,
            boxShadow: `0 0 8px ${activeTheme.glowRgba}`,
          }}
        />
        <span className="hidden xl:inline text-xs font-medium max-w-[84px] truncate">
          {activeTheme.name.split(' ')[1] || activeTheme.name}
        </span>
      </button>

      {open && (
        <div
          className={`absolute ${
            align === 'right' ? 'right-0' : 'left-0'
          } mt-2 w-72 sm:w-80 rounded-2xl border border-slate-200 dark:border-white/15 bg-white/98 dark:bg-[#0B101D]/98 backdrop-blur-xl shadow-2xl p-3.5 z-50 space-y-3.5`}
          style={{
            boxShadow: isDark
              ? `0 22px 48px rgba(0, 0, 0, 0.65), 0 0 24px ${activeTheme.softRgba}`
              : `0 20px 44px rgba(15, 23, 42, 0.14), 0 0 18px ${activeTheme.softRgba}`,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Palette className="w-4 h-4 shrink-0" style={{ color: 'var(--faiza-accent-text)' }} />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-[#F4F6FF] truncate">
                  Theme Studio
                </p>
                <p className="text-[10px] text-slate-500 dark:text-[#9EA7BE] truncate">
                  {activeTheme.name} · {activeTheme.tagline}
                </p>
              </div>
            </div>

            <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-[#070810] border border-slate-200 dark:border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => void updatePreferences({ theme: 'dark' })}
                aria-label="Dark theme"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  isDark
                    ? 'bg-[#151C30] text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                <Moon className="w-3 h-3" />
                <span>Dark</span>
              </button>
              <button
                type="button"
                onClick={() => void updatePreferences({ theme: 'light' })}
                aria-label="Light theme"
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors ${
                  !isDark
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Sun className="w-3 h-3" />
                <span>Light</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-5 gap-2">
            {FAIZA_THEME_COLORS.map((t) => {
              const selected = preferences.accentColor === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectColor(t.id)}
                  title={`${t.name} — ${t.tagline}`}
                  aria-label={`Select ${t.name} color theme`}
                  className={`group flex flex-col items-center gap-1 p-1.5 rounded-xl border transition-all ${
                    selected
                      ? 'bg-slate-100 dark:bg-white/[0.08] border-[var(--faiza-accent)]'
                      : 'border-transparent hover:bg-slate-100/80 dark:hover:bg-white/[0.04]'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full border flex items-center justify-center transition-transform ${
                      selected
                        ? 'scale-105 border-white dark:border-white/90'
                        : 'border-black/15 dark:border-white/20 group-hover:scale-105'
                    }`}
                    style={{
                      background: `linear-gradient(135deg, ${t.primaryHex}, ${t.secondaryHex})`,
                      boxShadow: selected ? `0 0 12px ${t.glowRgba}` : undefined,
                    }}
                  >
                    {selected && (
                      <Check
                        className="w-3.5 h-3.5 stroke-[2.6]"
                        style={{ color: t.contrastText }}
                      />
                    )}
                  </span>
                  <span className="text-[10px] font-medium text-slate-600 dark:text-[#B8C1D6] truncate max-w-full">
                    {t.name.split(' ')[1] || t.name}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setActivePage('designlab');
              }}
              className="inline-flex items-center gap-1.5 text-[11px] font-medium hover:underline"
              style={{ color: 'var(--faiza-accent-text)' }}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Open Design Lab &amp; 5 HUDs</span>
            </button>
            <span className="text-[10px] font-mono text-slate-400 dark:text-[#7E88A3]">
              Live Sync
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
