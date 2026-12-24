import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  DEFAULT_ITACHI_RESEARCH_SETTINGS,
  normalizeItachiResearchSettings,
  type ItachiResearchSettings,
} from '../../types/research.ts';
import {
  loadLocalItachiSettings,
  loadPrivateCharacterImage,
  saveLocalItachiSettings,
} from '../../services/research/characterStorage.ts';
import { researchClient } from '../../services/research/researchClient.ts';
import { CharacterAppearanceSettings } from './CharacterAppearanceSettings.tsx';

interface ItachiSettingsSectionProps {
  userKey?: string | null;
  onOpenResearchHud?: () => void;
}

export const ItachiSettingsSection: React.FC<ItachiSettingsSectionProps> = ({
  userKey,
  onOpenResearchHud,
}) => {
  const [settings, setSettings] = useState<ItachiResearchSettings>(() =>
    loadLocalItachiSettings(userKey)
  );
  const [characterImageUrl, setCharacterImageUrl] = useState<string | null>(null);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    let cancelled = false;
    setSettings(loadLocalItachiSettings(userKey));
    void loadPrivateCharacterImage(userKey).then((stored) => {
      if (!cancelled) setCharacterImageUrl(stored?.dataUrl || null);
    });
    void researchClient.getSettings().then((remote) => {
      if (!cancelled && remote) {
        const merged = saveLocalItachiSettings(
          normalizeItachiResearchSettings({ ...DEFAULT_ITACHI_RESEARCH_SETTINGS, ...remote }),
          userKey
        );
        setSettings(merged);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [userKey]);

  const handleChange = useCallback(
    (patch: Partial<ItachiResearchSettings>) => {
      setSettings((prev) => {
        const next = normalizeItachiResearchSettings({ ...prev, ...patch });
        saveLocalItachiSettings(next, userKey);
        return next;
      });
    },
    [userKey]
  );

  const handleSave = useCallback(async () => {
    const saved = saveLocalItachiSettings(settingsRef.current, userKey);
    setSettings(saved);
    try {
      await researchClient.saveSettings(saved);
    } catch {
      // local settings already persisted safely
    }
  }, [userKey]);

  return (
    <section className="pt-4">
      <div className="rounded-xl border border-red-500/35 bg-[#090305] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-red-400">
              Itachi Research Appearance
            </p>
            <h3 className="mt-0.5 text-sm font-semibold text-red-50">
              HUD Theme &amp; Private Character Background
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Customize your research window theme, transparent character image, positioning, and animation intensity.
            </p>
          </div>
          {onOpenResearchHud && (
            <button
              type="button"
              onClick={onOpenResearchHud}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-red-100 border border-red-500/40 bg-red-500/15 hover:bg-red-500/25 transition-colors whitespace-nowrap"
            >
              Open Research HUD
            </button>
          )}
        </div>

        <CharacterAppearanceSettings
          settings={settings}
          userKey={userKey}
          characterImageUrl={characterImageUrl}
          onChange={handleChange}
          onSave={handleSave}
          onCharacterChanged={(url, fileName) => {
            setCharacterImageUrl(url);
            setSettings((prev) =>
              saveLocalItachiSettings(
                { ...prev, hasCharacterImage: Boolean(url), characterFileName: fileName },
                userKey
              )
            );
          }}
        />
      </div>
    </section>
  );
};
