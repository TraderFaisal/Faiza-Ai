import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  auth,
  clearGmailAccessToken,
  connectGmailAccount,
  signInWithGooglePopup,
  subscribeGmailTokenState,
} from '../lib/firebase.ts';
import { apiClient, ApiError } from '../services/apiClient.ts';
import { faizaVoicePlayer } from '../services/voice/speechSynthesis.ts';
import {
  startContinuousVadCall,
  type ContinuousCallController,
} from '../services/voice/speechRecognition.ts';
import {
  connectLiveVoiceSession,
  type LiveVoiceController,
} from '../services/voice/liveVoiceSession.ts';
import type {
  AppPage,
  AssistantItem,
  AvatarGesture,
  ChatAttachment,
  ChatMessage,
  ClientActionCommand,
  Conversation,
  EmotionSignal,
  GmailComposeDraft,
  GmailFolderTab,
  HudToolModal,
  JarvisState,
  MediaControlCommand,
  MemoryItem,
  NotificationItem,
  RoutingTier,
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
  uiDesign: 'cinematic',
  hudIntensity: 'Balanced',
  accentColor: 'violet',
  animationIntensity: 'Balanced',
  defaultPage: 'hud',
  model: 'gemini-3.5-flash',
  routingMode: 'auto',
  thinkingLevel: 'LOW',
  customInstructions: '',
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
  sendMessage: (params: {
    text: string;
    attachments?: ChatAttachment[];
    useWebSearch?: boolean;
    isVoiceOrCallMode?: boolean;
    editMessageId?: string;
    regenerateFromMessageId?: string;
    speakResponse?: boolean;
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
  const [hudChatOpen, setHudChatOpen] = useState(false);
  const [hudToolModal, setHudToolModal] = useState<HudToolModal>(null);
  const [sessionDrawerOpen, setSessionDrawerOpen] = useState(false);
  const [memoryCategoryFilter, setMemoryCategoryFilter] = useState('ALL');
  const [callModeOpen, setCallModeOpenState] = useState(false);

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

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'light') root.classList.remove('dark');
    else root.classList.add('dark');
  }, [preferences.theme]);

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

      const mergedPrefs = { ...DEFAULT_PREFERENCES, ...prefs };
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

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  }, []);

  const connectGmail = useCallback(async () => {
    setAuthError(null);
    try {
      await connectGmailAccount();
      return true;
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to connect Gmail permissions.');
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
      }
    },
    [controlMedia, hudChatOpen, openPublicApisHub, playYouTubeTrack]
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

  const sendMessage = useCallback(
    async (params: {
      text: string;
      attachments?: ChatAttachment[];
      useWebSearch?: boolean;
      isVoiceOrCallMode?: boolean;
      editMessageId?: string;
      regenerateFromMessageId?: string;
      speakResponse?: boolean;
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

      try {
        await apiClient.streamChat({
          conversationId: activeConversationId || undefined,
          message: params.text,
          attachments: params.attachments,
          useWebSearch: params.useWebSearch,
          isVoiceOrCallMode: params.isVoiceOrCallMode,
          editMessageId: params.editMessageId,
          regenerateFromMessageId: params.regenerateFromMessageId,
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
