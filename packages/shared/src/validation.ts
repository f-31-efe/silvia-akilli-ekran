import { ALL_DAYS_TR, type DayOfWeek } from './types.js';

const DAY_BY_INDEX: DayOfWeek[] = [
  'pazar',
  'pazartesi',
  'sali',
  'carsamba',
  'persembe',
  'cuma',
  'cumartesi',
];

export function normalizeDayOfWeek(raw: string | number): DayOfWeek {
  const value = String(raw ?? '').trim();
  if (/^\d+$/.test(value)) {
    const index = Number(value);
    if (index >= 0 && index <= 6) return DAY_BY_INDEX[index];
    if (index === 7) return 'pazar';
  }
  const cleaned = value
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^a-z]/g, '');
  const aliases: Record<string, DayOfWeek> = {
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
  if (aliases[cleaned]) return aliases[cleaned];
  if ((ALL_DAYS_TR as string[]).includes(cleaned)) return cleaned as DayOfWeek;
  return 'pazartesi';
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const ts = Date.now().toString(36).slice(-5);
  return `${prefix}-${ts}-${rand}`;
}

export function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes(';') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function objectsToCsv<T extends Record<string, unknown>>(
  rows: T[],
  columns: { key: keyof T; header: string }[]
): string {
  const headerLine = columns.map((c) => escapeCsvCell(c.header)).join(';');
  const dataLines = rows.map((row) =>
    columns
      .map((c) => {
        const val = row[c.key];
        if (Array.isArray(val)) return escapeCsvCell(val.join(' | '));
        return escapeCsvCell(val as string | number | undefined);
      })
      .join(';')
  );
  // Excel Türkçe karakter uyumu için UTF-8 BOM
  return `\uFEFF${headerLine}\n${dataLines.join('\n')}`;
}

export function parseCsvRows(csvText: string): string[][] {
  const cleaned = csvText.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = cleaned.split('\n').filter((line) => line.trim().length > 0);
  if (lines.length === 0) return [];

  // Ayırıcı tespiti (Excel TR ';' kullanır)
  const first = lines[0];
  const sep = (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0) ? ';' : ',';

  const result: string[][] = [];
  for (const line of lines) {
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === sep && !inQuotes) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    result.push(cells);
  }
  return result;
}