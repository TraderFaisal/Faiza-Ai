export type JarvisState =
  | 'IDLE'
  | 'READY'
  | 'LISTENING'
  | 'USER_SPEAKING'
  | 'TRANSCRIBING'
  | 'ANALYZING'
  | 'THINKING'
  | 'SEARCHING'
  | 'EXECUTING'
  | 'TOOL_EXECUTING'
  | 'SPEAKING'
  | 'INTERRUPTED'
  | 'WAITING_FOR_USER'
  | 'QUIET_MODE'
  | 'ERROR'
  | 'OFFLINE';

export type EmotionalContext =
  | 'NEUTRAL'
  | 'HAPPY'
  | 'EXCITED'
  | 'SAD'
  | 'EMPATHETIC'
  | 'ANGRY'
  | 'FRUSTRATED'
  | 'CURIOUS'
  | 'PLAYFUL'
  | 'SURPRISED'
  | 'CALM'
  | 'AFFECTIONATE'
  | 'CONFIDENT'
  | 'WHISPERING';

export type EmotionIntensityLabel = 'Subtle' | 'Moderate' | 'Strong' | 'Expressive';

export interface EmotionSignal {
  emotion: EmotionalContext;
  intensity: number; // 0.0 to 1.0
  intensityLabel: EmotionIntensityLabel;
  expression: string;
  speedFactor: number;
  pitchFactor: number;
  voiceStyleHint: string;
  orbTone: 'cyan' | 'violet' | 'rose' | 'amber' | 'emerald';
  reason?: string;
}

export interface PublicApiRecord {
  id: string;
  name: string;
  category: string;
  description: string;
  docsUrl: string;
  endpointUrl: string | null;
  auth: string;
  https: boolean;
  cors: string;
  provider: string;
  keywords: string;
  verificationStatus: 'UNVERIFIED' | 'REACHABLE' | 'AUTH_REQUIRED' | 'UNREACHABLE';
  lastCheckedAt: string | null;
  lastHttpStatus: number | null;
  cachedDocSummary: string | null;
  lastSyncedAt: string;
}

export interface PublicApiSyncState {
  id: string;
  sourceUrl: string;
  lastAttemptAt: string | null;
  lastSuccessAt: string | null;
  status: 'IDLE' | 'SYNCING' | 'READY' | 'FALLBACK' | 'ERROR';
  totalApis: number;
  totalCategories: number;
  lastError: string | null;
}

export interface PublicApiTestResult {
  success: boolean;
  requiresConfirmation?: boolean;
  warning?: string;
  method: string;
  testedUrl: string;
  statusCode?: number;
  statusText?: string;
  latencyMs?: number;
  contentType?: string;
  headers?: Record<string, string>;
  bodyPreview?: string;
  verificationStatus?: PublicApiRecord['verificationStatus'];
  error?: string;
}

export interface PublicApiIntegrationGuide {
  api: PublicApiRecord;
  authRequired: boolean;
  envVarName: string;
  setupSteps: string[];
  fetchExample: string;
  expressProxyExample: string;
  securityNotes: string[];
}

export interface YouTubeVideoResult {
  videoId: string;
  title: string;
  channel: string;
  duration?: string;
  thumbnailUrl: string;
  url: string;
}

export type MediaControlCommand =
  | 'pause'
  | 'resume'
  | 'stop'
  | 'next'
  | 'previous'
  | 'volume_up'
  | 'volume_down'
  | 'set_volume'
  | 'repeat_on'
  | 'repeat_off';

