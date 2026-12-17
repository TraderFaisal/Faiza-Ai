import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Maximize2,
  Minimize2,
  Monitor,
  Palette,
  Sliders,
  Smartphone,
} from 'lucide-react';
import { FAIZA_THEME_COLORS, getThemeColorMeta } from '../../constants/themes.ts';
import { CinematicJarvisLayout } from '../../components/HUD/layouts/CinematicJarvisLayout.tsx';
import { CommandCenterLayout } from '../../components/HUD/layouts/CommandCenterLayout.tsx';
import { MinimalFuturisticLayout } from '../../components/HUD/layouts/MinimalFuturisticLayout.tsx';
import { NeuralCoreLayout } from '../../components/HUD/layouts/NeuralCoreLayout.tsx';
import { SentinelCommandLayout } from '../../components/HUD/layouts/SentinelCommandLayout.tsx';
import { UI_DESIGN_OPTIONS, type UiDesignMeta } from '../../components/HUD/hudHelpers.ts';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import type { AccentColorId, UiDesignId } from '../../types/faiza.ts';

const renderDesignPreview = (id: UiDesignId, compact = true) => {
  switch (id) {
    case 'minimal':
      return <MinimalFuturisticLayout compactPreview={compact} />;
    case 'neural':
      return <NeuralCoreLayout compactPreview={compact} />;
    case 'command':
      return <CommandCenterLayout compactPreview={compact} />;
    case 'sentinel':
      return <SentinelCommandLayout compactPreview={compact} />;
    case 'cinematic':
    default:
      return <CinematicJarvisLayout compactPreview={compact} />;
  }
};

