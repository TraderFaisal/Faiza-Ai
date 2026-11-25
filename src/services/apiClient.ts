import { auth } from '../lib/firebase.ts';
import type {
  AssistantItem,
  ChatAttachment,
  ChatMessage,
  ClientActionCommand,
  Conversation,
  EmotionSignal,
  JarvisState,
  MemoryItem,
  RoutingTier,
  SystemHealthStatus,
  TaskPriority,
  ToolExecutionRecord,
  UserPreferences,
  UserProfile,
  YouTubeVideoResult,
} from '../types/faiza.ts';

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Authentication required. Please sign in to continue.');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function apiRequest<T>(url: string, options: RequestInit = {}, requireSession = true): Promise<T> {
  const headers: Record<string, string> = requireSession
    ? await getAuthHeaders()
    : { 'Content-Type': 'application/json' };

  const res = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers as Record<string, string> | undefined),
    },
  });

  if (!res.ok) {
    let errMsg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) errMsg = data.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(errMsg);
  }
  return res.json() as Promise<T>;
}

export const apiClient = {
  getHealth: () => apiRequest<SystemHealthStatus>('/api/health', {}, false),

  getMe: () => apiRequest<{ user: UserProfile; preferences: UserPreferences }>('/api/me'),

  updatePreferences: (patch: Partial<UserPreferences>) =>
    apiRequest<UserPreferences>('/api/preferences', {
      method: 'PUT',
      body: JSON.stringify(patch),
    }),

  listConversations: (query = '') =>
    apiRequest<Conversation[]>(
      query ? `/api/conversations?q=${encodeURIComponent(query)}` : '/api/conversations'
    ),

  createConversation: (title = 'New Conversation') =>
    apiRequest<Conversation>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),

  updateConversation: (id: string, patch: { title?: string; isPinned?: boolean }) =>
    apiRequest<Conversation>(`/api/conversations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteConversation: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/conversations/${id}`, {
      method: 'DELETE',
    }),

  listMessages: (conversationId: string, before?: string) =>
    apiRequest<{ messages: ChatMessage[]; hasMore: boolean }>(
      `/api/conversations/${conversationId}/messages${
        before ? `?before=${encodeURIComponent(before)}` : ''
      }`
    ),

  deleteMessage: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/messages/${id}`, {
      method: 'DELETE',
    }),

  previewPersonality: (preferences: Partial<UserPreferences>, samplePrompt: string) =>
    apiRequest<{ preview: string }>('/api/personality/preview', {
      method: 'POST',
      body: JSON.stringify({ preferences, samplePrompt }),
    }),

  listMemories: (category = 'ALL', query = '') => {
    const params = new URLSearchParams();
    if (category && category !== 'ALL') params.set('category', category);
    if (query) params.set('q', query);
    const qs = params.toString();
    return apiRequest<MemoryItem[]>(`/api/memories${qs ? `?${qs}` : ''}`);
  },

  createMemory: (payload: {
    title: string;
    memoryType: string;
    memoryContent: string;
    importance: number;
    isPinned: boolean;
  }) =>
    apiRequest<MemoryItem>('/api/memories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateMemory: (id: string, patch: Partial<MemoryItem>) =>
    apiRequest<MemoryItem>(`/api/memories/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteMemory: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/memories/${id}`, {
      method: 'DELETE',
    }),

  clearAllMemories: () =>
    apiRequest<{ cleared: boolean }>('/api/memories', {
      method: 'DELETE',
    }),

  listAssistantItems: () => apiRequest<AssistantItem[]>('/api/assistant-items'),

  createAssistantItem: (payload: {
    itemType: 'task' | 'note' | 'reminder';
    title: string;
    content?: string;
    priority?: TaskPriority;
    category?: string;
    dueAt?: string | null;
  }) =>
    apiRequest<AssistantItem>('/api/assistant-items', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAssistantItem: (
    id: string,
    patch: {
      completed?: boolean;
      title?: string;
      content?: string;
      priority?: TaskPriority;
      category?: string;
      dueAt?: string | null;
    }
  ) =>
    apiRequest<AssistantItem>(`/api/assistant-items/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),

  deleteAssistantItem: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/assistant-items/${id}`, {
      method: 'DELETE',
    }),

  requestProactiveCallPrompt: (conversationId?: string | null) =>
    apiRequest<{ shouldSpeak: boolean; text: string }>('/api/call/proactive-prompt', {
      method: 'POST',
      body: JSON.stringify({ conversationId: conversationId || undefined }),
    }),

  searchYouTube: (query: string) =>
    apiRequest<{
      success: boolean;
      query: string;
      searchUrl: string;
      videos: YouTubeVideoResult[];
      error?: string;
    }>(`/api/youtube/search?q=${encodeURIComponent(query)}`),

  speakText: (text: string, voiceId?: string, style?: string) =>
    apiRequest<{ audioBase64: string; mimeType: string; voiceName: string }>('/api/voice/speak', {
      method: 'POST',
      body: JSON.stringify({ text, voiceId, style }),
    }),

  transcribeAudio: (audioBase64: string, mimeType: string) =>
    apiRequest<{ transcript: string }>('/api/voice/transcribe', {
      method: 'POST',
      body: JSON.stringify({ audioBase64, mimeType }),
    }),

  clearChatHistory: () =>
    apiRequest<{ cleared: boolean }>('/api/account/history', {
      method: 'DELETE',
    }),

  exportAllData: () => apiRequest<Record<string, unknown>>('/api/export'),

  getAdminOverview: () =>
    apiRequest<{
      appVersion: string;
      configStatus: {
        geminiConfigured: boolean;
        databaseConfigured: boolean;
        databaseConnected: boolean;
        activeDefaultModel: string;
        ttsModel: string;
        transcribeModel: string;
      };
      metrics: { totalRequests: number; errorCount: number; avgLatencyMs: number };
      modelBreakdown: Array<{ model: string; count: number }>;
      recentErrors: Array<{
        id: number;
        model: string;
        endpoint: string;
        errorMessage: string | null;
        latencyMs: number;
        createdAt: string;
      }>;
    }>('/api/admin/overview'),

  async streamChat(params: {
    conversationId?: string;
    message: string;
    attachments?: ChatAttachment[];
    useWebSearch?: boolean;
    isVoiceOrCallMode?: boolean;
    regenerateFromMessageId?: string;
    editMessageId?: string;
    signal?: AbortSignal;
    onConversation?: (conv: Conversation) => void;
    onUserMessage?: (msg: ChatMessage) => void;
    onStatus?: (state: JarvisState) => void;
    onEmotion?: (emotion: EmotionSignal) => void;
    onChunk: (text: string) => void;
    onTool?: (tool: ToolExecutionRecord) => void;
    onAction?: (action: ClientActionCommand) => void;
    onDone: (payload: {
      message?: ChatMessage;
      conversationId: string;
      emotion?: EmotionSignal;
      routingTier?: RoutingTier;
      aborted?: boolean;
    }) => void;
    onError: (message: string) => void;
  }) {
    const headers = await getAuthHeaders();
    const response = await fetch('/api/chat/stream', {
      method: 'POST',
      headers,
      signal: params.signal,
      body: JSON.stringify({
        conversationId: params.conversationId,
        message: params.message,
        attachments: params.attachments,
        useWebSearch: params.useWebSearch,
        isVoiceOrCallMode: params.isVoiceOrCallMode,
        regenerateFromMessageId: params.regenerateFromMessageId,
        editMessageId: params.editMessageId,
      }),
    });

    if (!response.ok || !response.body) {
      let errMsg = `Stream error (${response.status})`;
      try {
        const data = await response.json();
        if (data?.error) errMsg = data.error;
      } catch {
        // ignore
      }
      params.onError(errMsg);
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';

      for (const block of parts) {
        const lines = block.split('\n');
        let eventName = 'message';
        let dataLine = '';
        for (const line of lines) {
          if (line.startsWith('event:')) eventName = line.slice(6).trim();
          else if (line.startsWith('data:')) dataLine += line.slice(5).trim();
        }
        if (!dataLine) continue;
        try {
          const parsed = JSON.parse(dataLine);
          if (eventName === 'conversation') params.onConversation?.(parsed);
          else if (eventName === 'user_message') params.onUserMessage?.(parsed);
          else if (eventName === 'status') params.onStatus?.(parsed.state);
          else if (eventName === 'emotion') params.onEmotion?.(parsed);
          else if (eventName === 'chunk') params.onChunk(parsed.text || '');
          else if (eventName === 'tool') params.onTool?.(parsed);
          else if (eventName === 'action') params.onAction?.(parsed as ClientActionCommand);
          else if (eventName === 'done') params.onDone(parsed);
          else if (eventName === 'error') params.onError(parsed.error || 'Unknown streaming error');
        } catch {
          // ignore malformed partial frame
        }
      }
    }
  },
};
