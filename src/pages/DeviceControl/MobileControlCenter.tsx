import React, { useState } from 'react';
import {
  Activity,
  Bot,
  Keyboard,
  OctagonAlert,
  Radio,
  Send,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { useFaiza } from '../../contexts/FaizaContext.tsx';
import { PermissionStatus } from '../../components/Automation/PermissionStatus.tsx';
import { KeyboardControlPanel } from '../../components/Automation/KeyboardControlPanel.tsx';
import { VoiceControlSettings } from '../../components/Automation/VoiceControlSettings.tsx';
import { AutomationMonitor } from '../../components/Automation/AutomationMonitor.tsx';

type ControlTab = 'permissions' | 'voice' | 'keyboard' | 'monitor';

export const MobileControlCenter: React.FC = () => {
  const { runDeviceCommand, emergencyStopAll, setActivePage } = useFaiza();
  const [tab, setTab] = useState<ControlTab>('permissions');
  const [command, setCommand] = useState('');

  const handleRun = async (text?: string) => {
    const cmd = (text || command).trim();
    if (!cmd) return;
    if (!text) setCommand('');
    await runDeviceCommand(cmd, { speakFeedback: true });
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-slate-50 dark:bg-[#070911] text-slate-900 dark:text-[#EAF0FA]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-5 rounded-2xl border border-[#77DDF7]/30 bg-white dark:bg-[#0C1220]">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-[#77DDF7]" />
            <h1 className="font-display text-lg sm:text-xl font-semibold">
              FAIZA Mobile Control Center
            </h1>
          </div>
          <p className="text-xs text-slate-600 dark:text-[#9AA8C7]">
            Autonomous Android Control, Bangla/Banglish Keyboard Engine, Foreground Voice Intelligence, and Floating Holographic Orb.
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

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'permissions', label: 'Permissions & Safety', icon: ShieldCheck },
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

      <section className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0C1220]">
        {tab === 'permissions' && <PermissionStatus />}
        {tab === 'voice' && <VoiceControlSettings />}
        {tab === 'keyboard' && <KeyboardControlPanel />}
        {tab === 'monitor' && <AutomationMonitor />}
      </section>
    </div>
  );
};