export const DesignLabPage: React.FC = () => {
  const { preferences, updatePreferences, setActivePage } = useFaiza();
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile'>('desktop');
  const [fullscreenDesign, setFullscreenDesign] = useState<UiDesignMeta | null>(null);
  const [savingId, setSavingId] = useState<UiDesignId | null>(null);

  const [savingThemeId, setSavingThemeId] = useState<AccentColorId | null>(null);
  const activeThemeMeta = getThemeColorMeta(preferences.accentColor);

  const handleSelectDesign = async (design: UiDesignMeta) => {
    setSavingId(design.id);
    try {
      await updatePreferences({ uiDesign: design.id });
      setFullscreenDesign(null);
      setActivePage('hud');
    } finally {
      setSavingId(null);
    }
  };

  const handleSelectThemeColor = async (colorId: AccentColorId) => {
    setSavingThemeId(colorId);
    try {
      await updatePreferences({ accentColor: colorId });
    } finally {
      setSavingThemeId(null);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#070911] p-4 sm:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Design Lab Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActivePage('hud')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA]"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <span
                className="font-mono text-[11px] tracking-[0.18em]"
                style={{ color: 'var(--faiza-accent-text)' }}
              >
                UI DESIGN LAB · LIVE INTERCHANGEABLE WORKSPACES
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-[#EAF0FA]">
              Choose FAIZA’s Interface Architecture
            </h1>
            <p className="text-sm text-slate-500 dark:text-[#8E9BB2]">
              Preview all 5 live JARVIS interfaces in desktop or mobile view, inspect fullscreen, and switch your active UI anytime.
            </p>
          </div>

          {/* Desktop / Mobile Viewport Toggle */}
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0C1220] border border-slate-200 dark:border-white/10 self-start">
            <button
              type="button"
              onClick={() => setViewportMode('desktop')}
              style={
                viewportMode === 'desktop'
                  ? {
                      backgroundColor: 'var(--faiza-accent-soft)',
                      borderColor: 'var(--faiza-accent)',
                      color: 'var(--faiza-accent-text)',
                    }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                viewportMode === 'desktop'
                  ? ''
                  : 'border-transparent text-slate-500 dark:text-[#8E9BB2]'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Desktop View</span>
            </button>
            <button
              type="button"
              onClick={() => setViewportMode('mobile')}
              style={
                viewportMode === 'mobile'
                  ? {
                      backgroundColor: 'var(--faiza-accent-soft)',
                      borderColor: 'var(--faiza-accent)',
                      color: 'var(--faiza-accent-text)',
                    }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                viewportMode === 'mobile'
                  ? ''
                  : 'border-transparent text-slate-500 dark:text-[#8E9BB2]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Mobile View</span>
            </button>
          </div>
        </div>

        {/* 10 UI Theme Colors Studio */}
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0C1220] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4" style={{ color: activeThemeMeta.primaryHex }} />
                <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-[#EAF0FA]">
                  10 UI Theme Colors
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                Select any color atmosphere to restyle FAIZA’s Core Orb, HUD highlights, navigation accents, and voice dock live.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {(['dark', 'light'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => void updatePreferences({ theme: mode })}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize border transition-colors whitespace-nowrap shrink-0 ${
                    preferences.theme === mode
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-[#070911] border-transparent'
                      : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-600 dark:text-[#8E9BB2]'
                  }`}
                >
                  {mode} Canvas
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {FAIZA_THEME_COLORS.map((themeItem) => {
              const isSelected = preferences.accentColor === themeItem.id;
              return (
                <button
                  key={themeItem.id}
                  type="button"
                  disabled={savingThemeId === themeItem.id}
                  onClick={() => void handleSelectThemeColor(themeItem.id)}
                  style={
                    isSelected
                      ? {
                          borderColor: themeItem.primaryHex,
                          boxShadow: `0 0 20px ${themeItem.glowRgba}`,
                        }
                      : undefined
                  }
                  className={`group p-3 rounded-xl border text-left transition-all flex flex-col gap-2 ${
                    isSelected
                      ? 'bg-slate-900 text-white dark:bg-[#131A2F]'
                      : 'bg-white dark:bg-[#070911] border-slate-200 dark:border-white/10 text-slate-700 dark:text-[#CBD5EA] hover:border-slate-300 dark:hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="w-7 h-7 rounded-lg border border-white/20 shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${themeItem.primaryHex} 0%, ${themeItem.secondaryHex} 100%)`,
                      }}
                    />
                    {isSelected && (
                      <span
                        className="inline-flex items-center justify-center w-5 h-5 rounded-full"
                        style={{
                          backgroundColor: themeItem.primaryHex,
                          color: themeItem.contrastText,
                        }}
                      >
                        <Check className="w-3 h-3" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{themeItem.name}</p>
                    <p className="text-[11px] opacity-70 truncate">{themeItem.tagline}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 5 Live Interactive Design Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {UI_DESIGN_OPTIONS.map((opt) => {
            const isActive = (preferences.uiDesign || 'sentinel') === opt.id;
            return (
              <section
                key={opt.id}
                style={
                  isActive
                    ? {
                        borderColor: activeThemeMeta.primaryHex,
                        boxShadow: `0 0 24px ${activeThemeMeta.softRgba}`,
                      }
                    : undefined
                }
                className={`rounded-2xl border bg-slate-50/70 dark:bg-[#0C1220] overflow-hidden flex flex-col transition-colors ${
                  isActive
                    ? ''
                    : 'border-slate-200 dark:border-white/10'
                }`}
              >
                {/* Live Component Preview Frame */}
                <div className="relative h-72 sm:h-80 bg-[#05070D] border-b border-slate-200 dark:border-white/10 flex items-center justify-center p-3 overflow-hidden">
                  <div
                    className={`h-full flex flex-col rounded-xl overflow-hidden border border-white/15 shadow-2xl transition-all duration-300 ${
                      viewportMode === 'mobile' ? 'w-56' : 'w-full'
                    }`}
                  >
                    {renderDesignPreview(opt.id, true)}
                  </div>

                  <button
                    type="button"
                    onClick={() => setFullscreenDesign(opt)}
                    className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[#070911]/85 text-[#EAF0FA] border border-white/15 hover:border-[var(--faiza-accent)] backdrop-blur-sm transition-colors"
                  >
                    <Maximize2 className="w-3 h-3" style={{ color: activeThemeMeta.primaryHex }} />
                    <span>Fullscreen Preview</span>
                  </button>
                </div>

                {/* Details & Actions */}
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-mono text-[11px] tracking-[0.16em]"
                        style={{ color: opt.accentHex }}
                      >
                        {opt.optionLabel.toUpperCase()} · {opt.tagline.toUpperCase()}
                      </span>
                      {isActive && (
                        <span
                          className="font-mono text-[11px] inline-flex items-center gap-1"
                          style={{ color: 'var(--faiza-accent-text)' }}
                        >
                          <Check className="w-3.5 h-3.5" />
                          ACTIVE
                        </span>
                      )}
                    </div>

                    <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-[#EAF0FA]">
                      {opt.name}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-[#8E9BB2] leading-relaxed">
                      {opt.description}
                    </p>

                    <ul className="pt-1 space-y-1 text-xs text-slate-500 dark:text-[#8E9BB2]">
                      {opt.highlights.map((h) => (
                        <li key={h} className="flex items-center gap-2">
                          <span
                            className="w-1.5 h-1.5 rounded-full shrink-0"
                            style={{ backgroundColor: opt.accentHex }}
                          />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleSelectDesign(opt)}
                      disabled={savingId === opt.id}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                        isActive
                          ? 'faiza-theme-btn hover:opacity-95'
                          : 'bg-slate-900 text-white dark:bg-[#141A2E] border border-slate-200 dark:border-white/15 hover:border-[var(--faiza-accent)]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {savingId === opt.id
                          ? 'Applying...'
                          : isActive
                            ? 'Open Active HUD'
                            : 'Select Design'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFullscreenDesign(opt)}
                      className="px-3.5 py-2.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 text-slate-700 dark:text-[#EAF0FA] hover:border-[#77DDF7]/50"
                    >
                      Preview
                    </button>

                    <button
                      type="button"
                      onClick={() => setActivePage('settings')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 text-slate-600 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA]"
                    >
                      <Sliders className="w-3.5 h-3.5" />
                      <span>Customize</span>
                    </button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      </div>

      {/* Fullscreen Interactive Live Preview Modal */}
      {fullscreenDesign && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Fullscreen preview: ${fullscreenDesign.name}`}
          className="fixed inset-0 z-50 bg-[#05070D] flex flex-col"
        >
          <div className="h-14 shrink-0 border-b border-white/10 bg-[#070911] px-4 sm:px-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setFullscreenDesign(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-white/15 text-[#EAF0FA] hover:border-[#77DDF7]"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Exit Preview</span>
              </button>
              <div className="min-w-0">
                <p className="font-mono text-xs text-[#77DDF7] truncate">
                  {fullscreenDesign.optionLabel.toUpperCase()} · {fullscreenDesign.name}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="hidden sm:inline-flex items-center gap-1 p-1 rounded-lg bg-[#0C1220] border border-white/10">
                <button
                  type="button"
                  onClick={() => setViewportMode('desktop')}
                  className={`px-2.5 py-1 rounded text-xs ${
                    viewportMode === 'desktop' ? 'bg-[#17112A] text-[#77DDF7]' : 'text-[#8E9BB2]'
                  }`}
                >
                  Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setViewportMode('mobile')}
                  className={`px-2.5 py-1 rounded text-xs ${
                    viewportMode === 'mobile' ? 'bg-[#17112A] text-[#B78CFF]' : 'text-[#8E9BB2]'
                  }`}
                >
                  Mobile
                </button>
              </div>

              <button
                type="button"
                onClick={() => void handleSelectDesign(fullscreenDesign)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-[#77DDF7] text-[#070911] hover:bg-[#9ae7fb]"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Select Design</span>
              </button>
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center p-2 sm:p-6 overflow-hidden">
            <div
              className={`h-full flex flex-col overflow-hidden rounded-2xl border border-white/15 shadow-2xl transition-all duration-300 ${
                viewportMode === 'mobile' ? 'w-full max-w-[390px]' : 'w-full'
              }`}
            >
              {renderDesignPreview(fullscreenDesign.id, false)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
