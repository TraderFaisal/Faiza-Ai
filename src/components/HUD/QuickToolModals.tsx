import React, { useState } from 'react';
import {
  Bell,
  Calculator,
  CloudSun,
  Delete,
  ExternalLink,
  Globe,
  LayoutTemplate,
  Mail,
  Play,
  Plus,
  Search,
  Sliders,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';
import type { TaskPriority, YouTubeVideoResult } from '../../types/faiza.ts';

function evaluateMathExpression(expr: string): string {
  const sanitized = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '');
  if (!sanitized || !/^[0-9+\-*/().%]+$/.test(sanitized)) {
    throw new Error('Invalid expression');
  }
  // Tokenize & shunting-yard safe evaluator (no eval / Function)
  const tokens: string[] = [];
  let i = 0;
  while (i < sanitized.length) {
    const ch = sanitized[i];
    if (/[0-9.]/.test(ch)) {
      let num = ch;
      while (i + 1 < sanitized.length && /[0-9.]/.test(sanitized[i + 1])) {
        num += sanitized[++i];
      }
      tokens.push(num);
    } else if (
      ch === '-' &&
      (tokens.length === 0 || ['+', '-', '*', '/', '(', '%'].includes(tokens[tokens.length - 1]))
    ) {
      let num = '-';
      if (i + 1 < sanitized.length && /[0-9.]/.test(sanitized[i + 1])) {
        while (i + 1 < sanitized.length && /[0-9.]/.test(sanitized[i + 1])) {
          num += sanitized[++i];
        }
        tokens.push(num);
      } else {
        tokens.push('0', '-');
      }
    } else if ('+-*/()%'.includes(ch)) {
      tokens.push(ch);
    }
    i++;
  }

  const prec: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2 };
  const output: Array<number | string> = [];
  const ops: string[] = [];

  for (const tok of tokens) {
    if (!Number.isNaN(Number(tok)) && tok !== '') {
      output.push(Number(tok));
    } else if (tok === '(') {
      ops.push(tok);
    } else if (tok === ')') {
      while (ops.length && ops[ops.length - 1] !== '(') output.push(ops.pop()!);
      if (ops.pop() !== '(') throw new Error('Mismatched parentheses');
    } else {
      while (
        ops.length &&
        ops[ops.length - 1] !== '(' &&
        (prec[ops[ops.length - 1]] || 0) >= (prec[tok] || 0)
      ) {
        output.push(ops.pop()!);
      }
      ops.push(tok);
    }
  }
  while (ops.length) {
    const op = ops.pop()!;
    if (op === '(') throw new Error('Mismatched parentheses');
    output.push(op);
  }

  const stack: number[] = [];
  for (const item of output) {
    if (typeof item === 'number') {
      stack.push(item);
    } else {
      const b = stack.pop();
      const a = stack.pop();
      if (a === undefined || b === undefined) throw new Error('Syntax error');
      if (item === '+') stack.push(a + b);
      else if (item === '-') stack.push(a - b);
      else if (item === '*') stack.push(a * b);
      else if (item === '/') {
        if (b === 0) throw new Error('Cannot divide by zero');
        stack.push(a / b);
      } else if (item === '%') stack.push(a % b);
    }
  }
  if (stack.length !== 1 || !Number.isFinite(stack[0])) throw new Error('Invalid result');
  return String(Number(stack[0].toFixed(10)));
}

