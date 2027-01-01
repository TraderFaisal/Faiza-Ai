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

export type AvatarAnimationState15 =
  | 'IDLE'
  | 'LISTENING'
  | 'THINKING'
  | 'SPEAKING'
  | 'HAPPY'
  | 'EXCITED'
  | 'CURIOUS'
  | 'SAD'
  | 'COMFORTING'
  | 'SLEEPING'
  | 'WAKING'
  | 'BLINKING'
  | 'SURPRISED'
  | 'FOCUSED'
  | 'PROFESSIONAL';

export type VoiceEmotionPreset =
  | 'Normal'
  | 'Happy'
  | 'Excited'
  | 'Gentle'
  | 'Comforting'
  | 'Serious'
  | 'Professional'
  | 'Curious'
  | 'Calm'
  | 'Sleepy';

export interface EmotionSignal {
  emotion: EmotionalContext;
  intensity: number; // 0.0 to 1.0
  intensityLabel: EmotionIntensityLabel;
  expression: string;
  speedFactor: number;
  pitchFactor: number;
  voiceStyleHint: string;
  voicePreset?: VoiceEmotionPreset;
  avatarState?: AvatarAnimationState15;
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
    }
  | {
      type: 'run_autonomous_device_task';
      command: string;
      targetApp?: string;
    }
  | {
      type: 'trading_vision_command';
      commandType: TradingVoiceCommandType;
      prompt?: string;
      speakConcise?: boolean;
      timeframeHint?: string;
    }
  | {
      type: 'apply_live_trading_analysis';
      analysis: TradingChartAnalysis;
      historyRecord?: TradingHistoryRecord;
      symbol?: string;
      interval?: string;
    };

export type MemoryCategory =
  | 'PROFILE'
  | 'USER_IDENTITY'
  | 'PREFERENCES'
  | 'PERSONAL_INFO'
  | 'GOALS'
  | 'INTERESTS'
  | 'PROJECTS'
  | 'CONVERSATIONS'
  | 'LEARNING_PROGRESS'
  | 'IMPORTANT_CONTEXT'
  | 'IMPORTANT_FACTS'
  | 'COMMUNICATION_STYLE'
  | 'BEHAVIORAL_INSTRUCTIONS'
  | 'COMEDY'
  | 'OTHER_MEMORIES';

export type ScaleLevel = 'Low' | 'Balanced' | 'High';
export type LengthLevel = 'Short' | 'Balanced' | 'Detailed';
export type FormalityLevel = 'Casual' | 'Balanced' | 'Formal';
export type LanguagePreference = 'Auto' | 'Bangla' | 'Banglish' | 'English';
export type SilenceBehavior = 'Silent' | 'GentlePrompt' | 'Adaptive';
export type UiDesignId = 'cinematic' | 'minimal' | 'neural' | 'command' | 'sentinel';

export type AvatarVisualMode =
  | 'ai_mask'
  | 'human_hologram'
  | 'anime_hologram'
  | 'ai_orb'
  | 'islamic'
  | 'businessman'
  | 'savage'
  | 'girlfriend'
  | 'ultron'
  | 'doctor';

export type UltronCharacterState =
  | 'IDLE'
  | 'LISTENING'
  | 'THINKING'
  | 'SPEAKING'
  | 'EXECUTING'
  | 'SUCCESS'
  | 'ERROR';

export interface UltronCharacterSettings {
  characterSize: number;      // 65..135 (%)
  positionX: number;          // -30..30 (%)
  positionY: number;          // -20..20 (%)
  animationIntensity: number; // 0..100 (%)
  glowIntensity: number;      // 0..100 (%)
  showBackground: boolean;
  showNeuralOrb: boolean;
  idleAnimation: boolean;
  blinkAnimation: boolean;
  speakingAnimation: boolean;
  fullscreenMode: boolean;
}

export type GirlfriendEmotionState =
  | 'Idle'
  | 'Happy'
  | 'Shy'
  | 'Blushing'
  | 'Cute Angry'
  | 'Pouting'
  | 'Sleepy'
  | 'Laughing'
  | 'Sad'
  | 'Thinking'
  | 'Speaking'
  | 'Listening'
  | 'Excited';

export type GirlfriendUltraEmotionId =
  | 'NEUTRAL'
  | 'HAPPY'
  | 'JOYFUL'
  | 'EXCITED'
  | 'AFFECTIONATE'
  | 'SHY'
  | 'BLUSHING'
  | 'GIGGLING'
  | 'LAUGHING'
  | 'SAD'
  | 'CRYING'
  | 'WORRIED'
  | 'CARING'
  | 'COMFORTING'
  | 'PLAYFUL'
  | 'TEASING'
  | 'CUTE_ANGRY'
  | 'PLAYFUL_SCOLDING'
  | 'POUTING'
  | 'FAKE_DISAPPOINTMENT'
  | 'PLAYFUL_JEALOUSY'
  | 'CURIOUS'
  | 'SURPRISED'
  | 'THINKING'
  | 'SLEEPY'
  | 'CALM'
  | 'PROUD'
  | 'CONFUSED'
  | 'BORED'
  | 'GRATEFUL'
  | 'MOTIVATED'
  | 'CELEBRATING'
  | 'EMBARRASSED'
  | 'WHISPERING'
  | 'FLIRTY_CUTE'
  | 'SERIOUS'
  | 'LISTENING'
  | 'SPEAKING'
  | 'DREAMY'
  | 'COMFORTABLE'
  // Emotion Engine 2.0 additions
  | 'MISCHEVIOUS'
  | 'DRAMATIC'
  | 'NERVOUS'
  | 'CONFIDENT'
  | 'CURIOUS_EXCITED'
  | 'DEEPLY_CARING'
  | 'SOFT_HAPPY'
  | 'PLAYFUL_SURPRISE'
  | 'AWKWARD'
  | 'RELAXED'
  | 'ENERGETIC'
  | 'SASSY'
  | 'MOTIVATIONAL'
  | 'PEACEFUL'
  | 'GENTLE'
  | 'WITTY'
  | 'SUPPORTIVE'
  | 'FOCUSED'
  | 'CELEBRATORY';

export type GirlfriendFrequencyLevel = 'OFF' | 'LOW' | 'MEDIUM' | 'HIGH';
export type GirlfriendDayPeriod = 'morning' | 'afternoon' | 'evening' | 'night';
export type GirlfriendRoomThemeId = 'bedroom' | 'study' | 'gaming' | 'relaxation';
export type GirlfriendRoomTimeMode = 'auto' | 'day' | 'evening' | 'night';
export type GirlfriendWardrobeTheme = 'cute' | 'elegant' | 'futuristic' | 'anime';
export type GirlfriendPersonalityPresetId =
  | 'cute'
  | 'caring'
  | 'funny'
  | 'savage'
  | 'calm'
  | 'motivational'
  | 'study_partner'
  | 'gaming_companion'
  | 'custom';
