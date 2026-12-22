import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Moon, Palette, Shuffle, Sliders, Sparkles, Sun } from 'lucide-react';
import {
  FAIZA_THEME_COLORS,
  THEME_COLOR_CATEGORIES,
  THEME_MOOD_PRESETS,
  getRandomThemeColor,
  getThemeColorMeta,
  type ThemeColorCategory,
  type ThemeMoodPreset,
} from '../../constants/themes.ts';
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
  const [selectedCategory, setSelectedCategory] = useState<'all' | ThemeColorCategory>('all');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const activeTheme = getThemeColorMeta(preferences.accentColor);
  const isDark = preferences.theme !== 'light';

  const visibleThemes = useMemo(() => {
    if (selectedCategory === 'all') return FAIZA_THEME_COLORS;
    return FAIZA_THEME_COLORS.filter((t) => t.category === selectedCategory);
  }, [selectedCategory]);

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

  const handleShuffle = () => {
    const next = getRandomThemeColor(preferences.accentColor);
    void updatePreferences({ accentColor: next.id });
  };

  const handleApplyPreset = (preset: ThemeMoodPreset) => {
    void updatePreferences({ accentColor: preset.accentColor, theme: preset.theme });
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
        <span className="hidden xl:inline text-xs font-medium max-w-[90px] truncate">
          {activeTheme.name.split(' ')[1] || activeTheme.name}
        </span>
      </button>

      {open && (
        <div
          className={`absolute ${
            align === 'right' ? 'right-0' : 'left-0'
          } mt-2 w-[310px] sm:w-[360px] max-w-[calc(100vw-1.5rem)] max-h-[82dvh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-white/15 bg-white/98 dark:bg-[#0B101D]/98 backdrop-blur-xl shadow-2xl p-3.5 z-50 space-y-3.5`}
          style={{
            boxShadow: isDark
              ? `0 22px 48px rgba(0, 0, 0, 0.65), 0 0 24px ${activeTheme.softRgba}`
              : `0 20px 44px rgba(15, 23, 42, 0.14), 0 0 18px ${activeTheme.softRgba}`,
          }}
        >
          {/* Header + Dark/Light Switch */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Palette className="w-4 h-4 shrink-0" style={{ color: 'var(--faiza-accent-text)' }} />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-[#F4F6FF] truncate">
                  Theme Studio · {FAIZA_THEME_COLORS.length}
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

          {/* Live Mini Preview Card */}
          <div
            className="rounded-xl border p-3 space-y-2 transition-all"
            style={{
              background: isDark
                ? `linear-gradient(145deg, ${activeTheme.surfaceTintDark}, rgba(7, 9, 17, 0.92))`
                : `linear-gradient(145deg, ${activeTheme.surfaceTintLight}, rgba(255, 255, 255, 0.96))`,
              borderColor: isDark ? `${activeTheme.primaryHex}45` : `${activeTheme.lightPrimaryHex}35`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-6 h-6 rounded-full shrink-0 border border-white/30"
                  style={{
                    background: `linear-gradient(135deg, ${activeTheme.secondaryHex}, ${activeTheme.primaryHex})`,
                    boxShadow: `0 0 12px ${activeTheme.glowRgba}`,
                  }}
                />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-900 dark:text-[#F4F6FF] truncate">
                    Live Preview
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-[#9EA7BE] truncate">
                    {activeTheme.primaryHex} · {isDark ? 'Dark' : 'Light'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleShuffle}
                aria-label="Shuffle theme color"
                title="Jump to a random theme color"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-transform active:scale-95 shrink-0"
                style={{
                  background: `linear-gradient(135deg, ${activeTheme.secondaryHex}, ${activeTheme.primaryHex})`,
                  color: activeTheme.contrastText,
                  boxShadow: `0 4px 14px ${activeTheme.glowRgba}`,
                }}
              >
                <Shuffle className="w-3 h-3" />
                <span>Shuffle</span>
              </button>
            </div>
            <div
              className="rounded-lg px-2.5 py-1.5 text-[11px] border"
              style={{
                backgroundColor: isDark ? 'rgba(15, 23, 42, 0.7)' : 'rgba(255, 255, 255, 0.85)',
                borderColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.08)',
              }}
            >
              <span
                className="font-semibold"
                style={{ color: isDark ? activeTheme.primaryHex : activeTheme.lightPrimaryHex }}
              >
                FAIZA:{' '}
              </span>
              <span className="text-slate-700 dark:text-[#DCE3F5]">
                Theme tuned to {activeTheme.name}.
              </span>
            </div>
          </div>

          {/* One-Tap Mood Presets */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" style={{ color: 'var(--faiza-accent-text)' }} />
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-[#9EA7BE]">
                Mood Presets
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {THEME_MOOD_PRESETS.map((preset) => {
                const presetMeta = getThemeColorMeta(preset.accentColor);
                const activePreset =
                  preferences.accentColor === preset.accentColor &&
                  (preferences.theme !== 'light' ? 'dark' : 'light') === preset.theme;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    title={preset.description}
                    className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border text-left transition-all ${
                      activePreset
                        ? 'bg-slate-900 text-white dark:bg-white/[0.12] border-transparent'
                        : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] text-slate-700 dark:text-[#CBD5EA] hover:border-[var(--faiza-accent)]'
                    }`}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                      style={{
                        background: `linear-gradient(135deg, ${presetMeta.primaryHex}, ${presetMeta.secondaryHex})`,
                      }}
                    />
                    <span className="text-[10px] font-medium truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Category Filters */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
            {THEME_COLOR_CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-2.5 py-1 rounded-md text-[10px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    isSelected
                      ? 'text-slate-950'
                      : 'text-slate-500 dark:text-[#9EA7BE] bg-slate-100 dark:bg-white/[0.04] hover:text-slate-900 dark:hover:text-white'
                  }`}
                  style={
                    isSelected
                      ? {
                          background: `linear-gradient(135deg, ${activeTheme.secondaryHex}, ${activeTheme.primaryHex})`,
                          color: activeTheme.contrastText,
                        }
                      : undefined
                  }
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Swatch Grid */}
          <div className="grid grid-cols-5 sm:grid-cols-6 gap-1.5">
            {visibleThemes.map((t) => {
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
                  <span className="text-[9px] font-medium text-slate-600 dark:text-[#B8C1D6] truncate max-w-full">
                    {t.name.split(' ')[1] || t.name}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Footer */}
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
