import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  auth,
  clearGmailAccessToken,
  connectGmailAccount,
  formatFirebaseAuthError,
  getGmailAccessToken,
  hasGmailModifyScope,
  signInWithGooglePopup,
  subscribeAuthRedirectError,
  subscribeGmailTokenState,
  syncUserAccountToFirestore,
} from '../lib/firebase.ts';
import { apiClient, ApiError } from '../services/apiClient.ts';
import { faizaVoicePlayer, type SpeechStreamQueue } from '../services/voice/speechSynthesis.ts';
import {
  startContinuousVadCall,
  type ContinuousCallController,
} from '../services/voice/speechRecognition.ts';
import { ACCENT_COLOR_IDS, buildThemeCssVars, getThemeColorMeta } from '../constants/themes.ts';
import {
  connectLiveVoiceSession,
  type LiveVoiceController,
} from '../services/voice/liveVoiceSession.ts';
import {
  executeNativeMobileCommand,
  getNativeScreenBridge,
  isNativeAndroidScreenSupported,
} from '../utils/mobileControl.ts';
import { taskExecutor } from '../services/automation/TaskExecutor.ts';
import { parseVoiceConfirmation } from '../services/automation/ConfirmationManager.ts';
import { DeviceAutomationBridge } from '../services/automation/DeviceAutomationBridge.ts';
import { looksLikeDeviceControlCommand } from '../services/automation/TaskPlanner.ts';
import { detectBusinessVoiceCommand } from '../services/business/businessCalculator.ts';
import { parseResearchCommand } from '../services/research/researchTrigger.ts';
import { parseSkydiveCommand } from '../services/skydive/skydiveTrigger.ts';
import { parseAppControlCommand } from '../services/appControl/commandParser.ts';
import {
  executeParsedAppControlCommand,
  pushNavigationHistory,
} from '../services/appControl/actionExecutor.ts';
import { dispatchOpenHandyDictation } from '../services/voice/handyDictation.ts';
import { resolveApiUrl } from '../utils/nativeRuntime.ts';
import type {
  AppControlContextState,
  AppControlExecutionResult,
  AppControlFeedbackEvent,
  ModalTargetId,
  PendingSensitiveConfirmation,
  SensitiveActionId,
  SettingsTabId,
} from '../types/appControl.ts';
import {
  detectNokiaGameCommand,
  type NokiaCompanionCommandType,
  type NokiaRuntimeControlAction,
} from '../utils/nokiaGameCommands.ts';
import type { NokiaGameId } from '../features/nokiaGames/types.ts';
import { getGuestArcadeProfile } from '../features/nokiaGames/arcadeGuestStorage.ts';
import {
  DEFAULT_SAVAGE_INTENSITY,
  SAVAGE_15_STYLES,
  buildSavageVoiceStyleHint,
  extractStreamingSavageReply,
  mapEmotionSignalToFaizaEmotion,
  mapFaizaEmotionToEmotionSignal,
  normalizeSavageStyle,
  parseSavageStructuredResponse,
  resolveFaizaEmotion,
} from '../services/savage/savageEngine.ts';
import {
  buildGirlfriendModeVoiceStyleHint,
  detectGirlfriendLanguage,
  runGirlfriendPipeline,
} from '../services/girlfriend/girlfriendEngine.ts';
import { loadGirlfriendUltraSettings } from '../services/girlfriend/storage.ts';
import { sanitizeGirlfriendReplyText } from '../services/girlfriend/modeIsolation.ts';
import {
  DEFAULT_ULTRON_SETTINGS,
  loadUltronSettings,
  normalizeUltronSettings,
  saveUltronSettings,
} from '../constants/ultronConfig.ts';
import { getStoredDeviceCredentials } from '../services/deviceClient.ts';
import { getNativeServerUrl } from '../utils/nativeRuntime.ts';
import type {
  AgentTaskSession,
  ContactCandidate,
} from '../services/automation/types.ts';
import type {
  ActionLogEntry,
  ActiveTradingContextPayload,
  AppPage,
  ArcadeCompanionSignal,
  ArcadePlayerProfileData,
  ArcadeSectionTab,
  ArcadeTelemetrySnapshot,
  AssistantItem,
  AutomationTaskRecord,
  AvatarGesture,
  AvatarVisualMode,
  BrowserBookmark,
  BrowserHistoryEntry,
  BrowserSearchResult,
  BrowserSettingsData,
  BrowserTabState,
  BusinessProfileContext,
  ChatAttachment,
  ChatMessage,
  ClientActionCommand,
  CompanionContextPayload,
  CompanionMoodId,
  Conversation,
  DailyBriefingData,
  DeviceConnectionRecord,
  EmotionSignal,
  FeatureFlagsConfig,
  GmailComposeDraft,
  GmailFolderTab,
  HudToolModal,
  JarvisState,
  MadhhabPreference,
  ManagedApiKeyInfo,
  MarketDataFeedState,
  MarketDataLatestQuote,
  MarketDataProviderStatus,
  MarketDataSeriesResult,
  MediaControlCommand,
  MemoryItem,
  MessageFeedbackRating,
  MessageFeedbackRecord,
  NotificationItem,
  PermissionRecordItem,
  ProactiveSuggestion,
  RoutingTier,
  SavageEngineAdminConfig,
  SavageExpression,
  SavageRoastIntensity,
  SavageRoastStyle,
  SavageVoicePersonality,
  ScreenCaptureMode,
  ScreenShareSessionRecord,
  ScreenShareStatus,
  ScreenVisionAnalysis,
  SubscriptionPlan,
  SystemHealthStatus,
  ToolExecutionRecord,
  OhlcvCandle,
  TradingChartAnalysis,
  TradingHistoryFilters,
  TradingHistoryRecord,
  TradingOutcome,
  TradingVoiceCommandType,
  TwelveDataInterval,
  UltronCharacterSettings,
  UserEntitlement,
  UserPreferences,
  UserProfile,
  YouTubeVideoResult,
} from '../types/faiza.ts';

function parseTimeframeToMs(rawTf?: string): { label: string; intervalMs: number } {
  const tf = (rawTf || '').trim().toLowerCase();
  const match = tf.match(/(\d+)\s*(s|sec|m|min|h|hr|d)/i);
  if (match) {
    const val = Math.max(1, Number(match[1]) || 1);
    const unit = match[2][0].toLowerCase();
    if (unit === 's') return { label: `${val}s`, intervalMs: Math.max(5_000, val * 1_000) };
    if (unit === 'm') return { label: `${val}m`, intervalMs: val * 60_000 };
    if (unit === 'h') return { label: `${val}h`, intervalMs: val * 3_600_000 };
    if (unit === 'd') return { label: `${val}d`, intervalMs: val * 86_400_000 };
  }
  return { label: '1m', intervalMs: 60_000 };
}

function formatFocusedTradingSpokenResponse(
  a: TradingChartAnalysis,
  commandType: TradingVoiceCommandType
): string {
  switch (commandType) {
    case 'explain_trend':
      return `${a.asset} ${a.timeframe} (${a.marketCondition}): ${a.trend}.`;
    case 'find_sr':
      return `${a.asset} ${a.timeframe} key zones — Support: ${a.support}. Resistance: ${a.resistance}. Liquidity: ${a.liquidity}.`;
    case 'explain_last_20':
      return `${a.asset} ${a.timeframe} recent price action: ${a.candleAnalysis}`;
    case 'detect_breakout':
      return `${a.asset} ${a.timeframe} breakout & retest check (Strategy B): ${a.strategyDetected}. Decision: ${a.decision}. ${a.spokenSummary || a.summary}`;
    case 'check_reversal':
      return `${a.asset} ${a.timeframe} liquidity sweep & reversal check (Strategy C): ${a.strategyDetected}. Structure: ${a.marketStructure}. Decision: ${a.decision}. ${a.spokenSummary || a.summary}`;
    case 'explain_no_signal':
      if (a.decision === 'NO SIGNAL' || a.decision === 'INSUFFICIENT DATA' || a.decision === 'WAIT') {
        const reasons =
          a.hardNoSignalFilters?.length
            ? a.hardNoSignalFilters.join('; ')
            : a.conflictingEvidence.length > 0
              ? a.conflictingEvidence.join('; ')
              : a.summary;
        return `Decision is ${a.decision} on ${a.asset} ${a.timeframe} because ${reasons}. Bullish confluence ${a.bullishScore}, bearish confluence ${a.bearishScore}.`;
      }
      return `${a.asset} ${a.timeframe} shows ${a.decision} via ${a.strategyDetected} at ${a.setupStrength} out of 100 confluence. Confirmation: ${a.confirmation}. Invalidation: ${a.invalidationConditions}`;
    case 'full_analysis':
    case 'reanalyze_next_candle':
    default:
      return (
        a.spokenSummary ||
        `${a.asset} ${a.timeframe} (${a.marketCondition}). ${a.strategyDetected}. Decision: ${a.decision} at ${a.setupStrength} out of 100 confluence.`
      );
  }
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  language: 'Auto',
  warmth: 'High',
  friendliness: 'High',
  affectionLevel: 'Balanced',
  humor: 'Balanced',
  playfulness: 'Balanced',
  formality: 'Casual',
  responseLength: 'Balanced',
  emotionalSupport: 'High',
  empathy: 'High',
  proactivity: 'Balanced',
  proactiveConversation: true,
  followUpFrequency: 'Balanced',
  silenceBehavior: 'GentlePrompt',
  silenceTimeoutSec: 16,
  quietMode: false,
  voiceId: 'Kore',
  voiceSpeed: '0.92',
  voiceVolume: '1.00',
  autoSpeak: true,
  autoListening: false,
  memoryEnabled: true,
  theme: 'dark',
  uiDesign: 'sentinel',
  hudIntensity: 'Balanced',
  accentColor: 'violet',
  animationIntensity: 'Balanced',
  defaultPage: 'hud',
  model: 'gemini-3.5-flash-lite',
  routingMode: 'auto',
  thinkingLevel: 'LOW',
  customInstructions: '',
  companionPersonality: 'friendly',
  companionCustomPrompt: '',
  companionMemoryEnabled: true,
  sleepTimeoutSec: 45,
  wakeTouchEnabled: true,
  wakeVoiceEnabled: true,
  floatingSide: 'right',
  floatingYRatio: 0.78,
  floatingCompactMode: false,
  focusMode: false,
  proactiveFrequency: 'Balanced',
  proactiveQuietStart: '23:00',
  proactiveQuietEnd: '07:00',
  emotionEngineEnabled: true,
  batteryOptimizationMode: 'Auto',
  fontSize: 'medium',
  reducedMotion: false,
  hapticFeedback: true,
  notificationsEnabled: true,
  savageModeEnabled: true,
  savageIntensity: DEFAULT_SAVAGE_INTENSITY,
  savageStyle: 'Auto',
  savageVoicePersonality: 'Savage Queen',
  savageAnimationEnabled: true,
  savageAutoExpression: true,
  savageComedyMemory: true,
  savageProfanityEnabled: false,
};

export const DEFAULT_FEATURE_FLAGS: FeatureFlagsConfig = {
  voiceAssistant: true,
  floatingCompanion: true,
  proactiveIntelligence: true,
  businessmanMode: true,
  islamicMode: true,
  savageEngine: true,
  tradingVision: true,
  screenVision: true,
  gmailIntegration: true,
  companionBehaviors: true,
};

export const DEFAULT_SAVAGE_ADMIN_CONFIG: SavageEngineAdminConfig = {
  enabled: true,
  defaultIntensity: DEFAULT_SAVAGE_INTENSITY,
  availableStyles: [...SAVAGE_15_STYLES],
  defaultVoicePersonality: 'Savage Queen',
  comedyMemoryEnabled: true,
  autoSeriousProtection: true,
};

export interface MediaDockState {
  visible: boolean;
  queue: YouTubeVideoResult[];
  currentIndex: number;
  isPlaying: boolean;
  isPaused: boolean;
  volume: number;
  repeat: boolean;
  autoplayBlocked: boolean;
  searchQuery?: string;
  searchUrl?: string;
  commandSignal?: { command: MediaControlCommand; nonce: number; volume?: number } | null;
}

interface FaizaContextValue {
  firebaseUser: User | null;
  authLoading: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;

  userProfile: UserProfile | null;
  entitlement: UserEntitlement | null;
  publicPlans: SubscriptionPlan[];
  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  accountBlocked: { status: 'SUSPENDED' | 'BANNED'; message: string } | null;
  refreshEntitlement: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  preferences: UserPreferences;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  featureFlags: FeatureFlagsConfig;
  refreshFeatureFlags: () => Promise<void>;
  hapticTap: (pattern?: number | number[]) => void;

  health: SystemHealthStatus | null;
  refreshHealth: () => Promise<void>;

  jarvisState: JarvisState;
  setJarvisState: React.Dispatch<React.SetStateAction<JarvisState>>;
  currentEmotion: EmotionSignal | null;
  setCurrentEmotion: React.Dispatch<React.SetStateAction<EmotionSignal | null>>;
  lastRoutingTier: RoutingTier | null;
  activeTools: ToolExecutionRecord[];
  audioLevel: number;
  setAudioLevel: React.Dispatch<React.SetStateAction<number>>;
  avatarGesture: AvatarGesture;
  triggerAvatarGesture: (gesture: Exclude<AvatarGesture, null>, durationMs?: number) => void;

  activePage: AppPage;
  setActivePage: (page: AppPage) => void;
  nokiaSelectedGame: NokiaGameId | null;
  nokiaLaunchNonce: number;
  nokiaControlCommand: NokiaRuntimeControlAction | null;
  nokiaControlNonce: number;
  nokiaActiveTab: ArcadeSectionTab;
  setNokiaActiveTab: (tab: ArcadeSectionTab) => void;
  openNokiaGames: (gameId?: NokiaGameId | null) => void;
  openNokiaSection: (tab: ArcadeSectionTab) => void;
  dispatchNokiaControl: (control: NokiaRuntimeControlAction) => void;
  nokiaTelemetry: ArcadeTelemetrySnapshot;
  setNokiaTelemetry: (telemetry: ArcadeTelemetrySnapshot) => void;
  nokiaCompanionSignal: ArcadeCompanionSignal | null;
  triggerNokiaCompanion: (
    trigger: ArcadeCompanionSignal['trigger'],
    playerMessage?: string
  ) => void;
  nokiaCompanionMuted: boolean;
  setNokiaCompanionMuted: (muted: boolean) => void;
  arcadeProfile: ArcadePlayerProfileData | null;
  setArcadeProfile: React.Dispatch<React.SetStateAction<ArcadePlayerProfileData | null>>;
  refreshArcadeProfile: () => Promise<void>;
  avatarMode: AvatarVisualMode;
  previousAvatarMode: Exclude<AvatarVisualMode, 'islamic' | 'businessman' | 'savage' | 'girlfriend' | 'ultron' | 'doctor'>;
  setAvatarMode: (mode: AvatarVisualMode) => void;
  restorePreviousAvatarMode: () => void;
  isUltronModeActive: boolean;
  ultronSettings: UltronCharacterSettings;
  updateUltronSettings: (patch: Partial<UltronCharacterSettings>) => void;
  resetUltronSettings: () => void;
  ultronFullscreenOpen: boolean;
  setUltronFullscreenOpen: (open: boolean) => void;
  ultronSuccessActive: boolean;
  requestedSettingsTab: string | null;
  setRequestedSettingsTab: (tab: string | null) => void;
  requestedSettingsAnchor: string | null;
  setRequestedSettingsAnchor: (anchor: string | null) => void;
  openSettingsTab: (tab: string) => void;
  openSettingsTarget: (tab: SettingsTabId, anchor?: string | null) => void;
  appControlFeedback: AppControlFeedbackEvent | null;
  pendingControlConfirm: PendingSensitiveConfirmation | null;
  executeAppControlCommand: (text: string, options?: { speakFeedback?: boolean }) => Promise<AppControlExecutionResult>;
  confirmControlAction: () => Promise<void>;
  cancelControlAction: () => void;
  dismissControlFeedback: () => void;
  hudChatOpen: boolean;
  setHudChatOpen: (open: boolean) => void;
  hudToolModal: HudToolModal;
  setHudToolModal: (modal: HudToolModal) => void;
  sessionDrawerOpen: boolean;
  setSessionDrawerOpen: (open: boolean) => void;
  memoryCategoryFilter: string;
  setMemoryCategoryFilter: (cat: string) => void;
  callModeOpen: boolean;
  setCallModeOpen: (open: boolean) => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;

  continuousVoiceActive: boolean;
  liveUserTranscript: string;
  toggleContinuousVoice: () => Promise<void>;
  stopContinuousVoice: () => void;

  mediaState: MediaDockState;
  setMediaState: React.Dispatch<React.SetStateAction<MediaDockState>>;
  playYouTubeTrack: (video: YouTubeVideoResult, queue?: YouTubeVideoResult[], searchQuery?: string) => void;
  controlMedia: (command: MediaControlCommand, volume?: number) => void;
  closeMediaPlayer: () => void;
  pendingOpenUrl: { url: string; title?: string } | null;
  dismissPendingUrl: () => void;
  youtubePickerData: { query?: string; searchUrl: string; videos: YouTubeVideoResult[] } | null;
  dismissYoutubePicker: () => void;

  gmailModalOpen: boolean;
  setGmailModalOpen: (open: boolean) => void;
  gmailTab: GmailFolderTab;
  setGmailTab: (tab: GmailFolderTab) => void;
  gmailDraftSeed: GmailComposeDraft | null;
  setGmailDraftSeed: React.Dispatch<React.SetStateAction<GmailComposeDraft | null>>;
  gmailSearchSeed: string;
  gmailConnected: boolean;
  gmailModifyGranted: boolean;
  connectGmail: (options?: { includeModify?: boolean }) => Promise<boolean>;
  disconnectGmail: () => Promise<void>;
  openGmailHub: (tab?: GmailFolderTab, seed?: GmailComposeDraft | null) => void;

  publicApisModalOpen: boolean;
  setPublicApisModalOpen: (open: boolean) => void;
  publicApisSeed: { query?: string; category?: string; apiId?: string } | null;
  openPublicApisHub: (seed?: { query?: string; category?: string; apiId?: string } | null) => void;

  conversations: Conversation[];
  activeConversationId: string | null;
  selectConversation: (id: string | null) => Promise<void>;
  createNewConversation: () => Promise<void>;
  renameConversation: (id: string, title: string) => Promise<void>;
  togglePinConversation: (id: string, isPinned: boolean) => Promise<void>;
  toggleArchiveConversation: (id: string, isArchived: boolean) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  searchConversations: (query: string) => Promise<void>;

  messages: ChatMessage[];
  feedbackMap: Record<string, MessageFeedbackRecord>;
  submitMessageFeedback: (
    messageId: string,
    rating: MessageFeedbackRating,
    reason?: string | null
  ) => Promise<void>;
  hasMoreMessages: boolean;
  loadOlderMessages: () => Promise<void>;
  streamingText: string;
  isStreaming: boolean;
  chatError: string | null;
  setChatError: (err: string | null) => void;
  activeCompanionMood: CompanionMoodId | null;
  setActiveCompanionMood: React.Dispatch<React.SetStateAction<CompanionMoodId | null>>;
  activeCompanionActivity: string | null;
  setActiveCompanionActivity: React.Dispatch<React.SetStateAction<string | null>>;
  islamicModeGlobal: boolean;
  setIslamicModeGlobal: (enabled: boolean) => void;
  isIslamicModeActive: boolean;
  islamicTopic: string | null;
  setIslamicTopic: React.Dispatch<React.SetStateAction<string | null>>;
  madhhabPreference: MadhhabPreference;
  setMadhhabPreference: (madhhab: MadhhabPreference) => void;
  islamicIncludeTransliteration: boolean;
  setIslamicIncludeTransliteration: (enabled: boolean) => void;

  businessModeGlobal: boolean;
  setBusinessModeGlobal: (enabled: boolean) => void;
  isBusinessModeActive: boolean;
  businessTopic: string | null;
  setBusinessTopic: React.Dispatch<React.SetStateAction<string | null>>;
  businessProfile: BusinessProfileContext;
  updateBusinessProfile: (patch: Partial<BusinessProfileContext>) => void;
  activateBusinessMode: (options?: {
    switchAvatar?: boolean;
    navigate?: boolean;
    topic?: string;
  }) => void;
  deactivateBusinessMode: () => void;

  savageModeGlobal: boolean;
  setSavageModeGlobal: (enabled: boolean) => void;
  isSavageModeActive: boolean;
  savageAdminConfig: SavageEngineAdminConfig;
  savageExpressionOverride: SavageExpression | null;
  setSavageExpressionOverride: React.Dispatch<React.SetStateAction<SavageExpression | null>>;
  activateSavageMode: (options?: {
    switchAvatar?: boolean;
    navigate?: boolean;
    intensity?: SavageRoastIntensity;
    style?: SavageRoastStyle;
  }) => void;
  deactivateSavageMode: () => void;
  clearSavageComedyMemory: () => Promise<{ cleared: boolean; count: number }>;

  sendMessage: (params: {
    text: string;
    attachments?: ChatAttachment[];
    useWebSearch?: boolean;
    isVoiceOrCallMode?: boolean;
    editMessageId?: string;
    regenerateFromMessageId?: string;
    speakResponse?: boolean;
    companionContext?: CompanionContextPayload;
  }) => Promise<{ text: string; emotion?: EmotionSignal | null } | null>;
  stopGeneration: () => void;
  deleteMessage: (id: string) => Promise<void>;

  speakText: (
    text: string,
    emotion?: EmotionSignal | null,
    force?: boolean,
    opts?: { responseId?: string; modeLabel?: string }
  ) => Promise<void>;
  stopSpeaking: () => void;
  isSpeaking: boolean;

  memories: MemoryItem[];
  refreshMemories: (category?: string, query?: string) => Promise<void>;
  assistantItems: AssistantItem[];
  refreshAssistantItems: () => Promise<void>;
  snoozeAssistantItem: (id: string, minutes?: number) => Promise<AssistantItem | null>;
  proactiveSuggestions: ProactiveSuggestion[];
  proactiveSuppressedReason: string | null;
  refreshProactive: () => Promise<void>;
  dailyBriefing: DailyBriefingData | null;
  refreshDailyBriefing: () => Promise<void>;
  executeClientAction: (action: ClientActionCommand) => void;
  applyLiveConversation: (conv: Conversation) => void;
  applyLiveVoiceTurn: (
    convId: string,
    userMsg: ChatMessage | null,
    aiMsg: ChatMessage | null
  ) => void;

  // Module 1: Inbuilt Browser State
  browserTabs: BrowserTabState[];
  activeBrowserTabId: string;
  browserBookmarks: BrowserBookmark[];
  browserHistory: BrowserHistoryEntry[];
  browserSettings: BrowserSettingsData;
  browserAiFeed: { action: string; summary: string; url?: string; timestamp: string } | null;
  browserDomSignal: {
    action: 'scroll_down' | 'scroll_up' | 'scroll_top' | 'focus_search';
    nonce: number;
  } | null;
  openBrowserUrl: (url: string, options?: { openInNewTab?: boolean; title?: string }) => Promise<void>;
  searchInBrowser: (query: string, preloaded?: { summary?: string; results?: BrowserSearchResult[] }) => Promise<void>;
  createBrowserTab: (initialUrl?: string) => void;
  closeBrowserTab: (tabId: string) => void;
  switchBrowserTab: (tabId: string) => void;
  goBackBrowserTab: () => Promise<void>;
  goForwardBrowserTab: () => Promise<void>;
  reloadBrowserTab: () => Promise<void>;
  setBrowserTabViewMode: (tabId: string, mode: 'reader' | 'live' | 'search') => void;
  refreshBrowserLibrary: () => Promise<void>;
  updateBrowserSettings: (patch: Partial<BrowserSettingsData>) => Promise<void>;

  // Module 2: Screen Vision State
  screenStream: MediaStream | null;
  nativeScreenFrameUrl: string | null;
  screenSourceType: 'NONE' | 'DISPLAY_MEDIA' | 'NATIVE_ANDROID' | 'CAMERA_VISION' | 'IMAGE_SNAPSHOT';
  screenShareStatus: ScreenShareStatus;
  screenSession: ScreenShareSessionRecord | null;
  screenCaptureMode: ScreenCaptureMode;
  setScreenCaptureMode: (mode: ScreenCaptureMode) => void;
  screenIntervalSec: number;
  setScreenIntervalSec: (sec: number) => void;
  isAnalyzingScreen: boolean;
  lastScreenAnalysis: ScreenVisionAnalysis | null;
  lastChartAnalysis: TradingChartAnalysis | null;
  screenVisionMode: 'screen' | 'chart';
  setScreenVisionMode: (mode: 'screen' | 'chart') => void;
  screenError: string | null;
  setScreenError: (err: string | null) => void;
  startScreenShare: () => Promise<boolean>;
  startCameraVision: () => Promise<boolean>;
  analyzeImageSnapshot: (dataUrl: string, label?: string, prompt?: string) => Promise<ScreenVisionAnalysis | null>;
  analyzeTradingChartSnapshot: (
    dataUrl: string,
    label?: string,
    prompt?: string,
    options?: {
      focusMode?: TradingVoiceCommandType;
      candlesInput?: string | OhlcvCandle[];
      saveSnapshot?: boolean;
    }
  ) => Promise<TradingChartAnalysis | null>;
  pauseScreenShare: () => Promise<void>;
  resumeScreenShare: () => Promise<void>;
  stopScreenShare: () => Promise<void>;
  captureAndAnalyzeScreen: (prompt?: string) => Promise<ScreenVisionAnalysis | null>;
  captureAndAnalyzeTradingChart: (
    prompt?: string,
    options?: {
      focusMode?: TradingVoiceCommandType;
      candlesInput?: string | OhlcvCandle[];
      saveSnapshot?: boolean;
    }
  ) => Promise<TradingChartAnalysis | null>;

