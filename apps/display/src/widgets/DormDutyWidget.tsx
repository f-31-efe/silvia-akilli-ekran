import { useMemo } from 'react';
import { Home } from 'lucide-react';
import {
  DAY_LABELS_TR,
  getIsoDateString,
  getTurkishDayOfWeek,
  type DormDutyEntry,
  type ThemePalette,
} from '@silvia/shared';

interface Props {
  duties: DormDutyEntry[];
  now: Date;
  palette: ThemePalette;
  accent: string;
}

export function DormDutyWidget({ duties, now, palette, accent }: Props) {
  const todayIso = getIsoDateString(now);
  const todayDay = getTurkishDayOfWeek(now);

  const todaysList = useMemo(() => {
    const byDate = duties.filter((d) => d.date === todayIso);
    if (byDate.length > 0) return byDate;
    const byDay = duties.filter((d) => d.day === todayDay);
    return byDay.length > 0 ? byDay : duties.slice(0, 4);
  }, [duties, todayIso, todayDay]);

  if (todaysList.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center" style={{ color: palette.textMuted }}>
        <Home className="h-7 w-7 opacity-40" />
        <p className="text-sm font-medium">Pansiyon nöbet listesi boş.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-2 overflow-hidden">
      <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: accent }}>
        {DAY_LABELS_TR[todayDay]}
      </div>

      <div className="flex flex-1 flex-col gap-2 overflow-hidden">
        {todaysList.map((d) => (
          <div
            key={d.id}
            className="flex flex-1 flex-col justify-center rounded-lg border px-3 py-2"
            style={{ backgroundColor: palette.surfaceElevated, borderColor: palette.border }}
          >
            {(d.floor?.trim() || d.role?.trim()) && <div className="text-[10px] font-semibold uppercase tracking-wide" style={{ color: accent }}>{d.floor?.trim() || d.role}</div>}
            <div
              className="truncate font-semibold leading-tight mt-0.5"
              style={{ color: palette.textPrimary, fontSize: 'calc(0.9rem * var(--font-scale))' }}
            >
              {d.teacher}
            </div>
            {(d.role?.trim() || d.shift?.trim()) && <div className="flex items-center justify-between gap-1 mt-0.5 text-[10px]" style={{ color: palette.textMuted }}>
              {d.role?.trim() && <span className="truncate">{d.role}</span>}
              {d.shift?.trim() && <span className="tabular-nums shrink-0">{d.shift}</span>}
            </div>}
          </div>
        ))}
      </div>
    </div>
  );
}
