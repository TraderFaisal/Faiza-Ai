import React, { useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_CHARACTER_APPEARANCE,
  getResearchThemePalette,
  type ItachiResearchSettings,
  type ResearchAnimationIntensity,
  type ResearchThemeId,
} from '../../types/research.ts';
import {
  notifyCharacterImageChanged,
  removePrivateCharacterImage,
  savePrivateCharacterImage,
} from '../../services/research/characterStorage.ts';

interface CharacterAppearanceSettingsProps {
  settings: ItachiResearchSettings;
  userKey?: string | null;
  characterImageUrl: string | null;
  onChange: (patch: Partial<ItachiResearchSettings>) => void;
  onSave: () => Promise<void> | void;
  onCharacterChanged: (nextUrl: string | null, fileName: string | null) => void;
  compact?: boolean;
}

const THEME_OPTIONS: ResearchThemeId[] = ['classic', 'itachi_gold', 'itachi_sharingan'];
const INTENSITY_OPTIONS: Array<{ id: ResearchAnimationIntensity; label: string }> = [
  { id: 'low', label: 'Low' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'high', label: 'High' },
];

export const CharacterAppearanceSettings: React.FC<CharacterAppearanceSettingsProps> = ({
  settings,
  userKey,
  characterImageUrl,
  onChange,
  onSave,
  onCharacterChanged,
  compact = false,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const palette = getResearchThemePalette(settings.uiTheme);

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError(null);
    setBusy(true);
    try {
      const stored = await savePrivateCharacterImage(file, userKey);
      onCharacterChanged(stored.dataUrl, stored.fileName);
      onChange({
        hasCharacterImage: true,
        characterFileName: stored.fileName,
        showCharacter: true,
      });
      notifyCharacterImageChanged();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not load image.');
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setUploadError(null);
    setBusy(true);
    try {
      await removePrivateCharacterImage(userKey);
      onCharacterChanged(null, null);
      onChange({ hasCharacterImage: false, characterFileName: null });
      notifyCharacterImageChanged();
    } finally {
      setBusy(false);
    }
  };

  const handleResetPosition = () => {
    onChange({
      opacity: DEFAULT_CHARACTER_APPEARANCE.opacity,
      scale: DEFAULT_CHARACTER_APPEARANCE.scale,
      posX: DEFAULT_CHARACTER_APPEARANCE.posX,
      posY: DEFAULT_CHARACTER_APPEARANCE.posY,
      blur: DEFAULT_CHARACTER_APPEARANCE.blur,
      autoDimOnMobile: DEFAULT_CHARACTER_APPEARANCE.autoDimOnMobile,
    });
  };

  const handleSave = async () => {
    setBusy(true);
    try {
      await onSave();
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 1800);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={compact ? 'space-y-4' : 'space-y-5'}>
      {/* UI Theme Selector */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.08em]" style={{ color: palette.textMuted }}>
            UI Theme
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {THEME_OPTIONS.map((themeId) => {
            const tp = getResearchThemePalette(themeId);
            const active = settings.uiTheme === themeId;
            return (
              <button
                key={themeId}
                type="button"
                onClick={() => onChange({ uiTheme: themeId })}
                className="p-3 rounded-xl border text-left transition-all"
                style={{
                  borderColor: active ? tp.accent : 'rgba(255,255,255,0.12)',
                  backgroundColor: active ? tp.accentSoft : 'rgba(255,255,255,0.03)',
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-semibold text-white">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: tp.accent }}
                    />
                    {tp.label}
                  </span>
                  {active && <Check className="w-3.5 h-3.5" style={{ color: tp.accent }} />}
                </div>
                <p className="mt-1 text-[11px] text-white/60 leading-snug">{tp.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Private Transparent Character Upload */}
      <div
        className="rounded-xl border p-3.5 space-y-3"
        style={{ borderColor: palette.border, backgroundColor: palette.surfaceBg }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">Character Background</p>
            <p className="text-xs text-white/65 mt-0.5 leading-relaxed">
              Stored privately on this device only. Transparent PNG recommended (JPG/WebP up to 6 MB). Leave empty for a clean dark background.
            </p>
          </div>
          {characterImageUrl && (
            <div className="w-12 h-12 rounded-lg border border-white/15 bg-black/50 overflow-hidden shrink-0 flex items-center justify-center">
              <img src={characterImageUrl} alt="Uploaded character preview" className="w-full h-full object-contain" />
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => void handleFilePicked(e)}
          className="hidden"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white border transition-colors hover:bg-white/10 disabled:opacity-50 whitespace-nowrap"
            style={{ borderColor: palette.accent, backgroundColor: palette.accentSoft }}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{characterImageUrl ? 'Replace Character' : 'Upload Character'}</span>
          </button>

          <button
            type="button"
            disabled={!characterImageUrl}
            onClick={() => onChange({ showCharacter: !settings.showCharacter })}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-white/90 border border-white/15 hover:bg-white/10 disabled:opacity-40 whitespace-nowrap"
          >
            {settings.showCharacter ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{settings.showCharacter ? 'Hide Character' : 'Show Character'}</span>
          </button>

          {characterImageUrl && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRemove()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-rose-200 border border-rose-500/35 hover:bg-rose-500/15 disabled:opacity-50 whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Remove</span>
            </button>
          )}
        </div>

        {settings.characterFileName && characterImageUrl && (
          <p className="text-[11px] text-white/55 truncate">Active file: {settings.characterFileName}</p>
        )}

        {uploadError && (
          <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
            {uploadError}
          </p>
        )}
      </div>

      {/* Sliders Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <SliderControl
          label="Character Opacity"
          value={settings.opacity}
          min={0}
          max={100}
          unit="%"
          accent={palette.accent}
          onChange={(v) => onChange({ opacity: v })}
        />
        <SliderControl
          label="Character Size"
          value={settings.scale}
          min={40}
          max={180}
          unit="%"
          accent={palette.accent}
          onChange={(v) => onChange({ scale: v })}
        />
        <SliderControl
          label="Horizontal Position"
          value={settings.posX}
          min={-45}
          max={45}
          unit="%"
          accent={palette.accent}
          onChange={(v) => onChange({ posX: v })}
        />
        <SliderControl
          label="Vertical Position"
          value={settings.posY}
          min={-35}
          max={35}
          unit="%"
          accent={palette.accent}
          onChange={(v) => onChange({ posY: v })}
        />
        <SliderControl
          label="Character Blur"
          value={settings.blur}
          min={0}
          max={16}
          step={0.5}
          unit="px"
          accent={palette.accent}
          onChange={(v) => onChange({ blur: v })}
        />
        <SliderControl
          label="Research Panel Opacity"
          value={settings.researchPanelOpacity}
          min={45}
          max={98}
          unit="%"
          accent={palette.accent}
          onChange={(v) => onChange({ researchPanelOpacity: v })}
        />
      </div>

      {/* Animation Intensity & Toggles */}
      <div className="space-y-3 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium text-white/85">Animation Intensity</span>
          <div className="inline-flex rounded-lg border border-white/15 overflow-hidden bg-black/30">
            {INTENSITY_OPTIONS.map((opt) => {
              const active = settings.animationIntensity === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({ animationIntensity: opt.id })}
                  className="px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap"
                  style={
                    active
                      ? { backgroundColor: palette.accentSoft, color: palette.accent }
                      : { color: 'rgba(255,255,255,0.68)' }
                  }
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <ToggleRow
          label="HUD Visual Effects"
          description="Animated corner brackets, scan grid, and Sharingan aura"
          checked={settings.hudEffectsEnabled}
          accent={palette.accent}
          onChange={(checked) => onChange({ hudEffectsEnabled: checked })}
        />
        <ToggleRow
          label="Auto-Dim Character on Mobile"
          description="Lowers character opacity on small screens for easier reading"
          checked={settings.autoDimOnMobile}
          accent={palette.accent}
          onChange={(checked) => onChange({ autoDimOnMobile: checked })}
        />
        <ToggleRow
          label="Reduced Motion"
          description="Pauses continuous rotation and pulsing effects"
          checked={settings.reducedMotion}
          accent={palette.accent}
          onChange={(checked) => onChange({ reducedMotion: checked })}
        />
        <ToggleRow
          label="Itachi Research Mode"
          description="Enables the Itachi Sharingan Research HUD; disabling restores standard view"
          checked={settings.researchModeEnabled}
          accent={palette.accent}
          onChange={(checked) => onChange({ researchModeEnabled: checked })}
        />
        <ToggleRow
          label="Floating Sharingan Icon"
          description="Shows a draggable Sharingan shortcut across FAIZA pages"
          checked={settings.floatingIconEnabled}
          accent={palette.accent}
          onChange={(checked) => onChange({ floatingIconEnabled: checked })}
        />
      </div>

      {/* Footer Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
        <button
          type="button"
          onClick={handleResetPosition}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-white/80 border border-white/15 hover:bg-white/10 whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Position</span>
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white border transition-colors hover:opacity-95 disabled:opacity-50 whitespace-nowrap"
          style={{ borderColor: palette.accent, backgroundColor: palette.accent }}
        >
          {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
          <span>{savedNotice ? 'Saved' : 'Save Appearance'}</span>
        </button>
      </div>
    </div>
  );
};

interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  accent: string;
  onChange: (val: number) => void;
}

const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  accent,
  onChange,
}) => (
  <label className="block space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="text-white/80">{label}</span>
      <span className="font-mono text-[11px] tabular-nums" style={{ color: accent }}>
        {value}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full h-1.5 rounded-full cursor-pointer accent-red-500"
      style={{ accentColor: accent }}
    />
  </label>
);

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  accent: string;
  onChange: (checked: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ label, description, checked, accent, onChange }) => (
  <div className="flex items-center justify-between gap-3 py-1">
    <div className="min-w-0">
      <p className="text-xs font-medium text-white/90">{label}</p>
      <p className="text-[11px] text-white/55 leading-snug">{description}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="relative w-10 h-5 rounded-full shrink-0 transition-colors border"
      style={{
        backgroundColor: checked ? accent : 'rgba(255,255,255,0.12)',
        borderColor: checked ? accent : 'rgba(255,255,255,0.2)',
      }}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-3.5 h-3.5 rounded-full bg-white transition-transform ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);
