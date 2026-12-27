import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Sparkles,
  UserRound,
} from 'lucide-react';
import {
  CHARACTER_ACCESSORY_PRESETS,
  CHARACTER_ARCHETYPE_PRESETS,
  CHARACTER_EXPRESSION_PRESETS,
  CHARACTER_HAIR_PRESETS,
  CHARACTER_OUTFIT_PRESETS,
  CHARACTER_POSE_PRESETS,
  COLOR_PALETTES,
  DEFAULT_REFERENCE_FIDELITY,
  LOGO_BACKGROUND_OPTIONS,
  LOGO_EFFECT_OPTIONS,
  LOGO_INDUSTRY_OPTIONS,
} from '../../services/logoStudio/logoPromptEngine.ts';
import type {
  LogoAspectRatio,
  LogoEffectId,
  LogoGenerationConfig,
  LogoGenerationResult,
  LogoProviderStatus,
  LogoVariationItem,
  ReferenceMode,
  UnifiedReferenceProfile,
} from '../../types/logoStudio.ts';

interface LogoGenerationPanelProps {
  config: LogoGenerationConfig;
  providers: LogoProviderStatus[];
  referenceCount: number;
  unifiedProfile: UnifiedReferenceProfile | null;
  isGenerating: boolean;
  generationError: string | null;
  generationAttempts: LogoGenerationResult['attempts'];
  lastResult: LogoGenerationResult | null;
  selectedVariationId: string | null;
  onSelectVariation: (variation: LogoVariationItem) => void;
  onChangeConfig: (patch: Partial<LogoGenerationConfig>) => void;
  onGenerate: () => void;
}