  // Trading Intelligence History, Hybrid OHLCV & Next-Candle Scheduler
  tradingHistory: TradingHistoryRecord[];
  tradingHistoryLoading: boolean;
  refreshTradingHistory: (filters?: TradingHistoryFilters) => Promise<void>;
  verifyTradingHistoryOutcome: (
    id: string,
    outcome: TradingOutcome,
    outcomeNotes?: string
  ) => Promise<TradingHistoryRecord | null>;
  deleteTradingHistoryEntry: (id: string) => Promise<boolean>;
  analyzeTradingOhlcv: (payload: {
    asset?: string;
    marketType?: 'Forex' | 'OTC' | 'Crypto' | 'Stocks' | 'Indices' | 'Commodities' | 'Unknown';
    brokerOrProvider?: string;
    timeframe?: string;
    candlesInput: string | OhlcvCandle[];
    candleState?: 'FORMING' | 'CLOSED';
    htfCandlesInput?: string | OhlcvCandle[];
    htfTimeframe?: string;
    mtfCandlesInput?: string | OhlcvCandle[];
    mtfTimeframe?: string;
    contractStyle?: 'CONVENTIONAL' | 'BINARY';
    payoutPct?: number;
    saveToHistory?: boolean;
  }) => Promise<TradingChartAnalysis | null>;
  saveChartSnapshotsOptIn: boolean;
  setSaveChartSnapshotsOptIn: (val: boolean) => void;
  pendingOhlcvInput: string;
  setPendingOhlcvInput: (val: string) => void;
  nextCandleCountdownSec: number | null;
  nextCandleTargetLabel: string | null;
  scheduleNextCandleReanalysis: (timeframeHint?: string) => {
    scheduled: boolean;
    label: string;
    secondsRemaining: number;
    message: string;
  };
  cancelNextCandleReanalysis: () => void;
  handleTradingVisionCommand: (
    commandType: TradingVoiceCommandType,
    prompt?: string,
    timeframeHint?: string
  ) => Promise<void>;

  // Twelve Data Market Feed State & Actions
  marketSymbol: string;
  setMarketSymbol: (sym: string) => void;
  marketInterval: TwelveDataInterval;
  setMarketInterval: (interval: TwelveDataInterval) => void;
  marketExchange: string;
  setMarketExchange: (ex: string) => void;
  marketQuote: MarketDataLatestQuote | null;
  marketSeries: MarketDataSeriesResult | null;
  marketStatus: MarketDataProviderStatus | null;
  marketFeedState: MarketDataFeedState;
  marketError: string | null;
  marketAutoRefresh: boolean;
  setMarketAutoRefresh: (enabled: boolean) => void;
  marketHybridPairEnabled: boolean;
  setMarketHybridPairEnabled: (enabled: boolean) => void;
  recentMarketSymbols: string[];
  refreshMarketStatus: (probe?: boolean) => Promise<void>;
  refreshMarketFeed: (options?: {
    symbol?: string;
    interval?: TwelveDataInterval;
    exchange?: string;
    fresh?: boolean;
    includeSeries?: boolean;
  }) => Promise<void>;
  analyzeLiveMarketSymbol: (options?: {
    symbol?: string;
    interval?: TwelveDataInterval;
    exchange?: string;
    includeHtf?: boolean;
    contractStyle?: 'CONVENTIONAL' | 'BINARY';
    payoutPct?: number;
    saveToHistory?: boolean;
  }) => Promise<TradingChartAnalysis | null>;

  // Module 3-5: Device Control & Safety State
  devicePermissions: PermissionRecordItem[];
  deviceConnections: DeviceConnectionRecord[];
  automationTasks: AutomationTaskRecord[];
  actionLogs: ActionLogEntry[];
  refreshDeviceControlState: () => Promise<void>;
  emergencyStopAll: (reason?: string) => Promise<void>;

  // Autonomous Android UI Agent
  agentSession: AgentTaskSession | null;
  runDeviceCommand: (
    command: string,
    opts?: { speakFeedback?: boolean }
  ) => Promise<AgentTaskSession>;
  stopDeviceAgent: (reason?: string) => Promise<void>;
  confirmAgentAction: (editedMessage?: string) => void;
  cancelAgentAction: () => void;
  selectAgentContact: (contact: ContactCandidate) => void;
  retryAgentPermission: () => void;
  dismissAgentPanel: () => void;
}

const FaizaContext = createContext<FaizaContextValue | null>(null);

