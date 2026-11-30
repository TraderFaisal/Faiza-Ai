import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  auth,
  clearGmailAccessToken,
  connectGmailAccount,
  formatFirebaseAuthError,
  signInWithGooglePopup,
  subscribeAuthRedirectError,
  subscribeGmailTokenState,
  syncUserAccountToFirestore,
} from '../lib/firebase.ts';
import { apiClient, ApiError } from '../services/apiClient.ts';
import { faizaVoicePlayer } from '../services/voice/speechSynthesis.ts';
import {
  startContinuousVadCall,
  type ContinuousCallController,
} from '../services/voice/speechRecognition.ts';
import { getThemeColorMeta } from '../constants/themes.ts';
import {
  connectLiveVoiceSession,
  type LiveVoiceController,
} from '../services/voice/liveVoiceSession.ts';
import {
  executeNativeMobileCommand,
  getNativeScreenBridge,
  isNativeAndroidScreenSupported,
} from '../utils/mobileControl.ts';
import type {
  ActionLogEntry,
  AppPage,
  AssistantItem,
  AutomationTaskRecord,
  AvatarGesture,
  AvatarVisualMode,
  BrowserBookmark,
  BrowserHistoryEntry,
  BrowserSearchResult,
  BrowserSettingsData,
  BrowserTabState,
  ChatAttachment,
  ChatMessage,
  ClientActionCommand,
  CompanionContextPayload,
  CompanionMoodId,
  Conversation,
  DeviceConnectionRecord,
  EmotionSignal,
  GmailComposeDraft,
  GmailFolderTab,
  HudToolModal,
  JarvisState,
  MediaControlCommand,
  MemoryItem,
  NotificationItem,
  PermissionRecordItem,
  RoutingTier,
  ScreenCaptureMode,
  ScreenShareSessionRecord,
  ScreenShareStatus,
  ScreenVisionAnalysis,
  SubscriptionPlan,
  SystemHealthStatus,
  ToolExecutionRecord,
  UserEntitlement,
  UserPreferences,
  UserProfile,
  YouTubeVideoResult,
} from '../types/faiza.ts';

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
  model: 'gemini-3.5-flash',
  routingMode: 'auto',
  thinkingLevel: 'LOW',
  customInstructions: '',
  companionPersonality: 'friendly',
  companionCustomPrompt: '',
  companionMemoryEnabled: true,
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
  avatarMode: AvatarVisualMode;
  setAvatarMode: (mode: AvatarVisualMode) => void;
  requestedSettingsTab: string | null;
  setRequestedSettingsTab: (tab: string | null) => void;
  openSettingsTab: (tab: string) => void;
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
  connectGmail: () => Promise<boolean>;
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
  deleteConversation: (id: string) => Promise<void>;
  searchConversations: (query: string) => Promise<void>;

  messages: ChatMessage[];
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

  speakText: (text: string, emotion?: EmotionSignal | null) => Promise<void>;
  stopSpeaking: () => void;
  isSpeaking: boolean;

  memories: MemoryItem[];
  refreshMemories: (category?: string, query?: string) => Promise<void>;
  assistantItems: AssistantItem[];
  refreshAssistantItems: () => Promise<void>;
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
  screenError: string | null;
  setScreenError: (err: string | null) => void;
  startScreenShare: () => Promise<boolean>;
  startCameraVision: () => Promise<boolean>;
  analyzeImageSnapshot: (dataUrl: string, label?: string, prompt?: string) => Promise<ScreenVisionAnalysis | null>;
  pauseScreenShare: () => Promise<void>;
  resumeScreenShare: () => Promise<void>;
  stopScreenShare: () => Promise<void>;
  captureAndAnalyzeScreen: (prompt?: string) => Promise<ScreenVisionAnalysis | null>;

  // Module 3-5: Device Control & Safety State
  devicePermissions: PermissionRecordItem[];
  deviceConnections: DeviceConnectionRecord[];
  automationTasks: AutomationTaskRecord[];
  actionLogs: ActionLogEntry[];
  refreshDeviceControlState: () => Promise<void>;
  emergencyStopAll: (reason?: string) => Promise<void>;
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
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [health, setHealth] = useState<SystemHealthStatus | null>(null);

  const [jarvisState, setJarvisState] = useState<JarvisState>('IDLE');
  const [currentEmotion, setCurrentEmotion] = useState<EmotionSignal | null>(null);
  const [lastRoutingTier, setLastRoutingTier] = useState<RoutingTier | null>(null);
  const [activeTools, setActiveTools] = useState<ToolExecutionRecord[]>([]);
  const [audioLevel, setAudioLevel] = useState(0);
  const [avatarGesture, setAvatarGesture] = useState<AvatarGesture>(null);

  const [activePage, setActivePage] = useState<AppPage>('hud');
  const [activeCompanionMood, setActiveCompanionMood] = useState<CompanionMoodId | null>(null);
  const [activeCompanionActivity, setActiveCompanionActivity] = useState<string | null>(null);
  const [avatarMode, setAvatarModeState] = useState<AvatarVisualMode>(() => {
    try {
      const saved = localStorage.getItem('faiza_avatar_mode');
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
  const setAvatarMode = useCallback((mode: AvatarVisualMode) => {
    setAvatarModeState(mode);
    try {
      localStorage.setItem('faiza_avatar_mode', mode);
    } catch {
      // ignore
    }
  }, []);
  const [requestedSettingsTab, setRequestedSettingsTab] = useState<string | null>(null);
  const openSettingsTab = useCallback((tab: string) => {
    setRequestedSettingsTab(tab);
    setActivePage('settings');
  }, []);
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

  // ---------------- Module 3-5: Device Control State ----------------
  const [devicePermissions, setDevicePermissions] = useState<PermissionRecordItem[]>([]);
  const [deviceConnections, setDeviceConnections] = useState<DeviceConnectionRecord[]>([]);
  const [automationTasks, setAutomationTasks] = useState<AutomationTaskRecord[]>([]);
  const [actionLogs, setActionLogs] = useState<ActionLogEntry[]>([]);

  // Sync theme class & 10 UI Theme Color CSS variables on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'light') root.classList.remove('dark');
    else root.classList.add('dark');
  }, [preferences.theme]);

  useEffect(() => {
    const root = document.documentElement;
    const meta = getThemeColorMeta(preferences.accentColor);
    root.setAttribute('data-faiza-theme', meta.id);
    root.style.setProperty('--faiza-accent', meta.primaryHex);
    root.style.setProperty('--faiza-accent-2', meta.secondaryHex);
    root.style.setProperty('--faiza-accent-glow', meta.glowRgba);
    root.style.setProperty('--faiza-accent-soft', meta.softRgba);
    root.style.setProperty('--faiza-accent-contrast', meta.contrastText);
  }, [preferences.accentColor]);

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

  const selectConversation = useCallback(async (id: string | null) => {
    setActiveConversationId(id);
    setChatError(null);
    if (!id) {
      setMessages([]);
      setHasMoreMessages(false);
      return;
    }
    try {
      const data = await apiClient.listMessages(id);
      setMessages(data.messages);
      setHasMoreMessages(data.hasMore);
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

      const [meRes, plansRes, notifsRes] = await Promise.all([
        apiClient.getMe(),
        apiClient.listPublicPlans().catch(() => [] as SubscriptionPlan[]),
        apiClient.listNotifications().catch(() => [] as NotificationItem[]),
      ]);

      const { user, preferences: prefs, entitlement: ent } = meRes;
      setUserProfile(user);
      setEntitlement(ent);
      setPublicPlans(plansRes);
      setNotifications(notifsRes);
      setUnreadNotificationsCount(notifsRes.filter((n) => !n.isRead).length);

      let mergedPrefs = { ...DEFAULT_PREFERENCES, ...prefs };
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
            'tools',
            'browser',
            'vision',
            'device',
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
      triggerAvatarGesture('greeting', 3800);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ACCOUNT_BANNED') {
        setAccountBlocked({ status: 'BANNED', message: err.message });
      } else {
        setAuthError(err instanceof Error ? err.message : 'Failed to initialize session.');
      }
    }
  }, [refreshAssistantItems, refreshMemories, selectConversation, triggerAvatarGesture]);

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
        setAccountBlocked(null);
        setConversations([]);
        setMessages([]);
        setMemories([]);
        setAssistantItems([]);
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

  const connectGmail = useCallback(async () => {
    setAuthError(null);
    try {
      await connectGmailAccount();
      return true;
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
      return false;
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
    setPreferences((prev) => ({ ...prev, ...patch }));
    if (patch.quietMode !== undefined) {
      setJarvisState(patch.quietMode ? 'QUIET_MODE' : 'READY');
    }
    const updated = await apiClient.updatePreferences(patch);
    setPreferences((prev) => ({ ...prev, ...updated }));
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

  const stopSpeaking = useCallback(() => {
    faizaVoicePlayer.stop(setAudioLevel);
    setIsSpeaking(false);
    setJarvisState((prev) =>
      prev === 'SPEAKING' ? (preferences.quietMode ? 'QUIET_MODE' : 'READY') : prev
    );
  }, [preferences.quietMode]);

  const speakText = useCallback(
    async (text: string, emotion?: EmotionSignal | null) => {
      if (!text.trim() || preferences.quietMode) return;
      faizaVoicePlayer.unlockAudio();
      await faizaVoicePlayer.speak({
        text,
        voiceId: preferences.voiceId,
        speed: Number(preferences.voiceSpeed) || 0.92,
        volume: Number(preferences.voiceVolume) ?? 1.0,
        emotion: emotion ?? currentEmotion,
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
      void captureAndAnalyzeScreen(
        screenCaptureMode === 'CHANGE_TRIGGERED'
          ? 'Screen changed significantly. Summarize what changed, any new errors, and the next helpful step.'
          : undefined
      );
    }, periodMs);

    return () => clearInterval(timer);
  }, [
    captureAndAnalyzeScreen,
    captureFrameBase64,
    isAnalyzingScreen,
    screenCaptureMode,
    screenIntervalSec,
    screenShareStatus,
  ]);

  const emergencyStopAll = useCallback(
    async (reason = 'User triggered Emergency Stop') => {
      stopSpeaking();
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
    [refreshDeviceControlState, stopScreenShare, stopSpeaking]
  );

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
      hudChatOpen,
      openBrowserUrl,
      openPublicApisHub,
      playYouTubeTrack,
      refreshDeviceControlState,
      reloadBrowserTab,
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
      // Unlock Web Audio synchronously before any async awaiting so voice replies work for both text and speech
      if (!prefsRef.current.quietMode) {
        faizaVoicePlayer.unlockAudio();
      }
      setChatError(null);
      setStreamingText('');
      setActiveTools([]);
      setIsStreaming(true);
      setJarvisState('ANALYZING');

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

      const resolvedCompanionContext: CompanionContextPayload | undefined =
        params.companionContext ||
        (activePageRef.current === 'companion'
          ? {
              mode: 'companion',
              personality: prefsRef.current.companionPersonality || 'friendly',
              customNote: prefsRef.current.companionCustomPrompt || '',
              mood: activeMoodRef.current || undefined,
              activity: activeActivityRef.current || undefined,
            }
          : undefined);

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
          companionContext: resolvedCompanionContext,
          signal: controller.signal,
          onConversation: (conv) => {
            resolvedConvId = conv.id;
            setActiveConversationId(conv.id);
            setConversations((prev) => [conv, ...prev.filter((c) => c.id !== conv.id)]);
          },
          onUserMessage: (userMsg) => {
            setMessages((prev) => [...prev, userMsg]);
          },
          onStatus: (state) => {
            setJarvisState(state);
          },
          onEmotion: (emotion) => {
            detectedEmotion = emotion;
            setCurrentEmotion(emotion);
          },
          onChunk: (chunkText) => {
            accumulated += chunkText;
            setStreamingText(accumulated);
          },
          onTool: (tool) => {
            setActiveTools((prev) => [...prev, tool]);
            void refreshAssistantItems();
          },
          onAction: (action) => {
            executeClientAction(action);
          },
          onDone: (payload) => {
            setIsStreaming(false);
            setStreamingText('');
            if (payload.routingTier) setLastRoutingTier(payload.routingTier);
            if (payload.message) {
              finalResponseText = payload.message.content;
              setMessages((prev) => [...prev, payload.message!]);
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === payload.conversationId
                    ? { ...c, updatedAt: new Date().toISOString() }
                    : c
                )
              );
              setTimeout(() => void refreshMemories(), 2200);
            }
            setJarvisState(preferences.quietMode ? 'QUIET_MODE' : 'READY');
          },
          onError: (errMsg) => {
            setIsStreaming(false);
            setStreamingText('');
            setChatError(errMsg);
            setJarvisState('ERROR');
          },
        });

        const shouldSpeak =
          !preferences.quietMode &&
          (params.speakResponse ?? (params.isVoiceOrCallMode ? true : preferences.autoSpeak));
        if (shouldSpeak && finalResponseText) {
          await speakText(finalResponseText, detectedEmotion);
        }

        return finalResponseText
          ? { text: finalResponseText, emotion: detectedEmotion }
          : null;
      } catch (err) {
        if ((err as Error)?.name !== 'AbortError') {
          setChatError(err instanceof Error ? err.message : 'Message failed.');
          setJarvisState('ERROR');
        }
        setIsStreaming(false);
        setStreamingText('');
        return null;
      } finally {
        if (resolvedConvId && !activeConversationId) {
          setActiveConversationId(resolvedConvId);
        }
      }
    },
    [
      activeConversationId,
      executeClientAction,
      isStreaming,
      messages,
      preferences.autoSpeak,
      preferences.quietMode,
      refreshAssistantItems,
      refreshMemories,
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
            const res = await sendMessageRef.current({
              text: transcript,
              isVoiceOrCallMode: true,
              speakResponse: false,
            });
            if (res?.text && continuousActiveRef.current && !prefsRef.current.quietMode) {
              continuousCtrlRef.current?.setAssistantSpeaking(true);
              await speakTextRef.current(res.text, res.emotion);
              continuousCtrlRef.current?.setAssistantSpeaking(false);
            }
          } finally {
            continuousBusyRef.current = false;
            continuousCtrlRef.current?.setAssistantBusy(false);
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

    const liveRes = await connectLiveVoiceSession({
      conversationId: activeConvIdRef.current,
      quietMode: prefsRef.current.quietMode,
      onLevel: setAudioLevel,
      onInputTranscript: (text) => {
        setLiveUserTranscript(text);
        setJarvisState('USER_SPEAKING');
        if (/\b(faiza\s*,?\s*stop|stop\s+automation|emergency\s+stop|stop\s+sharing)\b/i.test(text)) {
          void emergencyStopAll('Voice command: Faiza stop');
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
    applyLiveConversation,
    applyLiveVoiceTurn,
    executeClientAction,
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

  // Clean up continuous HUD voice on unmount
  useEffect(() => {
    return () => {
      continuousLiveCtrlRef.current?.destroy();
      continuousCtrlRef.current?.destroy();
    };
  }, []);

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
        setAvatarMode,
        requestedSettingsTab,
        setRequestedSettingsTab,
        openSettingsTab,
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
        connectGmail,
        openGmailHub,
        publicApisModalOpen,
        setPublicApisModalOpen,
        publicApisSeed,
        openPublicApisHub,
        conversations,
        activeConversationId,
        selectConversation,
        createNewConversation,
        renameConversation,
        togglePinConversation,
        deleteConversation,
        searchConversations,
        messages,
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
        screenError,
        setScreenError,
        startScreenShare,
        startCameraVision,
        analyzeImageSnapshot,
        pauseScreenShare,
        resumeScreenShare,
        stopScreenShare,
        captureAndAnalyzeScreen,
        devicePermissions,
        deviceConnections,
        automationTasks,
        actionLogs,
        refreshDeviceControlState,
        emergencyStopAll,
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
