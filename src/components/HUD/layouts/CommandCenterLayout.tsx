import React, { useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Circle,
  Globe,
  LayoutTemplate,
  PhoneCall,
  Terminal,
  Wrench,
} from 'lucide-react';
import { FaizaAnimeAvatar } from '../../Avatar/FaizaAnimeAvatar.tsx';
import { FaizaBusinessmanHologram } from '../../Avatar/FaizaBusinessmanHologram.tsx';
import { FaizaIslamicHologram } from '../../Avatar/FaizaIslamicHologram.tsx';
import { FaizaGirlfriendAvatar } from '../../Avatar/FaizaGirlfriendAvatar.tsx';
import { UltronCharacter } from '../../Avatar/UltronCharacter.tsx';
import { ChatComposer } from '../../Chat/ChatComposer.tsx';
import { ChatStream } from '../../Chat/ChatStream.tsx';
import { useFaiza } from '../../../contexts/FaizaContext.tsx';
import { apiClient } from '../../../services/apiClient.ts';
import type { ChatMessage } from '../../../types/faiza.ts';
import { getJarvisStatusText, STARTER_PROMPTS } from '../hudHelpers.ts';

interface LayoutProps {
  compactPreview?: boolean;
}

export const CommandCenterLayout: React.FC<LayoutProps> = ({ compactPreview = false }) => {
  const {
    jarvisState,
    currentEmotion,
    lastRoutingTier,
    activeTools,
    audioLevel,
    avatarGesture,
    avatarMode,
    ultronSettings,
    ultronSuccessActive,
    chatError,
    isSpeaking,
    preferences,
    health,
    memories,
    assistantItems,
    refreshAssistantItems,
    messages,
    isStreaming,
    sendMessage,
    setCallModeOpen,
    setActivePage,
  } = useFaiza();

  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [draftText, setDraftText] = useState('');

  const hasMessages = (messages.length > 0 || isStreaming) && !compactPreview;

  const toggleItem = async (id: string, current: boolean) => {
    await apiClient.updateAssistantItem(id, { completed: !current });
    await refreshAssistantItems();
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row min-w-0 min-h-0 bg-white dark:bg-[#060910] text-slate-900 dark:text-[#EAF0FA] overflow-hidden">
      {/* Left Module: Core + Quick Tools & Status */}
      <aside className="shrink-0 max-lg:[[data-keyboard-open='true']_&]:hidden lg:w-72 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B111E] p-3 sm:p-4 flex lg:flex-col items-center lg:items-stretch justify-between lg:justify-start gap-3 overflow-y-auto overscroll-contain">
        <div className="flex lg:flex-col items-center gap-3 lg:text-center">
          {avatarMode === 'ultron' ? (
            <UltronCharacter
              state={jarvisState}
              audioLevel={audioLevel}
              isStreaming={isStreaming}
              isSpeaking={isSpeaking || jarvisState === 'SPEAKING'}
              hasError={Boolean(chatError)}
              successActive={ultronSuccessActive}
              settings={ultronSettings}
              heightCss={compactPreview ? '140px' : '220px'}
              compactPreview={compactPreview}
              showStatus={false}
              animationIntensity={preferences.animationIntensity}
              onClick={() => setCallModeOpen(true)}
            />
          ) : avatarMode === 'girlfriend' ? (
            <FaizaGirlfriendAvatar
              state={jarvisState}
              emotion={currentEmotion}
              audioLevel={audioLevel}
              isSpeaking={jarvisState === 'SPEAKING'}
              sizePx={compactPreview ? 120 : 184}
              compactPreview={compactPreview}
              animationIntensity={preferences.animationIntensity}
              onClick={() => setCallModeOpen(true)}
            />
          ) : avatarMode === 'businessman' ? (
            <FaizaBusinessmanHologram
              state={jarvisState}
              emotion={currentEmotion}
              audioLevel={audioLevel}
              sizePx={compactPreview ? 120 : 184}
              compactPreview={compactPreview}
              animationIntensity={preferences.animationIntensity}
              onClick={() => setCallModeOpen(true)}
            />
          ) : avatarMode === 'islamic' ? (
            <FaizaIslamicHologram
              state={jarvisState}
              emotion={currentEmotion}
              audioLevel={audioLevel}
              sizePx={compactPreview ? 120 : 184}
              compactPreview={compactPreview}
              animationIntensity={preferences.animationIntensity}
              onClick={() => setCallModeOpen(true)}
            />
          ) : (
            <FaizaAnimeAvatar
              state={jarvisState}
              emotion={currentEmotion}
              audioLevel={audioLevel}
              gesture={avatarGesture}
              size={compactPreview ? 'sm' : 'md'}
              animationIntensity={preferences.animationIntensity}
              onClick={() => setCallModeOpen(true)}
            />
          )}
          <div>
            <p
              className="font-mono text-xs tracking-[0.16em]"
              style={{ color: 'var(--faiza-accent-text)' }}
            >
              {getJarvisStatusText(jarvisState)}
            </p>
            <p className="font-mono text-[11px] text-slate-500 dark:text-[#8E9BB2] mt-0.5">
              {lastRoutingTier || preferences.routingMode.toUpperCase()} ·{' '}
              {health?.geminiApi === 'CONNECTED' ? 'ONLINE' : 'STANDBY'}
            </p>
          </div>
        </div>

        <div className="flex lg:flex-col gap-2">
          <button
            type="button"
            onClick={() => setCallModeOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium faiza-theme-pill border hover:opacity-90 transition-opacity"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Voice Comms</span>
          </button>

          {!compactPreview && (
            <div className="hidden lg:grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-200 dark:border-white/10">
              <button
                type="button"
                onClick={() =>
                  void sendMessage({
                    text: 'Give me a quick briefing on my tasks and today’s top priorities.',
                  })
                }
                className="p-2 rounded-lg text-[11px] bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/50 text-left"
              >
                <Terminal className="w-3.5 h-3.5 text-[#77DDF7] mb-1" />
                <span>Briefing</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void sendMessage({
                    text: 'Search the latest AI & tech news headlines today.',
                    useWebSearch: true,
                  })
                }
                className="p-2 rounded-lg text-[11px] bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 hover:border-[#34D399]/50 text-left"
              >
                <Globe className="w-3.5 h-3.5 text-[#34D399] mb-1" />
                <span>Web Intel</span>
              </button>
              <button
                type="button"
                onClick={() => setActivePage('memory')}
                className="p-2 rounded-lg text-[11px] bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 hover:border-[#B78CFF]/50 text-left"
              >
                <Brain className="w-3.5 h-3.5 text-[#B78CFF] mb-1" />
                <span>Memory</span>
              </button>
              <button
                type="button"
                onClick={() => setActivePage('designlab')}
                className="p-2 rounded-lg text-[11px] bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 hover:border-[#77DDF7]/50 text-left"
              >
                <LayoutTemplate className="w-3.5 h-3.5 text-[#F0A8D5] mb-1" />
                <span>UI Lab</span>
              </button>
            </div>
          )}
        </div>

        {/* Live Tool Telemetry */}
        {!compactPreview && (
          <div className="hidden lg:block pt-2 border-t border-slate-200 dark:border-white/10 space-y-2 text-xs">
            <p className="font-mono text-[10px] tracking-wider text-slate-400 dark:text-[#8E9BB2]">
              SUBSYSTEM MATRIX
            </p>
            <div className="space-y-1 font-mono text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">CLOUD SQL</span>
                <span className="text-[#34D399]">{health?.database || 'READY'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">VOICE</span>
                <span className="text-[#77DDF7]">{preferences.voiceId.toUpperCase()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">EMOTION</span>
                <span className="text-[#F0A8D5]">{currentEmotion?.emotion || 'Neutral'}</span>
              </div>
            </div>
            {activeTools.length > 0 && (
              <div className="pt-2 space-y-1">
                {activeTools.slice(-3).map((t, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-1.5 text-[11px] font-mono text-[#34D399] truncate"
                  >
                    <Wrench className="w-3 h-3 shrink-0" />
                    <span className="truncate">{t.name}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </aside>

      {/* Center Module: Active Command Stream */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {!hasMessages ? (
          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 flex flex-col items-center">
            <div className="my-auto w-full max-w-2xl space-y-4">
              <div className="space-y-1">
                <p
                  className="font-mono text-[11px] tracking-[0.2em]"
                  style={{ color: 'var(--faiza-accent-text)' }}
                >
                  COMMAND CENTER · OPTION D
                </p>
                <h1 className="font-display text-2xl font-semibold text-slate-900 dark:text-[#EAF0FA]">
                  Mission Control Active
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-[#8E9BB2]">
                  Coordinate tasks, search live intelligence, manage memory, or launch voice operations.
                </p>
              </div>

              {!compactPreview && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage({ text: prompt })}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B111E] border border-slate-200 dark:border-white/10 hover:border-[var(--faiza-accent)] text-left text-xs text-slate-700 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA] transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <ChatStream
            onStartEdit={(msg) => {
              setEditingMessage(msg);
              setDraftText(msg.content);
            }}
          />
        )}

        {!compactPreview && (
          <ChatComposer
            editingMessage={editingMessage}
            onCancelEdit={() => {
              setEditingMessage(null);
              setDraftText('');
            }}
            draftText={draftText}
            setDraftText={setDraftText}
          />
        )}
      </div>

      {/* Right Module: Tasks & Memory Vault */}
      {!compactPreview && (
        <aside className="hidden xl:flex w-80 shrink-0 flex-col border-l border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0B111E] overflow-y-auto p-4 space-y-5">
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3
                className="font-mono text-[11px] tracking-wider"
                style={{ color: 'var(--faiza-accent-2-text)' }}
              >
                TASK CENTER ({assistantItems.filter((i) => !i.completed).length})
              </h3>
              <button
                type="button"
                onClick={() => setActivePage('tasks')}
                style={{ color: 'var(--faiza-accent-text)' }}
                className="text-xs hover:underline"
              >
                Manage
              </button>
            </div>
            {assistantItems.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-[#8E9BB2]">
                No tasks or reminders yet.
              </p>
            ) : (
              <div className="space-y-1.5">
                {assistantItems.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start gap-2 p-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10"
                  >
                    <button
                      type="button"
                      onClick={() => void toggleItem(item.id, item.completed)}
                      aria-label="Toggle completed"
                      className="mt-0.5 text-[#34D399] shrink-0"
                    >
                      {item.completed ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Circle className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs truncate ${
                          item.completed
                            ? 'line-through text-slate-400'
                            : 'text-slate-800 dark:text-[#EAF0FA]'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="font-mono text-[10px] text-slate-400">
                        {item.itemType.toUpperCase()} · {item.priority.toUpperCase()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-2.5 border-t border-slate-200 dark:border-white/10 pt-4">
            <div className="flex items-center justify-between">
              <h3
                className="font-mono text-[11px] tracking-wider"
                style={{ color: 'var(--faiza-accent-text)' }}
              >
                MEMORY VAULT ({memories.length})
              </h3>
              <button
                type="button"
                onClick={() => setActivePage('memory')}
                style={{ color: 'var(--faiza-accent-text)' }}
                className="text-xs hover:underline"
              >
                View All
              </button>
            </div>
            {memories.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-[#8E9BB2]">
                Important personal facts surface here automatically.
              </p>
            ) : (
              <div className="space-y-1.5">
                {memories.slice(0, 4).map((m) => (
                  <div
                    key={m.id}
                    className="p-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 space-y-0.5"
                  >
                    <p className="text-xs font-medium text-slate-800 dark:text-[#EAF0FA] truncate">
                      {m.title}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2] line-clamp-2">
                      {m.memoryContent}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      )}
    </div>
  );
};
