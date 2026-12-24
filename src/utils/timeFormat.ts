/**
 * Centralized UTC+6 (Asia/Dhaka) 12-hour (AM/PM) time utilities.
 * All clocks, schedules, working hours, logs, and trading sessions use UTC+6 by default.
 */

export const APP_TIMEZONE = 'Asia/Dhaka';
export const APP_TIMEZONE_LABEL = 'UTC+6';
export const APP_UTC_OFFSET_MINUTES = 6 * 60; // +360 minutes

export interface DhakaTimeParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  weekday: number; // 0 (Sun) - 6 (Sat)
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
}

export interface Time12HourParts {
  hour12: number; // 1-12
  minute: number; // 0-59
  period: 'AM' | 'PM';
}

export interface TradingSessionInfo {
  id: 'ASIAN' | 'LONDON' | 'OVERLAP_LONDON_NY' | 'NEW_YORK' | 'ROLLOVER';
  label: string;
  volatility: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH';
  bestPairs: string;
  guidance: string;
  dhakaTime12h: string;
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

function toValidDate(input: Date | string | number): Date | null {
  const d = input instanceof Date ? input : new Date(input);
  return Number.isFinite(d.getTime()) ? d : null;
}

/**
 * Extracts exact calendar & clock components in UTC+6 (Asia/Dhaka),
 * independent of the browser or server operating-system timezone.
 */
export function getDhakaTimeParts(input: Date | string | number = new Date()): DhakaTimeParts {
  const date = toValidDate(input) ?? new Date();
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: APP_TIMEZONE,
      weekday: 'short',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hourCycle: 'h23',
    });
    const map: Record<string, string> = {};
    for (const part of formatter.formatToParts(date)) {
      if (part.type !== 'literal') map[part.type] = part.value;
    }
    const rawHour = Number(map.hour);
    return {
      year: Number(map.year) || date.getUTCFullYear(),
      month: Number(map.month) || date.getUTCMonth() + 1,
      day: Number(map.day) || date.getUTCDate(),
      weekday: WEEKDAY_MAP[map.weekday] ?? date.getUTCDay(),
      hour: Number.isFinite(rawHour) ? (rawHour === 24 ? 0 : rawHour) : 0,
      minute: Number(map.minute) || 0,
      second: Number(map.second) || 0,
    };
  } catch {
    // Deterministic fallback: UTC + 6 hours (Bangladesh has no DST)
    const shifted = new Date(date.getTime() + APP_UTC_OFFSET_MINUTES * 60_000);
    return {
      year: shifted.getUTCFullYear(),
      month: shifted.getUTCMonth() + 1,
      day: shifted.getUTCDate(),
      weekday: shifted.getUTCDay(),
      hour: shifted.getUTCHours(),
      minute: shifted.getUTCMinutes(),
      second: shifted.getUTCSeconds(),
    };
  }
}

export function to12HourParts(hour24: number, minute = 0): Time12HourParts {
  const safeH = ((Math.trunc(Number(hour24)) || 0) % 24 + 24) % 24;
  const safeM = Math.max(0, Math.min(59, Math.trunc(Number(minute)) || 0));
  const period: 'AM' | 'PM' = safeH >= 12 ? 'PM' : 'AM';
  const mod = safeH % 12;
  return {
    hour12: mod === 0 ? 12 : mod,
    minute: safeM,
    period,
  };
}

export function from12HourParts(hour12: number, minute: number, period: 'AM' | 'PM'): {
  hour24: number;
  minute: number;
} {
  const h = Math.max(1, Math.min(12, Math.trunc(Number(hour12)) || 12));
  const m = Math.max(0, Math.min(59, Math.trunc(Number(minute)) || 0));
  let hour24 = h % 12;
  if (period === 'PM') hour24 += 12;
  return { hour24, minute: m };
}

export function formatHourMinute12h(hour24: number, minute = 0): string {
  const { hour12, minute: safeM, period } = to12HourParts(hour24, minute);
  return `${hour12}:${String(safeM).padStart(2, '0')} ${period}`;
}

export function parseHHMMTo24h(hhmm: string, fallbackHour = 23, fallbackMinute = 0): {
  hour24: number;
  minute: number;
} {
  const match = String(hhmm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return { hour24: fallbackHour, minute: fallbackMinute };
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return { hour24: fallbackHour, minute: fallbackMinute };
  }
  return { hour24: h, minute: m };
}

export function formatHHMM24h(hour24: number, minute: number): string {
  const safeH = ((Math.trunc(Number(hour24)) || 0) % 24 + 24) % 24;
  const safeM = Math.max(0, Math.min(59, Math.trunc(Number(minute)) || 0));
  return `${String(safeH).padStart(2, '0')}:${String(safeM).padStart(2, '0')}`;
}

export function formatTime12h(
  input: Date | string | number,
  options?: { includeSeconds?: boolean; includeZone?: boolean }
): string {
  const date = toValidDate(input);
  if (!date) return '—';
  const p = getDhakaTimeParts(date);
  const { hour12, minute, period } = to12HourParts(p.hour, p.minute);
  const sec = options?.includeSeconds ? `:${String(p.second).padStart(2, '0')}` : '';
  const zone = options?.includeZone ? ` ${APP_TIMEZONE_LABEL}` : '';
  return `${hour12}:${String(minute).padStart(2, '0')}${sec} ${period}${zone}`;
}