export type ClientActionCommand =
  | {
      type: 'open_youtube';
      query?: string;
      searchUrl: string;
      videos?: YouTubeVideoResult[];
    }
  | {
      type: 'search_youtube';
      query: string;
      searchUrl: string;
      videos: YouTubeVideoResult[];
    }
  | {
      type: 'play_media';
      query: string;
      video: YouTubeVideoResult;
      queue: YouTubeVideoResult[];
    }
  | {
      type: 'control_media';
      command: MediaControlCommand;
      volume?: number;
    }
  | {
      type: 'open_url';
      url: string;
      title?: string;
    }
  | {
      type: 'open_tool';
      tool: Exclude<HudToolModal, null>;
      expression?: string;
    }
  | {
      type: 'compose_email';
      to: string;
      cc?: string;
      bcc?: string;
      subject: string;
      body: string;
      threadId?: string;
      replyToMessageId?: string;
    }
  | {
      type: 'open_gmail';
      tab?: 'compose' | 'inbox' | 'drafts' | 'sent';
      query?: string;
    }
  | {
      type: 'open_public_apis';
      query?: string;
      category?: string;
      apiId?: string;
    }
  | {
      type: 'public_api_results';
      query?: string;
      category?: string;
      apis: PublicApiRecord[];
    }
  | {
      type: 'browser_navigate';
      url: string;
      title?: string;
      openInNewTab?: boolean;
    }
  | {
      type: 'browser_search';
      query: string;
      summary?: string;
      results?: BrowserSearchResult[];
    }
  | {
      type: 'browser_ai_action';
      action: 'summarize' | 'compare' | 'extract';
      summary: string;
      url?: string;
    }
  | {
      type: 'open_screen_vision';
      analyzeNow?: boolean;
      prompt?: string;
    }
  | {
      type: 'open_device_control';
      taskId?: string;
    }
  | {
      type: 'execute_browser_dom_action';
      action: 'scroll_down' | 'scroll_up' | 'scroll_top' | 'focus_search' | 'open_new_tab' | 'close_tab' | 'reload_tab' | 'go_back' | 'go_forward';
      value?: string;
    }
  | {
      type: 'emergency_stop_automation';
      reason?: string;
    }
  | {
      type: 'mobile_device_action';
      action:
        | 'open_app'
        | 'open_settings'
        | 'volume'
        | 'flashlight'
        | 'clipboard'
        | 'global_action'
        | 'swipe'
        | 'tap'
        | 'type_text'
        | 'device_status';
      target?: string;
      value?: string;
    };

export type MemoryCategory =
  | 'PROFILE'
  | 'PREFERENCES'
  | 'GOALS'
  | 'INTERESTS'
  | 'PROJECTS'
  | 'LEARNING_PROGRESS'
  | 'IMPORTANT_CONTEXT'
  | 'COMMUNICATION_STYLE';

export type ScaleLevel = 'Low' | 'Balanced' | 'High';
export type LengthLevel = 'Short' | 'Balanced' | 'Detailed';
export type FormalityLevel = 'Casual' | 'Balanced' | 'Formal';
export type LanguagePreference = 'Auto' | 'Bangla' | 'Banglish' | 'English';
export type SilenceBehavior = 'Silent' | 'GentlePrompt' | 'Adaptive';
export type UiDesignId = 'cinematic' | 'minimal' | 'neural' | 'command' | 'sentinel';

export type AvatarVisualMode = 'ai_mask' | 'human_hologram' | 'anime_hologram' | 'ai_orb';
export type AccentColorId =
  | 'violet'
  | 'cyan'
  | 'rose'
  | 'emerald'
  | 'amber'
  | 'crimson'
  | 'indigo'
  | 'teal'
  | 'sunset'
  | 'platinum';
export type RoutingMode = 'auto' | 'fast' | 'smart' | 'deep';
export type RoutingTier = 'FAST' | 'SMART' | 'DEEP';
export type CompanionPersonalityId =
  | 'friendly'
  | 'calm'
  | 'cheerful'
  | 'caring'
  | 'funny'
  | 'intelligent'
  | 'motivational'
  | 'custom';

export type CompanionMoodId =
  | 'happy'
  | 'calm'
  | 'tired'
  | 'stressed'
  | 'sad'
  | 'motivated'
  | 'unsure';

export interface CompanionContextPayload {
  mode: 'companion' | 'assistant';
  personality?: CompanionPersonalityId;
  customNote?: string;
  mood?: CompanionMoodId;
  activity?: string;
}

export type AppPage =
  | 'hud'
  | 'companion'
  | 'tools'
  | 'browser'
  | 'vision'
  | 'device'
  | 'designlab'
  | 'tasks'
  | 'memory'
  | 'personality'
  | 'billing'
  | 'userpanel'
  | 'settings'
  | 'admin';
export type TaskPriority = 'low' | 'medium' | 'high';
export type AvatarGesture = 'greeting' | 'farewell' | null;
export type HudToolModal = 'tools' | 'youtube' | 'calculator' | 'reminder' | null;

export type AdminRoleType = 'SUPER_ADMIN' | 'ADMIN' | 'SUPPORT';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'BANNED';
export type RedeemCodeStatus = 'AVAILABLE' | 'REDEEMED' | 'DISABLED' | 'EXPIRED' | 'REVOKED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';

export interface PlanLimits {
  dailyMessages: number;
  dailyVoiceMinutes: number;
  maxMemories: number;
  allowedModelTier: 'FAST' | 'SMART' | 'DEEP';
  voiceLiveAccess: boolean;
  youtubeCommands: boolean;
  advancedTools: boolean;
  experimentalFeatures: boolean;
  priorityProcessing: boolean;
  customPersonality: boolean;
}

