import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  CheckCircle2,
  Compass,
  Cpu,
  Keyboard,
  MessageSquare,
  OctagonAlert,
  Radio,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { PermissionStatus } from '../../components/Automation/PermissionStatus.tsx';
import { UniversalPermissionCenter } from '../../components/Permissions/UniversalPermissionCenter.tsx';
import { KeyboardControlPanel } from '../../components/Automation/KeyboardControlPanel.tsx';
import { VoiceControlSettings } from '../../components/Automation/VoiceControlSettings.tsx';
import { AutomationMonitor } from '../../components/Automation/AutomationMonitor.tsx';
import { MobileSkillsPanel } from '../../components/Automation/MobileSkillsPanel.tsx';
import { UniversalAutoReplyDashboard } from '../../components/AutoReply/UniversalAutoReplyDashboard.tsx';
import { UniversalAutomationHub } from '../../components/Automation/UniversalHub/UniversalAutomationHub.tsx';
import { DeviceAutomationBridge } from '../../services/automation/DeviceAutomationBridge.ts';
import { apiClient } from '../../services/apiClient.ts';

type ControlTab = 'hub' | 'auto-reply' | 'permissions' | 'skills' | 'voice' | 'keyboard' | 'monitor';

export const MobileControlCenter: React.FC = () => {
  const { runDeviceCommand, emergencyStopAll, setActivePage } = useFaiza();
  const [tab, setTab] = useState<ControlTab>('hub');
  const [hubInitialScreen, setHubInitialScreen] = useState<'dashboard' | 'auto-reply' | 'permissions'>('dashboard');
  const [command, setCommand] = useState('');

  // Quick workflow states (require explicit confirmation, never auto-send)
  const [waContact, setWaContact] = useState('');
  const [waMessage, setWaMessage] = useState('');
  const [researchTopic, setResearchTopic] = useState('');

  // FAIZA Keyboard IME setup & preview state
  const [imeStatus, setImeStatus] = useState<{
    installed: boolean;
    enabled: boolean;
    selectedAsDefault: boolean;
  } | null>(null);
  const [imeDraft, setImeDraft] = useState('');
  const [imePreview, setImePreview] = useState<string | null>(null);
  const [imeBusy, setImeBusy] = useState(false);

  const loadImeStatus = useCallback(async () => {
    const st = await DeviceAutomationBridge.getKeyboardImeStatus();
    setImeStatus({
      installed: Boolean(st.installed),
      enabled: Boolean(st.enabled),
      selectedAsDefault: Boolean(st.selectedAsDefault),
    });
  }, []);

  useEffect(() => {
    if (tab === 'keyboard') {
      void loadImeStatus();
    }
  }, [tab, loadImeStatus]);

  useEffect(() => {
    const onOpenPermissionCenter = () => {
      setHubInitialScreen('permissions');
      setTab('hub');
    };
    const onOpenAutoReply = () => {
      setHubInitialScreen('auto-reply');
      setTab('hub');
    };
    window.addEventListener('faiza:open-permission-center', onOpenPermissionCenter);
    window.addEventListener('faiza:open-auto-reply', onOpenAutoReply);
    return () => {
      window.removeEventListener('faiza:open-permission-center', onOpenPermissionCenter);
      window.removeEventListener('faiza:open-auto-reply', onOpenAutoReply);
    };
  }, []);

  const handleRun = async (text?: string) => {
    const cmd = (text || command).trim();
    if (!cmd) return;
    if (!text) setCommand('');
    await runDeviceCommand(cmd, { speakFeedback: true });
  };

  const handleRunControlledWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waContact.trim() || !waMessage.trim()) return;
    const cmd = `Open WhatsApp and prepare a message for "${waContact.trim()}" saying "${waMessage.trim()}". Wait for my final confirmation before sending.`;
    await runDeviceCommand(cmd, { speakFeedback: true });
  };

  const handleRunWebResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = researchTopic.trim() || 'AI productivity trends 2026';
    await runDeviceCommand(`Open Chrome and search Google for "${q}"`, { speakFeedback: true });
  };

  const handleTestKeyboardAssist = async (
    action: 'grammar' | 'rewrite_friendly' | 'rewrite_formal' | 'translate_bn' | 'translate_en' | 'reply_suggestion'
  ) => {
    if (!imeDraft.trim() || imeBusy) return;
    setImeBusy(true);
    try {
      const res = await apiClient.assistKeyboardText({ text: imeDraft.trim(), action });
      setImePreview(res.suggestion);
    } finally {
      setImeBusy(false);
    }
  };

  return (
    <div className="flex-1 min-h-0 faiza-mobile-scroll p-3.5 sm:p-6 pb-[max(5.5rem,env(safe-area-inset-bottom))] space-y-5 bg-slate-50 dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-5 rounded-2xl border border-[#77DDF7]/30 bg-white dark:bg-[#0C1220]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-[#77DDF7]" />
            <h1 className="font-display text-lg sm:text-xl font-semibold">
              FAIZA Mobile Control Center
            </h1>
          </div>
          <p className="text-xs text-slate-600 dark:text-[#9AA8C7]">
            Autonomous Android Control, Bangla/Banglish Keyboard IME, Foreground Voice Intelligence, and Floating Companion.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActivePage('device')}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-white/15 text-xs font-medium hover:border-[#77DDF7]"
          >
            Remote Companion &amp; APK
          </button>
          <button
            type="button"
            onClick={() => void emergencyStopAll('Emergency Stop from Mobile Control Center')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500"
          >
            <OctagonAlert className="w-4 h-4" />
            <span>Emergency Stop</span>
          </button>
        </div>
      </div>

      {/* Natural Language Command Runner */}
      <section className="p-4 sm:p-5 rounded-2xl border border-[#77DDF7]/30 bg-white dark:bg-[#0C1220] space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Bot className="w-4 h-4 text-[#77DDF7]" />
          <span>Voice / Natural-Language Android Operator (English · বাংলা · Banglish)</span>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleRun();
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder='e.g. "Faiza, WhatsApp খুলে দাও", "উজ্জ্বলকে Hi লিখে দাও", "Chrome খুলে Google-এ সার্চ করো"...'
            className="flex-1 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/15 focus:outline-none focus:border-[#77DDF7]"
          />
          <button
            type="submit"
            disabled={!command.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#67DFFF] to-[#9870FF] text-[#070810] disabled:opacity-45"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Execute Command</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {[
            'Faiza, WhatsApp খুলে দাও',
            'উজ্জ্বলকে Hi লিখে দাও',
            'Chrome খুলে Google-এ সার্চ করো',
            'আগের লেখাটা মুছে নতুন করে লিখো',
            'এই স্ক্রিনটা দেখে আমাকে বুঝিয়ে বলো',
            'Open Wi-Fi settings',
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => void handleRun(preset)}
              className="px-2.5 py-1.5 rounded-lg text-[11px] border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#070911] hover:border-[#77DDF7]"
            >
              {preset}
            </button>
          ))}
        </div>
      </section>

      {/* Quick Workflows Strip */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <form
          onSubmit={(e) => void handleRunControlledWhatsApp(e)}
          className="p-4 rounded-2xl border border-emerald-500/30 bg-white dark:bg-[#0C1220] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold flex items-center gap-1.5 text-emerald-500">
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Controlled WhatsApp Flow</span>
            </h3>
            <span className="text-[10px] font-mono text-slate-500 dark:text-[#8E9BB2]">
              Confirm before send
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={waContact}
              onChange={(e) => setWaContact(e.target.value)}
              placeholder="Contact name..."
              className="px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/10"
            />
            <input
              type="text"
              value={waMessage}
              onChange={(e) => setWaMessage(e.target.value)}
              placeholder="Message draft..."
              className="px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/10"
            />
          </div>
          <button
            type="submit"
            disabled={!waContact.trim() || !waMessage.trim()}
            className="w-full py-2 rounded-lg text-xs font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 hover:bg-emerald-500/30 disabled:opacity-45"
          >
            Prepare WhatsApp Draft (Requires Approval)
          </button>
        </form>

        <form
          onSubmit={(e) => void handleRunWebResearch(e)}
          className="p-4 rounded-2xl border border-[#B78CFF]/30 bg-white dark:bg-[#0C1220] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold flex items-center gap-1.5 text-[#B78CFF]">
              <Compass className="w-3.5 h-3.5" />
              <span>Cross-App Web Research</span>
            </h3>
            <span className="text-[10px] font-mono text-slate-500 dark:text-[#8E9BB2]">
              Chrome + AI
            </span>
          </div>
          <input
            type="text"
            value={researchTopic}
            onChange={(e) => setResearchTopic(e.target.value)}
            placeholder="Topic to search in Chrome..."
            className="w-full px-3 py-2 rounded-lg text-xs bg-slate-100 dark:bg-[#070911] border border-slate-200 dark:border-white/10"
          />
          <button
            type="submit"
            className="w-full py-2 rounded-lg text-xs font-semibold bg-[#B78CFF]/20 text-[#B78CFF] border border-[#B78CFF]/40 hover:bg-[#B78CFF]/30"
          >
            Launch Chrome Research
          </button>
        </form>
      </section>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'hub', label: 'Universal Hub (12)', icon: Sparkles },
            { id: 'auto-reply', label: 'Auto Reply', icon: Bot },
            { id: 'permissions', label: 'Permissions & Safety', icon: ShieldCheck },
            { id: 'skills', label: 'Skills & Repos', icon: Cpu },
            { id: 'voice', label: 'Voice & Floating Orb', icon: Radio },
            { id: 'keyboard', label: 'Keyboard Control', icon: Keyboard },
            { id: 'monitor', label: 'Live Monitor & Logs', icon: Activity },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                active
                  ? 'border-[#67DFFF]/50 bg-[#67DFFF]/15 text-slate-900 dark:text-[#67DFFF]'
                  : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] text-slate-600 dark:text-[#9AA8C7] hover:border-[#77DDF7]/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      <section className="p-4 sm:p-5 rounded-2xl border border-cyan-400/20 bg-white dark:bg-[#070B16] space-y-5">
        {tab === 'hub' && <UniversalAutomationHub initialScreen={hubInitialScreen} />}
        {tab === 'auto-reply' && <UniversalAutoReplyDashboard />}
        {tab === 'permissions' && (
          <div className="space-y-6">
            <UniversalPermissionCenter />
            <div className="pt-5 border-t border-slate-200 dark:border-white/10">
              <PermissionStatus />
            </div>
          </div>
        )}
        {tab === 'skills' && <MobileSkillsPanel />}
        {tab === 'voice' && <VoiceControlSettings />}
        {tab === 'keyboard' && (
          <div className="space-y-5">
            {/* FAIZA Keyboard IME Setup & Safe Preview */}
            <div className="p-4 rounded-xl border border-[#77DDF7]/35 bg-slate-50 dark:bg-[#070911] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs sm:text-sm font-semibold flex items-center gap-1.5 text-[#77DDF7]">
                    <Keyboard className="w-4 h-4" />
                    <span>FAIZA System Keyboard (Android IME Setup)</span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-[#8E9BB2]">
                    Type across any app with English / বাংলা / Banglish layouts, voice dictation, and manual AI rewrite previews.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadImeStatus()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] border border-white/15 hover:border-[#77DDF7]"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Check Status</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                {[
                  { label: 'IME Service Bundled', ok: Boolean(imeStatus?.installed) },
                  { label: 'Enabled in Settings', ok: Boolean(imeStatus?.enabled) },
                  { label: 'Active Default IME', ok: Boolean(imeStatus?.selectedAsDefault) },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="px-3 py-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220] flex items-center justify-between"
                  >
                    <span className="text-slate-600 dark:text-[#9AA8C7]">{s.label}</span>
                    <span className={`font-mono font-semibold flex items-center gap-1 ${s.ok ? 'text-emerald-400' : 'text-amber-400'}`}>
                      {s.ok && <CheckCircle2 className="w-3.5 h-3.5" />}
                      {s.ok ? 'YES' : DeviceAutomationBridge.isNativeAndroid() ? 'NO' : 'APK ONLY'}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void DeviceAutomationBridge.openInputMethodSettings()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#77DDF7] text-[#070911]"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>Enable FAIZA Keyboard</span>
                </button>
                <button
                  type="button"
                  onClick={() => void DeviceAutomationBridge.openInputMethodPicker()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#B78CFF]/50 text-[#B78CFF] hover:bg-[#B78CFF]/10"
                >
                  <Keyboard className="w-3.5 h-3.5" />
                  <span>Switch Active Keyboard</span>
                </button>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2">
                <p className="text-xs font-medium text-slate-700 dark:text-[#EAF0FA] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#B78CFF]" />
                  <span>Test FAIZA Keyboard AI Assist (Preview Only)</span>
                </p>
                <textarea
                  rows={2}
                  value={imeDraft}
                  onChange={(e) => setImeDraft(e.target.value)}
                  placeholder="Enter text in English, বাংলা, or Banglish to test grammar, rewrite, or translation..."
                  className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#0C1220] border border-slate-200 dark:border-white/10"
                />
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'grammar', label: 'Grammar' },
                      { id: 'rewrite_friendly', label: 'Friendly' },
                      { id: 'rewrite_formal', label: 'Formal' },
                      { id: 'translate_bn', label: '→ বাংলা' },
                      { id: 'translate_en', label: '→ English' },
                      { id: 'reply_suggestion', label: 'Reply Idea' },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      disabled={imeBusy || !imeDraft.trim()}
                      onClick={() => void handleTestKeyboardAssist(btn.id)}
                      className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[#77DDF7]/35 bg-[#77DDF7]/10 text-[#0284C7] dark:text-[#77DDF7] disabled:opacity-45"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
                {imePreview && (
                  <div className="p-2.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-xs text-slate-800 dark:text-emerald-100 flex items-start justify-between gap-2">
                    <p className="whitespace-pre-wrap">{imePreview}</p>
                    <button
                      type="button"
                      onClick={() => setImePreview(null)}
                      className="text-[10px] font-mono text-slate-400 hover:text-white shrink-0"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            </div>

            <KeyboardControlPanel />
          </div>
        )}
        {tab === 'monitor' && <AutomationMonitor />}
      </section>
    </div>
  );
};
