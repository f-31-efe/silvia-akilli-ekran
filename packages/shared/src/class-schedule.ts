import type { DayOfWeek, ScheduleLesson } from './types.js';

export interface ScheduledClassRow {
  className: string;
  subject: string;
  teacher: string;
  room?: string;
}

export const CLASS_GRADE_ACCENTS = {
  9: '#10B981',
  10: '#3B82F6',
  11: '#F59E0B',
  12: '#F43F5E',
} as const;

const DAY_BY_INDEX: DayOfWeek[] = [
  'pazar',
  'pazartesi',
  'sali',
  'carsamba',
  'persembe',
  'cuma',
  'cumartesi',
];

const DAY_ALIASES: Record<string, DayOfWeek> = {
  pazartesi: 'pazartesi',
  pzt: 'pazartesi',
  sali: 'sali',
  sal: 'sali',
  carsamba: 'carsamba',
  car: 'carsamba',
  persembe: 'persembe',
  per: 'persembe',
  cuma: 'cuma',
  cumartesi: 'cumartesi',
  cmt: 'cumartesi',
  pazar: 'pazar',
  paz: 'pazar',
};

export function normalizeScheduleDay(value: unknown): DayOfWeek | undefined {
  if (typeof value === 'number' && Number.isInteger(value)) {
    return value >= 0 && value <= 6 ? DAY_BY_INDEX[value] : value === 7 ? 'pazar' : undefined;
  }
  const raw = String(value ?? '').trim();
  if (!raw) return undefined;
  if (/^\d+$/.test(raw)) {
    const index = Number(raw);
    return index >= 0 && index <= 6 ? DAY_BY_INDEX[index] : index === 7 ? 'pazar' : undefined;
  }
  const normalized = raw
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z]/g, '');
  return DAY_ALIASES[normalized];
}

function classKey(value: string): string {
  return value.trim().toLocaleUpperCase('tr-TR').replace(/[–—]/g, '-').replace(/\s+/g, '');
}

const classCollator = new Intl.Collator('tr-TR', { numeric: true, sensitivity: 'base' });

export function compareClassNames(a: string, b: string): number {
  const matchA = a.trim().match(/^(\d+)\s*[-–—]?\s*(.*)$/);
  const matchB = b.trim().match(/^(\d+)\s*[-–—]?\s*(.*)$/);
  const gradeA = matchA ? Number(matchA[1]) : Number.POSITIVE_INFINITY;
  const gradeB = matchB ? Number(matchB[1]) : Number.POSITIVE_INFINITY;
  return gradeA - gradeB ||
    classCollator.compare(matchA?.[2] ?? a, matchB?.[2] ?? b) ||
    classCollator.compare(a, b);
}

export function getClassGradeAccent(className: string): string | undefined {
  const match = className.trim().match(/^(9|10|11|12)\s*[-–—]?\s*[A-ZÇĞİÖŞÜ]/i);
  if (!match) return undefined;
  return CLASS_GRADE_ACCENTS[Number(match[1]) as keyof typeof CLASS_GRADE_ACCENTS];
}

export function getScheduledClassRows(
  lessons: ScheduleLesson[],
  day: unknown,
  period: number
): ScheduledClassRow[] {
  const normalizedDay = normalizeScheduleDay(day);
  const classNames = new Map<string, string>();
  for (const lesson of lessons) {
    const label = lesson.className?.trim();
    if (!label) continue;
    const key = classKey(label);
    if (key && !classNames.has(key)) classNames.set(key, label);
  }

  return Array.from(classNames.values())
    .sort(compareClassNames)
    .map((className) => {
      const match = lessons.find((lesson) =>
        classKey(lesson.className ?? '') === classKey(className) &&
        normalizeScheduleDay(lesson.day) === normalizedDay &&
        Number(lesson.period) === Number(period)
      );
      return {
        className,
        subject: match?.subject?.trim() || '—',
        teacher: match?.teacher?.trim() || '',
        room: match?.room?.trim() || undefined,
      };
    });
}