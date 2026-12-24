import React from 'react';
import {
  formatHourMinute12h,
  from12HourParts,
  to12HourParts,
} from '../../utils/timeFormat.ts';

interface Time12HourPickerProps {
  label: string;
  hour24: number;
  minute: number;
  onChange: (next: { hour24: number; minute: number }) => void;
  zoneBadge?: string;
  theme?: 'crimson' | 'default';
}

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

export const Time12HourPicker: React.FC<Time12HourPickerProps> = ({
  label,
  hour24,
  minute,
  onChange,
  zoneBadge = 'UTC+6',
  theme = 'default',
}) => {
  const parts = to12HourParts(hour24, minute);
  const minuteOptions = MINUTES.includes(parts.minute)
    ? MINUTES
    : [...MINUTES, parts.minute].sort((a, b) => a - b);

  const selectCls =
    theme === 'crimson'
      ? 'min-h-[38px] px-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white tabular-nums focus:outline-none focus:border-red-500'
      : 'min-h-[36px] px-2 rounded-lg bg-white dark:bg-[#070911] border border-slate-200 dark:border-white/10 text-xs text-slate-900 dark:text-[#EAF0FA] tabular-nums focus:outline-none focus:border-[#77DDF7]';

  const labelCls =
    theme === 'crimson'
      ? 'text-[10px] text-slate-400 flex items-center justify-between gap-2'
      : 'text-xs font-medium text-slate-700 dark:text-[#EAF0FA] flex items-center justify-between gap-2';

  const badgeCls =
    theme === 'crimson'
      ? 'font-mono text-[10px] text-red-300'
      : 'font-mono text-[10px] text-[#0C7A96] dark:text-[#77DDF7]';

  return (
    <div className="space-y-1.5">
      <div className={labelCls}>
        <span>{label}</span>
        <span className={badgeCls}>
          {formatHourMinute12h(hour24, minute)} · {zoneBadge}
        </span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        <select
          aria-label={`${label} Hour`}
          value={parts.hour12}
          onChange={(e) => {
            const next = from12HourParts(Number(e.target.value), parts.minute, parts.period);
            onChange(next);
          }}
          className={selectCls}
        >
          {HOURS_12.map((h) => (
            <option key={h} value={h}>
              {String(h).padStart(2, '0')}
            </option>
          ))}
        </select>

        <select
          aria-label={`${label} Minute`}
          value={parts.minute}
          onChange={(e) => {
            const next = from12HourParts(parts.hour12, Number(e.target.value), parts.period);
            onChange(next);
          }}
          className={selectCls}
        >
          {minuteOptions.map((m) => (
            <option key={m} value={m}>
              :{String(m).padStart(2, '0')}
            </option>
          ))}
        </select>

        <select
          aria-label={`${label} AM/PM`}
          value={parts.period}
          onChange={(e) => {
            const next = from12HourParts(
              parts.hour12,
              parts.minute,
              e.target.value === 'PM' ? 'PM' : 'AM'
            );
            onChange(next);
          }}
          className={`${selectCls} font-semibold`}
        >
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
      </div>
    </div>
  );
};
