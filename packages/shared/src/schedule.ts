import type { BellPeriod, DayOfWeek } from './types.js';

export interface ActiveBellStatus {
  state: 'lesson' | 'break' | 'before-school' | 'after-school' | 'weekend';
  label: string;
  subLabel: string;
  currentPeriod?: number;
  nextPeriod?: number;
  remainingSeconds: number;
  remainingFormatted: string;
  dayOfWeek: DayOfWeek;
}

const JS_DAY_TO_TR: DayOfWeek[] = [
  'pazar',
  'pazartesi',
  'sali',
  'carsamba',
  'persembe',
  'cuma',
  'cumartesi',
];

export function getTurkishDayOfWeek(date: Date = new Date()): DayOfWeek {
  return JS_DAY_TO_TR[date.getDay()];
}

function parseClockSeconds(value: string): number | null {
  const match = String(value ?? '').trim().match(/^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3] ?? 0);
  if (hours > 23 || minutes > 59 || seconds > 59) return null;
  return hours * 3600 + minutes * 60 + seconds;
}

export function timeToSeconds(hhmm: string): number {
  return parseClockSeconds(hhmm) ?? 0;
}

export function formatBellTime(value: string): string {
  const seconds = parseClockSeconds(value);
  if (seconds == null) return '--:--';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0');
}

export function formatBellRange(period?: Pick<BellPeriod, 'start' | 'end'>): string {
  if (!period) return '';
  return formatBellTime(period.start) + ' – ' + formatBellTime(period.end);
}

export function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  const pad = (v: number) => String(v).padStart(2, '0');
  return h > 0 ? pad(h) + ':' + pad(m) + ':' + pad(s) : pad(m) + ':' + pad(s);
}

export function computeBellStatus(
  bellSchedule: BellPeriod[],
  now: Date = new Date()
): ActiveBellStatus {
  const dayOfWeek = getTurkishDayOfWeek(now);
  const isWeekend = dayOfWeek === 'cumartesi' || dayOfWeek === 'pazar';
  const sorted = bellSchedule
    .map((period) => ({
      period,
      startSeconds: parseClockSeconds(period.start),
      endSeconds: parseClockSeconds(period.end),
    }))
    .filter((item) => item.startSeconds != null && item.endSeconds != null && item.endSeconds > item.startSeconds)
    .sort((a, b) => (a.startSeconds ?? 0) - (b.startSeconds ?? 0));

  const firstLesson = sorted.find((item) => !item.period.isBreak);
  const firstStart = firstLesson?.period.start ?? sorted[0]?.period.start ?? '08:20';

  if (isWeekend) {
    return {
      state: 'weekend',
      label: 'Hafta Sonu',
      subLabel: 'Pazartesi · ' + formatBellTime(firstStart),
      remainingSeconds: 0,
      remainingFormatted: 'Pzt ' + formatBellTime(firstStart),
      dayOfWeek,
    };
  }

  if (sorted.length === 0 || !firstLesson) {
    return {
      state: 'after-school',
      label: 'Ders Dışı',
      subLabel: sorted.length === 0 ? 'Zil çizelgesi tanımlı değil' : 'İyi dinlenmeler',
      remainingSeconds: 0,
      remainingFormatted: '--:--',
      dayOfWeek,
    };
  }

  const nowSeconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const firstStartSeconds = firstLesson.startSeconds ?? 0;
  const lastEndSeconds = Math.max(...sorted.map((item) => item.endSeconds ?? 0));

  if (nowSeconds < firstStartSeconds) {
    const remaining = firstStartSeconds - nowSeconds;
    return {
      state: 'before-school',
      label: 'İlk Derse Kalan',
      subLabel: formatBellRange(firstLesson.period),
      nextPeriod: firstLesson.period.period,
      remainingSeconds: remaining,
      remainingFormatted: formatCountdown(remaining),
      dayOfWeek,
    };
  }

  if (nowSeconds >= lastEndSeconds) {
    return {
      state: 'after-school',
      label: 'Ders Dışı',
      subLabel: 'İyi dinlenmeler',
      remainingSeconds: 0,
      remainingFormatted: '--:--',
      dayOfWeek,
    };
  }

  for (let index = 0; index < sorted.length; index += 1) {
    const item = sorted[index];
    const start = item.startSeconds ?? 0;
    const end = item.endSeconds ?? 0;
    const nextLesson = sorted.slice(index + 1).find((candidate) => !candidate.period.isBreak);

    if (nowSeconds >= start && nowSeconds < end) {
      const remaining = end - nowSeconds;
      if (item.period.isBreak) {
        return {
          state: 'break',
          label: item.period.label || 'Teneffüs',
          subLabel: nextLesson
            ? String(nextLesson.period.period) + '. Ders · ' + formatBellRange(nextLesson.period)
            : 'Ders Dışı',
          nextPeriod: nextLesson?.period.period,
          remainingSeconds: remaining,
          remainingFormatted: formatCountdown(remaining),
          dayOfWeek,
        };
      }
      return {
        state: 'lesson',
        label: String(item.period.period) + '. Ders',
        subLabel: formatBellRange(item.period),
        currentPeriod: item.period.period,
        nextPeriod: nextLesson?.period.period,
        remainingSeconds: remaining,
        remainingFormatted: formatCountdown(remaining),
        dayOfWeek,
      };
    }

    const following = sorted[index + 1];
    if (following && nowSeconds >= end && nowSeconds < (following.startSeconds ?? 0)) {
      const upcoming = sorted.slice(index + 1).find((candidate) => !candidate.period.isBreak);
      const remaining = (following.startSeconds ?? nowSeconds) - nowSeconds;
      return {
        state: 'break',
        label: 'Teneffüs',
        subLabel: upcoming
          ? String(upcoming.period.period) + '. Ders · ' + formatBellRange(upcoming.period)
          : 'Ders Dışı',
        nextPeriod: upcoming?.period.period,
        remainingSeconds: remaining,
        remainingFormatted: formatCountdown(remaining),
        dayOfWeek,
      };
    }
  }

  return {
    state: 'after-school',
    label: 'Ders Dışı',
    subLabel: 'İyi dinlenmeler',
    remainingSeconds: 0,
    remainingFormatted: '--:--',
    dayOfWeek,
  };
}

export function formatTurkishDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
  }).format(date);
}

export function formatShortTurkishDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
  }).format(d);
}

export function formatTurkishClock(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function getIsoDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return y + '-' + m + '-' + d;
}

export function daysUntil(isoDate: string, now: Date = new Date()): number {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}