export const QuickToolModals: React.FC = () => {
  const {
    hudToolModal,
    setHudToolModal,
    setHudChatOpen,
    setActivePage,
    sendMessage,
    assistantItems,
    refreshAssistantItems,
    triggerAvatarGesture,
    playYouTubeTrack,
    openGmailHub,
    openPublicApisHub,
  } = useFaiza();

  // YouTube Finder state
  const [ytQuery, setYtQuery] = useState('');
  const [ytResults, setYtResults] = useState<YouTubeVideoResult[]>([]);
  const [ytSearching, setYtSearching] = useState(false);
  const [ytSearchError, setYtSearchError] = useState<string | null>(null);

  // Calculator state
  const [calcExpr, setCalcExpr] = useState('');
  const [calcResult, setCalcResult] = useState<string>('0');
  const [calcError, setCalcError] = useState<string | null>(null);

  // Reminder state
  const [remTitle, setRemTitle] = useState('');
  const [remDue, setRemDue] = useState('');
  const [remPriority, setRemPriority] = useState<TaskPriority>('medium');
  const [remSaving, setRemSaving] = useState(false);
  const [remSuccess, setRemSuccess] = useState<string | null>(null);

  if (!hudToolModal) return null;

  const close = () => setHudToolModal(null);

  const handleYouTubeSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? ytQuery).trim();
    if (!q || ytSearching) return;
    setYtSearching(true);
    setYtSearchError(null);
    try {
      const res = await apiClient.searchYouTube(q);
      setYtResults(res.videos || []);
      if (!res.videos || res.videos.length === 0) {
        setYtSearchError(res.error || 'No playable results returned. Use Open on YouTube below.');
      }
    } catch (err) {
      setYtSearchError(err instanceof Error ? err.message : 'YouTube search failed.');
    } finally {
      setYtSearching(false);
    }
  };

  const handleCalcButton = (val: string) => {
    setCalcError(null);
    if (val === 'C') {
      setCalcExpr('');
      setCalcResult('0');
      return;
    }
    if (val === 'BACK') {
      setCalcExpr((prev) => prev.slice(0, -1));
      return;
    }
    if (val === '=') {
      try {
        const res = evaluateMathExpression(calcExpr || calcResult);
        setCalcResult(res);
        setCalcExpr(res);
      } catch (err) {
        setCalcError(err instanceof Error ? err.message : 'Invalid math');
      }
      return;
    }
    setCalcExpr((prev) => prev + val);
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim() || remSaving) return;
    setRemSaving(true);
    setRemSuccess(null);
    try {
      await apiClient.createAssistantItem({
        itemType: 'reminder',
        title: remTitle.trim(),
        priority: remPriority,
        category: 'Reminder',
        dueAt: remDue ? new Date(remDue).toISOString() : null,
      });
      await refreshAssistantItems();
      setRemTitle('');
      setRemDue('');
      setRemSuccess('Reminder saved to your Task Center.');
    } finally {
      setRemSaving(false);
    }
  };

  const upcomingReminders = assistantItems
    .filter((i) => i.itemType === 'reminder' && !i.completed)
    .slice(0, 4);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="FAIZA Quick Tool"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md"
      onClick={close}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#77DDF7]/40 bg-[#0A1020]/95 text-[#EAF0FA] shadow-[0_0_50px_rgba(119,221,247,0.2)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-[#070B16]">
          <div className="flex items-center gap-2.5">
            {hudToolModal === 'youtube' && <Play className="w-4 h-4 text-rose-400" />}
            {hudToolModal === 'calculator' && <Calculator className="w-4 h-4 text-[#77DDF7]" />}
            {hudToolModal === 'reminder' && <Bell className="w-4 h-4 text-[#B78CFF]" />}
            {hudToolModal === 'tools' && <Wrench className="w-4 h-4 text-[#77DDF7]" />}
            <h2 className="font-display text-base font-semibold tracking-wide">
              {hudToolModal === 'youtube' && 'YouTube Video Finder'}
              {hudToolModal === 'calculator' && 'Quantum Calculator'}
              {hudToolModal === 'reminder' && 'Quick Reminder'}
              {hudToolModal === 'tools' && 'FAIZA Assistant Tools'}
            </h2>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[#8E9BB2] hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* YOUTUBE FINDER & PLAYER LAUNCHER */}
        {hudToolModal === 'youtube' && (
          <div className="p-5 space-y-4">
            <p className="text-xs text-[#8E9BB2]">
              Search real YouTube videos and play them directly inside FAIZA’s Media Player, or open on YouTube.
            </p>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8E9BB2]" />
                <input
                  type="text"
                  value={ytQuery}
                  onChange={(e) => setYtQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && ytQuery.trim()) {
                      void handleYouTubeSearch();
                    }
                  }}
                  placeholder="Search song, artist, or topic (e.g. Arijit Singh, Lo-Fi)..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#070911] border border-white/15 text-sm focus:outline-none focus:border-[#77DDF7]"
                />
              </div>
              <button
                type="button"
                disabled={!ytQuery.trim() || ytSearching}
                onClick={() => void handleYouTubeSearch()}
                className="px-4 py-2.5 rounded-xl text-xs font-medium bg-[#77DDF7] text-[#070911] disabled:opacity-40 shrink-0"
              >
                {ytSearching ? 'Searching...' : 'Search'}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['Lo-Fi Study Beats', 'Arijit Singh Hits', 'Bangla Acoustic Songs', 'Relaxing Rain Music'].map(
                (topic) => (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => {
                      setYtQuery(topic);
                      void handleYouTubeSearch(topic);
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] bg-white/5 border border-white/10 hover:border-[#77DDF7]/50 text-[#C8D3E6]"
                  >
                    {topic}
                  </button>
                )
              )}
            </div>

            {ytSearchError && <p className="text-xs text-amber-300">{ytSearchError}</p>}

            {ytResults.length > 0 && (
              <div className="max-h-56 overflow-y-auto rounded-xl border border-white/10 bg-[#070911] divide-y divide-white/10">
                {ytResults.map((video) => (
                  <button
                    key={video.videoId}
                    type="button"
                    onClick={() => {
                      playYouTubeTrack(video, ytResults, ytQuery.trim());
                      close();
                    }}
                    className="w-full p-2.5 flex items-center gap-3 text-left hover:bg-white/5 transition-colors"
                  >
                    {video.thumbnailUrl ? (
                      <img
                        src={video.thumbnailUrl}
                        alt={video.title}
                        className="w-16 h-10 object-cover rounded-lg border border-white/10 shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-10 rounded-lg border border-white/10 bg-white/5 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-white line-clamp-1">{video.title}</p>
                      <p className="text-[11px] text-[#8E9BB2] truncate">
                        {video.channel}
                        {video.duration ? ` · ${video.duration}` : ''}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] bg-[#77DDF7]/15 text-[#77DDF7] shrink-0">
                      <Play className="w-3 h-3 fill-current" />
                      Play
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <a
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(ytQuery.trim() || 'trending music')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open on YouTube</span>
              </a>
              <button
                type="button"
                disabled={!ytQuery.trim()}
                onClick={() => {
                  const q = ytQuery.trim();
                  close();
                  void sendMessage({ text: `Play "${q}" on YouTube` });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-[#B78CFF] text-[#070911] disabled:opacity-40"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Ask FAIZA to Play</span>
              </button>
            </div>
          </div>
        )}

        {/* CALCULATOR */}
        {hudToolModal === 'calculator' && (
          <div className="p-5 space-y-4">
            <div className="p-4 rounded-xl bg-[#070911] border border-white/10 text-right space-y-1">
              <p className="font-mono text-xs text-[#8E9BB2] min-h-[1rem] truncate">
                {calcExpr || '0'}
              </p>
              <p className="font-mono text-2xl font-semibold text-[#77DDF7] truncate">
                {calcResult}
              </p>
              {calcError && <p className="text-[11px] text-rose-400">{calcError}</p>}
            </div>

            <div className="grid grid-cols-4 gap-2 font-mono text-sm">
              {['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '-', '1', '2', '3', '+', '0', '.', 'BACK', '='].map(
                (btn) => (
                  <button
                    key={btn}
                    type="button"
                    onClick={() => handleCalcButton(btn)}
                    className={`h-11 rounded-xl border font-medium flex items-center justify-center transition-colors ${
                      btn === '='
                        ? 'bg-gradient-to-r from-[#77DDF7] to-[#B78CFF] text-[#070911] border-transparent font-bold'
                        : btn === 'C'
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30 hover:bg-rose-500/25'
                          : ['+', '-', '×', '÷', '(', ')'].includes(btn)
                            ? 'bg-[#17112A] text-[#B78CFF] border-[#B78CFF]/30 hover:border-[#77DDF7]/60'
                            : 'bg-[#0E1528] text-[#EAF0FA] border-white/10 hover:border-[#77DDF7]/40'
                    }`}
                  >
                    {btn === 'BACK' ? <Delete className="w-4 h-4" /> : btn}
                  </button>
                )
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  const target = calcExpr || calcResult;
                  close();
                  setHudChatOpen(true);
                  void sendMessage({ text: `Calculate and explain step by step: ${target}` });
                }}
                className="inline-flex items-center gap-1.5 text-xs text-[#77DDF7] hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Send calculation to FAIZA</span>
              </button>
            </div>
          </div>
        )}

        {/* SET REMINDER */}
        {hudToolModal === 'reminder' && (
          <div className="p-5 space-y-4">
            <form onSubmit={(e) => void handleCreateReminder(e)} className="space-y-3">
              <div>
                <label className="block text-[11px] font-mono text-[#8E9BB2] mb-1">
                  REMINDER TITLE
                </label>
                <input
                  type="text"
                  required
                  value={remTitle}
                  onChange={(e) => setRemTitle(e.target.value)}
                  placeholder="e.g. Call client, Take medicine, Review PR..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#070911] border border-white/15 text-sm focus:outline-none focus:border-[#B78CFF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono text-[#8E9BB2] mb-1">
                    DATE & TIME
                  </label>
                  <input
                    type="datetime-local"
                    value={remDue}
                    onChange={(e) => setRemDue(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#070911] border border-white/15 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono text-[#8E9BB2] mb-1">
                    PRIORITY
                  </label>
                  <select
                    value={remPriority}
                    onChange={(e) => setRemPriority(e.target.value as TaskPriority)}
                    className="w-full px-3 py-2 rounded-xl bg-[#070911] border border-white/15 text-xs"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              {remSuccess && <p className="text-xs text-emerald-400">{remSuccess}</p>}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => {
                    close();
                    setActivePage('tasks');
                  }}
                  className="text-xs text-[#77DDF7] hover:underline"
                >
                  Open Task Center
                </button>
                <button
                  type="submit"
                  disabled={remSaving || !remTitle.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium bg-[#B78CFF] text-[#070911] disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{remSaving ? 'Saving...' : 'Save Reminder'}</span>
                </button>
              </div>
            </form>

            {upcomingReminders.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <p className="font-mono text-[11px] text-[#8E9BB2]">ACTIVE REMINDERS</p>
                <div className="space-y-1.5">
                  {upcomingReminders.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#070911] border border-white/10 text-xs"
                    >
                      <span className="truncate">{r.title}</span>
                      {r.dueAt && (
                        <span className="font-mono text-[10px] text-[#F0A8D5] shrink-0 ml-2">
                          {new Date(r.dueAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TOOLS HUB */}
        {hudToolModal === 'tools' && (
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  close();
                  setHudChatOpen(true);
                  void sendMessage({
                    text: 'Search the web for today’s top global & tech highlights.',
                    useWebSearch: true,
                  });
                }}
                className="p-3 rounded-xl bg-[#070911] border border-white/10 hover:border-[#77DDF7]/60 text-left space-y-1.5 transition-colors"
              >
                <Globe className="w-5 h-5 text-[#77DDF7]" />
                <p className="text-xs font-medium">Search Web</p>
                <p className="text-[11px] text-[#8E9BB2]">Live Google grounding</p>
              </button>

              <button
                type="button"
                onClick={() => setHudToolModal('youtube')}
                className="p-3 rounded-xl bg-[#070911] border border-white/10 hover:border-rose-400/60 text-left space-y-1.5 transition-colors"
              >
                <Play className="w-5 h-5 text-rose-400" />
                <p className="text-xs font-medium">Open YouTube</p>
                <p className="text-[11px] text-[#8E9BB2]">Search & find videos</p>
              </button>

              <button
                type="button"
                onClick={() => setHudToolModal('calculator')}
                className="p-3 rounded-xl bg-[#070911] border border-white/10 hover:border-[#77DDF7]/60 text-left space-y-1.5 transition-colors"
              >
                <Calculator className="w-5 h-5 text-[#77DDF7]" />
                <p className="text-xs font-medium">Calculator</p>
                <p className="text-[11px] text-[#8E9BB2]">Instant math engine</p>
              </button>

              <button
                type="button"
                onClick={() => setHudToolModal('reminder')}
                className="p-3 rounded-xl bg-[#070911] border border-white/10 hover:border-[#B78CFF]/60 text-left space-y-1.5 transition-colors"
              >
                <Bell className="w-5 h-5 text-[#B78CFF]" />
                <p className="text-xs font-medium">Set Reminder</p>
                <p className="text-[11px] text-[#8E9BB2]">Cloud SQL scheduled</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  close();
                  setHudChatOpen(true);
                  void sendMessage({
                    text: 'Check today’s weather forecast for Dhaka and give me a quick summary.',
                  });
                }}
                className="p-3 rounded-xl bg-[#070911] border border-white/10 hover:border-amber-400/60 text-left space-y-1.5 transition-colors"
              >
                <CloudSun className="w-5 h-5 text-amber-300" />
                <p className="text-xs font-medium">Live Weather</p>
                <p className="text-[11px] text-[#8E9BB2]">Real-time forecast</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  close();
                  openGmailHub('compose');
                }}
                className="p-3 rounded-xl bg-[#070911] border border-white/10 hover:border-[#77DDF7]/60 text-left space-y-1.5 transition-colors"
              >
                <Mail className="w-5 h-5 text-[#77DDF7]" />
                <p className="text-xs font-medium">Gmail &amp; AI Mail</p>
                <p className="text-[11px] text-[#8E9BB2]">Compose, read &amp; send</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  close();
                  openPublicApisHub();
                }}
                className="p-3 rounded-xl bg-[#070911] border border-white/10 hover:border-[#77DDF7]/60 text-left space-y-1.5 transition-colors"
              >
                <Globe className="w-5 h-5 text-[#77DDF7]" />
                <p className="text-xs font-medium">Public APIs</p>
                <p className="text-[11px] text-[#8E9BB2]">Discover, test &amp; integrate</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  close();
                  setActivePage('designlab');
                }}
                className="p-3 rounded-xl bg-[#070911] border border-white/10 hover:border-[#B78CFF]/60 text-left space-y-1.5 transition-colors"
              >
                <LayoutTemplate className="w-5 h-5 text-[#F0A8D5]" />
                <p className="text-xs font-medium">UI Design Lab</p>
                <p className="text-[11px] text-[#8E9BB2]">Switch HUD themes</p>
              </button>
            </div>

            <div className="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  close();
                  setActivePage('personality');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs border border-white/15 hover:border-[#B78CFF]/50"
              >
                <Sliders className="w-3.5 h-3.5 text-[#B78CFF]" />
                <span>Personality Studio</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerAvatarGesture('greeting', 3400);
                    close();
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs bg-[#17112A] border border-[#77DDF7]/40 text-[#77DDF7]"
                >
                  Wave Hi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerAvatarGesture('farewell', 3400);
                    close();
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs bg-[#17112A] border border-[#B78CFF]/40 text-[#B78CFF]"
                >
                  Wave Bye
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
