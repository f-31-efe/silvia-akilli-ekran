import { useMemo } from 'react';
import { ShieldCheck } from 'lucide-react';
import {
  DAY_LABELS_TR,
  getTurkishDayOfWeek,
  type DayOfWeek,
  type DutyEntry,
  type ThemePalette,
} from '@silvia/shared';

interface Props {
  entries: DutyEntry[];
  now: Date;
  palette: ThemePalette;
  accent: string;
}

export function DutyTeachersWidget({ entries, now, palette, accent }: Props) {
  const today = getTurkishDayOfWeek(now);
  const displayDay: DayOfWeek = today === 'cumartesi' || today === 'pazar' ? 'pazartesi' : today;

  const todaysList = useMemo(() => {
    const exact = entries.filter((e) => e.day === displayDay);
    return exact.length > 0 ? exact : entries.slice(0, 6);
  }, [entries, displayDay]);

  if (todaysList.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center" style={{ color: palette.textMuted }}>
        <ShieldCheck className="h-7 w-7 opacity-40" />
        <p className="text-sm font-medium">Nöbet listesi tanımlı değil.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-2 overflow-hidden">
      <div className="flex items-center justify-between text-xs" style={{ color: palette.textMuted }}>
        <span className="font-semibold uppercase tracking-wider" style={{ color: accent }}>
          {DAY_LABELS_TR[displayDay]} Nöbeti
        </span>
        {(today === 'cumartesi' || today === 'pazar') && (
          <span className="rounded px-1.5 py-0.5 text-[10px]" style={{ backgroundColor: palette.bgSecondary }}>
            Pazartesi programı
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 overflow-hidden">
        {todaysList.map((entry) => (
          <div
            key={entry.id}
            className="flex flex-1 items-center justify-between gap-2.5 rounded-lg border px-3 py-2"
            style={{ backgroundColor: palette.surfaceElevated, borderColor: palette.border }}
          >
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: accent }}>
                {entry.area}
              </div>
              <div
                className="truncate font-semibold leading-tight mt-0.5"
                style={{ color: palette.textPrimary, fontSize: 'calc(0.95rem * var(--font-scale))' }}
              >
                {entry.teacher}
              </div>
              {entry.note && (
                <div className="truncate text-[11px]" style={{ color: palette.textMuted }}>
                  {entry.note}
                </div>
              )}
            </div>
            {entry.timeRange && (
              <span
                className="tabular-nums shrink-0 rounded px-2 py-1 text-[10px] font-medium"
                style={{ backgroundColor: palette.bgSecondary, color: palette.textSecondary }}
              >
                {entry.timeRange}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
