import React from 'react';
import type { RetroClockFormat, RetroStatusBarConfig } from '../../types/retroSms.ts';

interface StatusBarEditorProps {
  statusBar: RetroStatusBarConfig;
  onChange: (patch: Partial<RetroStatusBarConfig>) => void;
}

const ToggleRow: React.FC<{
  label: string;
  checked: boolean;
  onToggle: () => void;
}> = ({ label, checked, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs transition-colors min-h-[42px] ${
      checked
        ? 'bg-[#FF9900]/12 border-[#FF9900]/60 text-white'
        : 'bg-neutral-900 border-white/10 text-neutral-400 hover:text-neutral-200'
    }`}
  >
    <span>{label}</span>
    <span className="font-mono text-[11px]">{checked ? 'Shown' : 'Hidden'}</span>
  </button>
);

export const StatusBarEditor: React.FC<StatusBarEditorProps> = ({ statusBar, onChange }) => {
  const formats: RetroClockFormat[] = ['24h', '12h'];

  return (
    <div className="space-y-4">
      <ToggleRow
        label="Entire Status Bar"
        checked={statusBar.visible}
        onToggle={() => onChange({ visible: !statusBar.visible })}
      />

      <div className="grid grid-cols-2 gap-2">
        <ToggleRow
          label="Signal Icon"
          checked={statusBar.showSignal}
          onToggle={() => onChange({ showSignal: !statusBar.showSignal })}
        />
        <ToggleRow
          label="SMS Icon"
          checked={statusBar.showMessage}
          onToggle={() => onChange({ showMessage: !statusBar.showMessage })}
        />
        <ToggleRow
          label="Network Tag"
          checked={statusBar.showNetwork}
          onToggle={() => onChange({ showNetwork: !statusBar.showNetwork })}
        />
        <ToggleRow
          label="Battery Icon"
          checked={statusBar.showBattery}
          onToggle={() => onChange({ showBattery: !statusBar.showBattery })}
        />
        <ToggleRow
          label="Battery %"
          checked={statusBar.showBatteryPercent}
          onToggle={() => onChange({ showBatteryPercent: !statusBar.showBatteryPercent })}
        />
        <ToggleRow
          label="Digital Clock"
          checked={statusBar.showClock}
          onToggle={() => onChange({ showClock: !statusBar.showClock })}
        />
      </div>

      {/* Signal strength */}
      <label className="space-y-1 block">
        <div className="flex justify-between text-xs">
          <span className="text-neutral-300">Signal Strength</span>
          <span className="font-mono tabular-nums text-neutral-400">
            {statusBar.signalStrength} / 4 bars
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={4}
          step={1}
          value={statusBar.signalStrength}
          onChange={(e) => onChange({ signalStrength: Number(e.target.value) })}
          className="w-full accent-[#FF9900]"
        />
      </label>

      {/* Battery level */}
      <label className="space-y-1 block">
        <div className="flex justify-between text-xs">
          <span className="text-neutral-300">Battery Level</span>
          <span className="font-mono tabular-nums text-neutral-400">
            {statusBar.batteryPercent}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={statusBar.batteryPercent}
          onChange={(e) => onChange({ batteryPercent: Number(e.target.value) })}
          className="w-full accent-[#FF9900]"
        />
      </label>

      {/* Network label */}
      <label className="space-y-1 block">
        <span className="text-xs text-neutral-300 block">Network Label</span>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            maxLength={6}
            value={statusBar.networkLabel}
            onChange={(e) => onChange({ networkLabel: e.target.value.toUpperCase() })}
            className="flex-1 min-w-0 rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#FF9900]"
          />
          {['2G', 'E', '3G', '4G'].map((net) => (
            <button
              key={net}
              type="button"
              onClick={() => onChange({ networkLabel: net, showNetwork: true })}
              className="px-2.5 py-2 rounded-lg text-[11px] font-mono bg-neutral-900 border border-white/10 text-neutral-300 hover:border-[#FF9900]/60 min-h-[36px]"
            >
              {net}
            </button>
          ))}
        </div>
      </label>

      {/* Clock settings */}
      <div className="pt-2 border-t border-white/10 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-neutral-300">Clock Format</span>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-neutral-900 border border-white/10">
            {formats.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => onChange({ clockFormat: f })}
                className={`px-3 py-1.5 rounded text-xs font-mono transition-colors ${
                  statusBar.clockFormat === f
                    ? 'bg-[#FF9900] text-black'
                    : 'text-neutral-300 hover:bg-white/5'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 items-end">
          <label className="space-y-1 block">
            <span className="text-[11px] text-neutral-400 block">Custom Clock Time</span>
            <input
              type="time"
              value={statusBar.clockValue}
              disabled={statusBar.useLiveClock}
              onChange={(e) => onChange({ clockValue: e.target.value, useLiveClock: false })}
              className="w-full rounded-lg bg-neutral-900 border border-white/10 px-3 py-2 text-xs font-mono tabular-nums text-white disabled:opacity-45 focus:outline-none focus:border-[#FF9900]"
            />
          </label>
          <button
            type="button"
            onClick={() => onChange({ useLiveClock: !statusBar.useLiveClock })}
            className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors min-h-[38px] ${
              statusBar.useLiveClock
                ? 'bg-[#FF9900]/16 border-[#FF9900] text-white'
                : 'bg-neutral-900 border-white/10 text-neutral-300 hover:border-white/25'
            }`}
          >
            {statusBar.useLiveClock ? 'Live Clock On' : 'Use Live Time'}
          </button>
        </div>

        {/* Icon Color & Scale */}
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 block">
            <span className="text-[11px] text-neutral-400 block">Icon &amp; Softkey Color</span>
            <div className="flex items-center gap-2 bg-neutral-900 border border-white/10 rounded-lg px-2 py-1.5">
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(statusBar.iconColor) ? statusBar.iconColor : '#0B0702'}
                onChange={(e) => onChange({ iconColor: e.target.value })}
                className="w-6 h-6 rounded border-0 bg-transparent p-0 cursor-pointer shrink-0"
              />
              <input
                type="text"
                value={statusBar.iconColor}
                onChange={(e) => onChange({ iconColor: e.target.value })}
                className="w-full min-w-0 bg-transparent text-[11px] font-mono tabular-nums text-white focus:outline-none"
              />
            </div>
          </label>
          <label className="space-y-1 block">
            <div className="flex justify-between text-[11px]">
              <span className="text-neutral-400">Bar Scale</span>
              <span className="font-mono tabular-nums text-neutral-400">
                {Math.round(statusBar.scale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.75}
              max={1.3}
              step={0.05}
              value={statusBar.scale}
              onChange={(e) => onChange({ scale: Number(e.target.value) })}
              className="w-full accent-[#FF9900]"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