export type GirlfriendVoiceStylePreset = 'sweet' | 'soft' | 'playful' | 'energetic' | 'calm';

export type GirlfriendOutfitStyle =
  | 'classic_rose'
  | 'pastel_lavender'
  | 'midnight_velvet'
  | 'peach_blossom'
  | 'starlight_pink';

export type GirlfriendMiniGameId =
  | 'truth_or_dare'
  | 'guess_number'
  | 'emoji_guess'
  | 'riddle_game'
  | 'quiz_battle'
  | 'would_you_rather'
  | 'word_chain'
  | 'rock_paper_scissors'
  | 'compliment_battle'
  | 'story_building'
  | 'memory_challenge'
  | 'cute_challenge'
  | 'rapid_fire'
  | 'guess_my_answer'
  | 'daily_challenge';

export type GirlfriendRitualId =
  | 'good_morning'
  | 'good_night'
  | 'welcome_back'
  | 'celebration'
  | 'study_motivation'
  | 'gaming_companion'
  | 'relaxation'
  | 'comfort_mode'
  | 'cute_surprise'
  | 'daily_question'
  | 'daily_minigame';

export type GirlfriendAffectionActionId =
  | 'virtual_hug'
  | 'virtual_kiss'
  | 'comfort_me'
  | 'sweet_compliment'
  | 'good_morning'
  | 'good_night'
  | 'celebrate_win';

export interface GirlfriendEmotionHistoryEntry {
  id: string;
  emotion: GirlfriendUltraEmotionId;
  intensity: number; // 0..100
  reason: string;
  timestamp: string;
}

export interface GirlfriendUltraSettings {
  enabled: boolean;
  nickname: string;
  proactiveLevel: GirlfriendFrequencyLevel;
  scoldingLevel: GirlfriendFrequencyLevel;
  affectionLevel: GirlfriendFrequencyLevel;
  jealousyLevel: GirlfriendFrequencyLevel;
  humorLevel: GirlfriendFrequencyLevel;
  playfulnessLevel: GirlfriendFrequencyLevel;
  personalityPreset: GirlfriendPersonalityPresetId;
  personalityIntensity: number; // 0..100
  customPersonalityDesc: string;
  voiceEnabled: boolean;
  voiceStylePreset: GirlfriendVoiceStylePreset;
  voiceSpeedPct: number; // 75..130
  voiceVolumePct: number; // 0..100
  avatarAnimationEnabled: boolean;
  memoryEnabled: boolean;
  dayNightEnabled: boolean;
  timezone: string;
  morningStartHour: number;
  afternoonStartHour: number;
  eveningStartHour: number;
  nightStartHour: number;
  blushIntensity: number; // 0..100
  outfitStyle: GirlfriendOutfitStyle;
  wardrobeTheme: GirlfriendWardrobeTheme;
  wardrobeAccentHex: string;
  virtualRoomEnabled: boolean;
  roomTheme: GirlfriendRoomThemeId;
  roomTimeMode: GirlfriendRoomTimeMode;
  floatingCompanionEnabled: boolean;
  reducedMotion: boolean;
  expressionStyle: 'cute' | 'soft' | 'playful';
  avatarScalePct: number; // 85..118
  pitchOffset: number; // -0.15..0.15
  enabledRituals: Record<GirlfriendRitualId, boolean>;
}

export interface GirlfriendUltraContextPayload {
  enabled: boolean;
  nickname?: string;
  activeEmotion?: GirlfriendUltraEmotionId;
  emotionIntensity?: number; // 0..100
  dayPeriod?: GirlfriendDayPeriod;
  timezone?: string;
  proactiveLevel?: GirlfriendFrequencyLevel;
  scoldingLevel?: GirlfriendFrequencyLevel;
  affectionLevel?: GirlfriendFrequencyLevel;
  jealousyLevel?: GirlfriendFrequencyLevel;
  humorLevel?: GirlfriendFrequencyLevel;
  playfulnessLevel?: GirlfriendFrequencyLevel;
  personalityPreset?: GirlfriendPersonalityPresetId;
  personalityIntensity?: number;
  customPersonalityDesc?: string;
  roomTheme?: GirlfriendRoomThemeId;
  ritualId?: GirlfriendRitualId;
  detectedLanguage?: 'Bangla' | 'Banglish' | 'English';
  detectedIntent?: string;
  topicHint?: string;
}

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
  | 'platinum'
  | 'aurora'
  | 'plasma'
  | 'obsidian_gold'
  | 'electric_lime'
  | 'midnight_blue'
  | 'peach_bloom'
  | 'ultron_red'
  | 'frost'
  | 'arena_pulse'
  | 'deep_ocean'
  | 'cyber_mint'
  | 'solar_flare'
  | 'royal_berry'
  | 'graphite_ice';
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
  | 'unsure'
  | 'business'
  | 'savage';

export type SavageRoastIntensity = 1 | 2 | 3 | 4 | 5;

export type SavageRoastStyle =
  | 'Auto'
  | 'Savage Comedy'
  | 'Sarcastic Queen'
  | 'Dark Comedy'
  | 'Intellectual Roast'
  | 'Reverse Psychology'
  | 'Deadpan Humor'
  | 'Dramatic Roast'
  | 'Villain Attitude'
  | 'Gen-Z Roast'
  | 'Bengali Street Comedy'
  | 'Smart Insult'
  | 'Friendly Bullying'
  | 'Ego Checker'
  | 'Excuse Destroyer'
  | 'Unexpected Comeback'
  // Legacy aliases retained for DB/client backward compatibility (normalized via normalizeSavageStyle)
  | 'Gen-Z Humor'
  | 'Dramatic Villain';

export type SavageExpression =
  | 'Evil Smile'
  | 'Laughing'
  | 'Side Eye'
  | 'Facepalm'
  | 'Angry but Funny'
  | 'Confident Smirk'
  | 'Confident'
  | 'Shocked'
  | 'Wide Eyes'
  | 'Supportive Face'
  | 'Thinking'
  | 'Idle';

export type FaizaEmotion = 'happy' | 'sad' | 'rage' | 'savage' | 'affectionate';

export type FaizaVoiceStyle = 'cheerful' | 'gentle' | 'intense' | 'sarcastic' | 'caring';

export type SavageIntensityTier = 'Playful' | 'Medium' | 'Extreme';

