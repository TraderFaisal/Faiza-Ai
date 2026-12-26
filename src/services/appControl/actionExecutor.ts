import type {
  AppControlContextState,
  AppControlExecutionResult,
  ModalTargetId,
  ParsedAppControlCommand,
  PendingSensitiveConfirmation,
  SensitiveActionId,
  SettingsTabId,
} from '../../types/appControl.ts';
import type { AppPage, AvatarVisualMode, UserPreferences } from '../../types/faiza.ts';
import { getFeatureById, resolveFeatureAvailability } from './featureRegistry.ts';
import {
  getSensitiveActionById,
  getSettingById,
  stepSettingValue,
  validateSettingValue,
} from './settingsRegistry.ts';

export interface AppControlHandlers {
  preferences: Partial<UserPreferences>;
  featureFlags?: Partial<Record<'companionBehaviors' | 'islamicMode' | 'businessmanMode' | 'screenVision' | 'gmailIntegration' | 'floatingCompanion', boolean>>;
  isAdminUser: boolean;
  isVerifiedFounder: boolean;
  setActivePage: (page: AppPage) => void;
  setAvatarMode: (mode: AvatarVisualMode) => void;
  openSettingsTarget: (tab: SettingsTabId, anchor?: string | null) => void;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  switchDefaultAiProvider: (providerId: string) => Promise<void>;
  openModalTarget: (target: ModalTargetId) => void;
  executeSensitiveAction: (actionId: SensitiveActionId) => Promise<{ ok: boolean; message: string }>;
}

const MAX_NAV_HISTORY = 30;

export function pushNavigationHistory(
  ctx: AppControlContextState,
  entry: { page: AppPage; settingsTab?: SettingsTabId | null; settingsAnchor?: string | null; label: string }
): AppControlContextState {
  const truncated = ctx.history.slice(0, ctx.historyIndex + 1);
  const last = truncated[truncated.length - 1];
  if (
    last &&
    last.page === entry.page &&
    (last.settingsTab || null) === (entry.settingsTab || null) &&
    (last.settingsAnchor || null) === (entry.settingsAnchor || null)
  ) {
    return {
      ...ctx,
      currentPage: entry.page,
      currentSettingsTab: entry.settingsTab ?? ctx.currentSettingsTab,
    };
  }
  const nextHistory = [...truncated, { ...entry, timestamp: Date.now() }].slice(-MAX_NAV_HISTORY);
  return {
    ...ctx,
    currentPage: entry.page,
    currentSettingsTab: entry.settingsTab ?? null,
    history: nextHistory,
    historyIndex: nextHistory.length - 1,
  };
}

/**
 * Controlled, strictly-typed Action Execution Engine.
 * Zero eval, zero arbitrary JS/SQL — every action is validated against the
 * Feature Registry, Settings Registry, and Sensitive Actions Registry.
 */