export function formatDate12h(
  input: Date | string | number,
  options?: { weekday?: 'short' | 'long'; includeYear?: boolean }
): string {
  const date = toValidDate(input);
  if (!date) return '—';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: APP_TIMEZONE,
      weekday: options?.weekday,
      day: 'numeric',
      month: options?.weekday === 'long' ? 'long' : 'short',
      year: options?.includeYear ? 'numeric' : undefined,
    }).format(date);
  } catch {
    const p = getDhakaTimeParts(date);
    return `${p.day}/${p.month}/${p.year}`;
  }
}

export function formatDateTime12h(
  input: Date | string | number,
  options?: { includeZone?: boolean; includeYear?: boolean }
): string {
  const date = toValidDate(input);
  if (!date) return '—';
  const dPart = formatDate12h(date, { includeYear: options?.includeYear ?? false });
  const tPart = formatTime12h(date, { includeZone: options?.includeZone ?? true });
  return `${dPart}, ${tPart}`;
}

/**
 * Classifies the global Forex/Crypto/Binary market session using exact UTC+6 (Asia/Dhaka) time.
 * Standard UTC -> UTC+6 schedule:
 * - Asian / Tokyo:      6:00 AM – 2:00 PM UTC+6 (00:00 – 08:00 UTC)
 * - London Open/Active: 2:00 PM – 7:00 PM UTC+6 (08:00 – 13:00 UTC)
 * - London–NY Overlap:  7:00 PM – 11:00 PM UTC+6 (13:00 – 17:00 UTC) — Highest liquidity
 * - New York Late:      11:00 PM – 3:00 AM UTC+6 (17:00 – 21:00 UTC)
 * - Rollover / Quiet:   3:00 AM – 6:00 AM UTC+6 (21:00 – 00:00 UTC) — Widest spreads
 */
export function getTradingSessionInfo(input: Date | string | number = new Date()): TradingSessionInfo {
  const p = getDhakaTimeParts(input);
  const minutes = p.hour * 60 + p.minute;
  const dhakaTime12h = formatTime12h(input, { includeZone: true });

  // Weekend check (Saturday morning after 3:00 AM UTC+6 through Monday 6:00 AM UTC+6)
  const isWeekendFxClosed =
    (p.weekday === 6 && p.hour >= 3) || p.weekday === 0 || (p.weekday === 1 && p.hour < 6);
  if (isWeekendFxClosed) {
    return {
      id: 'ROLLOVER',
      label: 'Weekend FX Closed (Crypto / OTC Only)',
      volatility: 'LOW',
      bestPairs: 'BTC/USD, ETH/USD, SOL/USD (Spot FX closed)',
      guidance:
        'Standard Forex pairs are closed until Monday 6:00 AM UTC+6. Trade only verified Crypto feeds; avoid treating OTC prices as real Forex.',
      dhakaTime12h,
    };
  }

  if (minutes >= 19 * 60 && minutes < 23 * 60) {
    return {
      id: 'OVERLAP_LONDON_NY',
      label: 'London–NY Overlap',
      volatility: 'VERY_HIGH',
      bestPairs: 'EUR/USD, GBP/USD, XAU/USD, USD/CAD',
      guidance:
        'Peak daily liquidity (7:00 PM – 11:00 PM UTC+6). Best window for breakout-retest and trend continuation setups; watch major US news spikes.',
      dhakaTime12h,
    };
  }

  if (minutes >= 14 * 60 && minutes < 19 * 60) {
    return {
      id: 'LONDON',
      label: 'London Session',
      volatility: 'HIGH',
      bestPairs: 'EUR/USD, GBP/USD, EUR/GBP, XAU/USD',
      guidance:
        'Strong directional momentum (2:00 PM – 7:00 PM UTC+6). Favor Strategy A (Trend Continuation) and Strategy B (Breakout & Retest).',
      dhakaTime12h,
    };
  }

  if (minutes >= 6 * 60 && minutes < 14 * 60) {
    return {
      id: 'ASIAN',
      label: 'Asian / Tokyo Session',
      volatility: 'MEDIUM',
      bestPairs: 'USD/JPY, AUD/USD, NZD/USD, EUR/JPY',
      guidance:
        'Cleaner ranges and liquidity sweeps (6:00 AM – 2:00 PM UTC+6). Watch Strategy C (Sweep Reversal) and Strategy E (Bollinger Mean Reversion).',
      dhakaTime12h,
    };
  }

  if (minutes >= 23 * 60 || minutes < 3 * 60) {
    return {
      id: 'NEW_YORK',
      label: 'New York Session',
      volatility: 'MEDIUM',
      bestPairs: 'EUR/USD, USD/CAD, NAS100, XAU/USD',
      guidance:
        'Active post-overlap flow (11:00 PM – 3:00 AM UTC+6). Momentum tapers after 1:00 AM UTC+6 — prefer confirmed pullbacks over late breakouts.',
      dhakaTime12h,
    };
  }

  return {
    id: 'ROLLOVER',
    label: 'Rollover / Quiet Window',
    volatility: 'LOW',
    bestPairs: 'Stand aside or BTC/ETH only',
    guidance:
      'Low liquidity rollover window (3:00 AM – 6:00 AM UTC+6). Spreads widen and fake wicks increase — avoid tight binary/options entries.',
    dhakaTime12h,
  };
}