export interface SavageStructuredOutput {
  reply: string;
  emotion: FaizaEmotion;
  voiceStyle: FaizaVoiceStyle;
  parsedFromAi: boolean;
}

export type SavageQuickActionId =
  | 'roast_me'
  | 'savage_reply'
  | 'attitude_reply'
  | 'friendly_argument'
  | 'logic_check'
  | 'excuse_destroyer'
  | 'make_me_laugh';

export type SavageVoicePersonality =
  | 'Savage Queen'
  | 'Playful Menace'
  | 'Deadpan Sarcastic'
  | 'Velvet Villain';

export type SavageComebackVibe =
  | 'Smart & Sharp'
  | 'Playful Tease'
  | 'Calm Shutdown'
  | 'Bengali Adda';

export interface SavageComebackOption {
  id: string;
  angle: string;
  reply: string;
  styleUsed: SavageRoastStyle;
  expression: SavageExpression;
}

export interface SavageComebackResponse {
  comebacks: SavageComebackOption[];
  safetyNotice?: string | null;
  model: string;
}

export type MadhhabPreference = 'General' | 'Hanafi' | 'Maliki' | "Shafi'i" | 'Hanbali';

export type BusinessCurrencyCode = 'BDT' | 'USD' | 'EUR' | 'GBP' | 'INR';

export type BusinessIndustryCategory =
  | 'retail_traditional'
  | 'manufacturing'
  | 'digital_online'
  | 'services'
  | 'finance_investment'
  | 'agriculture'
  | 'real_estate'
  | 'media_creative'
  | 'b2b_industrial'
  | 'emerging_tech'
  | 'other';

export type BusinessRevenueModel =
  | 'one_time'
  | 'subscription'
  | 'commission'
  | 'marketplace'
  | 'licensing'
  | 'advertising'
  | 'freemium'
  | 'usage_based'
  | 'retainer'
  | 'rental'
  | 'transaction_fee'
  | 'wholesale'
  | 'franchise'
  | 'recurring_service';

export interface BusinessProfileContext {
  businessName?: string;
  industryCategory?: BusinessIndustryCategory;
  industrySubType?: string;
  revenueModel?: BusinessRevenueModel;
  countryOrMarket?: string;
  productName?: string;
  targetCustomer?: string;
  currency?: BusinessCurrencyCode;
  startupCapital?: number;
  unitCost?: number;
  sellingPrice?: number;
  monthlyFixedCosts?: number;
  marketingBudget?: number;
  monthlyUnitsGoal?: number;
  competitors?: string;
  currentChallenge?: string;
  businessGoal?: string;
  notes?: string;
}

export type FaizaPersonalityMode =
  | 'girlfriend'
  | 'savage'
  | 'normal'
  | 'islamic'
  | 'business'
  | 'jinn'
  | 'ultron'
  | 'doctor';

export type FaizaMemoryNamespace =
  | 'girlfriendMemory'
  | 'savageMemory'
  | 'normalMemory'
  | 'businessMemory'
  | 'islamicMemory'
  | 'jinnMemory'
  | 'ultronMemory'
  | 'doctorMemory';

export interface CompanionContextPayload {
  mode: 'companion' | 'assistant' | 'islamic' | 'business' | 'savage' | 'girlfriend' | 'jinn' | 'ultron' | 'doctor';
  memoryNamespace?: FaizaMemoryNamespace;
  personality?: CompanionPersonalityId;
  customNote?: string;
  mood?: CompanionMoodId;
  activity?: string;
  islamicTopic?: string;
  madhhabPreference?: MadhhabPreference;
  includeTransliteration?: boolean;
  businessTopic?: string;
  businessProfile?: BusinessProfileContext;
  savageIntensity?: SavageRoastIntensity;
  savageStyle?: SavageRoastStyle;
  savageAction?: SavageQuickActionId;
  savageVoicePersonality?: SavageVoicePersonality;
  savageComedyMemory?: boolean;
  savageProfanityEnabled?: boolean;
  girlfriendUltra?: GirlfriendUltraContextPayload;
}

export type AppPage =
  | 'hud'
  | 'ultron'
  | 'doctor'
  | 'research'
  | 'skydive'
  | 'agents'
  | 'agentic'
  | 'companion'
  | 'islamic'
  | 'business'
  | 'savage'
  | 'nokia-games'
  | 'retro-sms'
  | 'poster-studio'
  | 'news-card-studio'
  | 'caption-studio'
  | 'logo-studio'
  | 'voice-studio'
  | 'motion-studio'
  | 'photolink-studio'
  | 'notification-intelligence'
  | 'ai-sir'
  | 'books'
  | 'tools'
  | 'browser'
  | 'vision'
  | 'device'
  | 'mobile-control'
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
  /** Duration in days for time-limited passes/plans; null/0/undefined means lifetime or free */
  durationDays?: number | null;
  /** Display price in Bangladeshi Taka (৳) */
  priceBdt?: number;
  /** Duration category for billing UI grouping */
  billingGroup?: 'FREE' | 'PASS' | 'SUBSCRIPTION' | 'LIFETIME';
  /** Number of News Card Studio templates unlocked (9999 = all) */
  newsCardMaxTemplates?: number;
  /** Number of Poster Studio templates unlocked (9999 = all) */
  posterMaxTemplates?: number;
  /** Number of Logo Studio vector templates unlocked (9999 = all) */
  logoMaxTemplates?: number;
  /** Daily AI Logo Studio generations allowed */
  logoDailyGenerations?: number;
  /** Allow multi-reference conditioning in Logo Studio */
  logoMultiReference?: boolean;
  /** Max variations per Logo Studio generation batch */
  logoVariationsMax?: number;
  /** Allow AI Design Plan / AI Poster / AI Headline features in studios */
  aiDesignAccess?: boolean;
  /** Allow Photo / Vision / Advanced Creator Tools */
  photoToolsAccess?: boolean;
  /** Allow HD (2x / 3x / 2K) export */
  hdExport?: boolean;
  /** Remove subtle studio watermark on exported assets */
  watermarkFree?: boolean;
  /** Allow clean SVG vector export */
  svgExport?: boolean;
  /** Unlock all ৳5 Golden Premium captions in Caption Writer Studio */
  captionPremiumAccess?: boolean;
  /** Daily AI Caption Writer generations */
  captionAiDaily?: number;
  /** Number of Motion Studio V2 presets unlocked */
  motionV2Presets?: number;
  /** Full Alerts AI (Notification Intelligence & Smart Summary) access */
  alertAiAccess?: boolean;
  /** Multi-Agent Hub, AI Browser & Deep Research access */
  agenticAccess?: boolean;
  /** Self-service device reset cooldown in days */
  deviceResetDays?: number;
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