export async function executeParsedAppControlCommand(
  cmd: ParsedAppControlCommand,
  context: AppControlContextState,
  handlers: AppControlHandlers,
  options?: { confirmedSensitiveAction?: boolean }
): Promise<AppControlExecutionResult> {
  if (!cmd.matched) {
    return {
      handled: false,
      status: 'ignored',
      intent: 'unknown',
      message: '',
      nextContext: context,
    };
  }

  // Clarification prompt
  if (cmd.intent === 'clarify') {
    return {
      handled: true,
      status: 'clarify',
      intent: 'clarify',
      message: cmd.clarificationPrompt || cmd.responseText,
      targetLabel: 'Clarification needed',
      nextContext: context,
      clarificationOptions: cmd.clarificationOptions,
    };
  }

  // Honest unknown feature response
  if (cmd.intent === 'unknown') {
    return {
      handled: true,
      status: 'error',
      intent: 'unknown',
      message: cmd.responseText || 'Feature not found in FAIZA.',
      targetLabel: 'Unknown Target',
      nextContext: context,
    };
  }

  // -------------------------------------------------------------------------
  // History Navigation: Back / Forward / Home
  // -------------------------------------------------------------------------
  if (cmd.intent === 'navigate_back') {
    if (context.historyIndex <= 0 || context.history.length < 2) {
      return {
        handled: true,
        status: 'error',
        intent: 'navigate_back',
        targetLabel: 'Previous Page',
        message:
          cmd.language === 'bn' || cmd.language === 'banglish'
            ? 'পিছনে যাওয়ার মতো কোনো আগের পেজ নেই।'
            : 'There is no previous page in navigation history.',
        nextContext: context,
      };
    }
    const nextIdx = context.historyIndex - 1;
    const prev = context.history[nextIdx];
    try {
      if (prev.page === 'settings' && prev.settingsTab) {
        handlers.openSettingsTarget(prev.settingsTab, prev.settingsAnchor);
      } else {
        handlers.setActivePage(prev.page);
      }
      return {
        handled: true,
        status: 'success',
        intent: 'navigate_back',
        targetLabel: prev.label,
        message:
          cmd.language === 'bn' || cmd.language === 'banglish'
            ? `${prev.label}-এ ফিরে যাওয়া হয়েছে।`
            : `Returned to ${prev.label}.`,
        nextContext: {
          ...context,
          currentPage: prev.page,
          currentSettingsTab: prev.settingsTab ?? null,
          historyIndex: nextIdx,
        },
      };
    } catch (err) {
      return {
        handled: true,
        status: 'error',
        intent: 'navigate_back',
        targetLabel: prev.label,
        message: err instanceof Error ? err.message : 'Failed to navigate back.',
        nextContext: context,
      };
    }
  }

  if (cmd.intent === 'navigate_forward') {
    if (context.historyIndex >= context.history.length - 1) {
      return {
        handled: true,
        status: 'error',
        intent: 'navigate_forward',
        targetLabel: 'Next Page',
        message:
          cmd.language === 'bn' || cmd.language === 'banglish'
            ? 'সামনে যাওয়ার মতো কোনো পেজ নেই।'
            : 'There is no forward page in navigation history.',
        nextContext: context,
      };
    }
    const nextIdx = context.historyIndex + 1;
    const next = context.history[nextIdx];
    try {
      if (next.page === 'settings' && next.settingsTab) {
        handlers.openSettingsTarget(next.settingsTab, next.settingsAnchor);
      } else {
        handlers.setActivePage(next.page);
      }
      return {
        handled: true,
        status: 'success',
        intent: 'navigate_forward',
        targetLabel: next.label,
        message:
          cmd.language === 'bn' || cmd.language === 'banglish'
            ? `${next.label}-এ যাওয়া হয়েছে।`
            : `Moved forward to ${next.label}.`,
        nextContext: {
          ...context,
          currentPage: next.page,
          currentSettingsTab: next.settingsTab ?? null,
          historyIndex: nextIdx,
        },
      };
    } catch (err) {
      return {
        handled: true,
        status: 'error',
        intent: 'navigate_forward',
        targetLabel: next.label,
        message: err instanceof Error ? err.message : 'Failed to navigate forward.',
        nextContext: context,
      };
    }
  }

  if (cmd.intent === 'navigate_home') {
    try {
      handlers.setActivePage('hud');
      const nextContext = pushNavigationHistory(
        { ...context, lastActiveFeatureId: 'hud' },
        { page: 'hud', label: 'Home HUD' }
      );
      return {
        handled: true,
        status: 'success',
        intent: 'navigate_home',
        targetLabel: 'Home HUD',
        message: cmd.responseText,
        nextContext,
      };
    } catch (err) {
      return {
        handled: true,
        status: 'error',
        intent: 'navigate_home',
        targetLabel: 'Home HUD',
        message: err instanceof Error ? err.message : 'Unable to return to Home HUD.',
        nextContext: context,
      };
    }
  }

  // -------------------------------------------------------------------------
  // Navigation & Modal Execution
  // -------------------------------------------------------------------------
  if ((cmd.intent === 'navigate' || cmd.intent === 'open_modal') && cmd.targetFeatureId) {
    const feature = getFeatureById(cmd.targetFeatureId);
    if (!feature) {
      return {
        handled: true,
        status: 'error',
        intent: cmd.intent,
        targetLabel: cmd.targetFeatureId,
        message: `Unknown feature target "${cmd.targetFeatureId}".`,
        nextContext: context,
      };
    }

    const avail = resolveFeatureAvailability(feature, {
      featureFlags: handlers.featureFlags,
      isAdminUser: handlers.isAdminUser,
      isVerifiedFounder: handlers.isVerifiedFounder,
    });
    if (!avail.allowed) {
      return {
        handled: true,
        status: 'error',
        intent: cmd.intent,
        targetLabel: feature.displayName,
        message: avail.reason || `${feature.displayName} is not currently available.`,
        nextContext: context,
      };
    }

    try {
      let nextContext: AppControlContextState = { ...context, lastActiveFeatureId: feature.id };
      if (feature.navigationMethod === 'openSettingsTab' || feature.navigationMethod === 'openSettingsAnchor') {
        const tab = (feature.settingsTab || 'GENERAL') as SettingsTabId;
        handlers.openSettingsTarget(tab, feature.settingsAnchor || null);
        // Set helpful contextual setting pointer when opening specific voice/animation controls
        const contextualSetting =
          feature.id === 'settings_voice_speed'
            ? 'voice_speed'
            : feature.id === 'settings_voice_volume'
              ? 'voice_volume'
              : feature.id === 'settings_appearance_animation'
                ? 'reduced_motion'
                : feature.id === 'settings_ai_providers'
                  ? 'default_ai_provider'
                  : context.lastActiveSettingId;
        nextContext = pushNavigationHistory(
          { ...nextContext, lastActiveSettingId: contextualSetting },
          { page: 'settings', settingsTab: tab, settingsAnchor: feature.settingsAnchor || null, label: feature.displayName }
        );
      } else if (feature.navigationMethod === 'openModal' || feature.navigationMethod === 'openNokiaSection') {
        handlers.openModalTarget(feature.target as ModalTargetId);
      } else {
        if (feature.avatarModeOnOpen) {
          handlers.setAvatarMode(feature.avatarModeOnOpen);
        }
        const page = feature.target as AppPage;
        handlers.setActivePage(page);
        nextContext = pushNavigationHistory(nextContext, {
          page,
          label: feature.displayName,
        });
      }

      return {
        handled: true,
        status: 'success',
        intent: cmd.intent,
        targetLabel: feature.displayName,
        message: cmd.responseText,
        nextContext,
      };
    } catch (err) {
      return {
        handled: true,
        status: 'error',
        intent: cmd.intent,
        targetLabel: feature.displayName,
        message: err instanceof Error ? err.message : `Failed to open ${feature.displayName}.`,
        nextContext: context,
      };
    }
  }

  // -------------------------------------------------------------------------
  // Default AI Provider Switch (real Universal AI Orchestrator persistence)
  // -------------------------------------------------------------------------
  if (cmd.intent === 'switch_ai_provider' && cmd.providerId) {
    const setting = getSettingById('default_ai_provider')!;
    const check = validateSettingValue(setting, cmd.providerId);
    if (!check.valid || !check.value) {
      return {
        handled: true,
        status: 'error',
        intent: 'switch_ai_provider',
        targetLabel: 'Default AI Provider',
        message: check.error || 'Unsupported AI provider.',
        nextContext: context,
      };
    }
    try {
      await handlers.switchDefaultAiProvider(String(check.value));
      return {
        handled: true,
        status: 'success',
        intent: 'switch_ai_provider',
        targetLabel: `AI Provider → ${check.displayLabel}`,
        message:
          cmd.language === 'bn' || cmd.language === 'banglish'
            ? `ডিফল্ট এআই প্রোভাইডার এখন ${check.displayLabel}।`
            : `Default AI provider switched to ${check.displayLabel}.`,
        nextContext: {
          ...context,
          lastActiveSettingId: 'default_ai_provider',
        },
      };
    } catch (err) {
      return {
        handled: true,
        status: 'error',
        intent: 'switch_ai_provider',
        targetLabel: 'Default AI Provider',
        message:
          err instanceof Error
            ? `Could not switch provider: ${err.message}`
            : 'Could not update AI provider configuration (admin access or network required).',
        nextContext: context,
      };
    }
  }

  // -------------------------------------------------------------------------
  // Settings Updates & Relative Adjustments (real UserPreferences persistence)
  // -------------------------------------------------------------------------
  if ((cmd.intent === 'update_setting' || cmd.intent === 'adjust_setting') && cmd.settingId) {
    const setting = getSettingById(cmd.settingId);
    if (!setting || !setting.preferenceKey) {
      return {
        handled: true,
        status: 'error',
        intent: cmd.intent,
        targetLabel: cmd.settingId,
        message: 'That setting is not currently supported through voice control.',
        nextContext: context,
      };
    }

    const currentVal = handlers.preferences[setting.preferenceKey];
    const check =
      cmd.intent === 'adjust_setting' && cmd.adjustDirection
        ? stepSettingValue(setting, currentVal, cmd.adjustDirection)
        : validateSettingValue(setting, cmd.value);

    if (!check.valid || check.value === undefined) {
      return {
        handled: true,
        status: 'error',
        intent: cmd.intent,
        targetLabel: setting.displayName,
        message: check.error || `Invalid value for ${setting.displayName}.`,
        nextContext: context,
      };
    }

    try {
      const patch = { [setting.preferenceKey]: check.value } as Partial<UserPreferences>;
      await handlers.updatePreferences(patch);
      const label =
        setting.id === 'reduced_motion'
          ? check.value
            ? 'Disabled'
            : 'Enabled'
          : check.displayLabel || String(check.value);
      const settingTitle = setting.id === 'reduced_motion' ? 'Background Animation' : setting.displayName;
      return {
        handled: true,
        status: 'success',
        intent: cmd.intent,
        targetLabel: `${settingTitle} → ${label}`,
        message:
          cmd.language === 'bn' || cmd.language === 'banglish'
            ? `ঠিক আছে, ${setting.bengaliName} এখন ${label}।`
            : `${settingTitle} updated to ${label}.`,
        nextContext: {
          ...context,
          lastActiveSettingId: setting.id,
        },
      };
    } catch (err) {
      return {
        handled: true,
        status: 'error',
        intent: cmd.intent,
        targetLabel: setting.displayName,
        message: err instanceof Error ? `Failed to save setting: ${err.message}` : `Failed to update ${setting.displayName}.`,
        nextContext: context,
      };
    }
  }

  // -------------------------------------------------------------------------
  // Sensitive Actions (Always enforce confirmation gate!)
  // -------------------------------------------------------------------------
  if (cmd.intent === 'sensitive_action' && cmd.sensitiveActionId) {
    const def = getSensitiveActionById(cmd.sensitiveActionId);
    if (!def) {
      return {
        handled: true,
        status: 'error',
        intent: 'sensitive_action',
        targetLabel: cmd.sensitiveActionId,
        message: 'Unknown action.',
        nextContext: context,
      };
    }
    if (def.requiresConfirmation && !options?.confirmedSensitiveAction) {
      const pending: PendingSensitiveConfirmation = {
        id: `confirm-${Date.now()}`,
        actionId: def.id,
        title: cmd.language === 'bn' || cmd.language === 'banglish' ? def.bengaliTitle : def.title,
        description:
          cmd.language === 'bn' || cmd.language === 'banglish' ? def.bengaliDescription : def.description,
        command: cmd,
        language: cmd.language,
        createdAt: Date.now(),
      };
      return {
        handled: true,
        status: 'confirm',
        intent: 'sensitive_action',
        targetLabel: pending.title,
        message: pending.description,
        nextContext: context,
        pendingConfirmation: pending,
      };
    }

    const res = await handlers.executeSensitiveAction(def.id);
    return {
      handled: true,
      status: res.ok ? 'success' : 'error',
      intent: 'sensitive_action',
      targetLabel: def.title,
      message: res.message,
      nextContext: context,
    };
  }

  return {
    handled: false,
    status: 'ignored',
    intent: 'unknown',
    message: '',
    nextContext: context,
  };
}