export interface PlanFeatureItem {
  id: string;
  planId: string;
  featureKey: string;
  label: string;
  enabled: boolean;
  sortOrder: number;
}

export interface SubscriptionPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  badge: string;
  color: string;
  displayOrder: number;
  isActive: boolean;
  isPublic: boolean;
  lifetimeAvailable: boolean;
  limits: PlanLimits;
  features: PlanFeatureItem[];
}

export interface LicenseRecord {
  id: string;
  licenseNumber: string;
  userId: number;
  planId: string;
  planCode?: string;
  planName?: string;
  licenseType: 'REDEEM' | 'PAYMENT' | 'ADMIN_GRANT';
  isLifetime: boolean;
  status: 'ACTIVE' | 'REVOKED' | 'SUPERSEDED';
  activationDate: string;
  redeemCodeId: string | null;
  paymentId: string | null;
  boundDeviceId: string | null;
  deviceName: string | null;
  devicePlatform: string | null;
  lastDeviceActivity: string | null;
  activatedIp: string | null;
  createdBy: string;
  revokedDate: string | null;
  revocationReason: string | null;
}

export interface RegisteredDeviceRecord {
  id: string;
  userId: number;
  deviceId: string;
  deviceName: string;
  devicePlatform: string;
  status: 'ACTIVE' | 'RESET' | 'BLOCKED';
  lastActivityAt: string;
  lastIp: string | null;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  userId: number;
  userEmail?: string;
  userName?: string | null;
  planId: string;
  planCode?: string;
  planName?: string;
  amountCents: number;
  currency: string;
  paymentMethod: string;
  paymentProvider: string;
  paymentStatus: PaymentStatus;
  paymentReference: string;
  gatewayTransactionId: string | null;
  refundStatus: 'NONE' | 'REQUESTED' | 'REFUNDED';
  paymentDate: string;
  verifiedAt: string | null;
}

export interface PaymentMethodInfo {
  id: string;
  code: string;
  label: string;
  accountValue: string;
  accountType: string;
  instructions: string;
  accentColor: string;
  isActive: boolean;
  displayOrder: number;
  updatedAt?: string;
}

export interface NotificationItem {
  id: string;
  userId: number | null;
  targetPlanCode: string | null;
  title: string;
  message: string;
  category: 'LICENSE' | 'PLAN' | 'SECURITY' | 'ANNOUNCEMENT' | 'SYSTEM';
  isRead: boolean;
  createdAt: string;
}

export interface UserEntitlement {
  effectivePlanCode: string;
  effectivePlanName: string;
  accountPlanCode: string;
  accountPlanName: string;
  badge: string;
  color: string;
  isLifetime: boolean;
  limits: PlanLimits;
  dailyMessagesUsed: number;
  memoryCount: number;
  activeLicense: LicenseRecord | null;
  deviceAuthorized: boolean;
  deviceMismatchMessage: string | null;
  currentDeviceId: string | null;
  registeredDevices: RegisteredDeviceRecord[];
}

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  isAdmin: boolean;
  adminRole?: AdminRoleType | null;
  accountStatus?: AccountStatus;
  suspensionReason?: string | null;
}

