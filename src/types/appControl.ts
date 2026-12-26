import type { AppPage, UserPreferences } from './faiza.ts';

export type CommandLanguage = 'en' | 'bn' | 'banglish';

export type FeatureCategory =
  | 'page'
  | 'mode'
  | 'studio'
  | 'settings_tab'
  | 'settings_section'
  | 'modal'
  | 'arcade';

export type SettingsTabId =
  | 'GENERAL'
  | 'COMPANION'
  | 'AI_MODEL'
  | 'VOICE'
  | 'APPEARANCE'
  | 'PRIVACY'
  | 'ACCOUNT'
  | 'SYSTEM'
  | 'FOUNDER';

export type ModalTargetId =
  | 'gmail'
  | 'public_apis'
  | 'command_palette'
  | 'voice_call'
  | 'session_drawer'
  | 'quick_tools'
  | 'calculator'
  | 'youtube'
  | 'reminder'
  | 'dictation'
  | 'ultron_fullscreen'
  | 'nokia_snake'
  | 'nokia_space_impact'
  | 'nokia_bounce'
  | 'nokia_tetris'
  | 'nokia_racing'
  | 'nokia_soccer'
  | 'nokia_pong'
  | 'nokia_bricks'
  | 'nokia_memory'
  | 'nokia_leaderboard'
  | 'nokia_multiplayer'
  | 'nokia_achievements'
  | 'nokia_daily'
  | 'nokia_companion'
  | 'nokia_profile';

export type FeatureNavigationMethod =
  | 'setActivePage'
  | 'openSettingsTab'
  | 'openSettingsAnchor'
  | 'openModal'
  | 'activateMode'
  | 'openNokiaSection'
  | 'unavailable_alias';

export type FeatureFlagKey =
  | 'companionBehaviors'
  | 'islamicMode'
  | 'businessmanMode'
  | 'screenVision'
  | 'gmailIntegration'
  | 'floatingCompanion';

export interface FeatureRegistryEntry {
  id: string;
  displayName: string;
  englishName: string;
  bengaliName: string;
  banglishAliases: string[];
  category: FeatureCategory;
  target: AppPage | SettingsTabId | ModalTargetId | string;
  navigationMethod: FeatureNavigationMethod;
  parentSection: string;
  settingsTab?: SettingsTabId;
  settingsAnchor?: string;
  requiredPermissions: string[];
  featureFlag?: FeatureFlagKey;
  adminOnly?: boolean;
  founderOnly?: boolean;
  availability: 'available' | 'admin_only' | 'paused' | 'not_implemented';
  description: string;
  avatarModeOnOpen?: 'girlfriend' | 'ultron' | 'doctor' | 'islamic' | 'businessman' | 'savage';
  suggestedAlternativeId?: string;
}

export type SettingValueType = 'boolean' | 'enum' | 'number' | 'string' | 'range';

export interface SettingOptionMeta {
  value: string;
  label: string;
  aliases: string[];
}

export interface SettingRegistryEntry {
  id: string;
  preferenceKey?: keyof UserPreferences;
  displayName: string;
  bengaliName: string;
  aliases: string[];
  settingsTab: SettingsTabId;
  settingsAnchor: string;
  valueType: SettingValueType;
  allowedValues?: SettingOptionMeta[];
  min?: number;
  max?: number;
  step?: number;
  defaultValue: string | number | boolean;
  reversible: boolean;
  requiresConfirmation: boolean;
  permissionRequirement?: string;
  persistence: 'user_preferences_db' | 'ai_orchestrator_db';
  description: string;
}

export type SensitiveActionId =
  | 'logout'
  | 'clear_chat_history'
  | 'reset_ultron_settings'
  | 'delete_account_notice'
  | 'remove_api_key_notice'
  | 'emergency_stop';

export interface SensitiveActionDef {
  id: SensitiveActionId;
  title: string;
  description: string;
  bengaliTitle: string;
  bengaliDescription: string;
  aliases: string[];
  reversible: boolean;
  requiresConfirmation: boolean;
}

export type AppControlIntent =
  | 'navigate'
  | 'navigate_back'
  | 'navigate_forward'
  | 'navigate_home'
  | 'update_setting'
  | 'adjust_setting'
  | 'switch_ai_provider'
  | 'open_modal'
  | 'sensitive_action'
  | 'clarify'
  | 'unknown';

export interface ClarificationOption {
  label: string;
  featureId?: string;
  settingId?: string;
  commandText: string;
}

export interface ParsedAppControlCommand {
  matched: boolean;
  rawText: string;
  normalizedText: string;
  intent: AppControlIntent;
  confidence: number;
  language: CommandLanguage;
  targetFeatureId?: string;
  settingId?: string;
  value?: string | number | boolean;
  adjustDirection?: 'increase' | 'decrease';
  providerId?: string;
  sensitiveActionId?: SensitiveActionId;
  clarificationPrompt?: string;
  clarificationOptions?: ClarificationOption[];
  responseText: string;
}

export interface AppControlNavEntry {
  page: AppPage;
  settingsTab?: SettingsTabId | null;
  settingsAnchor?: string | null;
  label: string;
  timestamp: number;
}

export interface AppControlContextState {
  currentPage: AppPage;
  currentSettingsTab: SettingsTabId | null;
  lastActiveFeatureId: string | null;
  lastActiveSettingId: string | null;
  history: AppControlNavEntry[];
  historyIndex: number;
}

export interface PendingSensitiveConfirmation {
  id: string;
  actionId: SensitiveActionId;
  title: string;
  description: string;
  command: ParsedAppControlCommand;
  language: CommandLanguage;
  createdAt: number;
}

export interface AppControlFeedbackEvent {
  id: string;
  rawText: string;
  intent: AppControlIntent;
  targetLabel: string;
  status: 'executing' | 'success' | 'error' | 'clarify' | 'confirm';
  message: string;
  language: CommandLanguage;
  clarificationOptions?: ClarificationOption[];
  timestamp: number;
}

export interface AppControlExecutionResult {
  handled: boolean;
  status: 'success' | 'error' | 'clarify' | 'confirm' | 'ignored';
  message: string;
  targetLabel?: string;
  intent: AppControlIntent;
  nextContext: AppControlContextState;
  pendingConfirmation?: PendingSensitiveConfirmation | null;
  clarificationOptions?: ClarificationOption[];
}