export const FaizaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [entitlement, setEntitlement] = useState<UserEntitlement | null>(null);
  const [publicPlans, setPublicPlans] = useState<SubscriptionPlan[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);
  const [accountBlocked, setAccountBlocked] = useState<{ status: 'SUSPENDED' | 'BANNED'; message: string } | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(() => {
    try {
      const cached = localStorage.getItem('faiza_appearance_cache');
      if (cached) {
        const parsed = JSON.parse(cached) as Partial<UserPreferences>;
        const nextTheme = parsed.theme === 'light' || parsed.theme === 'dark' ? parsed.theme : DEFAULT_PREFERENCES.theme;
        const nextAccent =
          typeof parsed.accentColor === 'string' &&
          ACCENT_COLOR_IDS.includes(parsed.accentColor as UserPreferences['accentColor'])
            ? (parsed.accentColor as UserPreferences['accentColor'])
            : DEFAULT_PREFERENCES.accentColor;
        return {
          ...DEFAULT_PREFERENCES,
          theme: nextTheme,
          accentColor: nextAccent,
        };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PREFERENCES;
  });
  const [featureFlags, setFeatureFlags] = useState<FeatureFlagsConfig>(DEFAULT_FEATURE_FLAGS);
  const featureFlagsRef = useRef<FeatureFlagsConfig>(featureFlags);
  featureFlagsRef.current = featureFlags;
  const [savageAdminConfig, setSavageAdminConfig] = useState<SavageEngineAdminConfig>(
    DEFAULT_SAVAGE_ADMIN_CONFIG
  );
  const savageAdminConfigRef = useRef<SavageEngineAdminConfig>(savageAdminConfig);
  savageAdminConfigRef.current = savageAdminConfig;
  const [feedbackMap, setFeedbackMap] = useState<Record<string, MessageFeedbackRecord>>({});
  const [health, setHealth] = useState<SystemHealthStatus | null>(null);

  const [jarvisState, setJarvisState] = useState<JarvisState>('IDLE');
  const [currentEmotion, setCurrentEmotion] = useState<EmotionSignal | null>(null);
  const [lastRoutingTier, setLastRoutingTier] = useState<RoutingTier | null>(null);
  const [activeTools, setActiveTools] = useState<ToolExecutionRecord[]>([]);
  const [audioLevel, setAudioLevel] = useState(0);
  const [avatarGesture, setAvatarGesture] = useState<AvatarGesture>(null);

  const [activePage, setActivePage] = useState<AppPage>('hud');
  const [nokiaSelectedGame, setNokiaSelectedGame] = useState<NokiaGameId | null>(null);
  const [nokiaLaunchNonce, setNokiaLaunchNonce] = useState<number>(0);
  const [nokiaControlCommand, setNokiaControlCommand] =
    useState<NokiaRuntimeControlAction | null>(null);
  const [nokiaControlNonce, setNokiaControlNonce] = useState<number>(0);
  const [nokiaActiveTab, setNokiaActiveTab] = useState<ArcadeSectionTab>('home');
  const [nokiaTelemetry, setNokiaTelemetry] = useState<ArcadeTelemetrySnapshot>({
    gameId: 'snake',
    score: 0,
    screenState: 'BOOT',
  });
  const nokiaTelemetryRef = useRef<ArcadeTelemetrySnapshot>(nokiaTelemetry);
  nokiaTelemetryRef.current = nokiaTelemetry;
  const [nokiaCompanionSignal, setNokiaCompanionSignal] =
    useState<ArcadeCompanionSignal | null>(null);
  const [nokiaCompanionMuted, setNokiaCompanionMuted] = useState<boolean>(false);
  const [arcadeProfile, setArcadeProfile] = useState<ArcadePlayerProfileData | null>(() =>
    getGuestArcadeProfile()
  );

  const refreshArcadeProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setArcadeProfile(getGuestArcadeProfile());
      return;
    }
    try {
      const res = await apiClient.getArcadeProfile();
      setArcadeProfile(res.profile);
    } catch {
      // keep existing snapshot
    }
  }, []);

  const openNokiaGames = useCallback((gameId?: NokiaGameId | null) => {
    setNokiaSelectedGame(gameId ?? null);
    setNokiaLaunchNonce((prev) => prev + 1);
    setNokiaActiveTab('home');
    setActivePage('nokia-games');
    setHudChatOpen(false);
  }, []);

  const openNokiaSection = useCallback((tab: ArcadeSectionTab) => {
    setNokiaActiveTab(tab);
    setActivePage('nokia-games');
    setHudChatOpen(false);
  }, []);

  const dispatchNokiaControl = useCallback((control: NokiaRuntimeControlAction) => {
    setNokiaControlCommand(control);
    setNokiaControlNonce((prev) => prev + 1);
    setNokiaActiveTab('home');
    setActivePage('nokia-games');
    setHudChatOpen(false);
  }, []);

  const triggerNokiaCompanion = useCallback(
    (trigger: ArcadeCompanionSignal['trigger'], playerMessage?: string) => {
      setNokiaCompanionSignal((prev) => ({
        trigger,
        playerMessage,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
    },
    []
  );

  const handleNokiaVoiceCommand = useCallback(
    (
      cmd: NonNullable<ReturnType<typeof detectNokiaGameCommand>>,
      rawText: string
    ): string => {
      if (cmd.action === 'companion' && cmd.companionCommand) {
        const c: NokiaCompanionCommandType = cmd.companionCommand;
        if (c === 'stop_commentary') {
          setNokiaCompanionMuted(true);
          return 'Gaming commentary muted. Say "Faiza, resume commentary" whenever you want me back.';
        }
        if (c === 'resume_commentary') {
          setNokiaCompanionMuted(false);
          return 'Gaming commentary resumed! Let’s win this.';
        }
        setActivePage('nokia-games');
        setHudChatOpen(false);
        triggerNokiaCompanion(c, rawText);
        if (c === 'score_check') {
          const snap = nokiaTelemetryRef.current;
          return `Your current score in ${snap.gameId} is ${snap.score}${
            snap.level ? ` on level ${snap.level}` : ''
          }. Keep pushing!`;
        }
        if (c === 'explain') return 'Opening game rules and live guide in FAIZA Gaming Companion.';
        if (c === 'help_win') return 'Analyzing your game state for winning strategy!';
        return 'Preparing a live gaming tip for you right now!';
      }

      if (cmd.action === 'open_section' && cmd.sectionTab) {
        openNokiaSection(cmd.sectionTab);
        const labelMap: Record<ArcadeSectionTab, string> = {
          home: 'Nokia Retro Arcade Home',
          companion: 'FAIZA Gaming Companion',
          leaderboard: 'Global Leaderboard',
          multiplayer: 'Multiplayer Arena',
          achievements: 'Achievements Showcase',
          daily: 'Daily Challenges',
          profile: 'Gaming Profile',
        };
        return `Opening ${labelMap[cmd.sectionTab]}.`;
      }

      if (cmd.action === 'control' && cmd.control) {
        dispatchNokiaControl(cmd.control);
        return cmd.control === 'pause'
          ? 'Game paused.'
          : cmd.control === 'resume'
            ? 'Resuming game.'
            : cmd.control === 'restart'
              ? 'Restarting game.'
              : 'Exited to Nokia Retro Arcade menu.';
      }

      openNokiaGames(cmd.gameId ?? null);
      return cmd.gameTitle
        ? `Opening Nokia Retro Arcade and launching ${cmd.gameTitle}. Enjoy playing!`
        : 'Opening Nokia Retro Arcade! Choose from 9 classic Nokia 3310 games on the keypad.';
    },
    [dispatchNokiaControl, openNokiaGames, openNokiaSection, triggerNokiaCompanion]
  );
  const [activeCompanionMood, setActiveCompanionMoodState] = useState<CompanionMoodId | null>(
    () => {
      try {
        if (localStorage.getItem('faiza_business_mode') === 'true') return 'business';
        if (localStorage.getItem('faiza_savage_mode') === 'true') return 'savage';
        const saved = localStorage.getItem('faiza_companion_mood');
        if (
          saved === 'happy' ||
          saved === 'calm' ||
          saved === 'tired' ||
          saved === 'stressed' ||
          saved === 'sad' ||
          saved === 'motivated' ||
          saved === 'unsure' ||
          saved === 'business' ||
          saved === 'savage'
        ) {
          return saved;
        }
      } catch {
        // ignore storage errors
      }
      return null;
    }
  );
  const setActiveCompanionMood = useCallback<
    React.Dispatch<React.SetStateAction<CompanionMoodId | null>>
  >((value) => {
    setActiveCompanionMoodState((prev) => {
      const next = typeof value === 'function' ? value(prev) : value;
      try {
        if (next) localStorage.setItem('faiza_companion_mood', next);
        else localStorage.removeItem('faiza_companion_mood');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);
  const [activeCompanionActivity, setActiveCompanionActivity] = useState<string | null>(null);
  const [islamicModeGlobal, setIslamicModeGlobalState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('faiza_islamic_mode') === 'true';
    } catch {
      return false;
    }
  });
  const setIslamicModeGlobal = useCallback((enabled: boolean) => {
    setIslamicModeGlobalState(enabled);
    try {
      localStorage.setItem('faiza_islamic_mode', String(enabled));
    } catch {
      // ignore storage errors
    }
  }, []);
  const [islamicTopic, setIslamicTopic] = useState<string | null>(null);
  const [madhhabPreference, setMadhhabPreferenceState] = useState<MadhhabPreference>(() => {
    try {
      const saved = localStorage.getItem('faiza_islamic_madhhab');
      if (
        saved === 'General' ||
        saved === 'Hanafi' ||
        saved === 'Maliki' ||
        saved === "Shafi'i" ||
        saved === 'Hanbali'
      ) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'General';
  });
  const setMadhhabPreference = useCallback((madhhab: MadhhabPreference) => {
    setMadhhabPreferenceState(madhhab);
    try {
      localStorage.setItem('faiza_islamic_madhhab', madhhab);
    } catch {
      // ignore storage errors
    }
  }, []);
  const [islamicIncludeTransliteration, setIslamicIncludeTransliterationState] = useState<boolean>(
    () => {
      try {
        const saved = localStorage.getItem('faiza_islamic_translit');
        return saved !== 'false';
      } catch {
        return true;
      }
    }
  );
  const setIslamicIncludeTransliteration = useCallback((enabled: boolean) => {
    setIslamicIncludeTransliterationState(enabled);
    try {
      localStorage.setItem('faiza_islamic_translit', String(enabled));
    } catch {
      // ignore storage errors
    }
  }, []);
  const [avatarMode, setAvatarModeState] = useState<AvatarVisualMode>(() => {
    try {
      const saved = localStorage.getItem('faiza_avatar_mode');
      if (
        saved === 'ai_mask' ||
        saved === 'human_hologram' ||
        saved === 'anime_hologram' ||
        saved === 'ai_orb' ||
        saved === 'islamic' ||
        saved === 'businessman' ||
        saved === 'savage' ||
        saved === 'girlfriend' ||
        saved === 'ultron'
      ) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'human_hologram';
  });
  const [previousAvatarMode, setPreviousAvatarModeState] = useState<
    Exclude<AvatarVisualMode, 'islamic' | 'businessman' | 'savage' | 'girlfriend' | 'ultron' | 'doctor'>
  >(() => {
    try {
      const saved = localStorage.getItem('faiza_prev_avatar_mode');
      if (
        saved === 'ai_mask' ||
        saved === 'human_hologram' ||
        saved === 'anime_hologram' ||
        saved === 'ai_orb'
      ) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'human_hologram';
  });
  const [ultronSettings, setUltronSettingsState] = useState<UltronCharacterSettings>(() =>
    loadUltronSettings()
  );
  const [ultronFullscreenOpen, setUltronFullscreenOpen] = useState(false);
  const [ultronSuccessActive, setUltronSuccessActive] = useState(false);
  const ultronSuccessTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearUltronSuccess = useCallback(() => {
    if (ultronSuccessTimerRef.current) {
      clearTimeout(ultronSuccessTimerRef.current);
      ultronSuccessTimerRef.current = null;
    }
    setUltronSuccessActive(false);
  }, []);

  const triggerUltronSuccess = useCallback(() => {
    if (ultronSuccessTimerRef.current) {
      clearTimeout(ultronSuccessTimerRef.current);
    }
    setUltronSuccessActive(true);
    ultronSuccessTimerRef.current = setTimeout(() => {
      setUltronSuccessActive(false);
      ultronSuccessTimerRef.current = null;
    }, 3500);
  }, []);

  const updateUltronSettings = useCallback((patch: Partial<UltronCharacterSettings>) => {
    setUltronSettingsState((prev) => {
      const next = normalizeUltronSettings({ ...prev, ...patch });
      saveUltronSettings(next);
      return next;
    });
  }, []);

  const resetUltronSettings = useCallback(() => {
    const next = { ...DEFAULT_ULTRON_SETTINGS };
    setUltronSettingsState(next);
    saveUltronSettings(next);
  }, []);
  const [businessModeGlobal, setBusinessModeGlobalState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('faiza_business_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [businessTopic, setBusinessTopic] = useState<string | null>(null);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfileContext>(() => {
    try {
      const raw = localStorage.getItem('faiza_business_profile_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as BusinessProfileContext;
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return { currency: 'BDT' };
  });
  const updateBusinessProfile = useCallback((patch: Partial<BusinessProfileContext>) => {
    setBusinessProfile((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem('faiza_business_profile_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const [savageModeGlobal, setSavageModeGlobalState] = useState<boolean>(() => {
    try {
      return localStorage.getItem('faiza_savage_mode') === 'true';
    } catch {
      return false;
    }
  });
  const [savageExpressionOverride, setSavageExpressionOverride] = useState<SavageExpression | null>(
    null
  );

  const avatarModeRef = useRef(avatarMode);
  avatarModeRef.current = avatarMode;
  const previousAvatarModeRef = useRef(previousAvatarMode);
  previousAvatarModeRef.current = previousAvatarMode;
  const previousNonBusinessMoodRef = useRef<CompanionMoodId | null>(null);
  const modeEpochRef = useRef(0);
  const cancelStreamRef = useRef<() => void>(() => {});
  const cancelInFlightForModeSwitch = useCallback(() => {
    modeEpochRef.current += 1;
    cancelStreamRef.current();
    setSavageExpressionOverride(null);
    setCurrentEmotion(null);
    clearUltronSuccess();
  }, [clearUltronSuccess]);

  const savageAllowed =
    featureFlags.savageEngine &&
    savageAdminConfig.enabled &&
    preferences.savageModeEnabled !== false;

  const isBusinessModeActive =
    businessModeGlobal ||
    activeCompanionMood === 'business' ||
    activePage === 'business' ||
    avatarMode === 'businessman';

  const isIslamicModeActive =
    !isBusinessModeActive &&
    (avatarMode === 'islamic' || activePage === 'islamic' || islamicModeGlobal);

  const isSavageModeActive =
    savageAllowed &&
    !isBusinessModeActive &&
    !isIslamicModeActive &&
    (savageModeGlobal ||
      activeCompanionMood === 'savage' ||
      activePage === 'savage' ||
      avatarMode === 'savage');

  const isUltronModeActive =
    !isBusinessModeActive &&
    !isIslamicModeActive &&
    !isSavageModeActive &&
    avatarMode === 'ultron';

  const persistBusinessModeFlag = useCallback((enabled: boolean) => {
    setBusinessModeGlobalState(enabled);
    try {
      localStorage.setItem('faiza_business_mode', String(enabled));
    } catch {
      // ignore storage errors
    }
  }, []);

  const persistSavageModeFlag = useCallback((enabled: boolean) => {
    setSavageModeGlobalState(enabled);
    try {
      localStorage.setItem('faiza_savage_mode', String(enabled));
    } catch {
      // ignore storage errors
    }
  }, []);

  const setAvatarMode = useCallback(
    (mode: AvatarVisualMode) => {
      const current = avatarModeRef.current;
      if (mode !== current) {
        cancelInFlightForModeSwitch();
      }
      if (mode === 'islamic') {
        if (
          current !== 'islamic' &&
          current !== 'businessman' &&
          current !== 'savage' &&
          current !== 'girlfriend' &&
          current !== 'ultron' &&
          current !== 'doctor'
        ) {
          setPreviousAvatarModeState(current);
          try {
            localStorage.setItem('faiza_prev_avatar_mode', current);
          } catch {
            // ignore
          }
        }
        persistBusinessModeFlag(false);
        persistSavageModeFlag(false);
        setSavageExpressionOverride(null);
        setActiveCompanionMood((prev) =>
          prev === 'business' || prev === 'savage' ? null : prev
        );
      } else if (mode === 'businessman') {
        if (
          current !== 'islamic' &&
          current !== 'businessman' &&
          current !== 'savage' &&
          current !== 'girlfriend' &&
          current !== 'ultron' &&
          current !== 'doctor'
        ) {
          setPreviousAvatarModeState(current);
          try {
            localStorage.setItem('faiza_prev_avatar_mode', current);
          } catch {
            // ignore
          }
        }
        setIslamicModeGlobal(false);
        persistSavageModeFlag(false);
        setSavageExpressionOverride(null);
        setActiveCompanionMood((prev) => (prev === 'savage' ? null : prev));
      } else if (mode === 'savage') {
        if (
          current !== 'islamic' &&
          current !== 'businessman' &&
          current !== 'savage' &&
          current !== 'girlfriend' &&
          current !== 'ultron' &&
          current !== 'doctor'
        ) {
          setPreviousAvatarModeState(current);
          try {
            localStorage.setItem('faiza_prev_avatar_mode', current);
          } catch {
            // ignore
          }
        }
        setIslamicModeGlobal(false);
        persistBusinessModeFlag(false);
        setActiveCompanionMood((prev) => (prev === 'business' ? null : prev));
      } else if (mode === 'girlfriend') {
        if (
          current !== 'islamic' &&
          current !== 'businessman' &&
          current !== 'savage' &&
          current !== 'girlfriend' &&
          current !== 'ultron' &&
          current !== 'doctor'
        ) {
          setPreviousAvatarModeState(current);
          try {
            localStorage.setItem('faiza_prev_avatar_mode', current);
          } catch {
            // ignore
          }
        }
        setIslamicModeGlobal(false);
        persistBusinessModeFlag(false);
        persistSavageModeFlag(false);
        setSavageExpressionOverride(null);
        setActiveCompanionMood((prev) =>
          prev === 'business' || prev === 'savage' ? null : prev
        );
      } else if (mode === 'ultron') {
        if (
          current !== 'islamic' &&
          current !== 'businessman' &&
          current !== 'savage' &&
          current !== 'girlfriend' &&
          current !== 'ultron' &&
          current !== 'doctor'
        ) {
          setPreviousAvatarModeState(current);
          try {
            localStorage.setItem('faiza_prev_avatar_mode', current);
          } catch {
            // ignore
          }
        }
        setIslamicModeGlobal(false);
        persistBusinessModeFlag(false);
        persistSavageModeFlag(false);
        setSavageExpressionOverride(null);
        setActiveCompanionMood((prev) =>
          prev === 'business' || prev === 'savage' ? null : prev
        );
      } else if (mode === 'doctor') {
        if (
          current !== 'islamic' &&
          current !== 'businessman' &&
          current !== 'savage' &&
          current !== 'girlfriend' &&
          current !== 'ultron' &&
          current !== 'doctor'
        ) {
          setPreviousAvatarModeState(current);
          try {
            localStorage.setItem('faiza_prev_avatar_mode', current);
          } catch {
            // ignore
          }
        }
        setIslamicModeGlobal(false);
        persistBusinessModeFlag(false);
        persistSavageModeFlag(false);
        setSavageExpressionOverride(null);
        setActiveCompanionMood((prev) =>
          prev === 'business' || prev === 'savage' ? null : prev
        );
      } else {
        setPreviousAvatarModeState(mode);
        setIslamicModeGlobal(false);
        persistBusinessModeFlag(false);
        persistSavageModeFlag(false);
        setSavageExpressionOverride(null);
        setActiveCompanionMood((prev) =>
          prev === 'business' || prev === 'savage' ? null : prev
        );
        try {
          localStorage.setItem('faiza_prev_avatar_mode', mode);
        } catch {
          // ignore
        }
      }
      setAvatarModeState(mode);
      try {
        localStorage.setItem('faiza_avatar_mode', mode);
      } catch {
        // ignore
      }
    },
    [cancelInFlightForModeSwitch, persistBusinessModeFlag, persistSavageModeFlag, setIslamicModeGlobal]
  );

  const activateBusinessMode = useCallback(
    (options?: { switchAvatar?: boolean; navigate?: boolean; topic?: string }) => {
      cancelInFlightForModeSwitch();
      const currentMood = activeMoodRef.current;
      if (currentMood && currentMood !== 'business' && currentMood !== 'savage') {
        previousNonBusinessMoodRef.current = currentMood;
      }
      setIslamicModeGlobal(false);
      persistSavageModeFlag(false);
      persistBusinessModeFlag(true);
      setActiveCompanionMood('business');
      if (options?.topic) {
        setBusinessTopic(options.topic);
      }
      if (options?.switchAvatar !== false) {
        setAvatarMode('businessman');
      }
      if (options?.navigate) {
        setActivePage('business');
      }
    },
    [
      cancelInFlightForModeSwitch,
      persistBusinessModeFlag,
      persistSavageModeFlag,
      setAvatarMode,
      setIslamicModeGlobal,
    ]
  );

  const deactivateBusinessMode = useCallback(() => {
    cancelInFlightForModeSwitch();
    persistBusinessModeFlag(false);
    setBusinessTopic(null);
    setActiveCompanionMood(previousNonBusinessMoodRef.current);
    if (avatarModeRef.current === 'businessman') {
      const target = previousAvatarModeRef.current || 'human_hologram';
      setAvatarModeState(target);
      try {
        localStorage.setItem('faiza_avatar_mode', target);
      } catch {
        // ignore
      }
    }
    if (activePageRef.current === 'business') {
      setActivePage('hud');
    }
  }, [cancelInFlightForModeSwitch, persistBusinessModeFlag]);

  const setBusinessModeGlobal = useCallback(
    (enabled: boolean) => {
      if (enabled) {
        activateBusinessMode({ switchAvatar: true });
      } else {
        deactivateBusinessMode();
      }
    },
    [activateBusinessMode, deactivateBusinessMode]
  );

  const activateSavageMode = useCallback(
    (options?: {
      switchAvatar?: boolean;
      navigate?: boolean;
      intensity?: SavageRoastIntensity;
      style?: SavageRoastStyle;
    }) => {
      cancelInFlightForModeSwitch();
      const currentMood = activeMoodRef.current;
      if (currentMood && currentMood !== 'business' && currentMood !== 'savage') {
        previousNonBusinessMoodRef.current = currentMood;
      }
      setIslamicModeGlobal(false);
      persistBusinessModeFlag(false);
      persistSavageModeFlag(true);
      setActiveCompanionMood('savage');
      if (options?.switchAvatar !== false) {
        setAvatarMode('savage');
      }
      if (options?.navigate) {
        setActivePage('savage');
      }
    },
    [
      cancelInFlightForModeSwitch,
      persistBusinessModeFlag,
      persistSavageModeFlag,
      setAvatarMode,
      setIslamicModeGlobal,
    ]
  );

  const deactivateSavageMode = useCallback(() => {
    cancelInFlightForModeSwitch();
    persistSavageModeFlag(false);
    setSavageExpressionOverride(null);
    setActiveCompanionMood((prev) =>
      prev === 'savage' ? previousNonBusinessMoodRef.current : prev
    );
    if (avatarModeRef.current === 'savage') {
      const target = previousAvatarModeRef.current || 'human_hologram';
      setAvatarModeState(target);
      try {
        localStorage.setItem('faiza_avatar_mode', target);
      } catch {
        // ignore
      }
    }
    if (activePageRef.current === 'savage') {
      setActivePage('hud');
    }
  }, [cancelInFlightForModeSwitch, persistSavageModeFlag]);

  const setSavageModeGlobal = useCallback(
    (enabled: boolean) => {
      if (enabled) {
        activateSavageMode({ switchAvatar: true });
      } else {
        deactivateSavageMode();
      }
    },
    [activateSavageMode, deactivateSavageMode]
  );

  const restorePreviousAvatarMode = useCallback(() => {
    cancelInFlightForModeSwitch();
    const target = previousAvatarModeRef.current || 'human_hologram';
    setIslamicModeGlobal(false);
    persistBusinessModeFlag(false);
    persistSavageModeFlag(false);
    setSavageExpressionOverride(null);
    setActiveCompanionMood((prev) =>
      prev === 'business' || prev === 'savage' ? previousNonBusinessMoodRef.current : prev
    );
    setAvatarModeState(target);
    try {
      localStorage.setItem('faiza_avatar_mode', target);
    } catch {
      // ignore
    }
    if (
      activePageRef.current === 'islamic' ||
      activePageRef.current === 'business' ||
      activePageRef.current === 'savage'
    ) {
      setActivePage('hud');
    }
  }, [
    cancelInFlightForModeSwitch,
    persistBusinessModeFlag,
    persistSavageModeFlag,
    setIslamicModeGlobal,
  ]);
  const [requestedSettingsTab, setRequestedSettingsTab] = useState<string | null>(null);
  const [requestedSettingsAnchor, setRequestedSettingsAnchor] = useState<string | null>(null);
  const openSettingsTab = useCallback((tab: string) => {
    setRequestedSettingsTab(tab);
    setRequestedSettingsAnchor(null);
    setActivePage('settings');
  }, []);
  const openSettingsTarget = useCallback((tab: SettingsTabId, anchor?: string | null) => {
    setRequestedSettingsTab(tab);
    setRequestedSettingsAnchor(anchor ?? null);
    setActivePage('settings');
  }, []);
  const [appControlFeedback, setAppControlFeedback] = useState<AppControlFeedbackEvent | null>(null);
  const [pendingControlConfirm, setPendingControlConfirm] =
    useState<PendingSensitiveConfirmation | null>(null);
  const appControlFeedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const appControlContextRef = useRef<AppControlContextState>({
    currentPage: 'hud',
    currentSettingsTab: null,
    lastActiveFeatureId: 'hud',
    lastActiveSettingId: null,
    history: [{ page: 'hud', label: 'Home HUD', timestamp: Date.now() }],
    historyIndex: 0,
  });
  const showControlFeedback = useCallback(
    (evt: Omit<AppControlFeedbackEvent, 'id' | 'timestamp'>) => {
      if (appControlFeedbackTimerRef.current) clearTimeout(appControlFeedbackTimerRef.current);
      setAppControlFeedback({
        ...evt,
        id: `ac-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
      });
      if (evt.status === 'success' || evt.status === 'error') {
        appControlFeedbackTimerRef.current = setTimeout(() => {
          setAppControlFeedback(null);
        }, 5200);
      }
    },
    []
  );
  const dismissControlFeedback = useCallback(() => {
    if (appControlFeedbackTimerRef.current) clearTimeout(appControlFeedbackTimerRef.current);
    setAppControlFeedback(null);
  }, []);
  const executeAppControlCommandRef = useRef<
    (text: string, options?: { speakFeedback?: boolean }) => Promise<AppControlExecutionResult>
  >(async () => ({
    handled: false,
    status: 'ignored',
    intent: 'unknown',
    message: '',
    nextContext: appControlContextRef.current,
  }));
  useEffect(() => {
    if (activePage !== appControlContextRef.current.currentPage) {
      appControlContextRef.current = pushNavigationHistory(appControlContextRef.current, {
        page: activePage,
        label: activePage.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      });
    }
  }, [activePage]);
  const [hudChatOpen, setHudChatOpen] = useState(false);
  const [hudToolModal, setHudToolModal] = useState<HudToolModal>(null);
  const [sessionDrawerOpen, setSessionDrawerOpen] = useState(false);
  const [memoryCategoryFilter, setMemoryCategoryFilter] = useState('ALL');
  const [callModeOpen, setCallModeOpenState] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  const [gmailModalOpen, setGmailModalOpen] = useState(false);
  const [gmailTab, setGmailTab] = useState<GmailFolderTab>('compose');
  const [gmailDraftSeed, setGmailDraftSeed] = useState<GmailComposeDraft | null>(null);
  const [gmailSearchSeed, setGmailSearchSeed] = useState('');
  const [gmailConnected, setGmailConnected] = useState(false);
  const [gmailModifyGranted, setGmailModifyGranted] = useState(false);
  const [publicApisModalOpen, setPublicApisModalOpen] = useState(false);
  const [publicApisSeed, setPublicApisSeed] = useState<{
    query?: string;
    category?: string;
    apiId?: string;
  } | null>(null);

  const gestureTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggerAvatarGesture = useCallback(
    (gesture: Exclude<AvatarGesture, null>, durationMs = 3600) => {
      if (gestureTimerRef.current) clearTimeout(gestureTimerRef.current);
      setAvatarGesture(gesture);
      gestureTimerRef.current = setTimeout(() => {
        setAvatarGesture(null);
      }, durationMs);
    },
    []
  );

  const setCallModeOpen = useCallback((open: boolean) => {
    if (open) {
      faizaVoicePlayer.unlockAudio();
    }
    setCallModeOpenState(open);
  }, []);

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMoreMessages, setHasMoreMessages] = useState(false);

  const [streamingText, setStreamingText] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [assistantItems, setAssistantItems] = useState<AssistantItem[]>([]);
  const [proactiveSuggestions, setProactiveSuggestions] = useState<ProactiveSuggestion[]>([]);
  const [proactiveSuppressedReason, setProactiveSuppressedReason] = useState<string | null>(null);
  const [dailyBriefing, setDailyBriefing] = useState<DailyBriefingData | null>(null);

  const [continuousVoiceActive, setContinuousVoiceActive] = useState(false);
  const [liveUserTranscript, setLiveUserTranscript] = useState('');
  const continuousCtrlRef = useRef<ContinuousCallController | null>(null);
  const continuousLiveCtrlRef = useRef<LiveVoiceController | null>(null);
  const continuousActiveRef = useRef(false);
  const continuousBusyRef = useRef(false);
  const callModeOpenRef = useRef(callModeOpen);
  callModeOpenRef.current = callModeOpen;
  const prefsRef = useRef(preferences);
  prefsRef.current = preferences;
  const isStreamingRef = useRef(isStreaming);
  isStreamingRef.current = isStreaming;
  const activeConvIdRef = useRef(activeConversationId);
  activeConvIdRef.current = activeConversationId;

  const [mediaState, setMediaState] = useState<MediaDockState>({
    visible: false,
    queue: [],
    currentIndex: 0,
    isPlaying: false,
    isPaused: false,
    volume: 80,
    repeat: false,
    autoplayBlocked: false,
    commandSignal: null,
  });
  const [pendingOpenUrl, setPendingOpenUrl] = useState<{ url: string; title?: string } | null>(null);
  const [youtubePickerData, setYoutubePickerData] = useState<{
    query?: string;
    searchUrl: string;
    videos: YouTubeVideoResult[];
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  cancelStreamRef.current = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    faizaVoicePlayer.stop(setAudioLevel);
    if (DeviceAutomationBridge.isNativeAndroid()) {
      void DeviceAutomationBridge.stopNativeSpeech();
    }
    setIsStreaming(false);
    setStreamingText('');
    setIsSpeaking(false);
    setActiveTools([]);
  };
  const hasAppliedDefaultPage = useRef(false);
  const commandNonceRef = useRef(0);

  // ---------------- Module 1: Browser State ----------------
  const makeInitialTab = (): BrowserTabState => ({
    id: 'tab-home',
    title: 'New Tab · FAIZA Browser',
    url: '',
    history: [],
    historyIndex: -1,
    loading: false,
    error: null,
    viewMode: 'search',
    pageData: null,
    searchData: null,
    lastUpdatedAt: new Date().toISOString(),
  });

  const [browserTabs, setBrowserTabs] = useState<BrowserTabState[]>(() => [makeInitialTab()]);
  const [activeBrowserTabId, setActiveBrowserTabId] = useState<string>('tab-home');
  const [browserBookmarks, setBrowserBookmarks] = useState<BrowserBookmark[]>([]);
  const [browserHistory, setBrowserHistory] = useState<BrowserHistoryEntry[]>([]);
  const [browserSettings, setBrowserSettings] = useState<BrowserSettingsData>({
    searchEngine: 'gemini_web',
    homeUrl: 'https://en.wikipedia.org/wiki/Artificial_intelligence',
    readerModeDefault: true,
    safeSearch: true,
    blockTrackers: true,
  });
  const [browserAiFeed, setBrowserAiFeed] = useState<{
    action: string;
    summary: string;
    url?: string;
    timestamp: string;
  } | null>(null);
  const [browserDomSignal, setBrowserDomSignal] = useState<{
    action: 'scroll_down' | 'scroll_up' | 'scroll_top' | 'focus_search';
    nonce: number;
  } | null>(null);

  const browserTabsRef = useRef(browserTabs);
  browserTabsRef.current = browserTabs;
  const activeBrowserTabIdRef = useRef(activeBrowserTabId);
  activeBrowserTabIdRef.current = activeBrowserTabId;

  // ---------------- Module 2: Screen Vision State ----------------
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [nativeScreenFrameUrl, setNativeScreenFrameUrl] = useState<string | null>(null);
  const [screenSourceType, setScreenSourceType] = useState<
    'NONE' | 'DISPLAY_MEDIA' | 'NATIVE_ANDROID' | 'CAMERA_VISION' | 'IMAGE_SNAPSHOT'
  >('NONE');
  const [screenShareStatus, setScreenShareStatus] = useState<ScreenShareStatus>('OFF');
  const [screenSession, setScreenSession] = useState<ScreenShareSessionRecord | null>(null);
  const [screenCaptureMode, setScreenCaptureModeState] = useState<ScreenCaptureMode>('ON_DEMAND');
  const [screenIntervalSec, setScreenIntervalSecState] = useState<number>(10);
  const [isAnalyzingScreen, setIsAnalyzingScreen] = useState(false);
  const [lastScreenAnalysis, setLastScreenAnalysis] = useState<ScreenVisionAnalysis | null>(null);
  const [lastChartAnalysis, setLastChartAnalysis] = useState<TradingChartAnalysis | null>(null);
  const [screenVisionMode, setScreenVisionMode] = useState<'screen' | 'chart'>('screen');
  const [screenError, setScreenError] = useState<string | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const nativeScreenFrameRef = useRef<string | null>(null);
  nativeScreenFrameRef.current = nativeScreenFrameUrl;
  const screenSourceTypeRef = useRef<
    'NONE' | 'DISPLAY_MEDIA' | 'NATIVE_ANDROID' | 'CAMERA_VISION' | 'IMAGE_SNAPSHOT'
  >('NONE');
  screenSourceTypeRef.current = screenSourceType;
  const screenSessionRef = useRef<ScreenShareSessionRecord | null>(null);
  screenSessionRef.current = screenSession;
  const screenStatusRef = useRef<ScreenShareStatus>('OFF');
  screenStatusRef.current = screenShareStatus;
  const hiddenVideoRef = useRef<HTMLVideoElement | null>(null);
  const lastFrameSignatureRef = useRef<string>('');

  // Trading Intelligence History, Hybrid OHLCV & Candle-Close Scheduler
  const [tradingHistory, setTradingHistory] = useState<TradingHistoryRecord[]>([]);
  const [tradingHistoryLoading, setTradingHistoryLoading] = useState(false);
  const [saveChartSnapshotsOptIn, setSaveChartSnapshotsOptIn] = useState(false);
  const [pendingOhlcvInput, setPendingOhlcvInput] = useState('');
  const [nextCandleCountdownSec, setNextCandleCountdownSec] = useState<number | null>(null);
  const [nextCandleTargetLabel, setNextCandleTargetLabel] = useState<string | null>(null);
  const lastChartAnalysisRef = useRef<TradingChartAnalysis | null>(null);
  lastChartAnalysisRef.current = lastChartAnalysis;
  const saveChartSnapshotsOptInRef = useRef(saveChartSnapshotsOptIn);
  saveChartSnapshotsOptInRef.current = saveChartSnapshotsOptIn;
  const pendingOhlcvInputRef = useRef(pendingOhlcvInput);
  pendingOhlcvInputRef.current = pendingOhlcvInput;
  const nextCandleTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextCandleIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const nextCandleTargetMsRef = useRef<number | null>(null);

  // Twelve Data Market Data Feed State
  const [marketSymbol, setMarketSymbolState] = useState<string>('EUR/USD');
  const [marketInterval, setMarketIntervalState] = useState<TwelveDataInterval>('5min');
  const [marketExchange, setMarketExchange] = useState<string>('');
  const [marketQuote, setMarketQuote] = useState<MarketDataLatestQuote | null>(null);
  const [marketSeries, setMarketSeries] = useState<MarketDataSeriesResult | null>(null);
  const [marketStatus, setMarketStatus] = useState<MarketDataProviderStatus | null>(null);
  const [marketFeedState, setMarketFeedState] = useState<MarketDataFeedState>('DISCONNECTED');
  const [marketError, setMarketError] = useState<string | null>(null);
  const [marketAutoRefresh, setMarketAutoRefresh] = useState<boolean>(false);
  const [marketHybridPairEnabled, setMarketHybridPairEnabled] = useState<boolean>(true);
  const [recentMarketSymbols, setRecentMarketSymbols] = useState<string[]>([
    'EUR/USD',
    'GBP/USD',
    'BTC/USD',
    'XAU/USD',
    'AAPL',
  ]);
  const marketSymbolRef = useRef(marketSymbol);
  marketSymbolRef.current = marketSymbol;
  const marketIntervalRef = useRef(marketInterval);
  marketIntervalRef.current = marketInterval;
  const marketExchangeRef = useRef(marketExchange);
  marketExchangeRef.current = marketExchange;
  const marketQuoteRef = useRef(marketQuote);
  marketQuoteRef.current = marketQuote;
  const marketFeedStateRef = useRef(marketFeedState);
  marketFeedStateRef.current = marketFeedState;
  const marketHybridPairRef = useRef(marketHybridPairEnabled);
  marketHybridPairRef.current = marketHybridPairEnabled;

  const setMarketSymbol = useCallback((sym: string) => {
    const clean = sym.trim().toUpperCase();
    if (!clean) return;
    setMarketSymbolState(clean);
    setRecentMarketSymbols((prev) => [clean, ...prev.filter((s) => s !== clean)].slice(0, 8));
  }, []);

  const setMarketInterval = useCallback((interval: TwelveDataInterval) => {
    setMarketIntervalState(interval);
  }, []);

  // ---------------- Module 3-5: Device Control State ----------------
  const [devicePermissions, setDevicePermissions] = useState<PermissionRecordItem[]>([]);
  const [deviceConnections, setDeviceConnections] = useState<DeviceConnectionRecord[]>([]);
  const [automationTasks, setAutomationTasks] = useState<AutomationTaskRecord[]>([]);
  const [actionLogs, setActionLogs] = useState<ActionLogEntry[]>([]);
  const [agentSession, setAgentSession] = useState<AgentTaskSession | null>(() =>
    taskExecutor.getSession()
  );
  const agentSessionRef = useRef<AgentTaskSession | null>(agentSession);
  agentSessionRef.current = agentSession;

  useEffect(() => {
    const unsub = taskExecutor.subscribe((session) => {
      setAgentSession(session);
      if (
        session &&
        ['UNDERSTANDING', 'PLANNING', 'EXECUTING', 'VERIFYING'].includes(session.state)
      ) {
        setJarvisState('EXECUTING');
      } else if (
        session &&
        ['COMPLETED', 'FAILED', 'CANCELLED'].includes(session.state) &&
        !isStreamingRef.current
      ) {
        setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'READY');
      }
    });
    return unsub;
  }, []);

  // Sync theme class, browser theme-color meta & 10 UI Theme Color CSS variables on <html>
  useEffect(() => {
    const root = document.documentElement;
    const mode = preferences.theme === 'light' ? 'light' : 'dark';
    if (mode === 'light') root.classList.remove('dark');
    else root.classList.add('dark');

    const meta = getThemeColorMeta(preferences.accentColor);
    root.setAttribute('data-faiza-theme', meta.id);
    const vars = buildThemeCssVars(meta.id, mode);
    for (const [key, value] of Object.entries(vars)) {
      root.style.setProperty(key, value);
    }

    const themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', mode === 'light' ? '#F4F7FB' : '#070911');
    }

    try {
      localStorage.setItem(
        'faiza_appearance_cache',
        JSON.stringify({ theme: mode, accentColor: meta.id })
      );
    } catch {
      // ignore storage errors
    }
  }, [preferences.theme, preferences.accentColor]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.fontSize = preferences.fontSize || 'medium';
    root.dataset.reducedMotion = String(
      Boolean(preferences.reducedMotion) || preferences.animationIntensity === 'Low'
    );
  }, [preferences.fontSize, preferences.reducedMotion, preferences.animationIntensity]);

  const hapticTap = useCallback((pattern: number | number[] = 12) => {
    if (prefsRef.current.hapticFeedback === false) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // ignore unsupported vibration errors
    }
  }, []);

  const refreshFeatureFlags = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const [flags, savRes] = await Promise.all([
        apiClient.getFeatureFlags(),
        apiClient.getSavageConfig().catch(() => ({ config: DEFAULT_SAVAGE_ADMIN_CONFIG })),
      ]);
      featureFlagsRef.current = flags;
      setFeatureFlags(flags);
      savageAdminConfigRef.current = savRes.config;
      setSavageAdminConfig(savRes.config);
    } catch {
      // non-fatal
    }
  }, []);

  const clearSavageComedyMemory = useCallback(async () => {
    const res = await apiClient.clearSavageComedyMemory();
    setMemories((prev) => prev.filter((m) => m.memoryType !== 'COMEDY'));
    return res;
  }, []);

  // Global Ctrl+K / Cmd+K Command Palette & F1 Quick Tools shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if (e.key === 'F1') {
        e.preventDefault();
        setHudToolModal((prev) => (prev === 'tools' ? null : 'tools'));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const refreshHealth = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setJarvisState('OFFLINE');
      return;
    }
    try {
      const status = await apiClient.getHealth();
      setHealth(status);
      if (status.geminiApi === 'CONNECTED' && status.database === 'CONNECTED') {
        setJarvisState((prev) =>
          prev === 'IDLE' || prev === 'OFFLINE' || prev === 'ERROR'
            ? preferences.quietMode
              ? 'QUIET_MODE'
              : 'READY'
            : prev
        );
      } else if (status.geminiApi === 'DISCONNECTED') {
        setJarvisState('OFFLINE');
      }
    } catch {
      setJarvisState('ERROR');
    }
  }, [preferences.quietMode]);

  // Real browser offline/online state detection
  useEffect(() => {
    const onOffline = () => setJarvisState('OFFLINE');
    const onOnline = () => {
      setJarvisState((prev) =>
        prev === 'OFFLINE' ? (preferences.quietMode ? 'QUIET_MODE' : 'READY') : prev
      );
      void refreshHealth();
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [preferences.quietMode, refreshHealth]);

  useEffect(() => {
    void refreshHealth();
    const timer = setInterval(() => void refreshHealth(), 30000);
    return () => clearInterval(timer);
  }, [refreshHealth]);

  const refreshMemories = useCallback(async (category = 'ALL', query = '') => {
    if (!auth.currentUser) return;
    try {
      const list = await apiClient.listMemories(category, query);
      setMemories(list);
    } catch {
      // handled gracefully
    }
  }, []);

  const refreshAssistantItems = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const list = await apiClient.listAssistantItems();
      setAssistantItems(list);
    } catch {
      // handled gracefully
    }
  }, []);

  const refreshProactive = useCallback(async () => {
    if (!auth.currentUser) return;
    if (!featureFlagsRef.current.proactiveIntelligence) {
      setProactiveSuggestions([]);
      setProactiveSuppressedReason('Paused by administrator');
      return;
    }
    try {
      const res = await apiClient.getProactiveSuggestions();
      setProactiveSuggestions(res.suggestions || []);
      setProactiveSuppressedReason(res.suppressed ? res.reason || 'Quiet hours or paused' : null);
    } catch {
      // handled gracefully
    }
  }, []);

  const refreshDailyBriefing = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const briefing = await apiClient.getDailyBriefing();
      setDailyBriefing(briefing);
    } catch {
      // handled gracefully
    }
  }, []);

  const snoozeAssistantItem = useCallback(
    async (id: string, minutes = 15): Promise<AssistantItem | null> => {
      try {
        const updated = await apiClient.snoozeAssistantItem(id, minutes);
        await refreshAssistantItems();
        if (updated.dueAt && DeviceAutomationBridge.isNativeAndroid()) {
          const triggerMs = new Date(updated.dueAt).getTime();
          if (triggerMs > Date.now()) {
            void DeviceAutomationBridge.scheduleReminderAlarm({
              itemId: updated.id,
              title: updated.title,
              body: updated.content || 'Snoozed reminder from FAIZA',
              triggerAtMs: triggerMs,
              repeatRule: updated.repeatRule || 'none',
              speakAloud: !prefsRef.current.quietMode,
            });
          }
        }
        void refreshProactive();
        return updated;
      } catch {
        return null;
      }
    },
    [refreshAssistantItems, refreshProactive]
  );

  const refreshTradingHistory = useCallback(async (filters?: TradingHistoryFilters) => {
    if (!auth.currentUser) return;
    setTradingHistoryLoading(true);
    try {
      const res = await apiClient.listTradingHistory(filters);
      setTradingHistory(res.records);
    } catch {
      // non-fatal
    } finally {
      setTradingHistoryLoading(false);
    }
  }, []);

  const selectConversation = useCallback(async (id: string | null) => {
    setActiveConversationId(id);
    setChatError(null);
    if (!id) {
      setMessages([]);
      setFeedbackMap({});
      setHasMoreMessages(false);
      return;
    }
    try {
      const [data, fbRes] = await Promise.all([
        apiClient.listMessages(id),
        apiClient.listConversationFeedback(id).catch(() => ({ feedback: [] as MessageFeedbackRecord[] })),
      ]);
      setMessages(data.messages);
      setHasMoreMessages(data.hasMore);
      const nextFb: Record<string, MessageFeedbackRecord> = {};
      for (const item of fbRes.feedback || []) {
        nextFb[item.messageId] = item;
      }
      setFeedbackMap(nextFb);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Failed to load messages.');
    }
  }, []);

  const loadOlderMessages = useCallback(async () => {
    if (!activeConversationId || !hasMoreMessages || messages.length === 0) return;
    const oldest = messages[0].createdAt;
    const data = await apiClient.listMessages(activeConversationId, oldest);
    setMessages((prev) => [...data.messages, ...prev]);
    setHasMoreMessages(data.hasMore);
  }, [activeConversationId, hasMoreMessages, messages]);

  const refreshEntitlement = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const [meData, plansData, notifData] = await Promise.all([
        apiClient.getMe(),
        apiClient.listPublicPlans().catch(() => [] as SubscriptionPlan[]),
        apiClient.listNotifications().catch(() => [] as NotificationItem[]),
      ]);
      setUserProfile(meData.user);
      setEntitlement(meData.entitlement);
      if (plansData.length > 0) setPublicPlans(plansData);
      setNotifications(notifData);
      setUnreadNotificationsCount(notifData.filter((n) => !n.isRead).length);
      if (meData.user.accountStatus === 'SUSPENDED') {
        setAccountBlocked({
          status: 'SUSPENDED',
          message: meData.user.suspensionReason
            ? `Your FAIZA account is suspended: ${meData.user.suspensionReason}`
            : 'Your FAIZA account is currently suspended.',
        });
      } else {
        setAccountBlocked(null);
      }
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'ACCOUNT_BANNED' || err.code === 'FORCE_LOGOUT')) {
        if (err.code === 'ACCOUNT_BANNED') {
          setAccountBlocked({ status: 'BANNED', message: err.message });
        } else {
          setAuthError(err.message);
        }
      }
    }
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    setUnreadNotificationsCount((prev) => Math.max(0, prev - 1));
    await apiClient.markNotificationRead(id).catch(() => {});
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadNotificationsCount(0);
    await apiClient.markAllNotificationsRead().catch(() => {});
  }, []);

  const bootstrapUserSession = useCallback(async () => {
    try {
      setAccountBlocked(null);
      // Register cryptographic device proof first so /api/me verifies device binding cleanly
      await apiClient.registerDevice().catch(() => null);

      const [meRes, plansRes, notifsRes, flagsRes, savageCfgRes] = await Promise.all([
        apiClient.getMe(),
        apiClient.listPublicPlans().catch(() => [] as SubscriptionPlan[]),
        apiClient.listNotifications().catch(() => [] as NotificationItem[]),
        apiClient.getFeatureFlags().catch(() => DEFAULT_FEATURE_FLAGS),
        apiClient.getSavageConfig().catch(() => ({ config: DEFAULT_SAVAGE_ADMIN_CONFIG })),
      ]);

      const { user, preferences: prefs, entitlement: ent } = meRes;
      featureFlagsRef.current = flagsRes;
      setFeatureFlags(flagsRes);
      savageAdminConfigRef.current = savageCfgRes.config;
      setSavageAdminConfig(savageCfgRes.config);
      setUserProfile(user);
      setEntitlement(ent);
      setPublicPlans(plansRes);
      setNotifications(notifsRes);
      setUnreadNotificationsCount(notifsRes.filter((n) => !n.isRead).length);

      let mergedPrefs = {
        ...DEFAULT_PREFERENCES,
        ...prefs,
        savageStyle: normalizeSavageStyle(prefs?.savageStyle),
      };
      try {
        const migratedKey = 'faiza_os_sentinel_default_v1';
        if (!localStorage.getItem(migratedKey)) {
          localStorage.setItem(migratedKey, '1');
          if (mergedPrefs.uiDesign !== 'sentinel') {
            mergedPrefs = { ...mergedPrefs, uiDesign: 'sentinel' };
            void apiClient.updatePreferences({ uiDesign: 'sentinel' }).catch(() => {});
          }
        }
      } catch {
        // ignore storage restrictions
      }
      setPreferences(mergedPrefs);

      if (user.accountStatus === 'SUSPENDED') {
        setAccountBlocked({
          status: 'SUSPENDED',
          message: user.suspensionReason
            ? `Your FAIZA account is suspended: ${user.suspensionReason}`
            : 'Your FAIZA account is currently suspended.',
        });
        setActivePage('billing');
        return;
      }

      const convList = await apiClient.listConversations();
      setConversations(convList);
      setJarvisState(mergedPrefs.quietMode ? 'QUIET_MODE' : 'READY');

      if (!hasAppliedDefaultPage.current && prefs?.defaultPage) {
        hasAppliedDefaultPage.current = true;
        if (
          [
            'hud',
            'companion',
            'islamic',
            'business',
            'savage',
            'nokia-games',
            'tools',
            'browser',
            'vision',
            'device',
            'mobile-control',
            'userpanel',
            'designlab',
            'tasks',
            'memory',
            'personality',
            'billing',
            'settings',
            'admin',
          ].includes(prefs.defaultPage)
        ) {
          setActivePage(prefs.defaultPage);
        }
      }

      if (convList.length > 0) {
        await selectConversation(convList[0].id);
      } else {
        setActiveConversationId(null);
        setMessages([]);
      }

      void refreshMemories();
      void refreshAssistantItems();
      void refreshProactive();
      void refreshDailyBriefing();
      void refreshTradingHistory();
      triggerAvatarGesture('greeting', 3800);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ACCOUNT_BANNED') {
        setAccountBlocked({ status: 'BANNED', message: err.message });
      } else {
        setAuthError(err instanceof Error ? err.message : 'Failed to initialize session.');
      }
    }
  }, [
    refreshAssistantItems,
    refreshDailyBriefing,
    refreshMemories,
    refreshProactive,
    refreshTradingHistory,
    selectConversation,
    triggerAvatarGesture,
  ]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        void syncUserAccountToFirestore(user).catch((err) => {
          console.warn('Firestore profile sync warning:', err);
        });
        await bootstrapUserSession();
      } else {
        setUserProfile(null);
        setEntitlement(null);
        setPublicPlans([]);
        setNotifications([]);
        setUnreadNotificationsCount(0);
        featureFlagsRef.current = DEFAULT_FEATURE_FLAGS;
        setFeatureFlags(DEFAULT_FEATURE_FLAGS);
        savageAdminConfigRef.current = DEFAULT_SAVAGE_ADMIN_CONFIG;
        setSavageAdminConfig(DEFAULT_SAVAGE_ADMIN_CONFIG);
        setFeedbackMap({});
        setAccountBlocked(null);
        setConversations([]);
        setMessages([]);
        setMemories([]);
        setAssistantItems([]);
        setProactiveSuggestions([]);
        setProactiveSuppressedReason(null);
        setDailyBriefing(null);
        setTradingHistory([]);
        setLastChartAnalysis(null);
        setActiveConversationId(null);
        setJarvisState('IDLE');
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, [bootstrapUserSession]);

  useEffect(() => {
    return subscribeGmailTokenState((connected) => {
      setGmailConnected(connected);
      setGmailModifyGranted(connected && hasGmailModifyScope());
    });
  }, []);

  useEffect(() => {
    return subscribeAuthRedirectError((msg) => {
      if (msg) setAuthError(msg);
    });
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    }
  }, []);

  const connectGmail = useCallback(async (options?: { includeModify?: boolean }) => {
    setAuthError(null);
    try {
      await connectGmailAccount(options);
      setGmailModifyGranted(hasGmailModifyScope());
      return true;
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
      return false;
    }
  }, []);

  const disconnectGmail = useCallback(async () => {
    const token = getGmailAccessToken();
    clearGmailAccessToken();
    setGmailModifyGranted(false);
    if (token) {
      await apiClient.revokeGmailToken(token).catch(() => {});
    }
  }, []);

  const openGmailHub = useCallback(
    (tab: GmailFolderTab = 'compose', seed: GmailComposeDraft | null = null) => {
      if (seed) setGmailDraftSeed(seed);
      setGmailTab(tab);
      setGmailModalOpen(true);
    },
    []
  );

  const openPublicApisHub = useCallback(
    (seed: { query?: string; category?: string; apiId?: string } | null = null) => {
      setPublicApisSeed(seed);
      setPublicApisModalOpen(true);
    },
    []
  );

  const logout = useCallback(async () => {
    faizaVoicePlayer.stop(setAudioLevel);
    setCallModeOpen(false);
    clearGmailAccessToken();
    await signOut(auth);
  }, []);

  const updatePreferences = useCallback(async (patch: Partial<UserPreferences>) => {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(
          'faiza_appearance_cache',
          JSON.stringify({ theme: next.theme, accentColor: next.accentColor })
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
    if (patch.quietMode !== undefined) {
      setJarvisState(patch.quietMode ? 'QUIET_MODE' : 'READY');
    }
    try {
      const updated = await apiClient.updatePreferences(patch);
      setPreferences((prev) => ({ ...prev, ...updated }));
    } catch (err) {
      const isAppearanceOnly =
        Object.keys(patch).length > 0 &&
        Object.keys(patch).every((k) =>
          ['theme', 'accentColor', 'uiDesign', 'hudIntensity', 'animationIntensity', 'fontSize', 'reducedMotion'].includes(k)
        );
      if (!isAppearanceOnly) {
        throw err;
      }
    }
  }, []);

  const createNewConversation = useCallback(async () => {
    setActiveConversationId(null);
    setMessages([]);
    setHasMoreMessages(false);
    setChatError(null);
    setCurrentEmotion(null);
    setActiveTools([]);
    setActivePage('hud');
  }, []);

  const searchConversations = useCallback(async (query: string) => {
    const list = await apiClient.listConversations(query);
    setConversations(list);
  }, []);

  const renameConversation = useCallback(async (id: string, title: string) => {
    const updated = await apiClient.updateConversation(id, { title });
    setConversations((prev) => prev.map((c) => (c.id === id ? updated : c)));
  }, []);

  const togglePinConversation = useCallback(async (id: string, isPinned: boolean) => {
    const updated = await apiClient.updateConversation(id, { isPinned });
    setConversations((prev) =>
      prev
        .map((c) => (c.id === id ? updated : c))
        .sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.updatedAt.localeCompare(a.updatedAt))
    );
  }, []);

  const deleteConversation = useCallback(
    async (id: string) => {
      await apiClient.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        setActiveConversationId(null);
        setMessages([]);
      }
    },
    [activeConversationId]
  );

  const toggleArchiveConversation = useCallback(
    async (id: string, isArchived: boolean) => {
      const updated = await apiClient.updateConversation(id, { isArchived });
      setConversations((prev) =>
        isArchived
          ? prev.filter((c) => c.id !== id)
          : [updated, ...prev.filter((c) => c.id !== id)].sort(
              (a, b) => Number(b.isPinned) - Number(a.isPinned) || b.updatedAt.localeCompare(a.updatedAt)
            )
      );
      if (isArchived && activeConversationId === id) {
        setActiveConversationId(null);
        setMessages([]);
        setFeedbackMap({});
      }
    },
    [activeConversationId]
  );

  const submitMessageFeedback = useCallback(
    async (messageId: string, rating: MessageFeedbackRating, reason?: string | null) => {
      hapticTap(10);
      const record = await apiClient.submitMessageFeedback(messageId, rating, reason);
      setFeedbackMap((prev) => ({ ...prev, [messageId]: record }));
    },
    [hapticTap]
  );

  const stopSpeaking = useCallback(() => {
    faizaVoicePlayer.stop(setAudioLevel);
    if (DeviceAutomationBridge.isNativeAndroid()) {
      void DeviceAutomationBridge.stopNativeSpeech();
    }
    setIsSpeaking(false);
    setJarvisState((prev) =>
      prev === 'SPEAKING' ? (prefsRef.current.quietMode ? 'QUIET_MODE' : 'READY') : prev
    );
  }, []);

  const speakText = useCallback(
    async (
      text: string,
      emotion?: EmotionSignal | null,
      force = false,
      opts?: { responseId?: string; modeLabel?: string }
    ) => {
      if (!featureFlagsRef.current.voiceAssistant) return;
      if (!text.trim() || (!force && prefsRef.current.quietMode)) return;
      faizaVoicePlayer.unlockAudio();
      if (DeviceAutomationBridge.isNativeAndroid()) {
        void DeviceAutomationBridge.stopNativeSpeech();
      }
      const resolvedEmotion = emotion ?? currentEmotion;
      const isSavageVoiceActive =
        prefsRef.current.savageModeEnabled !== false &&
        !businessModeGlobalRef.current &&
        !islamicModeGlobalRef.current &&
        activePageRef.current !== 'business' &&
        activePageRef.current !== 'islamic' &&
        avatarModeRef.current !== 'businessman' &&
        avatarModeRef.current !== 'islamic' &&
        avatarModeRef.current !== 'girlfriend' &&
        avatarModeRef.current !== 'ultron' &&
        (savageModeGlobalRef.current ||
          activeMoodRef.current === 'savage' ||
          activePageRef.current === 'savage' ||
          avatarModeRef.current === 'savage');
      const gfSettingsForVoice = loadGirlfriendUltraSettings();
      const isGirlfriendVoiceActive =
        !businessModeGlobalRef.current &&
        !islamicModeGlobalRef.current &&
        activePageRef.current !== 'business' &&
        activePageRef.current !== 'islamic' &&
        !isSavageVoiceActive &&
        avatarModeRef.current !== 'ultron' &&
        gfSettingsForVoice.enabled !== false &&
        (avatarModeRef.current === 'girlfriend' || activePageRef.current === 'companion');
      const savageVoiceStyleOverride = isSavageVoiceActive
        ? buildSavageVoiceStyleHint({
            voicePersonality:
              prefsRef.current.savageVoicePersonality ??
              savageAdminConfigRef.current.defaultVoicePersonality ??
              'Savage Queen',
            style: prefsRef.current.savageStyle ?? 'Auto',
            intensity:
              prefsRef.current.savageIntensity ??
              savageAdminConfigRef.current.defaultIntensity ??
              DEFAULT_SAVAGE_INTENSITY,
            emotion: resolvedEmotion,
            faizaEmotion: mapEmotionSignalToFaizaEmotion(resolvedEmotion),
            latestText: text,
            autoSeriousProtection: savageAdminConfigRef.current.autoSeriousProtection,
          })
        : isGirlfriendVoiceActive
          ? buildGirlfriendModeVoiceStyleHint({
              emotion: resolvedEmotion?.expression || resolvedEmotion?.emotion || 'AFFECTIONATE',
              voiceStylePreset: gfSettingsForVoice.voiceStylePreset,
              language: detectGirlfriendLanguage(text),
            })
          : undefined;
      const activeModeLabel = isSavageVoiceActive
        ? 'Savage Mode'
        : isGirlfriendVoiceActive
          ? 'Girlfriend Mode'
          : businessModeGlobalRef.current || activePageRef.current === 'business'
            ? 'Businessman Mode'
            : islamicModeGlobalRef.current || activePageRef.current === 'islamic'
              ? 'Islamic Mode'
              : activePageRef.current === 'doctor'
                ? 'Doctor FAIZA'
                : activePageRef.current === 'ultron' || avatarModeRef.current === 'ultron'
                  ? 'OpenUltron Mode'
                  : activePageRef.current === 'research'
                    ? 'Research Mode'
                    : activePageRef.current === 'vision'
                      ? 'Screen Vision Mode'
                      : 'Jarvis Mode';
      await faizaVoicePlayer.speak({
        text: isGirlfriendVoiceActive ? sanitizeGirlfriendReplyText(text) : text,
        voiceId: preferences.voiceId,
        speed: Number(preferences.voiceSpeed) || 0.92,
        volume: Number(preferences.voiceVolume) ?? 1.0,
        emotion: resolvedEmotion,
        styleOverride: savageVoiceStyleOverride,
        responseId: opts?.responseId,
        allowReplay: force,
        modeLabel: opts?.modeLabel || activeModeLabel,
        onStart: () => {
          setIsSpeaking(true);
          setJarvisState('SPEAKING');
        },
        onLevel: setAudioLevel,
        onEnd: () => {
          setIsSpeaking(false);
          if (prefsRef.current.quietMode) {
            setJarvisState('QUIET_MODE');
          } else if (continuousActiveRef.current) {
            setJarvisState('LISTENING');
          } else if (callModeOpenRef.current) {
            setJarvisState('WAITING_FOR_USER');
          } else {
            setJarvisState('READY');
          }
        },
        onError: (errMsg) => {
          setIsSpeaking(false);
          setChatError(errMsg);
          if (prefsRef.current.quietMode) {
            setJarvisState('QUIET_MODE');
          } else if (continuousActiveRef.current) {
            setJarvisState('LISTENING');
          } else if (callModeOpenRef.current) {
            setJarvisState('WAITING_FOR_USER');
          } else {
            setJarvisState('READY');
          }
        },
      });
    },
    [
      currentEmotion,
      preferences.quietMode,
      preferences.voiceId,
      preferences.voiceSpeed,
      preferences.voiceVolume,
    ]
  );

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    faizaVoicePlayer.stop(setAudioLevel);
    setIsSpeaking(false);
    setIsStreaming(false);
    setStreamingText('');
    setJarvisState(preferences.quietMode ? 'QUIET_MODE' : 'READY');
  }, [preferences.quietMode]);

  const deleteMessage = useCallback(async (id: string) => {
    await apiClient.deleteMessage(id);
    setMessages((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const playYouTubeTrack = useCallback(
    (video: YouTubeVideoResult, queue?: YouTubeVideoResult[], searchQuery?: string) => {
      const nextQueue = queue && queue.length > 0 ? queue : [video];
      const idx = Math.max(
        0,
        nextQueue.findIndex((v) => v.videoId === video.videoId)
      );
      setYoutubePickerData(null);
      setMediaState((prev) => ({
        ...prev,
        visible: true,
        queue: nextQueue,
        currentIndex: idx,
        isPlaying: true,
        isPaused: false,
        autoplayBlocked: false,
        searchQuery,
        searchUrl: searchQuery
          ? `https://www.youtube.com/results?search_query=${encodeURIComponent(searchQuery)}`
          : prev.searchUrl,
        commandSignal: { command: 'resume', nonce: ++commandNonceRef.current },
      }));
    },
    []
  );

  const controlMedia = useCallback((command: MediaControlCommand, volume?: number) => {
    setMediaState((prev) => {
      if (!prev.visible && prev.queue.length === 0) return prev;
      let nextIndex = prev.currentIndex;
      let nextVolume = prev.volume;
      let nextRepeat = prev.repeat;
      let nextPlaying = prev.isPlaying;
      let nextPaused = prev.isPaused;
      let nextVisible = prev.visible;

      if (command === 'pause') {
        nextPlaying = false;
        nextPaused = true;
      } else if (command === 'resume') {
        nextPlaying = true;
        nextPaused = false;
      } else if (command === 'stop') {
        nextPlaying = false;
        nextPaused = false;
        nextVisible = false;
      } else if (command === 'next' && prev.queue.length > 0) {
        nextIndex = (prev.currentIndex + 1) % prev.queue.length;
        nextPlaying = true;
        nextPaused = false;
      } else if (command === 'previous' && prev.queue.length > 0) {
        nextIndex = (prev.currentIndex - 1 + prev.queue.length) % prev.queue.length;
        nextPlaying = true;
        nextPaused = false;
      } else if (command === 'volume_up') {
        nextVolume = Math.min(100, prev.volume + 15);
      } else if (command === 'volume_down') {
        nextVolume = Math.max(0, prev.volume - 15);
      } else if (command === 'set_volume' && typeof volume === 'number') {
        nextVolume = Math.min(100, Math.max(0, volume));
      } else if (command === 'repeat_on') {
        nextRepeat = true;
      } else if (command === 'repeat_off') {
        nextRepeat = false;
      }

      return {
        ...prev,
        visible: nextVisible,
        currentIndex: nextIndex,
        volume: nextVolume,
        repeat: nextRepeat,
        isPlaying: nextPlaying,
        isPaused: nextPaused,
        commandSignal: {
          command,
          volume: nextVolume,
          nonce: ++commandNonceRef.current,
        },
      };
    });
  }, []);

  const closeMediaPlayer = useCallback(() => {
    setMediaState((prev) => ({
      ...prev,
      visible: false,
      isPlaying: false,
      isPaused: false,
      commandSignal: { command: 'stop', nonce: ++commandNonceRef.current },
    }));
  }, []);

  const dismissPendingUrl = useCallback(() => setPendingOpenUrl(null), []);
  const dismissYoutubePicker = useCallback(() => setYoutubePickerData(null), []);

  const refreshBrowserLibrary = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const [bmRes, histRes, setRes] = await Promise.all([
        apiClient.listBrowserBookmarks(),
        apiClient.listBrowserHistory(60),
        apiClient.getBrowserSettings(),
      ]);
      setBrowserBookmarks(bmRes.bookmarks);
      setBrowserHistory(histRes.history);
      setBrowserSettings(setRes.settings);
    } catch {
      // non-fatal
    }
  }, []);

  const updateBrowserSettings = useCallback(async (patch: Partial<BrowserSettingsData>) => {
    const res = await apiClient.updateBrowserSettings(patch);
    setBrowserSettings(res.settings);
  }, []);

  const loadUrlIntoTab = useCallback(
    async (tabId: string, rawUrl: string, pushHistory = true) => {
      const trimmed = rawUrl.trim();
      if (!trimmed) return;
      const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

      setBrowserTabs((prev) =>
        prev.map((t) =>
          t.id === tabId ? { ...t, url: normalized, loading: true, error: null } : t
        )
      );

      try {
        const { page } = await apiClient.browserFetchPage(normalized, true);
        setBrowserTabs((prev) =>
          prev.map((t) => {
            if (t.id !== tabId) return t;
            const nextHistory = pushHistory
              ? [...t.history.slice(0, t.historyIndex + 1), page.finalUrl]
              : t.history;
            const nextIndex = pushHistory ? nextHistory.length - 1 : t.historyIndex;
            return {
              ...t,
              title: page.title || page.domain,
              url: page.finalUrl,
              history: nextHistory,
              historyIndex: nextIndex,
              loading: false,
              error: null,
              viewMode:
                !browserSettings.readerModeDefault && page.iframeAllowed ? 'live' : 'reader',
              pageData: page,
              lastUpdatedAt: new Date().toISOString(),
            };
          })
        );
        void refreshBrowserLibrary();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to load webpage.';
        setBrowserTabs((prev) =>
          prev.map((t) =>
            t.id === tabId
              ? { ...t, loading: false, error: msg, viewMode: 'reader' }
              : t
          )
        );
      }
    },
    [browserSettings.readerModeDefault, refreshBrowserLibrary]
  );

  const openBrowserUrl = useCallback(
    async (url: string, options?: { openInNewTab?: boolean; title?: string }) => {
      let targetTabId = activeBrowserTabIdRef.current;
      if (options?.openInNewTab) {
        targetTabId = `tab-${Date.now()}`;
        const newTab: BrowserTabState = {
          id: targetTabId,
          title: options.title || url,
          url,
          history: [],
          historyIndex: -1,
          loading: true,
          error: null,
          viewMode: 'reader',
          pageData: null,
          searchData: null,
          lastUpdatedAt: new Date().toISOString(),
        };
        setBrowserTabs((prev) => [...prev, newTab]);
        setActiveBrowserTabId(targetTabId);
      }
      await loadUrlIntoTab(targetTabId, url, true);
    },
    [loadUrlIntoTab]
  );

  const searchInBrowser = useCallback(
    async (
      query: string,
      preloaded?: { summary?: string; results?: BrowserSearchResult[] }
    ) => {
      const cleanQ = query.trim();
      if (!cleanQ) return;
      const targetTabId = activeBrowserTabIdRef.current;

      if (preloaded?.results && preloaded.results.length > 0) {
        setBrowserTabs((prev) =>
          prev.map((t) =>
            t.id === targetTabId
              ? {
                  ...t,
                  title: `Search: ${cleanQ}`,
                  url: `faiza://search?q=${encodeURIComponent(cleanQ)}`,
                  searchQuery: cleanQ,
                  loading: false,
                  error: null,
                  viewMode: 'search',
                  searchData: {
                    query: cleanQ,
                    answerSummary: preloaded.summary || '',
                    results: preloaded.results || [],
                    provider: 'Google Search Grounding (Gemini)',
                  },
                  lastUpdatedAt: new Date().toISOString(),
                }
              : t
          )
        );
        void refreshBrowserLibrary();
        return;
      }

      setBrowserTabs((prev) =>
        prev.map((t) =>
          t.id === targetTabId
            ? {
                ...t,
                title: `Searching: ${cleanQ}`,
                searchQuery: cleanQ,
                loading: true,
                error: null,
                viewMode: 'search',
              }
            : t
        )
      );

      try {
        const res = await apiClient.browserSearch(cleanQ);
        setBrowserTabs((prev) =>
          prev.map((t) =>
            t.id === targetTabId
              ? {
                  ...t,
                  title: `Search: ${cleanQ}`,
                  url: `faiza://search?q=${encodeURIComponent(cleanQ)}`,
                  searchQuery: cleanQ,
                  loading: false,
                  error: res.error || null,
                  viewMode: 'search',
                  searchData: res,
                  lastUpdatedAt: new Date().toISOString(),
                }
              : t
          )
        );
        void refreshBrowserLibrary();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Web search failed.';
        setBrowserTabs((prev) =>
          prev.map((t) =>
            t.id === targetTabId ? { ...t, loading: false, error: msg, viewMode: 'search' } : t
          )
        );
      }
    },
    [refreshBrowserLibrary]
  );

  const createBrowserTab = useCallback(
    (initialUrl?: string) => {
      const id = `tab-${Date.now()}`;
      const tab: BrowserTabState = {
        id,
        title: initialUrl ? initialUrl : 'New Tab · FAIZA Browser',
        url: initialUrl || '',
        history: [],
        historyIndex: -1,
        loading: false,
        error: null,
        viewMode: 'search',
        pageData: null,
        searchData: null,
        lastUpdatedAt: new Date().toISOString(),
      };
      setBrowserTabs((prev) => [...prev, tab]);
      setActiveBrowserTabId(id);
      if (initialUrl) {
        void loadUrlIntoTab(id, initialUrl, true);
      }
    },
    [loadUrlIntoTab]
  );

  const closeBrowserTab = useCallback((tabId: string) => {
    setBrowserTabs((prev) => {
      if (prev.length <= 1) {
        const resetTab: BrowserTabState = {
          id: tabId,
          title: 'New Tab · FAIZA Browser',
          url: '',
          history: [],
          historyIndex: -1,
          loading: false,
          error: null,
          viewMode: 'search',
          pageData: null,
          searchData: null,
          lastUpdatedAt: new Date().toISOString(),
        };
        return [resetTab];
      }
      const idx = prev.findIndex((t) => t.id === tabId);
      const next = prev.filter((t) => t.id !== tabId);
      if (activeBrowserTabIdRef.current === tabId) {
        const fallback = next[Math.max(0, idx - 1)] || next[0];
        if (fallback) setActiveBrowserTabId(fallback.id);
      }
      return next;
    });
  }, []);

  const switchBrowserTab = useCallback((tabId: string) => {
    setActiveBrowserTabId(tabId);
  }, []);

  const goBackBrowserTab = useCallback(async () => {
    const tab = browserTabsRef.current.find((t) => t.id === activeBrowserTabIdRef.current);
    if (!tab || tab.historyIndex <= 0) return;
    const prevUrl = tab.history[tab.historyIndex - 1];
    setBrowserTabs((prev) =>
      prev.map((t) => (t.id === tab.id ? { ...t, historyIndex: t.historyIndex - 1 } : t))
    );
    await loadUrlIntoTab(tab.id, prevUrl, false);
  }, [loadUrlIntoTab]);

  const goForwardBrowserTab = useCallback(async () => {
    const tab = browserTabsRef.current.find((t) => t.id === activeBrowserTabIdRef.current);
    if (!tab || tab.historyIndex >= tab.history.length - 1) return;
    const nextUrl = tab.history[tab.historyIndex + 1];
    setBrowserTabs((prev) =>
      prev.map((t) => (t.id === tab.id ? { ...t, historyIndex: t.historyIndex + 1 } : t))
    );
    await loadUrlIntoTab(tab.id, nextUrl, false);
  }, [loadUrlIntoTab]);

  const reloadBrowserTab = useCallback(async () => {
    const tab = browserTabsRef.current.find((t) => t.id === activeBrowserTabIdRef.current);
    if (!tab) return;
    if (tab.viewMode === 'search' && tab.searchQuery) {
      await searchInBrowser(tab.searchQuery);
    } else if (tab.url && /^https?:\/\//i.test(tab.url)) {
      await loadUrlIntoTab(tab.id, tab.url, false);
    }
  }, [loadUrlIntoTab, searchInBrowser]);

  const setBrowserTabViewMode = useCallback(
    (tabId: string, mode: 'reader' | 'live' | 'search') => {
      setBrowserTabs((prev) =>
        prev.map((t) => (t.id === tabId ? { ...t, viewMode: mode } : t))
      );
    },
    []
  );

  // ---------------- Module 2 & 3-5 Helpers ----------------

  const refreshDeviceControlState = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const [permRes, devRes, taskRes, logRes] = await Promise.all([
        apiClient.listDevicePermissions(),
        apiClient.listDeviceConnections(),
        apiClient.listAutomationTasks(),
        apiClient.listActionLogs(60),
      ]);
      setDevicePermissions(permRes.permissions);
      setDeviceConnections(devRes.devices);
      setAutomationTasks(taskRes.tasks);
      setActionLogs(logRes.logs);
    } catch {
      // non-fatal
    }
  }, []);

  // Listen for native Android MediaProjection frames and capture status events
  useEffect(() => {
    const onNativeFrame = (ev: Event) => {
      const detail = (ev as CustomEvent<{ dataUrl?: string }>).detail;
      if (detail?.dataUrl) {
        nativeScreenFrameRef.current = detail.dataUrl;
        setNativeScreenFrameUrl(detail.dataUrl);
      }
    };

    const onNativeStatus = (ev: Event) => {
      const detail = (ev as CustomEvent<{ status?: string; message?: string }>).detail;
      const st = detail?.status || 'OFF';
      if (st === 'ACTIVE') {
        setScreenSourceType('NATIVE_ANDROID');
        setScreenShareStatus('ACTIVE');
        setScreenError(null);
        if (!screenSessionRef.current || screenSessionRef.current.status === 'STOPPED') {
          void apiClient
            .startScreenSession({
              captureSource: 'android-mediaprojection',
              captureMode: screenCaptureMode,
              intervalSec: screenIntervalSec,
            })
            .then((r) => {
              setScreenSession(r.session);
              void refreshDeviceControlState();
            })
            .catch(() => {});
        }
      } else if (st === 'PAUSED') {
        setScreenShareStatus('PAUSED');
      } else {
        setScreenSourceType('NONE');
        setScreenShareStatus('OFF');
        setNativeScreenFrameUrl(null);
        if (st === 'DENIED' && detail?.message) {
          setScreenError(detail.message);
        }
      }
    };

    window.addEventListener('faiza-native-screen-frame', onNativeFrame);
    window.addEventListener('faiza-native-screen-status', onNativeStatus);
    return () => {
      window.removeEventListener('faiza-native-screen-frame', onNativeFrame);
      window.removeEventListener('faiza-native-screen-status', onNativeStatus);
    };
  }, [refreshDeviceControlState, screenCaptureMode, screenIntervalSec]);

  const stopScreenShare = useCallback(async () => {
    if (screenSourceTypeRef.current === 'NATIVE_ANDROID') {
      try {
        getNativeScreenBridge()?.stopCapture?.();
      } catch {
        // ignore
      }
    }
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((tr) => {
        try {
          tr.stop();
        } catch {
          // ignore
        }
      });
      screenStreamRef.current = null;
    }
    if (hiddenVideoRef.current) {
      hiddenVideoRef.current.srcObject = null;
      hiddenVideoRef.current = null;
    }
    setScreenStream(null);
    setNativeScreenFrameUrl(null);
    nativeScreenFrameRef.current = null;
    setScreenSourceType('NONE');
    setScreenShareStatus('OFF');
    if (screenSessionRef.current) {
      try {
        const res = await apiClient.updateScreenSession(screenSessionRef.current.id, {
          status: 'STOPPED',
        });
        setScreenSession(res.session);
      } catch {
        // ignore
      }
    }
    void refreshDeviceControlState();
  }, [refreshDeviceControlState]);

  const startCameraVision = useCallback(async (): Promise<boolean> => {
    setScreenError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setScreenError(
        'Live camera & getDisplayMedia are unavailable here. Use "Upload / Capture Screenshot" below to analyze any screen image immediately.'
      );
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });

      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
      }

      screenStreamRef.current = stream;
      setScreenStream(stream);
      setNativeScreenFrameUrl(null);
      setScreenSourceType('CAMERA_VISION');
      setScreenShareStatus('ACTIVE');

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          void stopScreenShare();
        };
      }

      const hiddenVid = document.createElement('video');
      hiddenVid.muted = true;
      hiddenVid.playsInline = true;
      hiddenVid.srcObject = stream;
      await hiddenVid.play().catch(() => {});
      hiddenVideoRef.current = hiddenVid;

      const res = await apiClient.startScreenSession({
        captureSource: `camera:${(videoTrack?.label || 'environment').slice(0, 48)}`,
        captureMode: screenCaptureMode,
        intervalSec: screenIntervalSec,
      });
      setScreenSession(res.session);
      void refreshDeviceControlState();
      return true;
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Camera permission was denied. You can still upload or snap a screenshot below.'
          : err instanceof Error
            ? err.message
            : 'Unable to open camera vision.';
      setScreenError(msg);
      return false;
    }
  }, [refreshDeviceControlState, screenCaptureMode, screenIntervalSec, stopScreenShare]);

  const startScreenShare = useCallback(async (): Promise<boolean> => {
    setScreenError(null);

    // 1. Native Android APK MediaProjection Bridge
    if (isNativeAndroidScreenSupported()) {
      try {
        getNativeScreenBridge()?.startCapture?.();
        return true;
      } catch (err) {
        setScreenError(err instanceof Error ? err.message : 'Unable to start Android screen capture.');
        return false;
      }
    }

    // 2. Mobile/Unsupported Browsers without getDisplayMedia -> seamless Camera Vision fallback
    if (
      typeof navigator === 'undefined' ||
      typeof navigator.mediaDevices?.getDisplayMedia !== 'function'
    ) {
      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.mediaDevices?.getUserMedia === 'function'
      ) {
        return startCameraVision();
      }
      setScreenError(
        'Direct OS screen sharing requires desktop Chrome/Edge or the FAIZA Android APK. On this browser, use Camera Vision or Upload Screenshot below.'
      );
      return false;
    }

    // 3. Standard Desktop getDisplayMedia
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: 10, max: 15 } },
        audio: false,
      });

      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
      }

      screenStreamRef.current = stream;
      setScreenStream(stream);
      setNativeScreenFrameUrl(null);
      setScreenSourceType('DISPLAY_MEDIA');
      setScreenShareStatus('ACTIVE');

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => {
          void stopScreenShare();
        };
      }

      const hiddenVid = document.createElement('video');
      hiddenVid.muted = true;
      hiddenVid.playsInline = true;
      hiddenVid.srcObject = stream;
      await hiddenVid.play().catch(() => {});
      hiddenVideoRef.current = hiddenVid;

      const label = videoTrack?.label || 'screen';
      const res = await apiClient.startScreenSession({
        captureSource: label.slice(0, 60),
        captureMode: screenCaptureMode,
        intervalSec: screenIntervalSec,
      });
      setScreenSession(res.session);
      void refreshDeviceControlState();
      return true;
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Screen Share permission was cancelled or denied.'
          : err instanceof Error
            ? err.message
            : 'Unable to start Screen Share.';
      setScreenError(msg);
      return false;
    }
  }, [
    refreshDeviceControlState,
    screenCaptureMode,
    screenIntervalSec,
    startCameraVision,
    stopScreenShare,
  ]);

  const pauseScreenShare = useCallback(async () => {
    if (screenSourceTypeRef.current === 'NATIVE_ANDROID') {
      getNativeScreenBridge()?.pauseCapture?.();
    }
    setScreenShareStatus('PAUSED');
    if (screenSessionRef.current) {
      try {
        const res = await apiClient.updateScreenSession(screenSessionRef.current.id, {
          status: 'PAUSED',
        });
        setScreenSession(res.session);
      } catch {
        // ignore
      }
    }
  }, []);

  const resumeScreenShare = useCallback(async () => {
    const hasNative = screenSourceTypeRef.current === 'NATIVE_ANDROID' && Boolean(getNativeScreenBridge()?.isActive?.());
    if (!screenStreamRef.current && !hasNative) return;
    if (hasNative) {
      getNativeScreenBridge()?.resumeCapture?.();
    }
    setScreenShareStatus('ACTIVE');
    if (screenSessionRef.current) {
      try {
        const res = await apiClient.updateScreenSession(screenSessionRef.current.id, {
          status: 'ACTIVE',
        });
        setScreenSession(res.session);
      } catch {
        // ignore
      }
    }
  }, []);

  const setScreenCaptureMode = useCallback((mode: ScreenCaptureMode) => {
    setScreenCaptureModeState(mode);
    if (screenSessionRef.current) {
      void apiClient
        .updateScreenSession(screenSessionRef.current.id, { captureMode: mode })
        .then((r) => setScreenSession(r.session))
        .catch(() => {});
    }
  }, []);

  const setScreenIntervalSec = useCallback((sec: number) => {
    const clamped = Math.min(120, Math.max(4, Math.round(sec)));
    setScreenIntervalSecState(clamped);
    if (screenSessionRef.current) {
      void apiClient
        .updateScreenSession(screenSessionRef.current.id, { intervalSec: clamped })
        .then((r) => setScreenSession(r.session))
        .catch(() => {});
    }
  }, []);

  const captureFrameBase64 = useCallback((): {
    base64: string;
    signature: string;
  } | null => {
    if (screenSourceTypeRef.current === 'NATIVE_ANDROID') {
      const frame =
        getNativeScreenBridge()?.getLatestFrame?.() || nativeScreenFrameRef.current || '';
      if (!frame) return null;
      const sig = `${frame.length}:${frame.slice(64, 96)}:${frame.slice(-32)}`;
      return { base64: frame, signature: sig };
    }
    if (screenSourceTypeRef.current === 'IMAGE_SNAPSHOT' && nativeScreenFrameRef.current) {
      const f = nativeScreenFrameRef.current;
      return { base64: f, signature: `${f.length}:${f.slice(64, 96)}` };
    }

    const vid = hiddenVideoRef.current;
    if (!vid || vid.readyState < 2 || vid.videoWidth === 0 || vid.videoHeight === 0) {
      return null;
    }
    const maxW = 1280;
    const scale = vid.videoWidth > maxW ? maxW / vid.videoWidth : 1;
    const width = Math.max(1, Math.round(vid.videoWidth * scale));
    const height = Math.max(1, Math.round(vid.videoHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(vid, 0, 0, width, height);

    const sigCanvas = document.createElement('canvas');
    sigCanvas.width = 16;
    sigCanvas.height = 16;
    const sctx = sigCanvas.getContext('2d');
    let signature = '';
    if (sctx) {
      sctx.drawImage(canvas, 0, 0, 16, 16);
      const data = sctx.getImageData(0, 0, 16, 16).data;
      const buckets: number[] = [];
      for (let i = 0; i < data.length; i += 16) {
        buckets.push(Math.round((data[i] + data[i + 1] + data[i + 2]) / 48));
      }
      signature = buckets.join(',');
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    return { base64: dataUrl, signature };
  }, []);

  const analyzeImageSnapshot = useCallback(
    async (
      dataUrl: string,
      label = 'uploaded-screenshot',
      prompt?: string
    ): Promise<ScreenVisionAnalysis | null> => {
      if (!dataUrl || !dataUrl.startsWith('data:image/')) {
        setScreenError('Please select a valid screenshot image (PNG, JPEG, or WebP).');
        return null;
      }
      setScreenError(null);
      setNativeScreenFrameUrl(dataUrl);
      nativeScreenFrameRef.current = dataUrl;
      setScreenSourceType('IMAGE_SNAPSHOT');
      setScreenShareStatus('ACTIVE');
      setIsAnalyzingScreen(true);
      try {
        let activeSession = screenSessionRef.current;
        if (!activeSession || activeSession.status === 'STOPPED') {
          const started = await apiClient.startScreenSession({
            captureSource: label.slice(0, 60),
            captureMode: 'ON_DEMAND',
            intervalSec: screenIntervalSec,
          });
          activeSession = started.session;
          setScreenSession(started.session);
        }
        const res = await apiClient.analyzeScreenFrame({
          imageBase64: dataUrl,
          mimeType: dataUrl.includes('image/png') ? 'image/png' : 'image/jpeg',
          prompt,
          sessionId: activeSession?.id,
        });
        setLastScreenAnalysis(res.analysis);
        void refreshDeviceControlState();
        return res.analysis;
      } catch (err) {
        setScreenError(err instanceof Error ? err.message : 'Screenshot analysis failed.');
        return null;
      } finally {
        setIsAnalyzingScreen(false);
      }
    },
    [refreshDeviceControlState, screenIntervalSec]
  );

  const captureAndAnalyzeScreen = useCallback(
    async (prompt?: string): Promise<ScreenVisionAnalysis | null> => {
      const hasSource =
        Boolean(screenStreamRef.current) ||
        screenSourceTypeRef.current === 'NATIVE_ANDROID' ||
        (screenSourceTypeRef.current === 'IMAGE_SNAPSHOT' && Boolean(nativeScreenFrameRef.current));

      if (screenStatusRef.current !== 'ACTIVE' || !hasSource) {
        setScreenError('Start Screen Share, Camera Vision, or upload a screenshot first.');
        return null;
      }
      const captured = captureFrameBase64();
      if (!captured) {
        setScreenError('Screen capture stream is warming up. Please try again in a moment.');
        return null;
      }
      setIsAnalyzingScreen(true);
      setScreenError(null);
      try {
        lastFrameSignatureRef.current = captured.signature;
        const res = await apiClient.analyzeScreenFrame({
          imageBase64: captured.base64,
          mimeType: 'image/jpeg',
          prompt,
          sessionId: screenSessionRef.current?.id,
        });
        setLastScreenAnalysis(res.analysis);
        void refreshDeviceControlState();
        return res.analysis;
      } catch (err) {
        setScreenError(err instanceof Error ? err.message : 'Screen analysis failed.');
        return null;
      } finally {
        setIsAnalyzingScreen(false);
      }
    },
    [captureFrameBase64, refreshDeviceControlState]
  );

  const verifyTradingHistoryOutcome = useCallback(
    async (
      id: string,
      outcome: TradingOutcome,
      outcomeNotes?: string
    ): Promise<TradingHistoryRecord | null> => {
      const res = await apiClient.verifyTradingOutcome(id, outcome, outcomeNotes);
      setTradingHistory((prev) => prev.map((r) => (r.id === id ? res.record : r)));
      return res.record;
    },
    []
  );

  const deleteTradingHistoryEntry = useCallback(async (id: string): Promise<boolean> => {
    await apiClient.deleteTradingHistoryRecord(id);
    setTradingHistory((prev) => prev.filter((r) => r.id !== id));
    return true;
  }, []);

  const analyzeTradingChartSnapshot = useCallback(
    async (
      dataUrl: string,
      label = 'trading-chart',
      prompt?: string,
      options?: {
        focusMode?: TradingVoiceCommandType;
        candlesInput?: string | OhlcvCandle[];
        saveSnapshot?: boolean;
      }
    ): Promise<TradingChartAnalysis | null> => {
      if (!dataUrl || !dataUrl.startsWith('data:image/')) {
        setScreenError('Please select a valid trading chart image (PNG, JPEG, or WebP).');
        return null;
      }
      setScreenVisionMode('chart');
      setScreenError(null);
      setNativeScreenFrameUrl(dataUrl);
      nativeScreenFrameRef.current = dataUrl;
      setScreenSourceType('IMAGE_SNAPSHOT');
      setScreenShareStatus('ACTIVE');
      setIsAnalyzingScreen(true);
      try {
        let activeSession = screenSessionRef.current;
        if (!activeSession || activeSession.status === 'STOPPED') {
          const started = await apiClient.startScreenSession({
            captureSource: label.slice(0, 60),
            captureMode: 'ON_DEMAND',
            intervalSec: screenIntervalSec,
          });
          activeSession = started.session;
          setScreenSession(started.session);
        }
        const effectiveCandles =
          options?.candlesInput !== undefined
            ? options.candlesInput
            : pendingOhlcvInputRef.current.trim()
              ? pendingOhlcvInputRef.current.trim()
              : undefined;
        const res = await apiClient.analyzeTradingChart({
          imageBase64: dataUrl,
          mimeType: dataUrl.includes('image/png') ? 'image/png' : 'image/jpeg',
          prompt,
          sessionId: activeSession?.id,
          candlesInput: effectiveCandles,
          focusMode: options?.focusMode,
          saveSnapshot: options?.saveSnapshot ?? saveChartSnapshotsOptInRef.current,
          liveSymbol: marketHybridPairRef.current ? marketSymbolRef.current : undefined,
          liveInterval: marketHybridPairRef.current ? marketIntervalRef.current : undefined,
          liveExchange:
            marketHybridPairRef.current && marketExchangeRef.current.trim()
              ? marketExchangeRef.current.trim()
              : undefined,
          useLiveMarketFeed: marketHybridPairRef.current,
        });
        setLastChartAnalysis(res.analysis);
        if (res.historyRecord) {
          setTradingHistory((prev) => [
            res.historyRecord!,
            ...prev.filter((r) => r.id !== res.historyRecord!.id),
          ]);
        }
        void refreshDeviceControlState();
        return res.analysis;
      } catch (err) {
        setScreenError(err instanceof Error ? err.message : 'Trading chart analysis failed.');
        return null;
      } finally {
        setIsAnalyzingScreen(false);
      }
    },
    [refreshDeviceControlState, screenIntervalSec]
  );

  const captureAndAnalyzeTradingChart = useCallback(
    async (
      prompt?: string,
      options?: {
        focusMode?: TradingVoiceCommandType;
        candlesInput?: string | OhlcvCandle[];
        saveSnapshot?: boolean;
      }
    ): Promise<TradingChartAnalysis | null> => {
      const hasSource =
        Boolean(screenStreamRef.current) ||
        screenSourceTypeRef.current === 'NATIVE_ANDROID' ||
        (screenSourceTypeRef.current === 'IMAGE_SNAPSHOT' && Boolean(nativeScreenFrameRef.current));

      if (screenStatusRef.current !== 'ACTIVE' || !hasSource) {
        setScreenError('Start Screen Share, Camera Vision, or upload a trading chart screenshot first.');
        return null;
      }
      const captured = captureFrameBase64();
      if (!captured) {
        setScreenError('Screen capture stream is warming up. Please try again in a moment.');
        return null;
      }
      setScreenVisionMode('chart');
      setIsAnalyzingScreen(true);
      setScreenError(null);
      try {
        lastFrameSignatureRef.current = captured.signature;
        const effectiveCandles =
          options?.candlesInput !== undefined
            ? options.candlesInput
            : pendingOhlcvInputRef.current.trim()
              ? pendingOhlcvInputRef.current.trim()
              : undefined;
        const res = await apiClient.analyzeTradingChart({
          imageBase64: captured.base64,
          mimeType: 'image/jpeg',
          prompt,
          sessionId: screenSessionRef.current?.id,
          candlesInput: effectiveCandles,
          focusMode: options?.focusMode,
          saveSnapshot: options?.saveSnapshot ?? saveChartSnapshotsOptInRef.current,
          liveSymbol: marketHybridPairRef.current ? marketSymbolRef.current : undefined,
          liveInterval: marketHybridPairRef.current ? marketIntervalRef.current : undefined,
          liveExchange:
            marketHybridPairRef.current && marketExchangeRef.current.trim()
              ? marketExchangeRef.current.trim()
              : undefined,
          useLiveMarketFeed: marketHybridPairRef.current,
        });
        setLastChartAnalysis(res.analysis);
        if (res.historyRecord) {
          setTradingHistory((prev) => [
            res.historyRecord!,
            ...prev.filter((r) => r.id !== res.historyRecord!.id),
          ]);
        }
        void refreshDeviceControlState();
        return res.analysis;
      } catch (err) {
        setScreenError(err instanceof Error ? err.message : 'Trading chart analysis failed.');
        return null;
      } finally {
        setIsAnalyzingScreen(false);
      }
    },
    [captureFrameBase64, refreshDeviceControlState]
  );

  const analyzeTradingOhlcv = useCallback(
    async (payload: {
      asset?: string;
      marketType?: 'Forex' | 'OTC' | 'Crypto' | 'Stocks' | 'Indices' | 'Commodities' | 'Unknown';
      brokerOrProvider?: string;
      timeframe?: string;
      candlesInput: string | OhlcvCandle[];
      candleState?: 'FORMING' | 'CLOSED';
      htfCandlesInput?: string | OhlcvCandle[];
      htfTimeframe?: string;
      mtfCandlesInput?: string | OhlcvCandle[];
      mtfTimeframe?: string;
      contractStyle?: 'CONVENTIONAL' | 'BINARY';
      payoutPct?: number;
      saveToHistory?: boolean;
    }): Promise<TradingChartAnalysis | null> => {
      setScreenVisionMode('chart');
      setIsAnalyzingScreen(true);
      setScreenError(null);
      try {
        const res = await apiClient.analyzeTradingOhlcv(payload);
        setLastChartAnalysis(res.analysis);
        if (res.historyRecord) {
          setTradingHistory((prev) => [
            res.historyRecord!,
            ...prev.filter((r) => r.id !== res.historyRecord!.id),
          ]);
        }
        return res.analysis;
      } catch (err) {
        setScreenError(err instanceof Error ? err.message : 'OHLCV technical analysis failed.');
        return null;
      } finally {
        setIsAnalyzingScreen(false);
      }
    },
    []
  );

  const cancelNextCandleReanalysis = useCallback(() => {
    if (nextCandleTimeoutRef.current) {
      clearTimeout(nextCandleTimeoutRef.current);
      nextCandleTimeoutRef.current = null;
    }
    if (nextCandleIntervalRef.current) {
      clearInterval(nextCandleIntervalRef.current);
      nextCandleIntervalRef.current = null;
    }
    nextCandleTargetMsRef.current = null;
    setNextCandleCountdownSec(null);
    setNextCandleTargetLabel(null);
  }, []);

  const scheduleNextCandleReanalysis = useCallback(
    (timeframeHint?: string) => {
      cancelNextCandleReanalysis();
      const rawTf = timeframeHint || lastChartAnalysisRef.current?.timeframe || '1m';
      const { label, intervalMs } = parseTimeframeToMs(rawTf);

      const now = Date.now();
      const msIntoBar = now % intervalMs;
      const waitMs = Math.max(2_500, intervalMs - msIntoBar + 1_200);
      const targetMs = now + waitMs;
      const secondsRemaining = Math.max(1, Math.ceil(waitMs / 1000));

      nextCandleTargetMsRef.current = targetMs;
      setNextCandleTargetLabel(label);
      setNextCandleCountdownSec(secondsRemaining);

      nextCandleIntervalRef.current = setInterval(() => {
        if (!nextCandleTargetMsRef.current) return;
        const rem = Math.max(0, Math.ceil((nextCandleTargetMsRef.current - Date.now()) / 1000));
        setNextCandleCountdownSec(rem);
      }, 1000);

      nextCandleTimeoutRef.current = setTimeout(() => {
        cancelNextCandleReanalysis();
        void (async () => {
          const analysis = await captureAndAnalyzeTradingChart(
            `Automatic reanalysis after ${label} candle closed. Evaluate the freshly closed candle, updated EMA 7/21, S/R, and setup confirmation.`,
            { focusMode: 'reanalyze_next_candle' }
          );
          if (analysis && !prefsRef.current.quietMode) {
            await speakTextRef.current(
              `${label} candle closed. ${analysis.spokenSummary || analysis.summary}`
            );
          }
        })();
      }, waitMs);

      return {
        scheduled: true,
        label,
        secondsRemaining,
        message: `Scheduled automatic re-analysis when the next ${label} candle closes in ${secondsRemaining} seconds.`,
      };
    },
    [cancelNextCandleReanalysis, captureAndAnalyzeTradingChart]
  );

  const handleTradingVisionCommand = useCallback(
    async (
      commandType: TradingVoiceCommandType,
      prompt?: string,
      timeframeHint?: string
    ) => {
      setScreenVisionMode('chart');
      if (!callModeOpenRef.current) {
        setActivePage('vision');
      }

      if (commandType === 'reanalyze_next_candle') {
        if (screenStatusRef.current !== 'ACTIVE') {
          const msg =
            'Please start Screen Share, Camera Vision, or upload a trading chart first so I can reanalyze it after the next candle closes.';
          setScreenError(msg);
          if (!prefsRef.current.quietMode) {
            await speakTextRef.current(msg);
          }
          return;
        }
        const scheduled = scheduleNextCandleReanalysis(timeframeHint);
        if (!prefsRef.current.quietMode) {
          await speakTextRef.current(scheduled.message);
        }
        return;
      }

      const canReuseCachedSnapshot =
        ['explain_trend', 'find_sr', 'explain_last_20', 'explain_no_signal'].includes(
          commandType
        ) &&
        Boolean(lastChartAnalysisRef.current) &&
        (screenStatusRef.current !== 'ACTIVE' ||
          (screenSourceTypeRef.current === 'IMAGE_SNAPSHOT' &&
            Date.now() - new Date(lastChartAnalysisRef.current!.analyzedAt).getTime() < 90_000));

      let analysis = canReuseCachedSnapshot ? lastChartAnalysisRef.current : null;

      if (!analysis && screenStatusRef.current === 'ACTIVE') {
        analysis = await captureAndAnalyzeTradingChart(prompt, {
          focusMode: commandType,
        });
      }

      if (!analysis) {
        const msg =
          'No active trading chart is currently visible. Please start Screen Share, Camera Vision, or upload a chart or OHLCV data in Screen Vision.';
        setScreenError(msg);
        if (!prefsRef.current.quietMode) {
          await speakTextRef.current(msg);
        }
        return;
      }

      const spoken = formatFocusedTradingSpokenResponse(analysis, commandType);
      if (!prefsRef.current.quietMode) {
        await speakTextRef.current(spoken);
      }
    },
    [captureAndAnalyzeTradingChart, scheduleNextCandleReanalysis]
  );

  const refreshMarketStatus = useCallback(async (probe = false) => {
    try {
      const res = await apiClient.getMarketDataStatus(probe);
      setMarketStatus(res.status);
      setMarketFeedState(res.status.feedState);
      if (!res.status.configured) {
        setMarketError('Twelve Data API key not configured on server.');
      } else if (res.status.lastError) {
        setMarketError(res.status.lastError);
      } else {
        setMarketError(null);
      }
    } catch (err) {
      setMarketFeedState('ERROR');
      setMarketError(err instanceof Error ? err.message : 'Failed to load market status.');
    }
  }, []);

  const refreshMarketFeed = useCallback(
    async (options?: {
      symbol?: string;
      interval?: TwelveDataInterval;
      exchange?: string;
      fresh?: boolean;
      includeSeries?: boolean;
    }) => {
      const sym = (options?.symbol || marketSymbolRef.current).trim();
      const iv = options?.interval || marketIntervalRef.current;
      const ex = (options?.exchange ?? marketExchangeRef.current).trim() || undefined;
      if (!sym) return;

      setMarketFeedState((prev) => (prev === 'CONNECTED' ? 'UPDATING' : 'LOADING'));
      setMarketError(null);
      try {
        const quotePromise = apiClient.getMarketDataLatest({
          symbol: sym,
          interval: iv,
          exchange: ex,
          fresh: options?.fresh,
        });
        const seriesPromise = options?.includeSeries
          ? apiClient.getMarketDataSeries({
              symbol: sym,
              interval: iv,
              exchange: ex,
              fresh: options?.fresh,
            })
          : Promise.resolve(null);

        const [quoteRes, seriesRes] = await Promise.all([quotePromise, seriesPromise]);
        setMarketQuote(quoteRes.quote);
        if (seriesRes) {
          setMarketSeries(seriesRes.marketData);
          setMarketFeedState(seriesRes.marketData.feedState);
        } else {
          setMarketFeedState(quoteRes.quote.feedState);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch Twelve Data feed.';
        setMarketError(msg);
        if (/rate limit|quota/i.test(msg)) setMarketFeedState('RATE_LIMITED');
        else if (/not configured|disconnected/i.test(msg)) setMarketFeedState('DISCONNECTED');
        else setMarketFeedState('ERROR');
      } finally {
        void refreshMarketStatus(false);
      }
    },
    [refreshMarketStatus]
  );

  const analyzeLiveMarketSymbol = useCallback(
    async (options?: {
      symbol?: string;
      interval?: TwelveDataInterval;
      exchange?: string;
      includeHtf?: boolean;
      contractStyle?: 'CONVENTIONAL' | 'BINARY';
      payoutPct?: number;
      saveToHistory?: boolean;
    }): Promise<TradingChartAnalysis | null> => {
      const sym = (options?.symbol || marketSymbolRef.current).trim();
      const iv = options?.interval || marketIntervalRef.current;
      const ex = (options?.exchange ?? marketExchangeRef.current).trim() || undefined;
      if (!sym) {
        setMarketError('Select or enter a market symbol first.');
        return null;
      }

      setScreenVisionMode('chart');
      setIsAnalyzingScreen(true);
      setMarketFeedState('UPDATING');
      setMarketError(null);
      setScreenError(null);
      try {
        const res = await apiClient.analyzeLiveMarket({
          symbol: sym,
          interval: iv,
          exchange: ex,
          includeHtf: options?.includeHtf ?? true,
          contractStyle: options?.contractStyle,
          payoutPct: options?.payoutPct,
          saveToHistory: options?.saveToHistory ?? true,
        });
        setLastChartAnalysis(res.analysis);
        setMarketSymbol(res.analysis.asset);
        if (res.historyRecord) {
          setTradingHistory((prev) => [
            res.historyRecord!,
            ...prev.filter((r) => r.id !== res.historyRecord!.id),
          ]);
        }
        if (res.marketData) {
          setMarketFeedState(res.marketData.feedState as MarketDataFeedState);
        }
        void refreshMarketFeed({ symbol: sym, interval: iv, exchange: ex, includeSeries: true });
        return res.analysis;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Live Twelve Data analysis failed.';
        setMarketError(msg);
        setScreenError(msg);
        setMarketFeedState(/not configured/i.test(msg) ? 'DISCONNECTED' : 'ERROR');
        return null;
      } finally {
        setIsAnalyzingScreen(false);
      }
    },
    [refreshMarketFeed, setMarketSymbol]
  );

  // Controlled polling loop for Twelve Data ONLY while Auto-Refresh is enabled on Vision page
  useEffect(() => {
    if (!firebaseUser || !marketAutoRefresh || activePage !== 'vision') return;
    const pollSec = Math.max(10, marketStatus?.config.refreshIntervalSec || 15);
    const id = setInterval(() => {
      void refreshMarketFeed({ includeSeries: false });
    }, pollSec * 1000);
    return () => clearInterval(id);
  }, [activePage, firebaseUser, marketAutoRefresh, marketStatus?.config.refreshIntervalSec, refreshMarketFeed]);

  // Event-driven / interval screen capture ONLY when user explicitly opted in and stream is ACTIVE
  useEffect(() => {
    if (
      screenShareStatus !== 'ACTIVE' ||
      (screenCaptureMode !== 'INTERVAL' && screenCaptureMode !== 'CHANGE_TRIGGERED')
    ) {
      return;
    }
    const periodMs =
      screenCaptureMode === 'CHANGE_TRIGGERED' ? 5000 : Math.max(4000, screenIntervalSec * 1000);
    const timer = setInterval(() => {
      if (isAnalyzingScreen || screenStatusRef.current !== 'ACTIVE') return;
      if (screenCaptureMode === 'CHANGE_TRIGGERED') {
        const snap = captureFrameBase64();
        if (!snap) return;
        if (snap.signature && snap.signature === lastFrameSignatureRef.current) {
          return; // No meaningful screen change — skip analysis!
        }
      }
      if (screenVisionMode === 'chart') {
        void captureAndAnalyzeTradingChart(
          screenCaptureMode === 'CHANGE_TRIGGERED'
            ? 'Chart screen changed significantly. Re-evaluate trend, S/R, and newly closed candle confirmation.'
            : undefined
        );
      } else {
        void captureAndAnalyzeScreen(
          screenCaptureMode === 'CHANGE_TRIGGERED'
            ? 'Screen changed significantly. Summarize what changed, any new errors, and the next helpful step.'
            : undefined
        );
      }
    }, periodMs);

    return () => clearInterval(timer);
  }, [
    captureAndAnalyzeScreen,
    captureAndAnalyzeTradingChart,
    captureFrameBase64,
    isAnalyzingScreen,
    screenCaptureMode,
    screenIntervalSec,
    screenShareStatus,
    screenVisionMode,
  ]);

  const emergencyStopAll = useCallback(
    async (reason = 'User triggered Emergency Stop') => {
      stopSpeaking();
      void DeviceAutomationBridge.stopNativeSpeech();
      cancelNextCandleReanalysis();
      await taskExecutor.stopTask(reason);
      if (isStreamingRef.current) {
        abortRef.current?.abort();
        setIsStreaming(false);
      }
      await stopScreenShare();
      try {
        await apiClient.emergencyStopAll(reason);
      } catch {
        // ignore network error
      }
      void refreshDeviceControlState();
      setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'READY');
    },
    [cancelNextCandleReanalysis, refreshDeviceControlState, stopScreenShare, stopSpeaking]
  );

  const runDeviceCommand = useCallback(
    async (command: string, opts?: { speakFeedback?: boolean }) => {
      taskExecutor.setHooks({
        onSpeak: (text) => {
          if (!prefsRef.current.quietMode) {
            void speakTextRef.current(text);
          }
        },
        onInAppBrowserFallback: (query) => {
          setActivePage('browser');
          void searchInBrowser(query);
        },
        onYouTubeFallback: async (query, autoPlay) => {
          try {
            const res = await apiClient.searchYouTube(query);
            if (res.videos.length > 0) {
              if (autoPlay) {
                playYouTubeTrack(res.videos[0], res.videos, query);
                return { played: true, count: res.videos.length };
              }
              setYoutubePickerData({
                query,
                searchUrl: res.searchUrl,
                videos: res.videos,
              });
              return { played: false, count: res.videos.length };
            }
            setPendingOpenUrl({ url: res.searchUrl, title: `YouTube Search: ${query}` });
            return { played: false, count: 0 };
          } catch {
            const fallbackUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
            setPendingOpenUrl({ url: fallbackUrl, title: `YouTube Search: ${query}` });
            return { played: false, count: 0 };
          }
        },
      });
      return taskExecutor.runCommand(command, opts);
    },
    [playYouTubeTrack, searchInBrowser]
  );

  const stopDeviceAgent = useCallback(async (reason = 'Stopped by user.') => {
    await taskExecutor.stopTask(reason);
  }, []);

  const confirmAgentAction = useCallback((editedMessage?: string) => {
    taskExecutor.getConfirmationManager().confirm(editedMessage);
  }, []);

  const cancelAgentAction = useCallback(() => {
    taskExecutor.getConfirmationManager().cancelPending();
  }, []);

  const selectAgentContact = useCallback((contact: ContactCandidate) => {
    taskExecutor.getConfirmationManager().selectContact(contact);
  }, []);

  const retryAgentPermission = useCallback(() => {
    taskExecutor.getConfirmationManager().retryPermission();
  }, []);

  const dismissAgentPanel = useCallback(() => {
    taskExecutor.clearSession();
  }, []);

  const executeClientAction = useCallback(
    (action: ClientActionCommand) => {
      switch (action.type) {
        case 'play_media':
          playYouTubeTrack(action.video, action.queue, action.query);
          break;
        case 'search_youtube':
          if (action.videos.length > 0) {
            setYoutubePickerData({
              query: action.query,
              searchUrl: action.searchUrl,
              videos: action.videos,
            });
          } else {
            setPendingOpenUrl({ url: action.searchUrl, title: `YouTube Search: ${action.query}` });
          }
          break;
        case 'open_youtube':
          if (action.videos && action.videos.length > 0) {
            setYoutubePickerData({
              query: action.query,
              searchUrl: action.searchUrl,
              videos: action.videos,
            });
          } else {
            setYoutubePickerData({
              query: action.query,
              searchUrl: action.searchUrl,
              videos: [],
            });
            setHudToolModal('youtube');
          }
          break;
        case 'control_media':
          controlMedia(action.command, action.volume);
          break;
        case 'open_url':
          setPendingOpenUrl({ url: action.url, title: action.title });
          break;
        case 'open_tool':
          setHudToolModal(action.tool);
          break;
        case 'compose_email':
          setGmailDraftSeed({
            to: action.to,
            cc: action.cc,
            bcc: action.bcc,
            subject: action.subject,
            body: action.body,
            threadId: action.threadId,
            replyToMessageId: action.replyToMessageId,
          });
          setGmailTab('compose');
          setGmailModalOpen(true);
          break;
        case 'open_gmail':
          setGmailSearchSeed(action.query || '');
          setGmailTab(action.tab || 'inbox');
          setGmailModalOpen(true);
          break;
        case 'open_public_apis':
          openPublicApisHub({
            apiId: action.apiId,
            query: action.query,
          });
          break;
        case 'public_api_results':
          if (action.apis.length > 0 && !hudChatOpen) {
            setPublicApisSeed({
              query: action.query,
              apiId: action.apis[0]?.id,
            });
          }
          break;
        case 'browser_navigate':
          setActivePage('browser');
          void openBrowserUrl(action.url, {
            openInNewTab: action.openInNewTab,
            title: action.title,
          });
          break;
        case 'browser_search':
          setActivePage('browser');
          void searchInBrowser(action.query, {
            summary: action.summary,
            results: action.results,
          });
          break;
        case 'browser_ai_action':
          setBrowserAiFeed({
            action: action.action,
            summary: action.summary,
            url: action.url,
            timestamp: new Date().toISOString(),
          });
          break;
        case 'open_screen_vision':
          setActivePage('vision');
          if (action.analyzeNow && screenStatusRef.current === 'ACTIVE') {
            void captureAndAnalyzeScreen(action.prompt);
          }
          break;
        case 'open_device_control':
          void refreshDeviceControlState();
          setActivePage('device');
          break;
        case 'execute_browser_dom_action':
          setActivePage('browser');
          if (action.action === 'open_new_tab') {
            createBrowserTab();
          } else if (action.action === 'close_tab') {
            closeBrowserTab(activeBrowserTabIdRef.current);
          } else if (action.action === 'reload_tab') {
            void reloadBrowserTab();
          } else if (action.action === 'go_back') {
            void goBackBrowserTab();
          } else if (action.action === 'go_forward') {
            void goForwardBrowserTab();
          } else {
            setBrowserDomSignal({
              action: action.action,
              nonce: ++commandNonceRef.current,
            });
          }
          break;
        case 'emergency_stop_automation':
          void emergencyStopAll(action.reason || 'Voice command stop');
          break;
        case 'mobile_device_action': {
          const outcome = executeNativeMobileCommand({
            action: action.action,
            target: action.target,
            value: action.value,
          });
          if (!outcome.executed) {
            setChatError(outcome.message);
          }
          break;
        }
        case 'run_autonomous_device_task': {
          void runDeviceCommand(action.command, {
            speakFeedback:
              !prefsRef.current.quietMode &&
              (callModeOpenRef.current || continuousActiveRef.current),
          });
          break;
        }
        case 'trading_vision_command': {
          void handleTradingVisionCommand(
            action.commandType,
            action.prompt,
            action.timeframeHint
          );
          break;
        }
        case 'apply_live_trading_analysis': {
          setScreenVisionMode('chart');
          setLastChartAnalysis(action.analysis);
          if (action.symbol) setMarketSymbol(action.symbol);
          if (action.interval) setMarketInterval(action.interval as TwelveDataInterval);
          if (action.historyRecord) {
            setTradingHistory((prev) => [
              action.historyRecord!,
              ...prev.filter((r) => r.id !== action.historyRecord!.id),
            ]);
          }
          break;
        }
      }
    },
    [
      captureAndAnalyzeScreen,
      closeBrowserTab,
      controlMedia,
      createBrowserTab,
      emergencyStopAll,
      goBackBrowserTab,
      goForwardBrowserTab,
      handleTradingVisionCommand,
      hudChatOpen,
      openBrowserUrl,
      openPublicApisHub,
      playYouTubeTrack,
      refreshDeviceControlState,
      reloadBrowserTab,
      runDeviceCommand,
      searchInBrowser,
    ]
  );

  const applyLiveConversation = useCallback((conv: Conversation) => {
    setActiveConversationId(conv.id);
    setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
  }, []);

  const applyLiveVoiceTurn = useCallback(
    (convId: string, userMsg: ChatMessage | null, aiMsg: ChatMessage | null) => {
      if (convId) {
        setActiveConversationId((prev) => prev || convId);
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, updatedAt: new Date().toISOString() } : c))
        );
      }
      setMessages((prev) => {
        const next = [...prev];
        if (userMsg && !next.some((m) => m.id === userMsg.id)) {
          next.push(userMsg);
        }
        if (aiMsg && !next.some((m) => m.id === aiMsg.id)) {
          next.push(aiMsg);
        }
        return next;
      });
      if (aiMsg) {
        setTimeout(() => void refreshMemories(), 2000);
      }
    },
    [refreshMemories]
  );

  const activePageRef = useRef(activePage);
  activePageRef.current = activePage;
  const activeMoodRef = useRef(activeCompanionMood);
  activeMoodRef.current = activeCompanionMood;
  const activeActivityRef = useRef(activeCompanionActivity);
  activeActivityRef.current = activeCompanionActivity;
  const islamicModeGlobalRef = useRef(islamicModeGlobal);
  islamicModeGlobalRef.current = islamicModeGlobal;
  const islamicTopicRef = useRef(islamicTopic);
  islamicTopicRef.current = islamicTopic;
  const madhhabRef = useRef(madhhabPreference);
  madhhabRef.current = madhhabPreference;
  const islamicTranslitRef = useRef(islamicIncludeTransliteration);
  islamicTranslitRef.current = islamicIncludeTransliteration;
  const businessModeGlobalRef = useRef(businessModeGlobal);
  businessModeGlobalRef.current = businessModeGlobal;
  const businessTopicRef = useRef(businessTopic);
  businessTopicRef.current = businessTopic;
  const businessProfileRef = useRef(businessProfile);
  businessProfileRef.current = businessProfile;
  const savageModeGlobalRef = useRef(savageModeGlobal);
  savageModeGlobalRef.current = savageModeGlobal;

  const sendMessage = useCallback(
    async (params: {
      text: string;
      attachments?: ChatAttachment[];
      useWebSearch?: boolean;
      isVoiceOrCallMode?: boolean;
      editMessageId?: string;
      regenerateFromMessageId?: string;
      speakResponse?: boolean;
      companionContext?: CompanionContextPayload;
    }): Promise<{ text: string; emotion?: EmotionSignal | null } | null> => {
      if (isStreaming) return null;

      // Detect voice/text Nokia Retro Arcade & Gaming Ecosystem commands immediately
      const nokiaCmd = !params.attachments?.length
        ? detectNokiaGameCommand(params.text)
        : null;
      if (nokiaCmd) {
        const reply = handleNokiaVoiceCommand(nokiaCmd, params.text);
        const speakBack =
          !prefsRef.current.quietMode &&
          Boolean(params.speakResponse ?? (params.isVoiceOrCallMode || prefsRef.current.autoSpeak));
        if (speakBack) {
          void speakTextRef.current(reply);
        }
        return { text: reply };
      }

      // Detect voice/text Business Mood activation or deactivation commands immediately
      const businessVoiceCmd = !params.attachments?.length
        ? detectBusinessVoiceCommand(params.text)
        : null;
      if (businessVoiceCmd === 'activate') {
        activateBusinessMode({ switchAvatar: true });
      } else if (businessVoiceCmd === 'deactivate') {
        deactivateBusinessMode();
      }

      // Handle active confirmation state first (touch/text/voice confirmation gate)
      const pendingAgent = agentSessionRef.current;
      if (
        pendingAgent?.state === 'WAITING_FOR_CONFIRMATION' &&
        (pendingAgent.pendingConfirmation?.kind === 'send_message' ||
          pendingAgent.pendingConfirmation?.kind === 'generic_action')
      ) {
        const verdict = parseVoiceConfirmation(params.text);
        if (verdict === 'confirm') {
          taskExecutor.getConfirmationManager().confirm();
          return { text: 'Confirmed. Executing now.' };
        }
        if (verdict === 'cancel') {
          taskExecutor.getConfirmationManager().cancelPending();
          return { text: 'Okay, I cancelled that action.' };
        }
        if (params.isVoiceOrCallMode) {
          const askAgain =
            'Please say Yes to send or No to cancel.';
          if (!prefsRef.current.quietMode) {
            void speakTextRef.current(askAgain);
          }
          return { text: askAgain };
        }
      }

      // Direct local Android agent dispatch for instant app/WhatsApp/UI automation on Android APK
      if (
        DeviceAutomationBridge.isNativeAndroid() &&
        !params.attachments?.length &&
        looksLikeDeviceControlCommand(params.text)
      ) {
        const speakBack =
          !prefsRef.current.quietMode &&
          Boolean(params.speakResponse ?? (params.isVoiceOrCallMode || prefsRef.current.autoSpeak));
        const finished = await runDeviceCommand(params.text, { speakFeedback: speakBack });
        return { text: finished.spokenSummary || finished.statusText };
      }

      // Detect research intelligence commands (e.g., "Faiza, research NVIDIA.", "Tell me about Mr. Bean.")
      const researchTopic = !params.attachments?.length
        ? parseResearchCommand(params.text)
        : null;
      if (researchTopic) {
        try {
          window.sessionStorage.setItem('faiza_pending_research_topic_v1', researchTopic);
          window.dispatchEvent(
            new CustomEvent('faiza:run-research', { detail: researchTopic })
          );
        } catch {
          // ignore storage unavailability
        }
        setActivePage('research');
        const reply = `Opening Research HUD for ${researchTopic} and gathering verified web sources and images.`;
        const speakBack =
          !prefsRef.current.quietMode &&
          Boolean(params.speakResponse ?? (params.isVoiceOrCallMode || prefsRef.current.autoSpeak));
        if (speakBack) {
          void speakTextRef.current(reply);
        }
        return { text: reply };
      }

      // Detect FAIZA SKYDIVE desktop computer-use commands (English / Bangla / Banglish)
      const skydiveTrigger = !params.attachments?.length
        ? parseSkydiveCommand(params.text)
        : { isTrigger: false, prompt: null };
      if (skydiveTrigger.isTrigger) {
        if (skydiveTrigger.prompt) {
          try {
            window.sessionStorage.setItem('faiza_pending_skydive_prompt_v1', skydiveTrigger.prompt);
            window.dispatchEvent(
              new CustomEvent('faiza:run-skydive', { detail: skydiveTrigger.prompt })
            );
          } catch {
            // ignore storage unavailability
          }
        }
        setActivePage('skydive');
        const reply = skydiveTrigger.prompt
          ? `Opening FAIZA SKYDIVE for: "${skydiveTrigger.prompt}".`
          : 'Opening FAIZA SKYDIVE MODE.';
        const speakBack =
          !prefsRef.current.quietMode &&
          Boolean(params.speakResponse ?? (params.isVoiceOrCallMode || prefsRef.current.autoSpeak));
        if (speakBack) {
          void speakTextRef.current(reply);
        }
        return { text: reply };
      }

      // Universal App Control & Intelligent Navigation (English / Bengali / Banglish)
      if (!params.attachments?.length) {
        const parsedControl = parseAppControlCommand(params.text, appControlContextRef.current);
        if (parsedControl.matched) {
          const speakBack =
            !prefsRef.current.quietMode &&
            Boolean(params.speakResponse ?? (params.isVoiceOrCallMode || prefsRef.current.autoSpeak));
          const execRes = await executeAppControlCommandRef.current(params.text, {
            speakFeedback: speakBack,
          });
          if (execRes.handled) {
            return { text: execRes.message };
          }
        }
      }

      // Unlock Web Audio synchronously before any async awaiting so voice replies work for both text and speech
      if (!prefsRef.current.quietMode) {
        faizaVoicePlayer.unlockAudio();
      }
      setChatError(null);
      clearUltronSuccess();
      setStreamingText('');
      setActiveTools([]);
      setIsStreaming(true);
      setJarvisState('ANALYZING');

      const turnEpoch = modeEpochRef.current;
      const controller = new AbortController();
      abortRef.current = controller;

      let resolvedConvId = activeConversationId;
      let accumulated = '';
      let finalResponseText: string | null = null;
      let detectedEmotion: EmotionSignal | null = null;

      const lowerMsg = params.text.toLowerCase();
      if (/\b(bye|goodbye|good night|goodnight|see you|tata|farewell)\b|বিদায়|আবার কথা হবে|আল্লাহ হাফেজ/.test(lowerMsg)) {
        triggerAvatarGesture('farewell', 3800);
      } else if (/^(hi|hello|hey|assalam|good morning|good evening|kemon acho|কেমন আছো|হ্যালো)\b/.test(lowerMsg.trim())) {
        triggerAvatarGesture('greeting', 3400);
      }

      if (params.editMessageId) {
        const idx = messages.findIndex((m) => m.id === params.editMessageId);
        if (idx !== -1) setMessages((prev) => prev.slice(0, idx));
      } else if (params.regenerateFromMessageId) {
        const idx = messages.findIndex((m) => m.id === params.regenerateFromMessageId);
        if (idx !== -1) setMessages((prev) => prev.slice(0, idx));
      }

      const activeTabForContext = browserTabsRef.current.find(
        (t) => t.id === activeBrowserTabIdRef.current
      );
      const activeBrowserContext =
        activeTabForContext?.pageData && activeTabForContext.url
          ? {
              url: activeTabForContext.pageData.finalUrl,
              title: activeTabForContext.pageData.title,
              excerpt: activeTabForContext.pageData.textContent.slice(0, 2200),
            }
          : undefined;

      const businessEffective =
        businessVoiceCmd === 'activate' ||
        (businessVoiceCmd !== 'deactivate' &&
          (activePageRef.current === 'business' ||
            businessModeGlobalRef.current ||
            activeMoodRef.current === 'business' ||
            avatarModeRef.current === 'businessman'));

      const islamicEffective =
        !businessEffective &&
        (activePageRef.current === 'islamic' ||
          islamicModeGlobalRef.current ||
          avatarModeRef.current === 'islamic');

      const savageEffective =
        !businessEffective &&
        !islamicEffective &&
        prefsRef.current.savageModeEnabled !== false &&
        avatarModeRef.current !== 'girlfriend' &&
        avatarModeRef.current !== 'ultron' &&
        (activePageRef.current === 'savage' ||
          savageModeGlobalRef.current ||
          activeMoodRef.current === 'savage' ||
          avatarModeRef.current === 'savage');

      const ultronEffective =
        !businessEffective &&
        !islamicEffective &&
        !savageEffective &&
        avatarModeRef.current === 'ultron';

      const gfSettingsForTurn = loadGirlfriendUltraSettings();
      const girlfriendEffective =
        !businessEffective &&
        !islamicEffective &&
        !savageEffective &&
        !ultronEffective &&
        (params.companionContext?.mode === 'girlfriend' ||
          Boolean(params.companionContext?.girlfriendUltra?.enabled) ||
          (gfSettingsForTurn.enabled !== false &&
            (avatarModeRef.current === 'girlfriend' || activePageRef.current === 'companion')));

      const gfPipelineResult = girlfriendEffective
        ? runGirlfriendPipeline({
            text: params.text,
            settings: gfSettingsForTurn,
            quietMode: prefsRef.current.quietMode,
            recentAssistantTexts: messages
              .filter((m) => m.role === 'assistant')
              .slice(-4)
              .map((m) => m.content),
          })
        : null;

      const resolvedCompanionContext: CompanionContextPayload | undefined =
        params.companionContext ||
        (businessEffective
          ? {
              mode: 'business',
              mood: 'business',
              memoryNamespace: 'businessMemory',
              businessTopic: businessTopicRef.current || undefined,
              businessProfile: businessProfileRef.current,
            }
          : islamicEffective
            ? {
                mode: 'islamic',
                memoryNamespace: 'islamicMemory',
                islamicTopic: islamicTopicRef.current || undefined,
                madhhabPreference: madhhabRef.current,
                includeTransliteration: islamicTranslitRef.current,
              }
            : savageEffective
              ? {
                  mode: 'savage',
                  mood: 'savage',
                  memoryNamespace: 'savageMemory',
                  savageIntensity:
                    prefsRef.current.savageIntensity ??
                    savageAdminConfigRef.current.defaultIntensity ??
                    DEFAULT_SAVAGE_INTENSITY,
                  savageStyle: prefsRef.current.savageStyle ?? 'Auto',
                  savageVoicePersonality:
                    prefsRef.current.savageVoicePersonality ??
                    savageAdminConfigRef.current.defaultVoicePersonality ??
                    'Savage Queen',
                  savageComedyMemory:
                    savageAdminConfigRef.current.comedyMemoryEnabled &&
                    prefsRef.current.savageComedyMemory !== false,
                  savageProfanityEnabled: prefsRef.current.savageProfanityEnabled === true,
                }
              : girlfriendEffective && gfPipelineResult
                ? {
                    mode: 'girlfriend',
                    memoryNamespace: 'girlfriendMemory',
                    personality: prefsRef.current.companionPersonality || 'friendly',
                    customNote: prefsRef.current.companionCustomPrompt || '',
                    mood:
                      activeMoodRef.current &&
                      activeMoodRef.current !== 'business' &&
                      activeMoodRef.current !== 'savage'
                        ? activeMoodRef.current
                        : undefined,
                    activity: activeActivityRef.current || undefined,
                    girlfriendUltra: {
                      enabled: true,
                      nickname: gfSettingsForTurn.nickname || 'jaan',
                      activeEmotion: gfPipelineResult.emotion,
                      emotionIntensity: gfPipelineResult.intensity,
                      dayPeriod: gfPipelineResult.dayPeriod,
                      timezone: gfSettingsForTurn.timezone,
                      proactiveLevel: prefsRef.current.quietMode
                        ? 'OFF'
                        : gfSettingsForTurn.proactiveLevel,
                      scoldingLevel: gfSettingsForTurn.scoldingLevel,
                      affectionLevel: gfSettingsForTurn.affectionLevel,
                      jealousyLevel: gfSettingsForTurn.jealousyLevel,
                      humorLevel: gfSettingsForTurn.humorLevel,
                      playfulnessLevel: gfSettingsForTurn.playfulnessLevel,
                      personalityPreset: gfSettingsForTurn.personalityPreset,
                      personalityIntensity: gfSettingsForTurn.personalityIntensity,
                      customPersonalityDesc: gfSettingsForTurn.customPersonalityDesc,
                      roomTheme: gfSettingsForTurn.roomTheme,
                      detectedLanguage: gfPipelineResult.detectedLanguage,
                      detectedIntent: gfPipelineResult.intent,
                      topicHint: gfPipelineResult.topicHint,
                    },
                  }
                : ultronEffective
                  ? {
                      mode: 'ultron',
                      memoryNamespace: 'ultronMemory',
                    }
                  : activePageRef.current === 'companion'
                  ? {
                      mode: 'companion',
                      memoryNamespace: 'normalMemory',
                      personality: prefsRef.current.companionPersonality || 'friendly',
                      customNote: prefsRef.current.companionCustomPrompt || '',
                      mood: activeMoodRef.current || undefined,
                      activity: activeActivityRef.current || undefined,
                    }
                  : undefined);

      const activeTradingContext: ActiveTradingContextPayload | null = marketSymbolRef.current
        ? {
            symbol: marketSymbolRef.current,
            interval: marketIntervalRef.current,
            marketClassification: marketQuoteRef.current?.marketClassification,
            exchange: marketExchangeRef.current || null,
            latestPrice: marketQuoteRef.current?.price ?? null,
            feedState: marketFeedStateRef.current,
          }
        : null;

      const shouldStreamSpeak =
        featureFlagsRef.current.voiceAssistant &&
        !prefsRef.current.quietMode &&
        (params.speakResponse ?? (params.isVoiceOrCallMode ? true : prefsRef.current.autoSpeak));

      let speechQueue: SpeechStreamQueue | null = null;
      if (shouldStreamSpeak) {
        if (DeviceAutomationBridge.isNativeAndroid()) {
          void DeviceAutomationBridge.stopNativeSpeech();
        }
        const turnResponseId = `turn_${turnEpoch}_${Date.now().toString(36)}`;
        speechQueue = faizaVoicePlayer.createSpeechStreamQueue({
          voiceId: prefsRef.current.voiceId || 'Kore',
          speed: Number(prefsRef.current.voiceSpeed) || 0.98,
          volume: Number(prefsRef.current.voiceVolume) ?? 1.0,
          responseId: turnResponseId,
          modeLabel: savageEffective
            ? 'Savage Mode'
            : girlfriendEffective
              ? 'Girlfriend Mode'
              : businessModeGlobalRef.current
                ? 'Businessman Mode'
                : islamicModeGlobalRef.current
                  ? 'Islamic Mode'
                  : 'Jarvis Mode',
          getEmotion: () => detectedEmotion,
          getStyleOverride: savageEffective
            ? () =>
                buildSavageVoiceStyleHint({
                  voicePersonality:
                    resolvedCompanionContext?.savageVoicePersonality ??
                    prefsRef.current.savageVoicePersonality ??
                    savageAdminConfigRef.current.defaultVoicePersonality ??
                    'Savage Queen',
                  style:
                    resolvedCompanionContext?.savageStyle ??
                    prefsRef.current.savageStyle ??
                    'Auto',
                  intensity:
                    resolvedCompanionContext?.savageIntensity ??
                    prefsRef.current.savageIntensity ??
                    savageAdminConfigRef.current.defaultIntensity ??
                    DEFAULT_SAVAGE_INTENSITY,
                  emotion: detectedEmotion,
                  latestText: params.text,
                  autoSeriousProtection: savageAdminConfigRef.current.autoSeriousProtection,
                })
            : girlfriendEffective
              ? () =>
                  buildGirlfriendModeVoiceStyleHint({
                    emotion:
                      detectedEmotion?.expression ||
                      detectedEmotion?.emotion ||
                      gfPipelineResult?.emotion ||
                      'AFFECTIONATE',
                    voiceStylePreset: gfSettingsForTurn.voiceStylePreset,
                    language: gfPipelineResult?.detectedLanguage,
                  })
              : undefined,
          onStart: () => {
            if (turnEpoch !== modeEpochRef.current || controller.signal.aborted) return;
            setIsSpeaking(true);
            setJarvisState('SPEAKING');
          },
          onLevel: setAudioLevel,
          onEnd: () => {
            setIsSpeaking(false);
            if (prefsRef.current.quietMode) {
              setJarvisState('QUIET_MODE');
            } else if (continuousActiveRef.current) {
              setJarvisState('LISTENING');
            } else if (callModeOpenRef.current) {
              setJarvisState('WAITING_FOR_USER');
            } else {
              setJarvisState('READY');
            }
          },
          onError: (errMsg) => {
            setIsSpeaking(false);
            setChatError(errMsg);
            if (prefsRef.current.quietMode) {
              setJarvisState('QUIET_MODE');
            } else if (continuousActiveRef.current) {
              setJarvisState('LISTENING');
            } else if (callModeOpenRef.current) {
              setJarvisState('WAITING_FOR_USER');
            } else {
              setJarvisState('READY');
            }
          },
        });
      }

      try {
        await apiClient.streamChat({
          conversationId: activeConversationId || undefined,
          message: params.text,
          attachments: params.attachments,
          useWebSearch: params.useWebSearch,
          isVoiceOrCallMode: params.isVoiceOrCallMode,
          editMessageId: params.editMessageId,
          regenerateFromMessageId: params.regenerateFromMessageId,
          activeBrowserContext,
          activeTradingContext,
          companionContext: resolvedCompanionContext,
          signal: controller.signal,
          onConversation: (conv) => {
            if (turnEpoch !== modeEpochRef.current || controller.signal.aborted) {
              speechQueue?.cancel();
              return;
            }
            resolvedConvId = conv.id;
            setActiveConversationId(conv.id);
            setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
          },
          onUserMessage: (userMsg) => {
            if (turnEpoch !== modeEpochRef.current || controller.signal.aborted) return;
            setMessages((prev) => [...prev, userMsg]);
          },
          onStatus: (state) => {
            if (turnEpoch !== modeEpochRef.current || controller.signal.aborted) return;
            setJarvisState(state);
          },
          onEmotion: (emotion) => {
            if (turnEpoch !== modeEpochRef.current || controller.signal.aborted) return;
            detectedEmotion = emotion;
            setCurrentEmotion(emotion);
          },
          onChunk: (chunkText) => {
            if (turnEpoch !== modeEpochRef.current || controller.signal.aborted) {
              speechQueue?.cancel();
              return;
            }
            const formatVisible = (raw: string) =>
              savageEffective
                ? extractStreamingSavageReply(raw)
                : girlfriendEffective
                  ? sanitizeGirlfriendReplyText(raw)
                  : raw;
            const prevVisible = formatVisible(accumulated);
            accumulated += chunkText;
            const nextVisible = formatVisible(accumulated);
            setStreamingText(nextVisible);
            if (nextVisible.length > prevVisible.length) {
              speechQueue?.pushDelta(nextVisible.slice(prevVisible.length));
            }
          },
          onTool: (tool) => {
            if (turnEpoch !== modeEpochRef.current || controller.signal.aborted) return;
            setActiveTools((prev) => [...prev, tool]);
            void refreshAssistantItems();
          },
          onAction: (action) => {
            if (turnEpoch !== modeEpochRef.current || controller.signal.aborted) return;
            executeClientAction(action);
          },
          onDone: (payload) => {
            if (turnEpoch !== modeEpochRef.current || controller.signal.aborted) {
              speechQueue?.cancel();
              return;
            }
            setIsStreaming(false);
            setStreamingText('');
            if (payload.routingTier) setLastRoutingTier(payload.routingTier);
            if (payload.message) {
              let cleanMessage = payload.message;
              if (savageEffective) {
                const parsed = parseSavageStructuredResponse(payload.message.content);
                cleanMessage =
                  parsed.reply && parsed.reply !== payload.message.content
                    ? { ...payload.message, content: parsed.reply }
                    : payload.message;
                if (prefsRef.current.savageAutoExpression !== false) {
                  const nextEmo = resolveFaizaEmotion({
                    aiEmotion: parsed.parsedFromAi ? parsed.emotion : null,
                    latestText: cleanMessage.content,
                    userText: params.text,
                    emotionSignal: detectedEmotion,
                    autoDetect: true,
                  });
                  const mappedSignal = mapFaizaEmotionToEmotionSignal(
                    nextEmo,
                    `Savage 2.0 (${parsed.parsedFromAi ? 'structured' : 'auto'})`
                  );
                  detectedEmotion = mappedSignal;
                  setCurrentEmotion(mappedSignal);
                }
              } else if (girlfriendEffective) {
                const sanitized = sanitizeGirlfriendReplyText(payload.message.content);
                if (sanitized !== payload.message.content) {
                  cleanMessage = { ...payload.message, content: sanitized };
                }
              }
              finalResponseText = cleanMessage.content;
              setMessages((prev) => [...prev, cleanMessage]);
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === payload.conversationId
                    ? { ...c, updatedAt: new Date().toISOString() }
                    : c
                )
              );
              setTimeout(() => void refreshMemories(), 2200);
              if (avatarModeRef.current === 'ultron') {
                triggerUltronSuccess();
              }
            }
            if (!speechQueue) {
              setJarvisState(preferences.quietMode ? 'QUIET_MODE' : 'READY');
            }
          },
          onError: (errMsg) => {
            if (turnEpoch !== modeEpochRef.current || controller.signal.aborted) {
              speechQueue?.cancel();
              return;
            }
            speechQueue?.cancel();
            speechQueue = null;
            clearUltronSuccess();
            setIsStreaming(false);
            setStreamingText('');
            setChatError(errMsg);
            setJarvisState('ERROR');
          },
        });

        if (
          shouldStreamSpeak &&
          speechQueue &&
          finalResponseText &&
          !controller.signal.aborted &&
          turnEpoch === modeEpochRef.current
        ) {
          await speechQueue.flushAndWait();
        } else {
          speechQueue?.cancel();
        }

        if (turnEpoch !== modeEpochRef.current || controller.signal.aborted) {
          return null;
        }

        return finalResponseText
          ? { text: finalResponseText, emotion: detectedEmotion }
          : null;
      } catch (err) {
        speechQueue?.cancel();
        if (turnEpoch !== modeEpochRef.current || controller.signal.aborted) {
          return null;
        }
        if ((err as Error)?.name !== 'AbortError') {
          setChatError(err instanceof Error ? err.message : 'Message failed.');
          setJarvisState('ERROR');
        }
        setIsStreaming(false);
        setStreamingText('');
        return null;
      } finally {
        if (resolvedConvId && !activeConversationId && turnEpoch === modeEpochRef.current) {
          setActiveConversationId(resolvedConvId);
        }
      }
    },
    [
      activateBusinessMode,
      activeConversationId,
      deactivateBusinessMode,
      dispatchNokiaControl,
      executeClientAction,
      isStreaming,
      messages,
      openNokiaGames,
      preferences.autoSpeak,
      preferences.quietMode,
      refreshAssistantItems,
      refreshMemories,
      runDeviceCommand,
      speakText,
      triggerAvatarGesture,
    ]
  );

  const sendMessageRef = useRef(sendMessage);
  sendMessageRef.current = sendMessage;
  const speakTextRef = useRef(speakText);
  speakTextRef.current = speakText;
  const stopSpeakingRef = useRef(stopSpeaking);
  stopSpeakingRef.current = stopSpeaking;
  const stopGenerationRef = useRef(stopGeneration);
  stopGenerationRef.current = stopGeneration;

  // Sync HUD continuous voice controller with speaking/streaming/callMode states
  useEffect(() => {
    continuousCtrlRef.current?.setAssistantBusy(isStreaming || continuousBusyRef.current);
  }, [isStreaming]);

  useEffect(() => {
    continuousCtrlRef.current?.setAssistantSpeaking(isSpeaking);
  }, [isSpeaking]);

  // Sync quiet mode into live continuous voice controller
  useEffect(() => {
    continuousLiveCtrlRef.current?.setOutputMuted(preferences.quietMode);
  }, [preferences.quietMode]);

  const stopContinuousVoice = useCallback(() => {
    continuousActiveRef.current = false;
    continuousBusyRef.current = false;
    setContinuousVoiceActive(false);
    setLiveUserTranscript('');
    setStreamingText('');
    continuousLiveCtrlRef.current?.destroy();
    continuousLiveCtrlRef.current = null;
    continuousCtrlRef.current?.destroy();
    continuousCtrlRef.current = null;
    setAudioLevel(0);
    setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'READY');
  }, []);

  const startVadFallbackContinuousVoice = useCallback(async () => {
    const ctrl = await startContinuousVadCall({
      onLevel: setAudioLevel,
      onVoiceActivityStart: () => {
        setChatError(null);
        setJarvisState('USER_SPEAKING');
      },
      onBargeIn: () => {
        stopSpeakingRef.current();
        if (isStreamingRef.current) stopGenerationRef.current();
        continuousBusyRef.current = false;
        setJarvisState('INTERRUPTED');
        setTimeout(() => {
          if (continuousActiveRef.current) setJarvisState('USER_SPEAKING');
        }, 180);
      },
      onTranscribingStart: () => {
        setJarvisState('TRANSCRIBING');
      },
      onTranscribingEnd: (didCapture) => {
        if (!didCapture && continuousActiveRef.current && !continuousBusyRef.current) {
          setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'LISTENING');
        }
      },
      onUtteranceCaptured: (transcript) => {
        if (!continuousActiveRef.current || continuousBusyRef.current) return;
        continuousBusyRef.current = true;
        continuousCtrlRef.current?.setAssistantBusy(true);
        setLiveUserTranscript(transcript);
        setChatError(null);

        void (async () => {
          try {
            await sendMessageRef.current({
              text: transcript,
              isVoiceOrCallMode: true,
              speakResponse: !prefsRef.current.quietMode,
            });
          } finally {
            continuousBusyRef.current = false;
            continuousCtrlRef.current?.setAssistantBusy(false);
            continuousCtrlRef.current?.setAssistantSpeaking(false);
            if (continuousActiveRef.current) {
              setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'LISTENING');
            }
          }
        })();
      },
      onError: (errMsg) => {
        setChatError(errMsg);
        if (/permission|unable to access microphone/i.test(errMsg)) {
          stopContinuousVoice();
        } else if (continuousActiveRef.current && !continuousBusyRef.current) {
          setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'LISTENING');
        }
      },
    });

    if (!continuousActiveRef.current) {
      ctrl.destroy();
    } else {
      continuousCtrlRef.current = ctrl;
    }
  }, [stopContinuousVoice]);

  const startContinuousVoice = useCallback(async () => {
    if (continuousActiveRef.current || callModeOpenRef.current) return;
    faizaVoicePlayer.unlockAudio();
    continuousActiveRef.current = true;
    setContinuousVoiceActive(true);
    setLiveUserTranscript('');
    setChatError(null);
    setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'LISTENING');

    const liveBusinessActive =
      activePageRef.current === 'business' ||
      businessModeGlobalRef.current ||
      activeMoodRef.current === 'business' ||
      avatarModeRef.current === 'businessman';
    const liveIslamicActive =
      !liveBusinessActive &&
      (activePageRef.current === 'islamic' ||
        islamicModeGlobalRef.current ||
        avatarModeRef.current === 'islamic');
    const liveSavageActive =
      !liveBusinessActive &&
      !liveIslamicActive &&
      avatarModeRef.current !== 'girlfriend' &&
      avatarModeRef.current !== 'ultron' &&
      prefsRef.current.savageModeEnabled !== false &&
      (activePageRef.current === 'savage' ||
        savageModeGlobalRef.current ||
        activeMoodRef.current === 'savage' ||
        avatarModeRef.current === 'savage');
    const liveUltronActive =
      !liveBusinessActive &&
      !liveIslamicActive &&
      !liveSavageActive &&
      avatarModeRef.current === 'ultron';
    const liveGfSettings = loadGirlfriendUltraSettings();
    const liveGirlfriendActive =
      !liveBusinessActive &&
      !liveIslamicActive &&
      !liveSavageActive &&
      !liveUltronActive &&
      avatarModeRef.current === 'girlfriend' &&
      liveGfSettings.enabled !== false;
    const liveRes = await connectLiveVoiceSession({
      conversationId: activeConvIdRef.current,
      quietMode: prefsRef.current.quietMode,
      businessMode: liveBusinessActive,
      islamicMode: liveIslamicActive,
      savageMode:
        liveSavageActive &&
        featureFlagsRef.current.savageEngine &&
        savageAdminConfigRef.current.enabled,
      ultronMode: liveUltronActive,
      girlfriendMode: liveGirlfriendActive,
      gfNickname: liveGirlfriendActive ? liveGfSettings.nickname : undefined,
      gfPreset: liveGirlfriendActive ? liveGfSettings.personalityPreset : undefined,
      savageIntensity:
        prefsRef.current.savageIntensity ??
        savageAdminConfigRef.current.defaultIntensity ??
        DEFAULT_SAVAGE_INTENSITY,
      savageStyle: prefsRef.current.savageStyle ?? 'Auto',
      savageVoicePersonality:
        prefsRef.current.savageVoicePersonality ??
        savageAdminConfigRef.current.defaultVoicePersonality ??
        'Savage Queen',
      madhhabPreference: madhhabRef.current,
      includeTransliteration: islamicTranslitRef.current,
      onLevel: setAudioLevel,
      onInputTranscript: (text) => {
        setLiveUserTranscript(text);
        setJarvisState('USER_SPEAKING');
        if (/\b(faiza\s*,?\s*stop|stop\s+automation|emergency\s+stop|stop\s+sharing)\b/i.test(text)) {
          void emergencyStopAll('Voice command: Faiza stop');
          return;
        }
        const nokiaCmd = detectNokiaGameCommand(text);
        if (nokiaCmd) {
          handleNokiaVoiceCommand(nokiaCmd, text);
        }
        const businessCmd = detectBusinessVoiceCommand(text);
        if (businessCmd === 'activate') {
          activateBusinessMode({ switchAvatar: true });
        } else if (businessCmd === 'deactivate') {
          deactivateBusinessMode();
        }
        if (agentSessionRef.current?.state === 'WAITING_FOR_CONFIRMATION') {
          const verdict = parseVoiceConfirmation(text);
          if (verdict === 'confirm') {
            continuousLiveCtrlRef.current?.interruptOutput();
            confirmAgentAction();
          } else if (verdict === 'cancel') {
            continuousLiveCtrlRef.current?.interruptOutput();
            cancelAgentAction();
          }
        }
      },
      onOutputTranscript: (text) => {
        setStreamingText(text);
      },
      onSpeakingChange: (speaking) => {
        setIsSpeaking(speaking);
        if (continuousActiveRef.current) {
          setJarvisState(
            speaking ? 'SPEAKING' : prefsRef.current.quietMode ? 'QUIET_MODE' : 'LISTENING'
          );
        }
      },
      onInterrupted: () => {
        setIsSpeaking(false);
        setStreamingText('');
        setJarvisState('INTERRUPTED');
        setTimeout(() => {
          if (continuousActiveRef.current) {
            setJarvisState(prefsRef.current.quietMode ? 'QUIET_MODE' : 'LISTENING');
          }
        }, 160);
      },
      onTurnComplete: () => {
        setStreamingText('');
      },
      onConversation: applyLiveConversation,
      onSavedTurn: (payload) => {
        applyLiveVoiceTurn(payload.conversationId, payload.userMessage, payload.assistantMessage);
      },
      onTool: (tool) => {
        setActiveTools((prev) => [...prev, tool]);
        void refreshAssistantItems();
      },
      onAction: executeClientAction,
      onStatus: (state) => {
        if (state === 'TOOL_EXECUTING') setJarvisState('TOOL_EXECUTING');
      },
      onDisconnected: () => {
        continuousLiveCtrlRef.current = null;
        if (continuousActiveRef.current && !callModeOpenRef.current) {
          void startVadFallbackContinuousVoice();
        }
      },
      onError: (errMsg) => {
        setChatError(errMsg);
        if (/permission|unable to access microphone/i.test(errMsg)) {
          stopContinuousVoice();
        }
      },
    });

    if (!continuousActiveRef.current) {
      if (liveRes.mode === 'live') liveRes.controller.destroy();
      return;
    }

    if (liveRes.mode === 'live') {
      continuousLiveCtrlRef.current = liveRes.controller;
      return;
    }

    if (/permission|unable to access microphone/i.test(liveRes.reason)) {
      stopContinuousVoice();
      return;
    }

    // Seamless fallback to turn-by-turn VAD + streaming chat + TTS
    await startVadFallbackContinuousVoice();
  }, [
    activateBusinessMode,
    applyLiveConversation,
    applyLiveVoiceTurn,
    cancelAgentAction,
    confirmAgentAction,
    deactivateBusinessMode,
    emergencyStopAll,
    executeClientAction,
    handleNokiaVoiceCommand,
    refreshAssistantItems,
    startVadFallbackContinuousVoice,
    stopContinuousVoice,
  ]);

  const toggleContinuousVoice = useCallback(async () => {
    if (continuousActiveRef.current) {
      stopContinuousVoice();
    } else {
      await startContinuousVoice();
    }
  }, [startContinuousVoice, stopContinuousVoice]);

  // Stop HUD continuous voice automatically if full-screen Call Mode opens to prevent double mic conflict
  useEffect(() => {
    if (callModeOpen && continuousActiveRef.current) {
      stopContinuousVoice();
    }
  }, [callModeOpen, stopContinuousVoice]);

  // Auto-start hands-free listening if Auto-Listening Mode is enabled and mic permission is already granted
  useEffect(() => {
    if (!firebaseUser || !preferences.autoListening || callModeOpen || continuousActiveRef.current) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
          const perm = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          if (cancelled || perm.state !== 'granted') return;
          if (!continuousActiveRef.current && !callModeOpen) {
            await startContinuousVoice();
          }
        }
      } catch {
        // Permissions API unsupported or blocked; user can tap mic once to grant
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [firebaseUser, preferences.autoListening, callModeOpen, startContinuousVoice]);

  // Listen for native Android SpeechRecognizer, Floating Orb, and Emergency Stop events
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const onVoiceTranscript = (ev: Event) => {
      const detail = (ev as CustomEvent<{ text?: string; isPartial?: boolean; wakeTriggered?: boolean }>).detail;
      if (!detail || detail.isPartial) return;
      const text = (detail.text || '').trim();
      if (!text) return;

      if (/\b(faiza\s*,?\s*stop|stop\s+automation|emergency\s+stop|ফাইজা\s*থামো|বন্ধ\s*করো)\b/i.test(text)) {
        void emergencyStopAll('Voice command: Faiza stop');
        return;
      }

      if (agentSessionRef.current?.state === 'WAITING_FOR_CONFIRMATION') {
        const verdict = parseVoiceConfirmation(text);
        if (verdict === 'confirm') {
          confirmAgentAction();
          return;
        }
        if (verdict === 'cancel') {
          cancelAgentAction();
          return;
        }
      }

      // Skip routing duplicate commands if live WebView continuous call is already handling mic audio
      if (continuousActiveRef.current || callModeOpenRef.current) return;

      const nokiaCmd = detectNokiaGameCommand(text);
      if (nokiaCmd) {
        const reply = handleNokiaVoiceCommand(nokiaCmd, text);
        if (!prefsRef.current.quietMode) {
          void speakTextRef.current(reply);
        }
        return;
      }

      const businessCmd = detectBusinessVoiceCommand(text);
      if (businessCmd === 'activate') {
        activateBusinessMode({ switchAvatar: true });
      } else if (businessCmd === 'deactivate') {
        deactivateBusinessMode();
      }

      if (!businessCmd && looksLikeDeviceControlCommand(text)) {
        void runDeviceCommand(text, { speakFeedback: true });
      } else {
        void sendMessageRef.current({ text, isVoiceOrCallMode: true, speakResponse: true });
      }
    };

    const onOverlayAction = (ev: Event) => {
      const detail = (
        ev as CustomEvent<{
          action?: string;
          conversationId?: string;
        }>
      ).detail;
      const action = detail?.action;
      if (!action) return;
      if (action === 'emergency_stop') {
        void emergencyStopAll('Floating Orb Emergency Stop');
      } else if (action === 'read_screen') {
        setActivePage('vision');
        void runDeviceCommand('এই স্ক্রিনটা দেখে আমাকে বুঝিয়ে বলো', { speakFeedback: true });
      } else if (action === 'open_app') {
        setActivePage('mobile-control');
      } else if (action === 'overlay_turn_completed') {
        if (detail?.conversationId) {
          void selectConversation(detail.conversationId);
        } else if (activeConvIdRef.current) {
          void selectConversation(activeConvIdRef.current);
        }
        void apiClient.listConversations().then(setConversations).catch(() => {});
        void refreshAssistantItems();
        void refreshProactive();
      }
    };

    const onNativeEmergencyStop = (ev: Event) => {
      const reason = (ev as CustomEvent<{ reason?: string }>).detail?.reason || 'Native Emergency Stop';
      void emergencyStopAll(reason);
    };

    window.addEventListener('faiza-voice-transcript', onVoiceTranscript);
    window.addEventListener('faiza-overlay-action', onOverlayAction);
    window.addEventListener('faiza-emergency-stop', onNativeEmergencyStop);
    return () => {
      window.removeEventListener('faiza-voice-transcript', onVoiceTranscript);
      window.removeEventListener('faiza-overlay-action', onOverlayAction);
      window.removeEventListener('faiza-emergency-stop', onNativeEmergencyStop);
    };
  }, [
    cancelAgentAction,
    confirmAgentAction,
    emergencyStopAll,
    refreshAssistantItems,
    refreshProactive,
    runDeviceCommand,
    selectConversation,
  ]);

  // Keep native Android overlay, IME keyboard, and speech engine synced with active session & companion controls
  useEffect(() => {
    if (!DeviceAutomationBridge.isNativeAndroid()) return;
    let cancelled = false;
    void (async () => {
      const token = firebaseUser ? await firebaseUser.getIdToken().catch(() => '') : '';
      if (cancelled) return;
      const creds = firebaseUser ? getStoredDeviceCredentials(firebaseUser.uid) : { deviceId: null, deviceProof: null };
      const langTag =
        preferences.language === 'Bangla'
          ? 'bn-BD'
          : preferences.language === 'English'
            ? 'en-US'
            : 'bn-BD';
      void DeviceAutomationBridge.syncCompanionContext({
        serverOrigin: getNativeServerUrl(),
        authToken: token,
        conversationId: activeConversationId || '',
        deviceId: creds.deviceId || '',
        deviceProof: creds.deviceProof || '',
        gmailAccessToken: getGmailAccessToken() || '',
        languageTag: langTag,
        voicePreset: currentEmotion?.voicePreset || 'Normal',
        voiceRate: Number(preferences.voiceSpeed) || 0.96,
        sleepTimeoutSec: preferences.sleepTimeoutSec ?? 45,
        floatingCompact: Boolean(preferences.floatingCompactMode),
        floatingSide: preferences.floatingSide === 'left' ? 'left' : 'right',
        floatingYRatio: preferences.floatingYRatio ?? 0.78,
        batterySaver: preferences.batteryOptimizationMode === 'Saver',
        wakeTouch: preferences.wakeTouchEnabled !== false,
        wakeVoice: preferences.wakeVoiceEnabled !== false,
        avatarMode,
        userName: userProfile?.displayName || firebaseUser?.displayName || '',
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [
    activeConversationId,
    avatarMode,
    currentEmotion?.voicePreset,
    firebaseUser,
    gmailConnected,
    preferences.batteryOptimizationMode,
    preferences.floatingCompactMode,
    preferences.floatingSide,
    preferences.floatingYRatio,
    preferences.language,
    preferences.sleepTimeoutSec,
    preferences.voiceSpeed,
    preferences.wakeTouchEnabled,
    preferences.wakeVoiceEnabled,
    userProfile?.displayName,
  ]);

  // Clean up continuous HUD voice and scheduled candle timers on unmount
  useEffect(() => {
    return () => {
      continuousLiveCtrlRef.current?.destroy();
      continuousCtrlRef.current?.destroy();
      if (nextCandleTimeoutRef.current) clearTimeout(nextCandleTimeoutRef.current);
      if (nextCandleIntervalRef.current) clearInterval(nextCandleIntervalRef.current);
      if (ultronSuccessTimerRef.current) clearTimeout(ultronSuccessTimerRef.current);
      if (appControlFeedbackTimerRef.current) clearTimeout(appControlFeedbackTimerRef.current);
    };
  }, []);

  const switchDefaultAiProviderViaApi = useCallback(async (providerId: string) => {
    const token = await auth.currentUser?.getIdToken().catch(() => null);
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(resolveApiUrl('/api/ai-orchestrator/config'), {
      method: 'PUT',
      headers,
      body: JSON.stringify({ primaryProvider: providerId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || `Failed to update AI provider (${res.status})`);
    }
  }, []);

  const openModalTarget = useCallback(
    (target: ModalTargetId) => {
      switch (target) {
        case 'gmail':
          openGmailHub('compose');
          break;
        case 'public_apis':
          openPublicApisHub();
          break;
        case 'command_palette':
          setCommandPaletteOpen(true);
          break;
        case 'voice_call':
          setCallModeOpen(true);
          break;
        case 'session_drawer':
          setSessionDrawerOpen(true);
          break;
        case 'quick_tools':
          setHudToolModal('tools');
          break;
        case 'calculator':
          setHudToolModal('calculator');
          break;
        case 'youtube':
          setHudToolModal('youtube');
          break;
        case 'reminder':
          setHudToolModal('reminder');
          break;
        case 'dictation':
          dispatchOpenHandyDictation({ openPanel: true });
          break;
        case 'ultron_fullscreen':
          setUltronFullscreenOpen(true);
          break;
        case 'nokia_snake':
          openNokiaGames('snake');
          break;
        case 'nokia_space_impact':
          openNokiaGames('space-impact');
          break;
        case 'nokia_bounce':
          openNokiaGames('bounce');
          break;
        case 'nokia_tetris':
          openNokiaGames('tetris');
          break;
        case 'nokia_racing':
          openNokiaGames('car-racing');
          break;
        case 'nokia_soccer':
          openNokiaGames('pixel-soccer');
          break;
        case 'nokia_pong':
          openNokiaGames('ping-pong');
          break;
        case 'nokia_bricks':
          openNokiaGames('brick-breaker');
          break;
        case 'nokia_memory':
          openNokiaGames('memory-match');
          break;
        case 'nokia_leaderboard':
          openNokiaSection('leaderboard');
          break;
        case 'nokia_multiplayer':
          openNokiaSection('multiplayer');
          break;
        case 'nokia_achievements':
          openNokiaSection('achievements');
          break;
        case 'nokia_daily':
          openNokiaSection('daily');
          break;
        case 'nokia_companion':
          openNokiaSection('companion');
          break;
        case 'nokia_profile':
          openNokiaSection('profile');
          break;
        default:
          break;
      }
    },
    [
      openGmailHub,
      openNokiaGames,
      openNokiaSection,
      openPublicApisHub,
      setCallModeOpen,
      setCommandPaletteOpen,
      setHudToolModal,
      setSessionDrawerOpen,
      setUltronFullscreenOpen,
    ]
  );

  const executeSensitiveAction = useCallback(
    async (actionId: SensitiveActionId): Promise<{ ok: boolean; message: string }> => {
      try {
        switch (actionId) {
          case 'logout':
            await logout();
            return { ok: true, message: 'Signed out cleanly.' };
          case 'clear_chat_history':
            await apiClient.clearChatHistory();
            await selectConversation(null);
            return { ok: true, message: 'All conversation history has been cleared.' };
          case 'reset_ultron_settings':
            resetUltronSettings();
            return { ok: true, message: 'Ultron settings have been reset to defaults.' };
          case 'emergency_stop':
            await emergencyStopAll('Voice/Text Emergency Stop command');
            return { ok: true, message: 'All automation tasks stopped.' };
          case 'remove_api_key_notice':
            setActivePage('userpanel');
            return {
              ok: true,
              message: 'Opened User Panel. Please remove API keys manually for security.',
            };
          case 'delete_account_notice':
            openSettingsTarget('PRIVACY');
            return {
              ok: true,
              message: 'Opened Privacy Settings. Account deletion cannot run automatically via voice.',
            };
          default:
            return { ok: false, message: 'Unsupported action.' };
        }
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Action failed to execute.',
        };
      }
    },
    [emergencyStopAll, logout, openSettingsTarget, resetUltronSettings, selectConversation]
  );

  const executeAppControlCommand = useCallback(
    async (
      text: string,
      options?: { speakFeedback?: boolean }
    ): Promise<AppControlExecutionResult> => {
      const parsed = parseAppControlCommand(text, appControlContextRef.current);
      if (!parsed.matched) {
        return {
          handled: false,
          status: 'ignored',
          intent: 'unknown',
          message: '',
          nextContext: appControlContextRef.current,
        };
      }

      showControlFeedback({
        rawText: text,
        intent: parsed.intent,
        targetLabel: parsed.targetFeatureId || parsed.settingId || parsed.providerId || 'Processing',
        status: 'executing',
        message: 'Executing command...',
        language: parsed.language,
      });

      const isAdminUser = Boolean(
        userProfile?.isAdmin ||
          firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
      );
      const isVerifiedFounder =
        userProfile?.email?.toLowerCase() === 'faisal.sokal55@gmail.com' &&
        Boolean(userProfile?.isAdmin);

      const result = await executeParsedAppControlCommand(parsed, appControlContextRef.current, {
        preferences: prefsRef.current,
        featureFlags,
        isAdminUser,
        isVerifiedFounder,
        setActivePage,
        setAvatarMode,
        openSettingsTarget,
        updatePreferences,
        switchDefaultAiProvider: switchDefaultAiProviderViaApi,
        openModalTarget,
        executeSensitiveAction,
      });

      appControlContextRef.current = result.nextContext;
      if (result.pendingConfirmation) {
        setPendingControlConfirm(result.pendingConfirmation);
      }

      showControlFeedback({
        rawText: text,
        intent: result.intent,
        targetLabel: result.targetLabel || '',
        status:
          result.status === 'ignored' ? 'error' : result.status,
        message: result.message,
        language: parsed.language,
        clarificationOptions: result.clarificationOptions,
      });

      if (options?.speakFeedback && !prefsRef.current.quietMode && result.message) {
        void speakTextRef.current(result.message);
      }

      return result;
    },
    [
      executeSensitiveAction,
      featureFlags,
      firebaseUser?.email,
      openModalTarget,
      openSettingsTarget,
      setAvatarMode,
      showControlFeedback,
      switchDefaultAiProviderViaApi,
      updatePreferences,
      userProfile?.email,
      userProfile?.isAdmin,
    ]
  );
  executeAppControlCommandRef.current = executeAppControlCommand;

  const confirmControlAction = useCallback(async () => {
    const pending = pendingControlConfirm;
    setPendingControlConfirm(null);
    if (!pending) return;

    const isAdminUser = Boolean(
      userProfile?.isAdmin ||
        firebaseUser?.email?.toLowerCase() === 'faisal.sokal55@gmail.com'
    );
    const isVerifiedFounder =
      userProfile?.email?.toLowerCase() === 'faisal.sokal55@gmail.com' &&
      Boolean(userProfile?.isAdmin);

    const res = await executeParsedAppControlCommand(
      pending.command,
      appControlContextRef.current,
      {
        preferences: prefsRef.current,
        featureFlags,
        isAdminUser,
        isVerifiedFounder,
        setActivePage,
        setAvatarMode,
        openSettingsTarget,
        updatePreferences,
        switchDefaultAiProvider: switchDefaultAiProviderViaApi,
        openModalTarget,
        executeSensitiveAction,
      },
      { confirmedSensitiveAction: true }
    );
    appControlContextRef.current = res.nextContext;
    showControlFeedback({
      rawText: pending.title,
      intent: res.intent,
      targetLabel: res.targetLabel || pending.title,
      status: res.status === 'ignored' ? 'error' : res.status,
      message: res.message,
      language: pending.language,
    });
  }, [
    executeSensitiveAction,
    featureFlags,
    firebaseUser?.email,
    openModalTarget,
    openSettingsTarget,
    pendingControlConfirm,
    setAvatarMode,
    showControlFeedback,
    switchDefaultAiProviderViaApi,
    updatePreferences,
    userProfile?.email,
    userProfile?.isAdmin,
  ]);

  const cancelControlAction = useCallback(() => {
    setPendingControlConfirm(null);
    showControlFeedback({
      rawText: 'Action Cancelled',
      intent: 'sensitive_action',
      targetLabel: 'Cancelled',
      status: 'error',
      message: 'Sensitive action was cancelled.',
      language: 'en',
    });
  }, [showControlFeedback]);

  return (
    <FaizaContext.Provider
      value={{
        firebaseUser,
        authLoading,
        authError,
        signInWithGoogle,
        logout,
        userProfile,
        entitlement,
        publicPlans,
        notifications,
        unreadNotificationsCount,
        accountBlocked,
        refreshEntitlement,
        markNotificationRead,
        markAllNotificationsRead,
        preferences,
        updatePreferences,
        featureFlags,
        refreshFeatureFlags,
        hapticTap,
        health,
        refreshHealth,
        jarvisState,
        setJarvisState,
        currentEmotion,
        setCurrentEmotion,
        lastRoutingTier,
        activeTools,
        audioLevel,
        setAudioLevel,
        avatarGesture,
        triggerAvatarGesture,
        activePage,
        setActivePage,
        avatarMode,
        previousAvatarMode,
        setAvatarMode,
        restorePreviousAvatarMode,
        isUltronModeActive,
        ultronSettings,
        updateUltronSettings,
        resetUltronSettings,
        ultronFullscreenOpen,
        setUltronFullscreenOpen,
        ultronSuccessActive,
        requestedSettingsTab,
        setRequestedSettingsTab,
        requestedSettingsAnchor,
        setRequestedSettingsAnchor,
        openSettingsTab,
        openSettingsTarget,
        appControlFeedback,
        pendingControlConfirm,
        executeAppControlCommand,
        confirmControlAction,
        cancelControlAction,
        dismissControlFeedback,
        hudChatOpen,
        setHudChatOpen,
        hudToolModal,
        setHudToolModal,
        sessionDrawerOpen,
        setSessionDrawerOpen,
        memoryCategoryFilter,
        setMemoryCategoryFilter,
        callModeOpen,
        setCallModeOpen,
        commandPaletteOpen,
        setCommandPaletteOpen,
        continuousVoiceActive,
        liveUserTranscript,
        toggleContinuousVoice,
        stopContinuousVoice,
        mediaState,
        setMediaState,
        playYouTubeTrack,
        controlMedia,
        closeMediaPlayer,
        pendingOpenUrl,
        dismissPendingUrl,
        youtubePickerData,
        dismissYoutubePicker,
        gmailModalOpen,
        setGmailModalOpen,
        gmailTab,
        setGmailTab,
        gmailDraftSeed,
        setGmailDraftSeed,
        gmailSearchSeed,
        gmailConnected,
        gmailModifyGranted,
        connectGmail,
        disconnectGmail,
        openGmailHub,
        publicApisModalOpen,
        setPublicApisModalOpen,
        publicApisSeed,
        openPublicApisHub,
        nokiaSelectedGame,
        nokiaLaunchNonce,
        nokiaControlCommand,
        nokiaControlNonce,
        nokiaActiveTab,
        setNokiaActiveTab,
        openNokiaGames,
        openNokiaSection,
        dispatchNokiaControl,
        nokiaTelemetry,
        setNokiaTelemetry,
        nokiaCompanionSignal,
        triggerNokiaCompanion,
        nokiaCompanionMuted,
        setNokiaCompanionMuted,
        arcadeProfile,
        setArcadeProfile,
        refreshArcadeProfile,
        conversations,
        activeConversationId,
        selectConversation,
        createNewConversation,
        renameConversation,
        togglePinConversation,
        toggleArchiveConversation,
        deleteConversation,
        searchConversations,
        messages,
        feedbackMap,
        submitMessageFeedback,
        hasMoreMessages,
        loadOlderMessages,
        streamingText,
        isStreaming,
        chatError,
        setChatError,
        activeCompanionMood,
        setActiveCompanionMood,
        activeCompanionActivity,
        setActiveCompanionActivity,
        islamicModeGlobal,
        setIslamicModeGlobal,
        isIslamicModeActive,
        islamicTopic,
        setIslamicTopic,
        madhhabPreference,
        setMadhhabPreference,
        islamicIncludeTransliteration,
        setIslamicIncludeTransliteration,
        businessModeGlobal,
        setBusinessModeGlobal,
        isBusinessModeActive,
        businessTopic,
        setBusinessTopic,
        businessProfile,
        updateBusinessProfile,
        activateBusinessMode,
        deactivateBusinessMode,
        savageModeGlobal,
        setSavageModeGlobal,
        isSavageModeActive,
        savageAdminConfig,
        savageExpressionOverride,
        setSavageExpressionOverride,
        activateSavageMode,
        deactivateSavageMode,
        clearSavageComedyMemory,
        sendMessage,
        stopGeneration,
        deleteMessage,
        speakText,
        stopSpeaking,
        isSpeaking,
        memories,
        refreshMemories,
        assistantItems,
        refreshAssistantItems,
        snoozeAssistantItem,
        proactiveSuggestions,
        proactiveSuppressedReason,
        refreshProactive,
        dailyBriefing,
        refreshDailyBriefing,
        executeClientAction,
        applyLiveConversation,
        applyLiveVoiceTurn,
        browserTabs,
        activeBrowserTabId,
        browserBookmarks,
        browserHistory,
        browserSettings,
        browserAiFeed,
        browserDomSignal,
        openBrowserUrl,
        searchInBrowser,
        createBrowserTab,
        closeBrowserTab,
        switchBrowserTab,
        goBackBrowserTab,
        goForwardBrowserTab,
        reloadBrowserTab,
        setBrowserTabViewMode,
        refreshBrowserLibrary,
        updateBrowserSettings,
        screenStream,
        nativeScreenFrameUrl,
        screenSourceType,
        screenShareStatus,
        screenSession,
        screenCaptureMode,
        setScreenCaptureMode,
        screenIntervalSec,
        setScreenIntervalSec,
        isAnalyzingScreen,
        lastScreenAnalysis,
        lastChartAnalysis,
        screenVisionMode,
        setScreenVisionMode,
        screenError,
        setScreenError,
        startScreenShare,
        startCameraVision,
        analyzeImageSnapshot,
        analyzeTradingChartSnapshot,
        pauseScreenShare,
        resumeScreenShare,
        stopScreenShare,
        captureAndAnalyzeScreen,
        captureAndAnalyzeTradingChart,
        tradingHistory,
        tradingHistoryLoading,
        refreshTradingHistory,
        verifyTradingHistoryOutcome,
        deleteTradingHistoryEntry,
        analyzeTradingOhlcv,
        saveChartSnapshotsOptIn,
        setSaveChartSnapshotsOptIn,
        pendingOhlcvInput,
        setPendingOhlcvInput,
        nextCandleCountdownSec,
        nextCandleTargetLabel,
        scheduleNextCandleReanalysis,
        cancelNextCandleReanalysis,
        handleTradingVisionCommand,
        marketSymbol,
        setMarketSymbol,
        marketInterval,
        setMarketInterval,
        marketExchange,
        setMarketExchange,
        marketQuote,
        marketSeries,
        marketStatus,
        marketFeedState,
        marketError,
        marketAutoRefresh,
        setMarketAutoRefresh,
        marketHybridPairEnabled,
        setMarketHybridPairEnabled,
        recentMarketSymbols,
        refreshMarketStatus,
        refreshMarketFeed,
        analyzeLiveMarketSymbol,
        devicePermissions,
        deviceConnections,
        automationTasks,
        actionLogs,
        refreshDeviceControlState,
        emergencyStopAll,
        agentSession,
        runDeviceCommand,
        stopDeviceAgent,
        confirmAgentAction,
        cancelAgentAction,
        selectAgentContact,
        retryAgentPermission,
        dismissAgentPanel,
      }}
    >
      {children}
    </FaizaContext.Provider>
  );
};

export function useFaiza() {
  const ctx = useContext(FaizaContext);
  if (!ctx) throw new Error('useFaiza must be used within FaizaProvider');
  return ctx;
}