export interface UserPreferences {
  language: LanguagePreference;
  warmth: ScaleLevel;
  friendliness: ScaleLevel;
  affectionLevel: ScaleLevel;
  humor: ScaleLevel;
  playfulness: ScaleLevel;
  formality: FormalityLevel;
  responseLength: LengthLevel;
  emotionalSupport: ScaleLevel;
  empathy: ScaleLevel;
  proactivity: ScaleLevel;
  proactiveConversation: boolean;
  followUpFrequency: ScaleLevel;
  silenceBehavior: SilenceBehavior;
  silenceTimeoutSec: number;
  quietMode: boolean;
  voiceId: string;
  voiceSpeed: string;
  voiceVolume: string;
  autoSpeak: boolean;
  autoListening: boolean;
  memoryEnabled: boolean;
  theme: 'dark' | 'light';
  uiDesign: UiDesignId;
  hudIntensity: ScaleLevel;
  accentColor: AccentColorId;
  animationIntensity: ScaleLevel;
  defaultPage: AppPage;
  model: string;
  routingMode: RoutingMode;
  thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  customInstructions: string;
  companionPersonality?: CompanionPersonalityId;
  companionCustomPrompt?: string;
  companionMemoryEnabled?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  summary?: string | null;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface ToolExecutionRecord {
  name: string;
  args: Record<string, unknown>;
  result: Record<string, unknown>;
  phase?: 'SEARCHING' | 'ANALYZING' | 'EXECUTING' | 'COMPLETED';
}

export interface ChatAttachment {
  name: string;
  mimeType: string;
  data: string;
  size: number;
}

export interface MessageMetadata {
  toolCalls?: ToolExecutionRecord[];
  groundingSources?: GroundingSource[];
  attachments?: Array<{ name: string; mimeType: string; size: number }>;
  emotion?: EmotionSignal;
  model?: string;
  routingTier?: RoutingTier;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  metadata?: MessageMetadata | null;
  createdAt: string;
}

export interface MemoryItem {
  id: string;
  title: string;
  memoryType: MemoryCategory;
  memoryContent: string;
  importance: number;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AssistantItem {
  id: string;
  itemType: 'task' | 'note' | 'reminder';
  title: string;
  content: string;
  priority: TaskPriority;
  category: string;
  dueAt: string | null;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SystemHealthStatus {
  aiCore: 'ACTIVE' | 'ERROR';
  geminiApi: 'CONNECTED' | 'DISCONNECTED' | 'ERROR';
  database: 'CONNECTED' | 'DISCONNECTED' | 'ERROR';
  voiceEngine: 'READY' | 'ERROR';
  defaultModel: string;
  timestamp: string;
}

export type ApiKeyProvider = 'GEMINI' | 'YOUTUBE' | 'CUSTOM';

export interface ManagedApiKeyInfo {
  id: string;
  label: string;
  provider: ApiKeyProvider;
  keyMasked: string;
  isActive: boolean;
  priority: number;
  modelOverride: string | null;
  dailyQuotaLimit: number | null;
  requestsToday: number;
  quotaDate: string;
  totalRequests: number;
  errorCount: number;
  lastUsedAt: string | null;
  lastTestStatus: 'UNTESTED' | 'VALID' | 'INVALID' | 'RATE_LIMITED';
  lastTestedAt: string | null;
  lastError: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiKeyControlsSettings {
  useEnvFallback: boolean;
  preferManagedKeysFirst: boolean;
  autoRotateOnQuota: boolean;
  allowUserBringOwnKey: boolean;
  maintenanceMode: boolean;
}

export interface UserApiKeyStatus {
  allowedByAdmin: boolean;
  hasKey: boolean;
  key: {
    id: string;
    label: string;
    provider: string;
    keyMasked: string;
    isActive: boolean;
    lastTestStatus: string;
    lastTestedAt: string | null;
    updatedAt: string;
  } | null;
}

export interface UserShortcutItem {
  id: string;
  title: string;
  prompt: string;
  category: string;
  useVoice: boolean;
  isPinned: boolean;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface UserPanelDashboardData {
  stats: {
    totalConversations: number;
    totalMessages: number;
    userMessagesCount: number;
    memoriesCount: number;
    tasksTotal: number;
    tasksCompleted: number;
    notesCount: number;
    remindersCount: number;
  };
  weeklyActivity: Array<{
    date: string;
    label: string;
    messages: number;
  }>;
  recentActivity: Array<{
    id: string;
    action: string;
    deviceId: string | null;
    ipAddress: string | null;
    createdAt: string;
  }>;
  shortcuts: UserShortcutItem[];
  personalKey: UserApiKeyStatus;
}

export type GmailFolderTab = 'compose' | 'inbox' | 'drafts' | 'sent';

export interface GmailComposeDraft {
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  threadId?: string;
  replyToMessageId?: string;
}

export interface GmailMessageSummary {
  id: string;
  draftId?: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
  unread: boolean;
  labelIds: string[];
}

export interface GmailMessageDetail extends GmailMessageSummary {
  bodyText: string;
  messageIdHeader?: string;
}

// ---------------- Module 1: FAIZA Inbuilt Browser ----------------

export interface BrowserExtractedLink {
  text: string;
  href: string;
}

export interface BrowserPageContent {
  url: string;
  finalUrl: string;
  domain: string;
  title: string;
  description: string;
  textContent: string;
  headings: string[];
  links: BrowserExtractedLink[];
  iframeAllowed: boolean;
  statusCode: number;
  contentType: string;
  fetchedAt: string;
}

export interface BrowserSearchResult {
  title: string;
  url: string;
  snippet: string;
  sourceDomain: string;
}

export interface BrowserSearchResponse {
  query: string;
  answerSummary: string;
  results: BrowserSearchResult[];
  provider: string;
  error?: string;
}

export interface BrowserTabState {
  id: string;
  title: string;
  url: string;
  searchQuery?: string;
  history: string[];
  historyIndex: number;
  loading: boolean;
  error: string | null;
  viewMode: 'reader' | 'live' | 'search';
  pageData: BrowserPageContent | null;
  searchData: BrowserSearchResponse | null;
  lastUpdatedAt: string;
}

export interface BrowserBookmark {
  id: string;
  title: string;
  url: string;
  folder: string;
  createdAt: string;
}

export interface BrowserHistoryEntry {
  id: string;
  url: string;
  title: string;
  entryType: 'PAGE' | 'SEARCH';
  query: string | null;
  visitedAt: string;
}

export interface BrowserSettingsData {
  searchEngine: 'gemini_web' | 'duckduckgo';
  homeUrl: string;
  readerModeDefault: boolean;
  safeSearch: boolean;
  blockTrackers: boolean;
}

// ---------------- Module 2: Screen Vision ----------------

export type ScreenCaptureMode = 'ON_DEMAND' | 'CHANGE_TRIGGERED' | 'INTERVAL';
export type ScreenShareStatus = 'OFF' | 'ACTIVE' | 'PAUSED';

export interface ScreenShareSessionRecord {
  id: string;
  status: 'ACTIVE' | 'PAUSED' | 'STOPPED';
  captureSource: string;
  captureMode: ScreenCaptureMode;
  intervalSec: number;
  lastAnalyzedAt: string | null;
  lastSummary: string | null;
  startedAt: string;
  endedAt: string | null;
}

export interface ScreenVisionAnalysis {
  summary: string;
  ocrText: string;
  visibleApps: string[];
  uiElements: Array<{ label: string; elementType: string; locationHint: string }>;
  detectedErrors: string[];
  suggestedNextStep: string;
  analyzedAt: string;
}

// ---------------- Module 3–5: Device Control, Permissions & Automation ----------------

export type PermissionKey =
  | 'screen_viewing'
  | 'screen_analysis'
  | 'browser_access'
  | 'mouse_control'
  | 'keyboard_control'
  | 'text_input'
  | 'app_launching'
  | 'file_access'
  | 'device_automation';

export interface PermissionRecordItem {
  id?: string;
  permissionKey: PermissionKey;
  label: string;
  description: string;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  granted: boolean;
  requiresConfirmation: boolean;
  updatedAt?: string;
}

export interface DeviceCapabilitiesManifest {
  supportsMouse: boolean;
  supportsKeyboard: boolean;
  supportsAppLaunch: boolean;
  supportsScreenCapture: boolean;
  supportsBrowserDom: boolean;
}

export interface DeviceConnectionRecord {
  id: string;
  name: string;
  platform: 'WEB' | 'WINDOWS' | 'ANDROID' | 'MACOS' | 'LINUX';
  agentType: 'WEB_SANDBOX' | 'WINDOWS_NATIVE' | 'ANDROID_ACCESSIBILITY';
  capabilities: DeviceCapabilitiesManifest;
  status: 'ONLINE' | 'OFFLINE' | 'REVOKED';
  lastHeartbeatAt: string | null;
  createdAt: string;
}

export interface AutomationStepRecord {
  id: string;
  taskId: string;
  stepIndex: number;
  actionType: string;
  target: string;
  payload: Record<string, unknown> | null;
  requiresConfirmation: boolean;
  status: 'PENDING' | 'AWAITING_CONFIRMATION' | 'RUNNING' | 'VERIFIED' | 'FAILED' | 'CANCELLED';
  verificationSummary: string | null;
  executedAt: string | null;
}

export interface AutomationTaskRecord {
  id: string;
  title: string;
  goal: string;
  status: 'PLANNED' | 'AWAITING_CONFIRMATION' | 'RUNNING' | 'COMPLETED' | 'CANCELLED' | 'FAILED';
  requiresConfirmation: boolean;
  confirmedAt: string | null;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string | null;
  steps: AutomationStepRecord[];
}

export interface ActionLogEntry {
  id: string;
  module: 'BROWSER' | 'VISION' | 'DEVICE' | 'AUTOMATION';
  action: string;
  target: string;
  status: 'ALLOWED' | 'BLOCKED' | 'PENDING_CONFIRM' | 'EXECUTED' | 'FAILED' | 'STOPPED';
  details: Record<string, unknown> | null;
  createdAt: string;
}



