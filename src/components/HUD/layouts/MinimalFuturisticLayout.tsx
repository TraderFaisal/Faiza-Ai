import React, { useState } from 'react';
import { ArrowUpRight, LayoutTemplate, PhoneCall } from 'lucide-react';
import { FaizaCore } from '../../AIOrb/FaizaCore.tsx';
import { FaizaAnimeAvatar } from '../../Avatar/FaizaAnimeAvatar.tsx';
import { FaizaBusinessmanHologram } from '../../Avatar/FaizaBusinessmanHologram.tsx';
import { FaizaIslamicHologram } from '../../Avatar/FaizaIslamicHologram.tsx';
import { FaizaGirlfriendAvatar } from '../../Avatar/FaizaGirlfriendAvatar.tsx';
import { UltronCharacter } from '../../Avatar/UltronCharacter.tsx';
import { ChatComposer } from '../../Chat/ChatComposer.tsx';
import { ChatStream } from '../../Chat/ChatStream.tsx';
import { useFaiza } from '../../../contexts/FaizaContext.tsx';
import { normalizeEmotionContext } from '../../../services/gemini/emotionAnalyzer.ts';
import type { ChatMessage } from '../../../types/faiza.ts';
import { getJarvisStatusText, STARTER_PROMPTS } from '../hudHelpers.ts';

interface LayoutProps {
  compactPreview?: boolean;
}

export const MinimalFuturisticLayout: React.FC<LayoutProps> = ({ compactPreview = false }) => {
  const {
    jarvisState,
    currentEmotion,
    lastRoutingTier,
    audioLevel,
    avatarGesture,
    avatarMode,
    ultronSettings,
    ultronSuccessActive,
    chatError,
    isSpeaking,
    preferences,
    messages,
    isStreaming,
    sendMessage,
    setCallModeOpen,
    setActivePage,
  } = useFaiza();

  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [draftText, setDraftText] = useState('');

  const hasMessages = (messages.length > 0 || isStreaming) && !compactPreview;

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-white dark:bg-[#090B10] text-slate-900 dark:text-[#EAF0FA]">
      {/* Precision Minimalist Status Bar */}
      <div className="shrink-0 border-b border-slate-200 dark:border-white/[0.08] px-4 sm:px-8 py-2.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="shrink-0 -my-3">
            <FaizaCore
              state={jarvisState}
              emotion={currentEmotion}
              audioLevel={audioLevel}
              size="sm"
              variant="minimal"
              accentColor={preferences.accentColor}
              animationIntensity={preferences.animationIntensity}
              onClick={() => setCallModeOpen(true)}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="font-mono text-xs tracking-[0.16em]"
                style={{ color: 'var(--faiza-accent-text)' }}
              >
                {getJarvisStatusText(jarvisState)}
              </span>
              {lastRoutingTier && (
                <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500">
                  · {lastRoutingTier}
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {currentEmotion && normalizeEmotionContext(currentEmotion.emotion) !== 'NEUTRAL'
                ? `${normalizeEmotionContext(currentEmotion.emotion)} (${currentEmotion.intensityLabel || 'Moderate'}) · ${currentEmotion.expression}`
                : 'Minimal Precision Interface · Bangla, Banglish & English'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!compactPreview && (
            <button
              type="button"
              onClick={() => setActivePage('designlab')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-white/10 transition-colors"
            >
              <LayoutTemplate className="w-3.5 h-3.5" style={{ color: 'var(--faiza-accent-text)' }} />
              <span>Designs</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setCallModeOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-medium faiza-theme-pill border hover:opacity-90 transition-opacity"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Voice Call</span>
          </button>
        </div>
      </div>

      {/* Centered Clean Workspace */}
      {!hasMessages ? (
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col items-center px-4 py-6">
          <div className="my-auto w-full max-w-xl space-y-4 text-center flex flex-col items-center">
            {avatarMode === 'ultron' ? (
              <UltronCharacter
                state={jarvisState}
                audioLevel={audioLevel}
                isStreaming={isStreaming}
                isSpeaking={isSpeaking || jarvisState === 'SPEAKING'}
                hasError={Boolean(chatError)}
                successActive={ultronSuccessActive}
                settings={ultronSettings}
                heightCss={compactPreview ? '150px' : '260px'}
                compactPreview={compactPreview}
                showStatus={!compactPreview}
                animationIntensity={preferences.animationIntensity}
                onClick={() => setCallModeOpen(true)}
              />
            ) : avatarMode === 'girlfriend' ? (
              <FaizaGirlfriendAvatar
                state={jarvisState}
                emotion={currentEmotion}
                audioLevel={audioLevel}
                isSpeaking={jarvisState === 'SPEAKING'}
                sizePx={compactPreview ? 132 : 210}
                compactPreview={compactPreview}
                animationIntensity={preferences.animationIntensity}
                onClick={() => setCallModeOpen(true)}
              />
            ) : avatarMode === 'businessman' ? (
              <FaizaBusinessmanHologram
                state={jarvisState}
                emotion={currentEmotion}
                audioLevel={audioLevel}
                sizePx={compactPreview ? 132 : 210}
                compactPreview={compactPreview}
                animationIntensity={preferences.animationIntensity}
                onClick={() => setCallModeOpen(true)}
              />
            ) : avatarMode === 'islamic' ? (
              <FaizaIslamicHologram
                state={jarvisState}
                emotion={currentEmotion}
                audioLevel={audioLevel}
                sizePx={compactPreview ? 132 : 210}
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
            <div className="space-y-1.5">
              <p
                className="font-mono text-[11px] tracking-[0.22em]"
                style={{ color: 'var(--faiza-accent-text)' }}
              >
                MINIMAL FUTURISTIC CORE
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-medium tracking-tight text-slate-900 dark:text-[#F8FAFC]">
                Focused. Fast. Natural.
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Ask anything in English, Bangla, or Banglish—or tap FAIZA to talk hands-free.
              </p>
            </div>

            {!compactPreview && (
              <div className="grid grid-cols-1 gap-2 text-left">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage({ text: prompt })}
                    className="group flex items-center justify-between gap-3 px-4 py-3 rounded-lg border border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#11141C] hover:border-[var(--faiza-accent)] text-xs sm:text-sm text-slate-700 dark:text-slate-300 transition-colors"
                  >
                    <span className="truncate">{prompt}</span>
                    <ArrowUpRight
                      className="w-3.5 h-3.5 shrink-0 text-slate-400 group-hover:text-[var(--faiza-accent-text)]"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 max-w-4xl w-full mx-auto">
          <ChatStream
            onStartEdit={(msg) => {
              setEditingMessage(msg);
              setDraftText(msg.content);
            }}
          />
        </div>
      )}

      {!compactPreview && (
        <div className="shrink-0 max-w-4xl w-full mx-auto">
          <ChatComposer
            editingMessage={editingMessage}
            onCancelEdit={() => {
              setEditingMessage(null);
              setDraftText('');
            }}
            draftText={draftText}
            setDraftText={setDraftText}
          />
        </div>
      )}
    </div>
  );
};
