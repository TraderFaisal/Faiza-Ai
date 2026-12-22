import React, { useState } from 'react';
import { Brain, Cpu, LayoutTemplate, PhoneCall, Sparkles } from 'lucide-react';
import { FaizaCore } from '../../AIOrb/FaizaCore.tsx';
import { FaizaAnimeAvatar } from '../../Avatar/FaizaAnimeAvatar.tsx';
import { FaizaBusinessmanHologram } from '../../Avatar/FaizaBusinessmanHologram.tsx';
import { FaizaIslamicHologram } from '../../Avatar/FaizaIslamicHologram.tsx';
import { FaizaGirlfriendAvatar } from '../../Avatar/FaizaGirlfriendAvatar.tsx';
import { UltronCharacter } from '../../Avatar/UltronCharacter.tsx';
import { ChatComposer } from '../../Chat/ChatComposer.tsx';
import { ChatStream } from '../../Chat/ChatStream.tsx';
import { useFaiza } from '../../../contexts/FaizaContext.tsx';
import type { ChatMessage } from '../../../types/faiza.ts';
import { getJarvisStatusText, STARTER_PROMPTS } from '../hudHelpers.ts';

interface LayoutProps {
  compactPreview?: boolean;
}

export const NeuralCoreLayout: React.FC<LayoutProps> = ({ compactPreview = false }) => {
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
    memories,
    assistantItems,
    messages,
    isStreaming,
    sendMessage,
    setCallModeOpen,
    setActivePage,
  } = useFaiza();

  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [draftText, setDraftText] = useState('');

  const hasMessages = (messages.length > 0 || isStreaming) && !compactPreview;
  const openTasksCount = assistantItems.filter((i) => !i.completed).length;

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 relative bg-white dark:bg-[#080B18] overflow-hidden">
      {/* Subtle Synaptic Neural Lattice SVG Backdrop */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-20 dark:opacity-35"
        viewBox="0 0 800 500"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <radialGradient id="neuralNodeGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" style={{ stopColor: 'var(--faiza-accent)' }} stopOpacity="0.6" />
            <stop offset="100%" style={{ stopColor: 'var(--faiza-accent-2)' }} stopOpacity="0" />
          </radialGradient>
        </defs>
        <g style={{ stroke: 'var(--faiza-accent)' }} strokeOpacity="0.22" strokeWidth="1">
          <line x1="90" y1="80" x2="260" y2="170" />
          <line x1="260" y1="170" x2="400" y2="110" />
          <line x1="400" y1="110" x2="570" y2="180" />
          <line x1="570" y1="180" x2="710" y2="95" />
          <line x1="260" y1="170" x2="210" y2="330" />
          <line x1="210" y1="330" x2="420" y2="310" />
          <line x1="420" y1="310" x2="570" y2="180" />
          <line x1="420" y1="310" x2="640" y2="390" />
          <line x1="400" y1="110" x2="420" y2="310" />
        </g>
        {[
          [90, 80],
          [260, 170],
          [400, 110],
          [570, 180],
          [710, 95],
          [210, 330],
          [420, 310],
          [640, 390],
        ].map(([cx, cy], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={idx % 2 === 0 ? 4 : 3}
            style={{ fill: idx % 2 === 0 ? 'var(--faiza-accent-2)' : 'var(--faiza-accent)' }}
            fillOpacity="0.55"
          />
        ))}
      </svg>

      {/* Neural Core Top Intelligence Header */}
      <div className="relative z-10 shrink-0 border-b border-slate-200 dark:border-white/10 bg-white/80 dark:bg-[#0E1022]/85 backdrop-blur-md px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="-my-3 shrink-0">
            <FaizaCore
              state={jarvisState}
              emotion={currentEmotion}
              audioLevel={audioLevel}
              size="sm"
              variant="neural"
              accentColor={preferences.accentColor}
              animationIntensity={preferences.animationIntensity}
              onClick={() => setCallModeOpen(true)}
            />
          </div>
          <div>
            <p
              className="font-mono text-xs tracking-[0.18em]"
              style={{ color: 'var(--faiza-accent-text)' }}
            >
              NEURAL CORE · {getJarvisStatusText(jarvisState)}
            </p>
            <div className="flex flex-wrap items-center gap-2.5 mt-0.5 text-[11px] font-mono text-slate-500 dark:text-[#8E9BB2]">
              <span className="inline-flex items-center gap-1" style={{ color: 'var(--faiza-accent-2-text)' }}>
                <Cpu className="w-3 h-3" />
                {lastRoutingTier || preferences.routingMode.toUpperCase()}
              </span>
              <span className="inline-flex items-center gap-1 text-[#F0A8D5]">
                <Sparkles className="w-3 h-3" />
                {currentEmotion?.emotion || 'Neutral'}
              </span>
              <span className="inline-flex items-center gap-1">
                <Brain className="w-3 h-3" style={{ color: 'var(--faiza-accent-text)' }} />
                {memories.length} memories · {openTasksCount} open tasks
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!compactPreview && (
            <button
              type="button"
              onClick={() => setActivePage('designlab')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-white/15 text-slate-600 dark:text-[#EAF0FA] hover:border-[var(--faiza-accent)]"
            >
              <LayoutTemplate className="w-3.5 h-3.5" style={{ color: 'var(--faiza-accent-text)' }} />
              <span>UI Lab</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setCallModeOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold faiza-theme-pill border hover:opacity-90 transition-opacity"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Neural Voice</span>
          </button>
        </div>
      </div>

      {/* Main Brain + Context View */}
      {!hasMessages ? (
        <div className="relative z-10 flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col items-center px-4 py-6 text-center">
          <div className="my-auto flex flex-col items-center w-full">
          {avatarMode === 'ultron' ? (
            <UltronCharacter
              state={jarvisState}
              audioLevel={audioLevel}
              isStreaming={isStreaming}
              isSpeaking={isSpeaking || jarvisState === 'SPEAKING'}
              hasError={Boolean(chatError)}
              successActive={ultronSuccessActive}
              settings={ultronSettings}
              heightCss={compactPreview ? '160px' : '280px'}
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
              sizePx={compactPreview ? 148 : 230}
              compactPreview={compactPreview}
              animationIntensity={preferences.animationIntensity}
              onClick={() => setCallModeOpen(true)}
            />
          ) : avatarMode === 'businessman' ? (
            <FaizaBusinessmanHologram
              state={jarvisState}
              emotion={currentEmotion}
              audioLevel={audioLevel}
              sizePx={compactPreview ? 148 : 230}
              compactPreview={compactPreview}
              animationIntensity={preferences.animationIntensity}
              onClick={() => setCallModeOpen(true)}
            />
          ) : avatarMode === 'islamic' ? (
            <FaizaIslamicHologram
              state={jarvisState}
              emotion={currentEmotion}
              audioLevel={audioLevel}
              sizePx={compactPreview ? 148 : 230}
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
              size={compactPreview ? 'md' : 'lg'}
              animationIntensity={preferences.animationIntensity}
              onClick={() => setCallModeOpen(true)}
            />
          )}
          <h1 className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-[0.18em] text-slate-900 dark:text-[#EAF0FA]">
            FAIZA NEURAL CORE
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-[#8E9BB2] max-w-lg">
            Synaptic memory retrieval, adaptive intelligence routing, and expressive voice intelligence.
          </p>

          {!compactPreview && (
            <div className="mt-6 w-full max-w-3xl grid grid-cols-1 md:grid-cols-3 gap-3 text-left">
              <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-[#101327]/90 border border-slate-200 dark:border-white/15 space-y-1.5">
                <p className="font-mono text-[11px]" style={{ color: 'var(--faiza-accent-2-text)' }}>MEMORY SYNAPSES</p>
                {memories.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                    No stored memories yet—chat naturally to build context.
                  </p>
                ) : (
                  memories.slice(0, 2).map((m) => (
                    <p key={m.id} className="text-xs text-slate-700 dark:text-[#EAF0FA] truncate">
                      · {m.title}
                    </p>
                  ))
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-[#101327]/90 border border-slate-200 dark:border-white/15 space-y-1.5">
                <p className="font-mono text-[11px]" style={{ color: 'var(--faiza-accent-text)' }}>ACTIVE CONTEXT</p>
                <p className="text-xs text-slate-700 dark:text-[#EAF0FA]">
                  Routing: {preferences.routingMode.toUpperCase()} · Language: {preferences.language}
                </p>
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                  {openTasksCount} pending tasks & reminders linked
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50/90 dark:bg-[#101327]/90 border border-slate-200 dark:border-white/15 space-y-1.5">
                <p className="font-mono text-[11px] text-[#F0A8D5]">EMOTIONAL CALIBRATION</p>
                <p className="text-xs text-slate-700 dark:text-[#EAF0FA]">
                  Warmth {preferences.warmth} · Empathy {preferences.empathy}
                </p>
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
                  Tone: {currentEmotion?.expression || 'Natural & Conversational'}
                </p>
              </div>
            </div>
          )}

          {!compactPreview && (
            <div className="mt-5 w-full max-w-3xl grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage({ text: prompt })}
                  className="p-3 rounded-xl bg-slate-50/85 dark:bg-[#101327]/85 border border-slate-200 dark:border-white/12 hover:border-[var(--faiza-accent)] text-xs text-slate-700 dark:text-[#8E9BB2] hover:text-slate-900 dark:hover:text-[#EAF0FA] transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex-1 flex flex-col min-h-0">
          <ChatStream
            onStartEdit={(msg) => {
              setEditingMessage(msg);
              setDraftText(msg.content);
            }}
          />
        </div>
      )}

      {!compactPreview && (
        <div className="relative z-10 shrink-0">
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
