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
  | 'Happiness'
  | 'Excitement'
  | 'Surprise'
  | 'Calmness'
  | 'Humor'
  | 'Frustration'
  | 'Sadness'
  | 'Confusion'
  | 'Stress'
  | 'Curiosity'
  | 'Disappointment'
  | 'Confidence'
  | 'Neutral';

export interface EmotionSignal {
  emotion: EmotionalContext;
  expression: string;
  speedFactor: number;
  orbTone: 'cyan' | 'violet' | 'rose' | 'amber' | 'emerald';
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
export type UiDesignId = 'cinematic' | 'minimal' | 'neural' | 'command';
export type RoutingMode = 'auto' | 'fast' | 'smart' | 'deep';
export type RoutingTier = 'FAST' | 'SMART' | 'DEEP';
export type AppPage = 'hud' | 'designlab' | 'tasks' | 'memory' | 'personality' | 'settings' | 'admin';
export type TaskPriority = 'low' | 'medium' | 'high';
export type AvatarGesture = 'greeting' | 'farewell' | null;
export type HudToolModal = 'tools' | 'youtube' | 'calculator' | 'reminder' | null;

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  isAdmin: boolean;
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
  accentColor: 'violet' | 'cyan' | 'rose';
  animationIntensity: ScaleLevel;
  defaultPage: AppPage;
  model: string;
  routingMode: RoutingMode;
  thinkingLevel: 'LOW' | 'MEDIUM' | 'HIGH';
  customInstructions: string;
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
