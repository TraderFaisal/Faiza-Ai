import React from 'react';
import { CheckCircle2, Circle, Trash2 } from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { apiClient } from '../../services/apiClient.ts';

export const InsightPanel: React.FC = () => {
  const {
    health,
    jarvisState,
    currentEmotion,
    lastRoutingTier,
    preferences,
    memories,
    assistantItems,
    refreshAssistantItems,
    setActivePage,
  } = useFaiza();

  const toggleItem = async (id: string, current: boolean) => {
    await apiClient.updateAssistantItem(id, { completed: !current });
    await refreshAssistantItems();
  };

  const deleteItem = async (id: string) => {
    await apiClient.deleteAssistantItem(id);
    await refreshAssistantItems();
  };

  return (
    <aside className="hidden xl:flex w-80 shrink-0 flex-col border-l border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0C1220]/70 overflow-y-auto p-5 space-y-6">
      {/* JARVIS Status Engine */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-slate-500 dark:text-[#8E9BB2]">
            JARVIS Telemetry
          </h3>
          <span className="font-mono text-[11px] text-[#77DDF7]">{jarvisState}</span>
        </div>
        <div className="space-y-2 text-xs border-t border-slate-200 dark:border-white/10 pt-3">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-[#8E9BB2]">Gemini Core</span>
            <span
              className={`font-mono ${
                health?.geminiApi === 'CONNECTED'
                  ? 'text-emerald-600 dark:text-[#77DDF7]'
                  : 'text-rose-500'
              }`}
            >
              {health?.geminiApi || 'CHECKING'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-[#8E9BB2]">Brain Route</span>
            <span className="font-mono text-[#B78CFF]">
              {lastRoutingTier ? `${lastRoutingTier} (${preferences.routingMode.toUpperCase()})` : preferences.routingMode.toUpperCase()}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-[#8E9BB2]">Cloud SQL Vault</span>
            <span
              className={`font-mono ${
                health?.database === 'CONNECTED'
                  ? 'text-emerald-600 dark:text-[#77DDF7]'
                  : 'text-rose-500'
              }`}
            >
              {health?.database || 'CHECKING'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-[#8E9BB2]">Emotional Context</span>
            <span className="font-mono text-[#F0A8D5]">
              {currentEmotion?.emotion || 'Neutral'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-[#8E9BB2]">Silence Rule</span>
            <span className="font-mono text-slate-700 dark:text-[#EAF0FA]">
              {preferences.quietMode
                ? 'QUIET'
                : `${preferences.silenceBehavior} (${preferences.silenceTimeoutSec}s)`}
            </span>
          </div>
        </div>
      </section>

      {/* Personalization Summary */}
      <section className="space-y-2.5 border-t border-slate-200 dark:border-white/10 pt-5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-slate-500 dark:text-[#8E9BB2]">
            Personality Profile
          </h3>
          <button
            type="button"
            onClick={() => setActivePage('personality')}
            className="text-xs text-[#B78CFF] hover:underline"
          >
            Tune
          </button>
        </div>
        <div className="text-xs text-slate-600 dark:text-[#8E9BB2] space-y-1">
          <p>
            Warmth {preferences.warmth} · Empathy {preferences.empathy}
          </p>
          <p>
            Proactivity {preferences.proactivity} · Language {preferences.language}
          </p>
          <p>
            Voice {preferences.voiceId} ({preferences.voiceSpeed}x)
          </p>
        </div>
      </section>

      {/* Tasks & Reminders */}
      <section className="space-y-2.5 border-t border-slate-200 dark:border-white/10 pt-5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-slate-500 dark:text-[#8E9BB2]">
            Tasks & Reminders ({assistantItems.filter((i) => !i.completed).length})
          </h3>
          <button
            type="button"
            onClick={() => setActivePage('tasks')}
            className="text-xs text-[#77DDF7] hover:underline"
          >
            Open
          </button>
        </div>
        {assistantItems.length === 0 ? (
          <p className="text-xs text-slate-400 dark:text-[#8E9BB2]">
            Ask FAIZA to create a task, note, or reminder anytime.
          </p>
        ) : (
          <div className="space-y-2">
            {assistantItems.slice(0, 5).map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-2 p-2.5 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10"
              >
                <button
                  type="button"
                  onClick={() => void toggleItem(item.id, item.completed)}
                  aria-label="Toggle completed"
                  className="mt-0.5 text-[#77DDF7] shrink-0"
                >
                  {item.completed ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <Circle className="w-3.5 h-3.5" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <p
                    className={`text-xs font-medium truncate ${
                      item.completed
                        ? 'line-through text-slate-400 dark:text-[#8E9BB2]'
                        : 'text-slate-900 dark:text-[#EAF0FA]'
                    }`}
                  >
                    {item.title}
                  </p>
                  <p className="text-[11px] font-mono text-slate-400 dark:text-[#8E9BB2]">
                    {item.priority.toUpperCase()}
                    {item.dueAt ? ` · ${item.dueAt}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteItem(item.id)}
                  aria-label="Delete item"
                  className="text-slate-400 hover:text-rose-400 p-0.5 shrink-0"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Memory Insights */}
      <section className="space-y-2.5 border-t border-slate-200 dark:border-white/10 pt-5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold tracking-wider text-slate-500 dark:text-[#8E9BB2]">
            Memory Vault ({memories.length})
          </h3>
          <button
            type="button"
            onClick={() => setActivePage('memory')}
            className="text-xs text-[#B78CFF] hover:underline"
          >
            Manage
          </button>
        </div>
        {!preferences.memoryEnabled ? (
          <p className="text-xs text-slate-400 dark:text-[#8E9BB2]">
            Memory recording is paused.
          </p>
        ) : memories.length === 0 ? (
          <p className="text-xs text-slate-400 dark:text-[#8E9BB2]">
            Important preferences and goals appear here automatically.
          </p>
        ) : (
          <div className="space-y-2">
            {memories.slice(0, 3).map((m) => (
              <div
                key={m.id}
                className="p-2.5 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-white/10 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-900 dark:text-[#EAF0FA] truncate">
                    {m.title}
                  </span>
                  <span className="text-[10px] font-mono text-[#77DDF7] shrink-0">
                    {m.memoryType}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-[#8E9BB2] line-clamp-2">
                  {m.memoryContent}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </aside>
  );
};