export const LogoGenerationPanel: React.FC<LogoGenerationPanelProps> = ({
  config,
  providers,
  referenceCount,
  unifiedProfile,
  isGenerating,
  generationError,
  generationAttempts,
  lastResult,
  selectedVariationId,
  onSelectVariation,
  onChangeConfig,
  onGenerate,
}) => {
  const isNonMascotRef = Boolean(unifiedProfile?.merged && unifiedProfile.merged.isMascotReference === false);
  const [showCharacter, setShowCharacter] = useState(!isNonMascotRef);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    if (isNonMascotRef) setShowCharacter(false);
  }, [isNonMascotRef]);

  const toggleEffect = (id: LogoEffectId) => {
    const exists = config.effects.includes(id);
    const next = exists
      ? config.effects.filter((e) => e !== id)
      : [...config.effects.slice(0, 5), id];
    onChangeConfig({ effects: next });
  };

  const applyPalette = (paletteId: string) => {
    const p = COLOR_PALETTES.find((x) => x.id === paletteId);
    if (!p) return;
    onChangeConfig({
      paletteId: p.id,
      primaryColor: p.primary,
      secondaryColor: p.secondary,
      glowColor: p.glow,
      backgroundColor: p.bgDark,
    });
  };

  const configuredProviders = providers.filter((p) => p.configured);
  const fidelity = config.referenceFidelity ?? DEFAULT_REFERENCE_FIDELITY;
  const refMode: ReferenceMode = config.referenceMode || 'strict-reference';
  const variationCount = config.variationCount || 1;
  const activeValidation =
    lastResult?.variations?.find((v) => v.id === selectedVariationId)?.fidelityValidation ||
    lastResult?.fidelityValidation ||
    null;

  return (
    <div className="space-y-4">
      {/* Brand Brief & Identity Inputs */}
      <div className="rounded-2xl bg-[#0C0F1A]/85 backdrop-blur-md border border-white/10 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1.5 block">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#CBD5E1]">
              Brand Name
            </span>
            <input
              type="text"
              maxLength={40}
              value={config.brandName}
              onChange={(e) => onChangeConfig({ brandName: e.target.value })}
              placeholder="e.g. VORTEX, FAIZA"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#06070B] border border-white/15 text-sm font-semibold text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#A855F7]"
            />
          </label>
          <label className="space-y-1.5 block">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#CBD5E1]">
              Tagline (Optional)
            </span>
            <input
              type="text"
              maxLength={60}
              value={config.tagline}
              onChange={(e) => onChangeConfig({ tagline: e.target.value })}
              placeholder="e.g. ESPORTS GAMING"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#06070B] border border-white/15 text-sm text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#22FF88]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="space-y-1 block">
            <span className="text-[11px] text-[#94A3B8]">Initials / Monogram</span>
            <input
              type="text"
              maxLength={6}
              value={config.initials || ''}
              onChange={(e) => onChangeConfig({ initials: e.target.value })}
              placeholder="e.g. FA, VX"
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#A855F7]"
            />
          </label>
          <label className="space-y-1 block sm:col-span-2">
            <span className="text-[11px] text-[#94A3B8]">Industry</span>
            <select
              value={config.industry || 'Esports & Gaming'}
              onChange={(e) => onChangeConfig({ industry: e.target.value })}
              className="w-full min-h-[42px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#A855F7]"
            >
              {LOGO_INDUSTRY_OPTIONS.map((ind) => (
                <option key={ind} value={ind}>{ind}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="space-y-1 block">
          <span className="text-[11px] text-[#94A3B8]">Symbol Description (Optional — guides exact emblem or icon)</span>
          <input
            type="text"
            maxLength={180}
            value={config.symbolDescription || ''}
            onChange={(e) => onChangeConfig({ symbolDescription: e.target.value })}
            placeholder="e.g. interlocking sharp F letter mark, minimalist eagle crest, armored cyber fox..."
            className="w-full min-h-[42px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#A855F7]"
          />
        </label>
      </div>

      {/* Reference Fidelity & Multi-Variation Controls */}
      <div className="rounded-2xl bg-[#0C0F1A]/85 backdrop-blur-md border border-[#A855F7]/30 p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#22FF88] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Reference Accuracy &amp; Variations</span>
          </h3>
          <span className="text-[11px] font-mono text-[#E2E8F0]">{fidelity}%</span>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span>Creative Freedom</span>
            <span>Strict Reference Match</span>
          </div>
          <input
            type="range"
            min={20}
            max={100}
            step={5}
            value={fidelity}
            onChange={(e) => {
              const val = Number(e.target.value);
              onChangeConfig({
                referenceFidelity: val,
                referenceMode: val >= 70 ? 'strict-reference' : val >= 40 ? 'balanced' : 'creative',
              });
            }}
            className="w-full accent-[#22FF88] cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'strict-reference', label: 'Strict Match' },
              { id: 'balanced', label: 'Balanced' },
              { id: 'creative', label: 'Creative' },
            ] as Array<{ id: ReferenceMode; label: string }>
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() =>
                onChangeConfig({
                  referenceMode: mode.id,
                  referenceFidelity: mode.id === 'strict-reference' ? 88 : mode.id === 'balanced' ? 60 : 35,
                })
              }
              className={`min-h-[40px] rounded-xl text-[11px] font-semibold border transition-colors ${
                refMode === mode.id
                  ? 'bg-[#22FF88]/15 border-[#22FF88] text-[#22FF88]'
                  : 'bg-[#06070B] border-white/10 text-[#94A3B8] hover:text-white'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1">
            <span className="text-[11px] text-[#94A3B8]">Number of Concepts</span>
            <div className="grid grid-cols-4 gap-1.5">
              {([1, 2, 3, 4] as const).map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => onChangeConfig({ variationCount: cnt })}
                  className={`min-h-[40px] rounded-xl text-xs font-semibold border transition-colors ${
                    variationCount === cnt
                      ? 'bg-[#A855F7]/25 border-[#A855F7] text-white'
                      : 'bg-[#06070B] border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {cnt}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-2 px-3 min-h-[44px] self-end rounded-xl bg-[#06070B] border border-white/10 cursor-pointer">
            <span className="text-[11px] text-[#E2E8F0] leading-tight">
              Hybrid Editable Text
              <span className="block text-[10px] text-[#94A3B8]">Keeps text exact in canvas</span>
            </span>
            <input
              type="checkbox"
              checked={config.useHybridTextPipeline !== false}
              onChange={(e) =>
                onChangeConfig({
                  useHybridTextPipeline: e.target.checked,
                  strictNoTextInArt: e.target.checked,
                })
              }
              className="accent-[#22FF88] w-4 h-4 shrink-0"
            />
          </label>
        </div>

        {referenceCount > 0 && (
          <p className="text-[11px] text-[#C084FC]">
            {referenceCount} reference image{referenceCount > 1 ? 's' : ''} queued for direct multimodal conditioning. Reference fidelity overrides generic templates.
          </p>
        )}
      </div>

      {/* Color Palette */}
      <div className="rounded-2xl bg-[#0C0F1A]/85 backdrop-blur-md border border-white/10 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#C084FC] flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5" />
            <span>Color Palette</span>
          </h3>
          <span className="text-[11px] text-[#94A3B8]">Pick preset or custom hex</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {COLOR_PALETTES.map((p) => {
            const active = config.paletteId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => applyPalette(p.id)}
                className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 transition-all ${
                  active
                    ? 'bg-[#171226] border-[#A855F7] text-white'
                    : 'bg-[#070910] border-white/10 text-[#CBD5E1] hover:border-white/25'
                }`}
              >
                <div className="flex -space-x-1 shrink-0">
                  <span
                    className="w-4 h-4 rounded-full border border-black"
                    style={{ backgroundColor: p.primary }}
                  />
                  <span
                    className="w-4 h-4 rounded-full border border-black"
                    style={{ backgroundColor: p.secondary }}
                  />
                </div>
                <span className="text-[11px] font-medium truncate">{p.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          {[
            { key: 'primaryColor' as const, label: 'Primary', value: config.primaryColor },
            { key: 'secondaryColor' as const, label: 'Secondary', value: config.secondaryColor },
            { key: 'glowColor' as const, label: 'Glow', value: config.glowColor },
          ].map((c) => (
            <label
              key={c.key}
              className="flex items-center gap-2 px-2.5 min-h-[44px] rounded-xl bg-[#06070B] border border-white/10 cursor-pointer"
            >
              <input
                type="color"
                value={c.value}
                onChange={(e) => onChangeConfig({ [c.key]: e.target.value, paletteId: 'custom' })}
                className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer shrink-0"
              />
              <span className="text-[11px] text-[#CBD5E1] truncate">{c.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Character Creator (auto-collapses for non-mascot logo references) */}
      <div className="rounded-2xl bg-[#0C0F1A]/85 backdrop-blur-md border border-white/10 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowCharacter((v) => !v)}
          className="w-full min-h-[48px] px-4 flex items-center justify-between text-left hover:bg-white/5 transition-colors"
        >
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#22FF88] flex items-center gap-2">
            <UserRound className="w-4 h-4" />
            <span>Character Options {isNonMascotRef ? '(Paused — Non-Mascot Ref)' : ''}</span>
          </span>
          {showCharacter ? (
            <ChevronUp className="w-4 h-4 text-[#94A3B8]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#94A3B8]" />
          )}
        </button>

        {showCharacter && (
          <div className="px-4 pb-4 pt-1 space-y-3 border-t border-white/5">
            {isNonMascotRef && (
              <p className="text-[11px] text-amber-300">
                Your uploaded reference was detected as a non-mascot logo mark, so these mascot fields will NOT override it unless you ask for a character in Symbol Description.
              </p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 block">
                <span className="text-[11px] text-[#94A3B8]">Character Archetype</span>
                <select
                  value={config.character.archetype}
                  onChange={(e) =>
                    onChangeConfig({ character: { ...config.character, archetype: e.target.value } })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#A855F7]"
                >
                  {CHARACTER_ARCHETYPE_PRESETS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="text-[11px] text-[#94A3B8]">Presentation</span>
                <select
                  value={config.character.genderPresentation}
                  onChange={(e) =>
                    onChangeConfig({
                      character: {
                        ...config.character,
                        genderPresentation: e.target.value as LogoGenerationConfig['character']['genderPresentation'],
                      },
                    })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#A855F7]"
                >
                  <option value="masculine">Masculine</option>
                  <option value="feminine">Feminine</option>
                  <option value="masked-anonymous">Masked / Anonymous</option>
                  <option value="neutral">Neutral / Emblem</option>
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="text-[11px] text-[#94A3B8]">Expression</span>
                <select
                  value={config.character.expression}
                  onChange={(e) =>
                    onChangeConfig({ character: { ...config.character, expression: e.target.value } })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#A855F7]"
                >
                  {CHARACTER_EXPRESSION_PRESETS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="text-[11px] text-[#94A3B8]">Hair Style</span>
                <select
                  value={config.character.hairStyle}
                  onChange={(e) =>
                    onChangeConfig({ character: { ...config.character, hairStyle: e.target.value } })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#A855F7]"
                >
                  {CHARACTER_HAIR_PRESETS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="text-[11px] text-[#94A3B8]">Outfit</span>
                <select
                  value={config.character.outfit}
                  onChange={(e) =>
                    onChangeConfig({ character: { ...config.character, outfit: e.target.value } })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#A855F7]"
                >
                  {CHARACTER_OUTFIT_PRESETS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="text-[11px] text-[#94A3B8]">Accessories</span>
                <select
                  value={config.character.accessories}
                  onChange={(e) =>
                    onChangeConfig({ character: { ...config.character, accessories: e.target.value } })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#A855F7]"
                >
                  {CHARACTER_ACCESSORY_PRESETS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="text-[11px] text-[#94A3B8]">Pose / Angle</span>
                <select
                  value={config.character.pose}
                  onChange={(e) =>
                    onChangeConfig({ character: { ...config.character, pose: e.target.value } })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#A855F7]"
                >
                  {CHARACTER_POSE_PRESETS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 block">
                <span className="text-[11px] text-[#94A3B8]">Mask / Visor Detail</span>
                <input
                  type="text"
                  maxLength={80}
                  value={config.character.maskOrVisor}
                  onChange={(e) =>
                    onChangeConfig({ character: { ...config.character, maskOrVisor: e.target.value } })
                  }
                  placeholder="e.g. Glowing slit visor"
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#A855F7]"
                />
              </label>
            </div>
          </div>
        )}
      </div>

      {/* Background & Effects */}
      <div className="rounded-2xl bg-[#0C0F1A]/85 backdrop-blur-md border border-white/10 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#CBD5E1]">
              Background Scene
            </span>
            <select
              value={config.backgroundStyle}
              onChange={(e) =>
                onChangeConfig({
                  backgroundStyle: e.target.value as LogoGenerationConfig['backgroundStyle'],
                })
              }
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white focus:outline-none focus:border-[#A855F7]"
            >
              {LOGO_BACKGROUND_OPTIONS.map((bg) => (
                <option key={bg.id} value={bg.id}>{bg.label}</option>
              ))}
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#CBD5E1]">
              Aspect Ratio
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(['1:1', '4:5', '16:9'] as LogoAspectRatio[]).map((ratio) => (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => onChangeConfig({ aspectRatio: ratio })}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold border transition-colors ${
                    config.aspectRatio === ratio
                      ? 'bg-[#A855F7]/25 border-[#A855F7] text-white'
                      : 'bg-[#06070B] border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {ratio}
                </button>
              ))}
            </div>
          </label>
        </div>

        <div className="space-y-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#CBD5E1]">
            Lighting &amp; Effects
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {LOGO_EFFECT_OPTIONS.map((eff) => {
              const active = config.effects.includes(eff.id);
              return (
                <button
                  key={eff.id}
                  type="button"
                  onClick={() => toggleEffect(eff.id)}
                  className={`min-h-[40px] px-2.5 rounded-xl text-[11px] font-medium border transition-all truncate ${
                    active
                      ? 'bg-[#22FF88]/15 border-[#22FF88]/70 text-[#22FF88]'
                      : 'bg-[#06070B] border-white/10 text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {eff.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Advanced Settings */}
      <div className="rounded-2xl bg-[#0C0F1A]/85 backdrop-blur-md border border-white/10 overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvanced((v) => !v)}
          className="w-full min-h-[48px] px-4 flex items-center justify-between text-left hover:bg-white/5 transition-colors"
        >
          <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#CBD5E1] flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#C084FC]" />
            <span>Advanced Prompt &amp; Quality</span>
          </span>
          {showAdvanced ? (
            <ChevronUp className="w-4 h-4 text-[#94A3B8]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#94A3B8]" />
          )}
        </button>

        {showAdvanced && (
          <div className="px-4 pb-4 pt-2 border-t border-white/5 space-y-3">
            <label className="space-y-1 block">
              <span className="text-[11px] text-[#94A3B8]">Custom Creative Notes (Optional)</span>
              <textarea
                rows={2}
                maxLength={380}
                value={config.customPromptNotes}
                onChange={(e) => onChangeConfig({ customPromptNotes: e.target.value })}
                placeholder="e.g. subtle metallic bevel, ultra-clean symmetrical negative space, bold geometric cuts..."
                className="w-full px-3 py-2.5 rounded-xl bg-[#06070B] border border-white/15 text-xs text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#A855F7] resize-none"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="flex items-center justify-between gap-2 px-3 min-h-[44px] rounded-xl bg-[#06070B] border border-white/10 cursor-pointer">
                <span className="text-xs text-[#E2E8F0]">Prefer Transparent PNG</span>
                <input
                  type="checkbox"
                  checked={config.preferTransparent}
                  onChange={(e) => onChangeConfig({ preferTransparent: e.target.checked })}
                  className="accent-[#22FF88] w-4 h-4"
                />
              </label>
              <label className="flex items-center justify-between gap-2 px-3 min-h-[44px] rounded-xl bg-[#06070B] border border-white/10 cursor-pointer">
                <span className="text-xs text-[#E2E8F0]">High-Res Quality (2K)</span>
                <input
                  type="checkbox"
                  checked={config.qualityTier === 'high'}
                  onChange={(e) =>
                    onChangeConfig({ qualityTier: e.target.checked ? 'high' : 'standard' })
                  }
                  className="accent-[#A855F7] w-4 h-4"
                />
              </label>
            </div>

            {configuredProviders.length > 0 && (
              <p className="text-[11px] text-[#94A3B8]">
                Active failover chain: {configuredProviders.map((p) => p.label).join(' → ')}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Generate CTA */}
      <button
        type="button"
        disabled={isGenerating}
        onClick={onGenerate}
        className="w-full min-h-[52px] px-5 rounded-2xl bg-gradient-to-r from-[#9333EA] via-[#A855F7] to-[#16A34A] hover:brightness-110 disabled:opacity-60 text-white text-sm font-bold tracking-wide flex items-center justify-center gap-2 shadow-[0_8px_28px_rgba(168,85,247,0.35)] transition-all active:scale-[0.99]"
      >
        {isGenerating ? (
          <Loader2 className="w-5 h-5 animate-spin" />
        ) : lastResult ? (
          <RefreshCw className="w-4 h-4" />
        ) : (
          <Sparkles className="w-5 h-5" />
        )}
        <span>
          {isGenerating
            ? variationCount > 1
              ? `Generating ${variationCount} Matched Concepts...`
              : referenceCount > 0
                ? 'Generating Reference-Matched Logo...'
                : 'Generating Original Logo...'
            : lastResult
              ? variationCount > 1
                ? `Regenerate ${variationCount} Concepts`
                : 'Regenerate Logo'
              : variationCount > 1
                ? `Generate ${variationCount} Logo Concepts`
                : 'AI Generate Logo'}
        </span>
      </button>

      {/* Honest Conditioning & Validation Report */}
      {lastResult && !generationError && (
        <div className="rounded-2xl bg-[#0C0F1A]/90 border border-white/10 p-3.5 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#22FF88] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {lastResult.provider} ({lastResult.model})
                {lastResult.attemptsCount > 1 ? ` · Attempt ${lastResult.attemptsCount}` : ''}
              </span>
            </span>
            <span
              className={`text-[10px] px-2 py-0.5 rounded-md border font-medium ${
                lastResult.conditioningMode === 'multimodal-image'
                  ? 'border-[#22FF88]/40 bg-[#22FF88]/10 text-[#22FF88]'
                  : lastResult.conditioningMode === 'text-profile-only'
                    ? 'border-amber-400/40 bg-amber-500/10 text-amber-300'
                    : 'border-white/15 bg-white/5 text-[#94A3B8]'
              }`}
            >
              {lastResult.conditioningMode === 'multimodal-image'
                ? `Image-Conditioned (${lastResult.referenceCountUsed} ref)`
                : lastResult.conditioningMode === 'text-profile-only'
                  ? 'Text-Profile Fallback'
                  : 'Prompt Only'}
            </span>
          </div>

          {activeValidation && (
            <div className="space-y-2 border-t border-white/10 pt-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#E2E8F0]">Reference Fidelity Check</span>
                <span className={activeValidation.passed ? 'text-[#22FF88] font-mono' : 'text-amber-300 font-mono'}>
                  {activeValidation.overallConsistency}% {activeValidation.passed ? 'PASS' : 'NEEDS TUNE'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { label: 'Style', val: activeValidation.styleSimilarity },
                  { label: 'Composition', val: activeValidation.compositionSimilarity },
                  { label: 'Color', val: activeValidation.colorSimilarity },
                  { label: 'Symbol', val: activeValidation.symbolStyleSimilarity },
                  { label: 'Typography', val: activeValidation.typographySimilarity },
                  { label: 'Overall', val: activeValidation.overallConsistency },
                ].map((metric) => (
                  <div key={metric.label} className="space-y-1">
                    <div className="flex justify-between text-[10px] text-[#94A3B8]">
                      <span>{metric.label}</span>
                      <span className="font-mono text-[#E2E8F0]">{metric.val}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${metric.val}%`,
                          backgroundColor: metric.val >= 70 ? '#22FF88' : metric.val >= 50 ? '#F59E0B' : '#EF4444',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              {activeValidation.issues.length > 0 && (
                <ul className="text-[10px] text-amber-200/90 list-disc pl-4 space-y-0.5">
                  {activeValidation.issues.map((iss, idx) => (
                    <li key={idx}>{iss}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {lastResult.variations && lastResult.variations.length > 1 && (
            <div className="space-y-2 border-t border-white/10 pt-2.5">
              <span className="text-[11px] font-semibold text-[#CBD5E1]">
                Generated Concepts — click to load into editor
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {lastResult.variations.map((v) => {
                  const active = v.id === selectedVariationId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onSelectVariation(v)}
                      className={`rounded-xl overflow-hidden border text-left transition-all ${
                        active
                          ? 'border-[#22FF88] ring-1 ring-[#22FF88]/40 bg-[#111A16]'
                          : 'border-white/10 hover:border-white/30 bg-[#06070B]'
                      }`}
                    >
                      <div className="aspect-square bg-black">
                        <img
                          src={v.imageDataUrl}
                          alt={v.conceptNote}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="p-1.5 flex items-center justify-between gap-1 text-[10px]">
                        <span className="truncate text-[#E2E8F0]">{v.conceptNote}</span>
                        {v.fidelityValidation && (
                          <span className="font-mono text-[#22FF88] shrink-0">
                            {v.fidelityValidation.overallConsistency}%
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {generationError && (
        <div className="rounded-2xl bg-rose-950/55 border border-rose-500/45 p-3.5 space-y-2 text-xs text-rose-100">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{generationError}</span>
          </div>
          {generationAttempts.length > 0 && (
            <ul className="pl-6 space-y-1 text-[11px] text-rose-200/90 list-disc">
              {generationAttempts.map((a, idx) => (
                <li key={`${a.provider}-${a.model}-${idx}`}>
                  {a.provider} / {a.model}: {a.reason || a.status}
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] text-[#CBD5E1] pt-1">
            Tip: Ensure a valid Gemini image key is configured for direct reference image conditioning, or start with any Vector Emblem in the Gallery.
          </p>
        </div>
      )}
    </div>
  );
};
