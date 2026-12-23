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

export function timeToSeconds(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 3600 + m * 60;
}

export function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  const pad = (v: number) => String(v).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function computeBellStatus(
  bellSchedule: BellPeriod[],
  now: Date = new Date()
): ActiveBellStatus {
  const dayOfWeek = getTurkishDayOfWeek(now);
  const isWeekend = dayOfWeek === 'cumartesi' || dayOfWeek === 'pazar';

  if (isWeekend) {
    const firstStart = [...bellSchedule].sort(
      (a, b) => timeToSeconds(a.start) - timeToSeconds(b.start)
    )[0]?.start ?? '08:20';
    return {
      state: 'weekend',
      label: 'Hafta Sonu',
      subLabel: `Pazartesi · ${firstStart}`,
      remainingSeconds: 0,
      remainingFormatted: `Pzt ${firstStart}`,
      dayOfWeek,
    };
  }

  const sorted = [...bellSchedule].sort(
    (a, b) => timeToSeconds(a.start) - timeToSeconds(b.start)
  );
  if (sorted.length === 0) {
    return {
      state: 'after-school',
      label: 'Program Yok',
      subLabel: 'Zil saati tanımlı değil',
      remainingSeconds: 0,
      remainingFormatted: '--:--',
      dayOfWeek,
    };
  }

  const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const firstStart = timeToSeconds(sorted[0].start);
  const lastEnd = timeToSeconds(sorted[sorted.length - 1].end);

  if (nowSec < firstStart) {
    const rem = firstStart - nowSec;
    return {
      state: 'before-school',
      label: 'İlk Derse Kalan',
      subLabel: `${sorted[0].label} · ${sorted[0].start}`,
      nextPeriod: sorted[0].period,
      remainingSeconds: rem,
      remainingFormatted: formatCountdown(rem),
      dayOfWeek,
    };
  }

  if (nowSec >= lastEnd) {
    const nextDayLabel = dayOfWeek === 'cuma' ? 'Pazartesi' : 'Yarın';
    const nextStart = sorted[0].start;
    return {
      state: 'after-school',
      label: 'Dersler Tamamlandı',
      subLabel: `${nextDayLabel} ilk ders · ${nextStart}`,
      remainingSeconds: 0,
      remainingFormatted: `${nextDayLabel} ${nextStart}`,
      dayOfWeek,
    };
  }

  for (let i = 0; i < sorted.length; i++) {
    const p = sorted[i];
    const startSec = timeToSeconds(p.start);
    const endSec = timeToSeconds(p.end);

    if (nowSec >= startSec && nowSec < endSec) {
      const rem = endSec - nowSec;
      return {
        state: p.isBreak ? 'break' : 'lesson',
        label: p.isBreak ? p.label : `${p.period}. Ders`,
        subLabel: p.isBreak ? 'Teneffüs / Ara bitimine' : `Ders bitimine · ${p.end}`,
        currentPeriod: p.isBreak ? undefined : p.period,
        nextPeriod: sorted[i + 1]?.period,
        remainingSeconds: rem,
        remainingFormatted: formatCountdown(rem),
        dayOfWeek,
      };
    }

    const next = sorted[i + 1];
    if (next) {
      const nextStart = timeToSeconds(next.start);
      if (nowSec >= endSec && nowSec < nextStart) {
        const rem = nextStart - nowSec;
        return {
          state: 'break',
          label: 'Teneffüs',
          subLabel: `${next.label} · ${next.start}`,
          nextPeriod: next.isBreak ? undefined : next.period,
          remainingSeconds: rem,
          remainingFormatted: formatCountdown(rem),
          dayOfWeek,
        };
      }
    }
  }

  return {
    state: 'after-school',
    label: 'Ders Dışı',
    subLabel: '',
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
  return `${y}-${m}-${d}`;
}

export function daysUntil(isoDate: string, now: Date = new Date()): number {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}
