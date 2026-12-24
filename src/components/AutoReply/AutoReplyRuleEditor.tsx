import React, { useState } from 'react';
import {
  Clock,
  Lock,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { AUTO_REPLY_APP_REGISTRY } from '../../services/autoReply/appRegistry.ts';
import { Time12HourPicker } from '../Common/Time12HourPicker.tsx';
import { formatTime12h } from '../../utils/timeFormat.ts';
import type {
  AutoReplyContactRule,
  AutoReplyKeywordRule,
  AutoReplyLanguage,
  AutoReplyPersonality,
  AutoReplyRules,
} from '../../types/autoReply.ts';

interface AutoReplyRuleEditorProps {
  rules: AutoReplyRules;
  onUpdate: (patch: Partial<AutoReplyRules>) => Promise<void> | void;
}

const LANGUAGES: Array<{ id: AutoReplyLanguage; label: string; hint: string }> = [
  { id: 'bangla', label: 'বাংলা', hint: 'Bengali script' },
  { id: 'banglish', label: 'Banglish', hint: 'Bengali in Latin letters' },
  { id: 'english', label: 'English', hint: 'Clear English' },
];

const PERSONALITIES: Array<{
  id: AutoReplyPersonality;
  label: string;
  desc: string;
  restricted?: boolean;
}> = [
  { id: 'normal', label: 'Normal', desc: 'Polite, neutral, everyday replies' },
  { id: 'friendly', label: 'Friendly', desc: 'Warm and approachable tone' },
  { id: 'professional', label: 'Professional', desc: 'Formal and courteous' },
  { id: 'girlfriend', label: 'Girlfriend', desc: 'Sweet, caring companion tone' },
  { id: 'business_assistant', label: 'Business Assistant', desc: 'Executive follow-up without commitments' },
  { id: 'savage', label: 'Savage', desc: 'Playful roast (disabled by default)', restricted: true },
];

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const AutoReplyRuleEditor: React.FC<AutoReplyRuleEditorProps> = ({ rules, onUpdate }) => {
  const [contactName, setContactName] = useState('');
  const [contactAppId, setContactAppId] = useState('all');
  const [contactMode, setContactMode] = useState<'allow' | 'block'>('block');
  const [contactCustom, setContactCustom] = useState('');

  const [keyword, setKeyword] = useState('');
  const [keywordMatch, setKeywordMatch] = useState<'contains' | 'exact'>('contains');
  const [keywordAction, setKeywordAction] = useState<'custom_reply' | 'ignore' | 'ai_reply'>('custom_reply');
  const [keywordReply, setKeywordReply] = useState('');

  const [knownText, setKnownText] = useState('');

  const addContactRule = () => {
    const clean = contactName.trim();
    if (!clean) return;
    const item: AutoReplyContactRule = {
      id: `cr_${Date.now()}`,
      contactName: clean,
      appId: contactAppId,
      mode: contactMode,
      customReply: contactCustom.trim() || undefined,
    };
    void onUpdate({ contactRules: [item, ...rules.contactRules] });
    setContactName('');
    setContactCustom('');
  };

  const removeContactRule = (id: string) => {
    void onUpdate({ contactRules: rules.contactRules.filter((c) => c.id !== id) });
  };

  const addKeywordRule = () => {
    const clean = keyword.trim();
    if (!clean) return;
    const item: AutoReplyKeywordRule = {
      id: `kw_${Date.now()}`,
      keyword: clean,
      matchType: keywordMatch,
      appId: 'all',
      action: keywordAction,
      replyText: keywordAction === 'custom_reply' ? keywordReply.trim() : undefined,
      enabled: true,
    };
    void onUpdate({ keywordRules: [item, ...rules.keywordRules] });
    setKeyword('');
    setKeywordReply('');
  };

  const removeKeywordRule = (id: string) => {
    void onUpdate({ keywordRules: rules.keywordRules.filter((k) => k.id !== id) });
  };

  const toggleDay = (day: number) => {
    const exists = rules.workingHours.days.includes(day);
    const nextDays = exists
      ? rules.workingHours.days.filter((d) => d !== day)
      : [...rules.workingHours.days, day].sort((a, b) => a - b);
    void onUpdate({ workingHours: { ...rules.workingHours, days: nextDays } });
  };

  const addKnownContact = () => {
    const clean = knownText.trim();
    if (!clean) return;
    void onUpdate({
      knownContacts: Array.from(new Set([...rules.knownContacts, clean])),
    });
    setKnownText('');
  };

  return (
    <div className="space-y-5 text-slate-100">
      {/* Language & Personality */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-[#0D0A0E] border border-red-500/25 space-y-3">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-red-400" />
            <span>Reply Language & Mode</span>
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {LANGUAGES.map((lang) => {
              const active = rules.language === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => void onUpdate({ language: lang.id })}
                  className={`min-h-[44px] px-2.5 py-2 rounded-lg border text-left transition-colors ${
                    active
                      ? 'border-red-500 bg-red-500/20 text-white'
                      : 'border-white/10 bg-black/40 text-slate-300 hover:border-red-500/40'
                  }`}
                >
                  <div className="text-xs font-semibold">{lang.label}</div>
                  <div className="text-[10px] text-slate-400">{lang.hint}</div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => void onUpdate({ replyMode: 'ai' })}
              className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold ${
                rules.replyMode === 'ai'
                  ? 'border-red-500 bg-red-500/20 text-white'
                  : 'border-white/10 bg-black/40 text-slate-300'
              }`}
            >
              AI Smart Reply
            </button>
            <button
              type="button"
              onClick={() => void onUpdate({ replyMode: 'custom_only' })}
              className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs font-semibold ${
                rules.replyMode === 'custom_only'
                  ? 'border-red-500 bg-red-500/20 text-white'
                  : 'border-white/10 bg-black/40 text-slate-300'
              }`}
            >
              Custom Reply Only
            </button>
          </div>

          <div className="space-y-1">
            <label className="text-[11px] text-slate-400 block">
              Default Custom Reply (used in Custom mode or fallback)
            </label>
            <textarea
              rows={2}
              value={rules.defaultCustomReply}
              onChange={(e) => void onUpdate({ defaultCustomReply: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-red-500"
            />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0D0A0E] border border-red-500/25 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">AI Personality Selector</h3>
            <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={rules.allowSavageMode}
                onChange={(e) =>
                  void onUpdate({
                    allowSavageMode: e.target.checked,
                    personality: !e.target.checked && rules.personality === 'savage' ? 'normal' : rules.personality,
                  })
                }
                className="accent-red-500"
              />
              <span>Unlock Savage Mode</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PERSONALITIES.map((p) => {
              const locked = Boolean(p.restricted && !rules.allowSavageMode);
              const active = rules.personality === p.id && !locked;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={locked}
                  onClick={() => void onUpdate({ personality: p.id })}
                  className={`min-h-[44px] px-3 py-2 rounded-lg border text-left transition-colors ${
                    locked
                      ? 'border-white/5 bg-black/25 text-slate-500 cursor-not-allowed'
                      : active
                        ? 'border-red-500 bg-red-500/20 text-white'
                        : 'border-white/10 bg-black/40 text-slate-300 hover:border-red-500/40'
                  }`}
                >
                  <div className="text-xs font-semibold flex items-center gap-1.5">
                    {locked && <Lock className="w-3 h-3" />}
                    <span>{p.label}</span>
                  </div>
                  <div className="text-[10px] text-slate-400">{p.desc}</div>
                </button>
              );
            })}
          </div>
          {rules.allowSavageMode && (
            <p className="text-[11px] text-amber-300 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>Savage mode uses playful roasts only. Never use with clients or emergency contacts.</span>
            </p>
          )}
        </div>
      </div>

      {/* Safety Guards, Rate Limits & Retention */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-[#0D0A0E] border border-red-500/25 space-y-3">
          <h3 className="text-sm font-semibold text-white">Safety, Privacy & Loop Guards</h3>
          <div className="space-y-2.5 text-xs">
            {(
              [
                {
                  key: 'manualApprovalMode',
                  label: 'Manual Approval Mode (recommended)',
                  hint: 'Saves replies as Pending Drafts for your review before sending.',
                },
                {
                  key: 'ignoreGroupChats',
                  label: 'Ignore Group Chats (default on)',
                  hint: 'Prevents noisy replies inside WhatsApp, Telegram, or Messenger groups.',
                },
                {
                  key: 'ignoreOtpAndSecurity',
                  label: 'Block OTP, Bank & Security Codes',
                  hint: 'Never sends verification, PIN, CVV, password, or bank alerts to AI.',
                },
                {
                  key: 'ignoreSpamAndSuspicious',
                  label: 'Skip Spam & Suspicious Messages',
                  hint: 'Filters phishing links, lottery claims, and urgent scam alerts.',
                },
                {
                  key: 'preventAutomatedLoops',
                  label: 'Prevent Automated Reply Loops',
                  hint: 'Ignores out-of-office and other auto-responder messages.',
                },
                {
                  key: 'ignoreUnknownContacts',
                  label: 'Ignore Unknown Contacts',
                  hint: 'Only reply to senders on your allowlist or explicit contact rules.',
                },
              ] as const
            ).map((item) => (
              <label key={item.key} className="flex items-start justify-between gap-3 cursor-pointer">
                <div>
                  <div className="font-medium text-slate-100">{item.label}</div>
                  <div className="text-[11px] text-slate-400">{item.hint}</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(rules[item.key])}
                  onChange={(e) => void onUpdate({ [item.key]: e.target.checked })}
                  className="mt-1 h-4 w-4 accent-red-500 shrink-0"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0D0A0E] border border-red-500/25 space-y-4">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-red-400" />
            <span>Working Hours, Rate Limits & Retention</span>
          </h3>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400 block">Cooldown (sec)</span>
              <input
                type="number"
                min={5}
                max={3600}
                value={rules.cooldownSeconds}
                onChange={(e) => void onUpdate({ cooldownSeconds: Number(e.target.value) })}
                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 tabular-nums text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400 block">Max / Chat</span>
              <input
                type="number"
                min={1}
                max={50}
                value={rules.maxRepliesPerConversation}
                onChange={(e) => void onUpdate({ maxRepliesPerConversation: Number(e.target.value) })}
                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 tabular-nums text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] text-slate-400 block">Retention (days)</span>
              <input
                type="number"
                min={1}
                max={90}
                value={rules.retentionDays}
                onChange={(e) => void onUpdate({ retentionDays: Number(e.target.value) })}
                className="w-full min-h-[40px] px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 tabular-nums text-white"
              />
            </label>
          </div>

          <div className="space-y-2 pt-1 border-t border-white/10">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={rules.workingHours.enabled}
                  onChange={(e) =>
                    void onUpdate({ workingHours: { ...rules.workingHours, enabled: e.target.checked } })
                  }
                  className="h-4 w-4 accent-red-500"
                />
                <span className="font-medium text-white">Enable Working Hours Schedule (UTC+6 · 12h)</span>
              </label>
              <span className="font-mono text-[10px] text-red-300 tabular-nums">
                Now: {formatTime12h(new Date(), { includeZone: true })}
              </span>
            </div>
            {rules.workingHours.enabled && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <Time12HourPicker
                    label="Start Time"
                    hour24={rules.workingHours.startHour}
                    minute={rules.workingHours.startMinute}
                    theme="crimson"
                    zoneBadge="UTC+6"
                    onChange={({ hour24, minute }) =>
                      void onUpdate({
                        workingHours: {
                          ...rules.workingHours,
                          startHour: hour24,
                          startMinute: minute,
                        },
                      })
                    }
                  />
                  <Time12HourPicker
                    label="End Time"
                    hour24={rules.workingHours.endHour}
                    minute={rules.workingHours.endMinute}
                    theme="crimson"
                    zoneBadge="UTC+6"
                    onChange={({ hour24, minute }) =>
                      void onUpdate({
                        workingHours: {
                          ...rules.workingHours,
                          endHour: hour24,
                          endMinute: minute,
                        },
                      })
                    }
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {DAY_LABELS.map((label, idx) => {
                    const active = rules.workingHours.days.includes(idx);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleDay(idx)}
                        className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-medium ${
                          active
                            ? 'border-red-500 bg-red-500/20 text-white'
                            : 'border-white/10 bg-black/40 text-slate-400'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {rules.ignoreUnknownContacts && (
            <div className="space-y-2 pt-2 border-t border-white/10">
              <div className="text-xs font-medium text-white">Known Contacts Allowlist</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={knownText}
                  onChange={(e) => setKnownText(e.target.value)}
                  placeholder="Exact sender display name..."
                  className="flex-1 min-h-[40px] px-2.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={addKnownContact}
                  className="min-h-[40px] px-3 rounded-lg bg-red-600/80 hover:bg-red-600 text-xs font-semibold text-white"
                >
                  Add
                </button>
              </div>
              {rules.knownContacts.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {rules.knownContacts.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() =>
                        void onUpdate({
                          knownContacts: rules.knownContacts.filter((x) => x !== c),
                        })
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-white/15 bg-black/40 text-[11px] text-slate-200 hover:border-red-500"
                    >
                      <span>{c}</span>
                      <span className="text-red-400">×</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Per-Contact Rules */}
      <div className="p-4 rounded-xl bg-[#0D0A0E] border border-red-500/25 space-y-3">
        <h3 className="text-sm font-semibold text-white">Per-Contact Rules (Allow / Block / Custom Reply)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="Contact name..."
            className="min-h-[44px] px-3 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
          />
          <select
            value={contactAppId}
            onChange={(e) => setContactAppId(e.target.value)}
            className="min-h-[44px] px-3 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
          >
            <option value="all">All Apps</option>
            {AUTO_REPLY_APP_REGISTRY.map((app) => (
              <option key={app.id} value={app.id}>
                {app.name}
              </option>
            ))}
          </select>
          <select
            value={contactMode}
            onChange={(e) => setContactMode(e.target.value as 'allow' | 'block')}
            className="min-h-[44px] px-3 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
          >
            <option value="block">Block Auto Reply</option>
            <option value="allow">Always Allow</option>
          </select>
          <button
            type="button"
            onClick={addContactRule}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white"
          >
            <Plus className="w-4 h-4" />
            <span>Add Contact Rule</span>
          </button>
        </div>
        {contactMode === 'allow' && (
          <input
            type="text"
            value={contactCustom}
            onChange={(e) => setContactCustom(e.target.value)}
            placeholder="Optional custom reply for this contact (leave blank for AI)..."
            className="w-full min-h-[40px] px-3 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
          />
        )}
        {rules.contactRules.length > 0 && (
          <div className="divide-y divide-white/10 border border-white/10 rounded-lg overflow-hidden">
            {rules.contactRules.map((cr) => (
              <div key={cr.id} className="px-3 py-2.5 flex items-center justify-between gap-2 bg-black/30 text-xs">
                <div className="min-w-0 flex items-center gap-2">
                  {cr.mode === 'allow' ? (
                    <UserCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <UserX className="w-4 h-4 text-red-400 shrink-0" />
                  )}
                  <div className="truncate">
                    <span className="font-semibold text-white">{cr.contactName}</span>
                    <span className="text-slate-400 ml-2">({cr.appId === 'all' ? 'All Apps' : cr.appId})</span>
                    {cr.customReply && <div className="text-[11px] text-slate-400 truncate">Reply: {cr.customReply}</div>}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeContactRule(cr.id)}
                  className="p-2 text-slate-400 hover:text-red-400"
                  aria-label="Remove contact rule"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Keyword Rules */}
      <div className="p-4 rounded-xl bg-[#0D0A0E] border border-red-500/25 space-y-3">
        <h3 className="text-sm font-semibold text-white">Keyword Rules</h3>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Keyword (e.g. price, urgent)..."
            className="min-h-[44px] px-3 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
          />
          <select
            value={keywordMatch}
            onChange={(e) => setKeywordMatch(e.target.value as 'contains' | 'exact')}
            className="min-h-[44px] px-3 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
          >
            <option value="contains">Contains</option>
            <option value="exact">Exact Match</option>
          </select>
          <select
            value={keywordAction}
            onChange={(e) => setKeywordAction(e.target.value as 'custom_reply' | 'ignore' | 'ai_reply')}
            className="min-h-[44px] px-3 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
          >
            <option value="custom_reply">Custom Reply</option>
            <option value="ignore">Ignore Message</option>
            <option value="ai_reply">Use AI Reply</option>
          </select>
          <button
            type="button"
            onClick={addKeywordRule}
            className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white"
          >
            <Plus className="w-4 h-4" />
            <span>Add Keyword</span>
          </button>
        </div>
        {keywordAction === 'custom_reply' && (
          <input
            type="text"
            value={keywordReply}
            onChange={(e) => setKeywordReply(e.target.value)}
            placeholder="Reply text when this keyword matches..."
            className="w-full min-h-[40px] px-3 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
          />
        )}
        {rules.keywordRules.length > 0 && (
          <div className="divide-y divide-white/10 border border-white/10 rounded-lg overflow-hidden">
            {rules.keywordRules.map((kw) => (
              <div key={kw.id} className="px-3 py-2.5 flex items-center justify-between gap-2 bg-black/30 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-white">&quot;{kw.keyword}&quot;</span>
                  <span className="text-slate-400 ml-2">
                    {kw.matchType} → {kw.action.replace('_', ' ')}
                  </span>
                  {kw.replyText && <div className="text-[11px] text-slate-400 truncate">{kw.replyText}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => removeKeywordRule(kw.id)}
                  className="p-2 text-slate-400 hover:text-red-400"
                  aria-label="Remove keyword rule"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