export type PaymentProductType = 'AI_PLAN' | 'BOOK' | 'BUNDLE' | 'MEMBERSHIP' | 'GIFT';

export interface PaymentRecord {
  id: string;
  userId: number;
  userEmail?: string;
  userName?: string | null;
  planId: string | null;
  planCode?: string | null;
  planName?: string | null;
  productType?: PaymentProductType;
  productId?: string | null;
  productTitle?: string | null;
  externalOrderId?: string | null;
  purchaseRef?: string | null;
  senderNumber?: string | null;
  amountBdt?: number | null;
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
  expiresAt?: string | null;
  daysRemaining?: number | null;
  isExpired?: boolean;
  durationDays?: number | null;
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
  sleepTimeoutSec?: number;
  wakeTouchEnabled?: boolean;
  wakeVoiceEnabled?: boolean;
  floatingSide?: 'left' | 'right';
  floatingYRatio?: number;
  floatingCompactMode?: boolean;
  focusMode?: boolean;
  proactiveFrequency?: ScaleLevel;
  proactiveQuietStart?: string;
  proactiveQuietEnd?: string;
  emotionEngineEnabled?: boolean;
  batteryOptimizationMode?: 'Auto' | 'Performance' | 'Saver';
  fontSize?: 'small' | 'medium' | 'large';
  reducedMotion?: boolean;
  hapticFeedback?: boolean;
  notificationsEnabled?: boolean;
  savageModeEnabled?: boolean;
  savageIntensity?: SavageRoastIntensity;
  savageStyle?: SavageRoastStyle;
  savageVoicePersonality?: SavageVoicePersonality;
  savageAnimationEnabled?: boolean;
  savageAutoExpression?: boolean;
  savageComedyMemory?: boolean;
  savageProfanityEnabled?: boolean;
  ultronSettings?: UltronCharacterSettings;
}

