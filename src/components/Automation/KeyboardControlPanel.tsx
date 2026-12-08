import React, { useState } from 'react';
import {
  ClipboardCopy,
  ClipboardPaste,
  CornerDownLeft,
  Delete,
  Eraser,
  Keyboard,
  Lock,
  RefreshCw,
  Search,
  Send,
  Type,
} from 'lucide-react';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';
import type {
  ActiveFieldInspection,
  KeyboardEditMode,
  KeyboardEditResult,
} from '../../services/automation/types.ts';

export const KeyboardControlPanel: React.FC = () => {
  const [inspection, setInspection] = useState<ActiveFieldInspection | null>(null);
  const [inputText, setInputText] = useState('');
  const [submitOnSend, setSubmitOnSend] = useState(false);
  const [cursorIndex, setCursorIndex] = useState('0');
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<KeyboardEditResult | null>(null);

  const handleInspect = async () => {
    setBusy(true);
    try {
      const res = await DeviceAutomationBridge.inspectActiveField();
      setInspection(res);
    } finally {
      setBusy(false);
    }
  };

  const runEdit = async (mode: KeyboardEditMode, explicitText?: string) => {
    setBusy(true);
    try {
      const res = await DeviceAutomationBridge.keyboardEdit({
        mode,
        text: explicitText !== undefined ? explicitText : inputText,
        cursorPosition: Number(cursorIndex) || 0,
        submit: submitOnSend,
      });
      setLastResult(res);
      await handleInspect();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-[#EAF0FA] flex items-center gap-2">
            <Keyboard className="w-4 h-4 text-[#77DDF7]" />
            <span>FAIZA Keyboard &amp; Active Input Engine</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#8E9BB2]">
            Inspects the currently focused Android input field, supports English / বাংলা / Banglish typing, and verifies every edit against live node readback.
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleInspect()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#77DDF7]/45 bg-[#77DDF7]/10 text-[#0284C7] dark:text-[#77DDF7] text-xs font-semibold hover:bg-[#77DDF7]/20 disabled:opacity-50"
        >
          <Search className="w-3.5 h-3.5" />
          <span>Inspect Active Field</span>
        </button>
      </div>

      {inspection && (
        <div
          className={`p-3.5 rounded-xl border text-xs space-y-1.5 ${
            inspection.isPassword
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              : inspection.hasEditableField
                ? 'border-emerald-500/35 bg-emerald-500/5 text-slate-800 dark:text-[#EAF0FA]'
                : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold flex items-center gap-1.5">
              {inspection.isPassword && <Lock className="w-3.5 h-3.5 text-rose-400" />}
              {inspection.hasEditableField
                ? `Active App: ${inspection.activeAppName || inspection.activePackage || 'Unknown'}`
                : 'No Focused Editable Field'}
            </span>
            {inspection.hasEditableField && (
              <span className="font-mono text-[11px] text-[#77DDF7]">
                {inspection.isFocused ? 'FOCUSED' : 'VISIBLE EDITABLE'} · {inspection.textLength ?? 0} chars
              </span>
            )}
          </div>
          {inspection.hasEditableField ? (
            <p className="text-[11px] opacity-85">
              Hint: {inspection.fieldHint || 'None'} · Current text:{' '}
              <code className="font-mono">
                {inspection.isPassword ? '[PROTECTED PASSWORD FIELD]' : inspection.currentText || '(empty)'}
              </code>
            </p>
          ) : (
            <p className="text-[11px]">{inspection.reason}</p>
          )}
        </div>
      )}

      <div className="p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#070911] space-y-3">
        <textarea
          rows={3}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder="Type message in English, বাংলা, or Banglish (e.g., আমি এখন একটু ব্যস্ত আছি, পরে কথা বলি)..."
          className="w-full px-3 py-2.5 rounded-xl text-xs sm:text-sm bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-[#9AA8C7] cursor-pointer">
            <input
              type="checkbox"
              checked={submitOnSend}
              onChange={(e) => setSubmitOnSend(e.target.checked)}
              className="rounded border-white/20"
            />
            <span>Trigger IME Enter / Search after typing</span>
          </label>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-slate-500 dark:text-[#8E9BB2]">Cursor index:</span>
            <input
              type="number"
              min={0}
              value={cursorIndex}
              onChange={(e) => setCursorIndex(e.target.value)}
              className="w-16 px-2 py-1 rounded-lg bg-white dark:bg-[#0B1020] border border-slate-200 dark:border-white/15 text-xs font-mono"
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => void runEdit('set_cursor')}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-white/15 hover:border-[#77DDF7] text-[11px]"
            >
              Move
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            disabled={busy || !inputText}
            onClick={() => void runEdit('replace')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-gradient-to-r from-[#67DFFF] to-[#9870FF] text-[#070810] disabled:opacity-45"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Replace / Write Text</span>
          </button>
          <button
            type="button"
            disabled={busy || !inputText}
            onClick={() => void runEdit('append')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7] disabled:opacity-45"
          >
            <Type className="w-3.5 h-3.5 text-[#77DDF7]" />
            <span>Append</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runEdit('newline')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
          >
            <CornerDownLeft className="w-3.5 h-3.5" />
            <span>New Line</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runEdit('delete_last_word')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-amber-400"
          >
            <Delete className="w-3.5 h-3.5 text-amber-400" />
            <span>Delete Word</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runEdit('clear')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-rose-500/35 text-rose-400 hover:bg-rose-500/10"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Clear All</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runEdit('select_all')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Select All</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runEdit('copy')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
            <span>Copy</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runEdit('paste')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/15 hover:border-[#77DDF7]"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Paste</span>
          </button>
        </div>
      </div>

      {lastResult && (
        <div
          className={`p-3.5 rounded-xl border text-xs space-y-1 ${
            lastResult.success && lastResult.verified
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
          }`}
        >
          <div className="font-semibold">
            {lastResult.success && lastResult.verified
              ? `Verified (${lastResult.mode || 'edit'})`
              : 'Action Rejected / Unverified'}
          </div>
          <p className="text-[11px] opacity-90">{lastResult.reason}</p>
        </div>
      )}
    </div>
  );
};