export interface Conversation {
  id: string;
  title: string;
  summary?: string | null;
  isPinned: boolean;
  isArchived?: boolean;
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

export type AssistantRepeatRule = 'none' | 'daily' | 'weekdays' | 'weekly';

export interface AssistantItem {
  id: string;
  itemType: 'task' | 'note' | 'reminder';
  title: string;
  content: string;
  priority: TaskPriority;
  category: string;
  dueAt: string | null;
  repeatRule?: AssistantRepeatRule;
  snoozedUntil?: string | null;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProactiveSuggestion {
  id: string;
  kind: 'reminder_due' | 'unfinished_task' | 'workflow_followup' | 'daily_checkin';
  title: string;
  message: string;
  actionLabel: string;
  actionType: 'open_page' | 'prompt' | 'daily_briefing';
  actionTarget?: AppPage;
  actionPrompt?: string;
  itemId?: string;
  emotionHint?: VoiceEmotionPreset;
}

export interface DailyBriefingData {
  greeting: string;
  openTasksCount: number;
  openRemindersCount: number;
  dueSoonCount: number;
  completedCount: number;
  topPriorities: Array<{
    id: string;
    title: string;
    itemType: 'task' | 'note' | 'reminder';
    priority: TaskPriority;
    dueAt: string | null;
    repeatRule?: string | null;
  }>;
  spokenSummary: string;
  generatedAt: string;
}

export type DiagnosticsStatus =
  | 'Connected'
  | 'Disconnected'
  | 'Permission required'
  | 'Error'
  | 'Not supported';

export interface DiagnosticsSubsystemReport {
  id: string;
  label: string;
  status: DiagnosticsStatus;
  detail: string;
  fixActionLabel?: string;
  fixActionKey?: string;
}

export interface SystemHealthStatus {
  aiCore: 'ACTIVE' | 'ERROR';
  geminiApi: 'CONNECTED' | 'DISCONNECTED' | 'ERROR';
  database: 'CONNECTED' | 'DISCONNECTED' | 'ERROR';
  voiceEngine: 'READY' | 'ERROR';
  defaultModel: string;
  timestamp: string;
}

export type ApiKeyProvider =
  | 'GEMINI'
  | 'OPENAI'
  | 'DEEPSEEK'
  | 'ANTHROPIC'
  | 'FREEMODEL'
  | 'OPENROUTER'
  | 'XAI'
  | 'GROQ'
  | 'TOGETHER'
  | 'CEREBRAS'
  | 'ARENA'
  | 'OPENAI_COMPAT'
  | 'OLLAMA'
  | 'WHISPER_STT'
  | 'GOOGLE_STT'
  | 'STRIPE'
  | 'TWELVE_DATA'
  | 'YOUTUBE'
  | 'CUSTOM';

export type ApiRotationStrategy =
  | 'HEALTH_BASED_PRIORITY'
  | 'PRIORITY'
  | 'ROUND_ROBIN'
  | 'LRU'
  | 'HEALTH_BASED'
  | 'LOWEST_FAILURE_RATE';

export type ApiKeyHealthStatus =
  | 'HEALTHY'
  | 'COOLDOWN'
  | 'RATE_LIMITED'
  | 'INVALID'
  | 'DISABLED';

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
  successCount?: number;
  errorCount: number;
  failoverCount?: number;
  maxRetries?: number;
  avgLatencyMs?: number;
  healthStatus?: ApiKeyHealthStatus;
  cooldownUntil?: string | null;
  lastSuccessAt?: string | null;
  lastFailureAt?: string | null;
  lastHttpStatus?: number | null;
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
  geminiEnabled?: boolean;
  deepseekEnabled?: boolean;
  openaiEnabled?: boolean;
  anthropicEnabled?: boolean;
  freemodelEnabled?: boolean;
  togetherEnabled?: boolean;
  cerebrasEnabled?: boolean;
  ollamaEnabled?: boolean;
  openRouterEnabled?: boolean;
  openAiCompatEnabled?: boolean;
  arenaEnabled?: boolean;
  groqEnabled?: boolean;
  xaiEnabled?: boolean;
  twelveDataEnabled?: boolean;
  youtubeEnabled?: boolean;
  whisperSttEnabled?: boolean;
  googleSttEnabled?: boolean;
  stripeEnabled?: boolean;
  rotationStrategy?: ApiRotationStrategy;
  cooldownSeconds?: number;
}

export type RuntimeSecretCategory =
  | 'ai_providers'
  | 'voice_media'
  | 'market_data'
  | 'payments'
  | 'core_security';

export interface RuntimeSecretItemView {
  id: string;
  category: RuntimeSecretCategory;
  label: string;
  description: string;
  enabled: boolean;
  isSecret: boolean;
  hasVaultValue: boolean;
  vaultMasked: string | null;
  hasEnvValue: boolean;
  envMasked: string | null;
  envVarName: string;
  managedKeyProvider?: ApiKeyProvider;
  managedKeysCount: number;
  effectiveSource: 'managed_vault' | 'admin_secret' | 'env' | 'unset' | 'disabled';
  supportsBaseUrl: boolean;
  baseUrl?: string | null;
  defaultBaseUrl?: string | null;
  baseUrlPlaceholder?: string | null;
  supportsDefaultModel: boolean;
  defaultModel?: string | null;
  recommendedModel?: string | null;
  plainValue?: string | null;
  valuePlaceholder?: string | null;
  canTestLive: boolean;
  lockedNotice?: string | null;
  updatedAt?: string | null;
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

export type TradingSignalDecision =
  | 'CALL BIAS'
  | 'PUT BIAS'
  | 'CONFIRMED BULLISH SETUP'
  | 'CONFIRMED BEARISH SETUP'
  | 'WAIT'
  | 'NO SIGNAL'
  | 'INSUFFICIENT DATA';

export type TradingDataSource = 'SCREEN_VISION' | 'NUMERICAL_OHLCV' | 'HYBRID';

export type TradingMarketType =
  | 'Forex'
  | 'OTC'
  | 'Crypto'
  | 'Stocks'
  | 'Indices'
  | 'Commodities'
  | 'Unknown';

export type TradingMarketRegime =
  | 'STRONG_BULLISH_TREND'
  | 'WEAK_BULLISH_TREND'
  | 'STRONG_BEARISH_TREND'
  | 'WEAK_BEARISH_TREND'
  | 'SIDEWAYS_RANGE'
  | 'VOLATILITY_EXPANSION'
  | 'VOLATILITY_COMPRESSION'
  | 'TRANSITION_UNCLEAR';

export type TradingStrategyId =
  | 'STRATEGY_A_TREND_CONTINUATION'
  | 'STRATEGY_B_BREAKOUT_RETEST'
  | 'STRATEGY_C_LIQUIDITY_SWEEP_REVERSAL'
  | 'STRATEGY_D_EMA_MACD_MOMENTUM'
  | 'STRATEGY_E_BOLLINGER_SQUEEZE_REVERSION'
  | 'STRATEGY_F_BINARY_CONFLUENCE_SCALP'
  | 'NONE';

export type CandleFormationState = 'FORMING' | 'CLOSED' | 'UNKNOWN';

export type TradingVoiceCommandType =
  | 'full_analysis'
  | 'explain_trend'
  | 'find_sr'
  | 'explain_last_20'
  | 'detect_breakout'
  | 'check_reversal'
  | 'explain_no_signal'
  | 'reanalyze_next_candle';

export interface OhlcvCandle {
  timestamp: number | string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

export interface FeatureConfluenceItem {
  featureName: string;
  category:
    | 'TREND'
    | 'KEY_ZONE'
    | 'PRICE_ACTION'
    | 'MOMENTUM'
    | 'MARKET_STRUCTURE'
    | 'RISK_CONTEXT';
  direction: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  weight: number;
  score: number;
  evidence: string;
  evidenceSource: 'VISUAL' | 'CALCULATED';
}

export interface TradingScoreBreakdown {
  trendAlignment: number; // max 20
  keyZoneQuality: number; // max 20
  priceActionConfirmation: number; // max 20
  momentum: number; // max 15
  marketStructure: number; // max 15
  riskAndContext: number; // max 10
  total: number; // 0..100
  setupQualityBand:
    | 'Weak (No Signal)'
    | 'Insufficient (No Signal)'
    | 'Developing (Wait)'
    | 'Strong Analytical Alignment'
    | 'Very Strong Rule Alignment';
}

export interface TradingValidationChecklistItem {
  id: string;
  label: string;
  passed: boolean;
  note: string;
}

export interface TradingMultiTimeframeContext {
  isSingleTimeframe: boolean;
  summary: string;
  htfTimeframe?: string;
  htfTrend?: string;
  htfStructure?: string;
  mtfTimeframe?: string;
  mtfTrend?: string;
  alignmentStatus: 'ALIGNED' | 'CONFLICTING' | 'SINGLE_TIMEFRAME';
}

export interface TradingRiskAndExpiry {
  contractStyle: 'CONVENTIONAL' | 'BINARY';
  stopInvalidation: string;
  rewardToRiskNote: string;
  expiryGuidance: string;
  payoutPct: number | null;
  breakEvenWinRatePct: number | null;
  riskWarnings: string[];
}

export interface TradingActionPlan {
  action: 'UP / CALL / BUY' | 'DOWN / PUT / SELL' | 'WAIT / NO TRADE';
  binaryAction: 'CALL (UP)' | 'PUT (DOWN)' | 'WAIT';
  spotAction: 'BUY (LONG)' | 'SELL (SHORT)' | 'NO TRADE';
  confidenceTier: 'HIGH CONFLUENCE' | 'MODERATE CONFLUENCE' | 'DEVELOPING' | 'NO EDGE';
  entryZone: string;
  stopLoss: string;
  takeProfit1: string;
  takeProfit2: string;
  riskRewardRatio: string;
  suggestedExpiry: string;
  sessionLabel: string;
  sessionVolatility: string;
  bestPairsNote: string;
  rationale: string[];
  caution: string;
}

export interface TradingNumericalMetrics {
  candleCount: number;
  lastClose: number;
  ema7: number | null;
  ema21: number | null;
  ema50?: number | null;
  ema7SlopePct: number | null;
  ema21SlopePct: number | null;
  emaSeparationPct: number | null;
  rsi14: number | null;
  atr14: number | null;
  macdLine?: number | null;
  macdSignal?: number | null;
  macdHistogram?: number | null;
  bollingerUpper?: number | null;
  bollingerMiddle?: number | null;
  bollingerLower?: number | null;
  bollingerBandwidthPct?: number | null;
  stochasticK?: number | null;
  stochasticD?: number | null;
  adx14?: number | null;
  volatilityPct: number | null;
  hasMeaningfulVolume: boolean;
  supportLevels: number[];
  resistanceLevels: number[];
  swingHighs: number[];
  swingLows: number[];
  last20Summary: string;
}

export interface TradingChartAnalysis {
  id?: string;
  asset: string;
  marketType: TradingMarketType;
  brokerOrProvider: string;
  timeframe: string;
  dataSource: TradingDataSource;
  dataTimestamp: string;
  dataCompleteness: string;
  priceFeedConsistency: string;
  feedConflictReport: string | null;
  marketCondition: string;
  marketRegime: TradingMarketRegime;
  trend: string;
  marketStructure: string;
  ema7Label: string;
  ema21Label: string;
  rsiSummary: string;
  atrVolatility: string;
  support: string;
  resistance: string;
  liquidity: string;
  momentum: string;
  candleAnalysis: string;
  strategyDetected: string;
  strategyId?: TradingStrategyId;
  bullishScore: number;
  bearishScore: number;
  setupStrength: number;
  scoreBreakdown: TradingScoreBreakdown;
  dataQuality: string;
  decision: TradingSignalDecision;
  confirmation: string;
  evidence: string[];
  conflictingEvidence: string[];
  hardNoSignalFilters: string[];
  validationChecklist: TradingValidationChecklistItem[];
  invalidationConditions: string;
  analysisLimitations: string[];
  multiTimeframe: TradingMultiTimeframeContext;
  riskAndExpiry: TradingRiskAndExpiry;
  tradePlan?: TradingActionPlan;
  summary: string;
  spokenSummary: string;
  chartDetected: boolean;
  chartDetectionNotes: string;
  chartType: string;
  candleState: CandleFormationState;
  zoomAndVisibility: string;
  visibleIndicators: string[];
  isBlurryOrObstructed: boolean;
  featureBreakdown: FeatureConfluenceItem[];
  numericalMetrics?: TradingNumericalMetrics | null;
  marketSourceClassification?: MarketDataSourceClassification;
  providerDataAgeSec?: number | null;
  providerCandleCount?: number | null;
  providerDeliveryMode?: MarketDataDeliveryMode;
  strategyVersion: string;
  analyzedAt: string;
}

// ---------------- Real-Time Market Data (Twelve Data & Provider-Independent) ----------------

export type TwelveDataInterval =
  | '1min'
  | '5min'
  | '15min'
  | '30min'
  | '45min'
  | '1h'
  | '2h'
  | '4h'
  | '1day'
  | '1week'
  | '1month';

export type MarketDataSourceClassification =
  | 'FOREX'
  | 'FOREX_PROVIDER_DATA'
  | 'OTC'
  | 'CRYPTO'
  | 'STOCK'
  | 'INDEX'
  | 'COMMODITY'
  | 'UNKNOWN';

export type MarketDataFeedState =
  | 'LOADING'
  | 'CONNECTED'
  | 'UPDATING'
  | 'DELAYED'
  | 'CACHED'
  | 'RATE_LIMITED'
  | 'ERROR'
  | 'DISCONNECTED';

export type MarketDataDeliveryMode =
  | 'STREAMING'
  | 'POLLING'
  | 'DELAYED'
  | 'CACHED'
  | 'HISTORICAL'
  | 'UNAVAILABLE';

export interface NormalizedOhlcvCandle {
  timestamp: number; // Epoch ms (UTC)
  datetime: string; // ISO-8601 UTC
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
  isClosed: boolean;
}

export interface MarketDataValidationReport {
  valid: boolean;
  qualityTier: 'HIGH' | 'ACCEPTABLE' | 'LOW' | 'INVALID';
  totalCandles: number;
  validCandles: number;
  invalidOhlcCount: number;
  duplicateCount: number;
  gapCount: number;
  staleData: boolean;
  dataAgeSec: number | null;
  notes: string[];
}

export interface MarketSymbolSearchResult {
  symbol: string;
  instrumentName: string;
  exchange: string;
  micCode?: string;
  instrumentType: string;
  marketClassification: MarketDataSourceClassification;
  country?: string;
  currency?: string;
  currencyBase?: string;
  currencyQuote?: string;
}

export interface MarketDataLatestQuote {
  provider: 'Twelve Data';
  symbol: string;
  interval: TwelveDataInterval | string;
  price: number;
  timestamp: number;
  datetime: string;
  open?: number | null;
  high?: number | null;
  low?: number | null;
  close?: number | null;
  previousClose?: number | null;
  change?: number | null;
  percentChange?: number | null;
  volume?: number | null;
  exchange?: string | null;
  currency?: string | null;
  isMarketOpen?: boolean | null;
  marketClassification: MarketDataSourceClassification;
  deliveryMode: MarketDataDeliveryMode;
  feedState: MarketDataFeedState;
  cached: boolean;
  dataAgeSec: number;
  fetchedAt: string;
}

export interface MarketDataSeriesResult {
  provider: 'Twelve Data';
  symbol: string;
  interval: TwelveDataInterval;
  exchange?: string | null;
  timezone: 'UTC';
  currencyBase?: string | null;
  currencyQuote?: string | null;
  instrumentType?: string | null;
  marketClassification: MarketDataSourceClassification;
  deliveryMode: MarketDataDeliveryMode;
  feedState: MarketDataFeedState;
  cached: boolean;
  dataAgeSec: number;
  candleStatus: 'CLOSED' | 'FORMING' | 'MIXED' | 'UNKNOWN';
  latestPrice: number | null;
  dataTimestamp: string;
  fetchedAt: string;
  candles: NormalizedOhlcvCandle[];
  validation: MarketDataValidationReport;
  warnings: string[];
}

export interface MarketDataProviderStatus {
  provider: 'Twelve Data';
  configured: boolean;
  keySource: 'ENV' | 'ADMIN_VAULT' | 'NONE';
  keyMasked: string | null;
  feedState: MarketDataFeedState;
  deliveryMode: MarketDataDeliveryMode;
  supportedIntervals: TwelveDataInterval[];
  lastSuccessfulFetchAt: string | null;
  lastError: string | null;
  rateLimit: {
    requestsLastMinute: number;
    maxRequestsPerMinute: number;
    upstreamCurrentUsage: number | null;
    upstreamPlanLimit: number | null;
    upstreamPlanCategory: string | null;
  };
  cache: {
    entries: number;
    hits: number;
    misses: number;
    inFlightDeduped: number;
    ttlSec: number;
  };
  config: MarketDataConfigSettings;
}

export interface MarketDataConfigSettings {
  provider: 'twelvedata';
  defaultSymbol: string;
  defaultInterval: TwelveDataInterval;
  defaultOutputSize: number;
  cacheDurationSec: number;
  requestTimeoutMs: number;
  retryCount: number;
  refreshIntervalSec: number;
  maxRequestsPerMinute: number;
  staleThresholdMultiplier: number;
}

export interface ActiveTradingContextPayload {
  symbol: string;
  interval: TwelveDataInterval;
  marketClassification?: MarketDataSourceClassification;
  exchange?: string | null;
  latestPrice?: number | null;
  candleStatus?: string | null;
  feedState?: MarketDataFeedState;
}

export type TradingOutcome = 'PENDING' | 'WIN' | 'LOSS' | 'BREAKEVEN' | 'SKIPPED';

export interface TradingHistoryRecord {
  id: string;
  asset: string;
  marketType?: TradingMarketType;
  timeframe: string;
  dataSource: TradingDataSource;
  marketCondition: string;
  marketRegime?: string;
  strategyDetected: string;
  decision: TradingSignalDecision;
  setupStrength: number;
  bullishScore: number;
  bearishScore: number;
  dataQuality: string;
  strategyVersion: string;
  reasoning: string;
  analysis: TradingChartAnalysis;
  hasSnapshot: boolean;
  snapshotDataUrl: string | null;
  outcome: TradingOutcome;
  outcomeNotes: string | null;
  verifiedAt: string | null;
  analyzedAt: string;
}

export interface TradingHistoryFilters {
  asset?: string;
  strategy?: string;
  timeframe?: string;
  outcome?: TradingOutcome | 'ALL';
  fromDate?: string;
  toDate?: string;
}

export interface StrategyPerformanceStats {
  strategyId: TradingStrategyId;
  strategyName: string;
  signalsGenerated: number;
  wins: number;
  losses: number;
  breakeven: number;
  rawHitRatePct: number | null;
  avgSetupStrength: number;
  expectancyR: number | null;
  profitFactor: number | null;
}

export interface RegimePerformanceStats {
  regime: TradingMarketRegime;
  bars: number;
  signals: number;
  wins: number;
  losses: number;
  rawHitRatePct: number | null;
  noSignalRatePct: number;
}

export interface WalkForwardFoldResult {
  foldIndex: number;
  trainBars: number;
  testBars: number;
  trainSignals: number;
  testSignals: number;
  testWins: number;
  testLosses: number;
  testHitRatePct: number | null;
  testNoSignalRatePct: number;
}

export interface FalseSignalExample {
  barIndex: number;
  timestamp: string;
  decision: TradingSignalDecision;
  strategyId: TradingStrategyId;
  regime: TradingMarketRegime;
  setupStrength: number;
  rootCause: string;
}

export interface TradingValidationReport {
  datasetName: string;
  strategyVersion: string;
  horizonBars: number;
  totalBarsEvaluated: number;
  inSampleBars: number;
  outOfSampleBars: number;
  validationStatus:
    | 'STRATEGY VALIDATED'
    | 'PRELIMINARY — SMALL SAMPLE'
    | 'STRATEGY NOT YET VALIDATED.';
  sampleSizeWarning: string | null;
  lookAheadBiasGuard: string;
  executionAssumptions: {
    spreadBps: number;
    slippageBps: number;
    commissionBps: number;
    totalFrictionBps: number;
    binaryPayoutPct: number | null;
    breakEvenWinRatePct: number | null;
  };
  dataQuality: {
    valid: boolean;
    totalRows: number;
    gapsDetected: number;
    duplicateTimestamps: number;
    flatCandles: number;
    outlierSpikes: number;
    hasVolume: boolean;
    notes: string[];
  };
  overall: {
    evaluatedBars: number;
    totalSignals: number;
    noSignalCount: number;
    noSignalRatePct: number;
    wins: number;
    losses: number;
    breakeven: number;
    rawHitRatePct: number | null;
    inSampleHitRatePct: number | null;
    outOfSampleSignals: number;
    outOfSampleHitRatePct: number | null;
    profitFactor: number | null;
    netExpectancyR: number | null;
  };
  strategyComparison: StrategyPerformanceStats[];
  regimeBreakdown: RegimePerformanceStats[];
  walkForwardFolds: WalkForwardFoldResult[];
  falseSignals: FalseSignalExample[];
  generatedAt: string;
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

// ---------------- V3 Platform Infrastructure, Feedback, Analytics, & Founder Brain ----------------

export type MessageFeedbackRating = 'HELPFUL' | 'NOT_HELPFUL' | 'REPORT';

export interface MessageFeedbackRecord {
  id: string;
  messageId: string;
  conversationId: string;
  rating: MessageFeedbackRating;
  reason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ModelInfrastructureConfig {
  defaultChatModel: string;
  fastModel: string;
  deepModel: string;
  conversationModel: string;
  ttsModel: string;
  ttsFallbackModel: string;
  liveVoiceModel: string;
  liveVoiceFallbackModel: string;
  transcribeModel: string;
  fallbackChain: string[];
  disabledModels: string[];
}

export interface ApiFailoverLogItem {
  id: string;
  userId: number | null;
  fromKeyId: string | null;
  fromKeyLabel: string | null;
  toKeyId: string | null;
  toKeyLabel: string | null;
  model: string;
  endpoint: string;
  httpStatus: number | null;
  reason: string;
  latencyMs: number;
  createdAt: string;
}

export interface AiAnalyticsDashboard {
  rangeDays: number;
  summary: {
    totalRequests: number;
    successCount: number;
    errorCount: number;
    successRatePct: number;
    avgLatencyMs: number;
    failoverEventsCount: number;
  };
  dailyUsage: Array<{
    date: string;
    label: string;
    total: number;
    success: number;
    error: number;
    avgLatencyMs: number;
  }>;
  modelBreakdown: Array<{
    model: string;
    total: number;
    success: number;
    error: number;
    avgLatencyMs: number;
  }>;
  keyBreakdown: Array<{
    keyId: string | null;
    keyLabel: string;
    totalRequests: number;
    requestsToday: number;
    dailyQuotaLimit: number | null;
    successCount: number;
    errorCount: number;
    failoverCount: number;
    avgLatencyMs: number;
    healthStatus: ApiKeyHealthStatus;
  }>;
  recentErrors: Array<{
    id: number;
    model: string;
    endpoint: string;
    latencyMs: number;
    errorMessage: string | null;
    createdAt: string;
  }>;
}

export interface FeatureFlagsConfig {
  voiceAssistant: boolean;
  floatingCompanion: boolean;
  proactiveIntelligence: boolean;
  businessmanMode: boolean;
  islamicMode: boolean;
  savageEngine: boolean;
  tradingVision: boolean;
  screenVision: boolean;
  gmailIntegration: boolean;
  companionBehaviors: boolean;
}

export interface SavageEngineAdminConfig {
  enabled: boolean;
  defaultIntensity: SavageRoastIntensity;
  availableStyles: SavageRoastStyle[];
  defaultVoicePersonality: SavageVoicePersonality;
  comedyMemoryEnabled: boolean;
  autoSeriousProtection: boolean;
  updatedAt?: string;
}

export interface SavageAnalyticsSnapshot {
  rangeDays: number;
  totalSavageRequests: number;
  successCount: number;
  errorCount: number;
  avgLatencyMs: number;
  comedyMemoriesStored: number;
  activeSavageUsersCount: number;
  styleBreakdown: Array<{ style: string; count: number }>;
  intensityBreakdown: Array<{ intensity: number; count: number }>;
  recentErrors: Array<{
    id: number;
    endpoint: string;
    model: string;
    errorMessage: string | null;
    createdAt: string;
  }>;
}

export interface SystemAnnouncementRecord {
  id: string;
  title: string;
  message: string;
  category: 'ANNOUNCEMENT' | 'SYSTEM' | 'SECURITY' | 'PLAN';
  scope: 'ALL' | 'PLAN';
  targetPlanCode: string | null;
  status: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'ARCHIVED';
  scheduledAt: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SystemMonitoringSnapshot {
  timestamp: string;
  uptimeSeconds: number;
  services: {
    backendApi: { status: 'HEALTHY' | 'DEGRADED'; version: string };
    postgresDb: { status: 'CONNECTED' | 'ERROR'; latencyMs: number };
    geminiPool: {
      status: 'READY' | 'DEGRADED' | 'OFFLINE';
      totalManagedKeys: number;
      healthyKeys: number;
      cooldownKeys: number;
      invalidKeys: number;
      envFallbackConfigured: boolean;
      maintenanceMode: boolean;
    };
    firebaseAuth: { status: 'CONFIGURED' | 'UNCONFIGURED' };
  };
  resources: {
    rssMb: number;
    heapUsedMb: number;
    heapTotalMb: number;
    systemTotalMb: number;
    systemFreeMb: number;
    loadAvg1m: number;
  };
  recentErrors: Array<{
    id: number;
    endpoint: string;
    model: string;
    errorMessage: string | null;
    createdAt: string;
  }>;
  recentFailovers: ApiFailoverLogItem[];
}

export interface FounderProfileData {
  ownerEmail: string;
  fullName: string;
  roleTitle: string;
  bio: string;
  primaryLanguage: string;
  secondaryLanguage: string;
  workingStyle: string;
  communicationPrefs: string;
  updatedAt: string;
}

export type FounderMemoryCategory =
  | 'PROJECT'
  | 'GOAL'
  | 'PREFERENCE'
  | 'STYLE'
  | 'KNOWLEDGE'
  | 'DECISION';

export interface FounderMemoryRecord {
  id: string;
  category: FounderMemoryCategory;
  title: string;
  content: string;
  projectKey: string | null;
  source: string;
  confidence: number;
  approved: boolean;
  isEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---------------- Nokia Retro Arcade Advanced Ecosystem ----------------

export type ArcadeSectionTab =
  | 'home'
  | 'companion'
  | 'leaderboard'
  | 'multiplayer'
  | 'achievements'
  | 'daily'
  | 'profile';

export type ArcadeAchievementCategory = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'SPECIAL';

export interface ArcadeAchievementItem {
  key: string;
  title: string;
  description: string;
  category: ArcadeAchievementCategory;
  target: number;
  progress: number;
  unlocked: boolean;
  unlockedAt: string | null;
  xpReward: number;
  coinsReward: number;
  points: number;
}

export interface ArcadeDailyChallengeMission {
  key: string;
  title: string;
  description: string;
  gameId: string | null;
  difficulty: 'easy' | 'normal' | 'hard';
  progress: number;
  target: number;
  completed: boolean;
  completedAt: string | null;
  rewardClaimed: boolean;
  xpReward: number;
  coinsReward: number;
}

export interface ArcadeDailyChallengeHistoryItem {
  id: string;
  challengeDate: string;
  challengeKey: string;
  title: string;
  difficulty: string;
  progress: number;
  target: number;
  completed: boolean;
  completedAt: string | null;
  rewardClaimed: boolean;
  xpReward: number;
  coinsReward: number;
}

export interface ArcadeDailyChallengeState {
  challengeDate: string;
  resetCountdownMs: number;
  missions: ArcadeDailyChallengeMission[];
}

export interface ArcadePlayerProfileData {
  userId: number;
  username: string;
  avatarUrl: string | null;
  xp: number;
  level: number;
  xpIntoLevel: number;
  xpNeededForNext: number;
  faizaCoins: number;
  totalGamesPlayed: number;
  totalWins: number;
  winRate: number;
  multiplayerMatches: number;
  multiplayerWins: number;
  totalScore: number;
  achievementPoints: number;
  favoriteGameId: string | null;
  playedGames: string[];
  globalRank: number;
  dailyStreak: number;
  longestStreak: number;
  dailyChallengesCompletedCount: number;
  companionEnabled: boolean;
  companionFrequency: 'low' | 'normal' | 'high';
  companionLanguage: string;
  achievements: ArcadeAchievementItem[];
  dailyState: ArcadeDailyChallengeState;
}

export interface ArcadeLeaderboardEntry {
  rank: number;
  userId: number;
  username: string;
  avatarUrl: string | null;
  level: number;
  totalScore: number;
  bestScore?: number;
  wins: number;
  achievementPoints: number;
  isCurrentUser: boolean;
}

export interface ArcadeLeaderboardResponse {
  entries: ArcadeLeaderboardEntry[];
  totalEntries: number;
  page: number;
  limit: number;
  totalPages: number;
  currentUserEntry: ArcadeLeaderboardEntry | null;
}

export interface ArcadeSessionSubmitResponse {
  accepted: boolean;
  score: number;
  xpGained: number;
  coinsGained: number;
  newlyUnlockedAchievements: Array<{
    key: string;
    title: string;
    category: string;
    xpReward: number;
    coinsReward: number;
    points: number;
  }>;
  completedDailyChallenges: Array<{
    key: string;
    title: string;
    xpReward: number;
    coinsReward: number;
  }>;
  profile: ArcadePlayerProfileData;
}

export interface ArcadeCompanionCommentResponse {
  text: string;
  emotion: 'excited' | 'cheering' | 'helpful' | 'playful' | 'proud';
  language: string;
  source: 'gemini' | 'local';
}

export interface ArcadeTelemetrySnapshot {
  gameId: string;
  score: number;
  lives?: number;
  level?: number;
  screenState: 'BOOT' | 'MENU' | 'LOADING' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
}

export interface ArcadeCompanionSignal {
  trigger: 'tip' | 'score_check' | 'help_win' | 'explain' | 'game_start' | 'score_milestone' | 'game_over' | 'custom';
  playerMessage?: string;
  nonce: number;
}
