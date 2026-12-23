import { useMemo } from 'react';
import { CalendarDays } from 'lucide-react';
import {
  daysUntil,
  formatShortTurkishDate,
  type CalendarEvent,
  type ThemePalette,
  type WidgetConfig,
} from '@silvia/shared';

interface Props {
  events: CalendarEvent[];
  widget: WidgetConfig;
  now: Date;
  palette: ThemePalette;
  accent: string;
}

const EVENT_TYPE_LABEL: Record<CalendarEvent['type'], string> = {
  sinav: 'Sınav',
  toren: 'Tören',
  tatil: 'Tatil',
  etkinlik: 'Etkinlik',
  toplanti: 'Toplantı',
};

export function CalendarWidget({ events, widget, now, palette, accent }: Props) {
  const maxItems = widget.settings?.autoScroll !== false ? Math.max(events.length,1) : (widget.settings?.maxItems ?? 5);

  const upcoming = useMemo(() => {
    const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date));
    const future = sorted.filter((ev) => daysUntil(ev.date, now) >= -1);
    return (future.length > 0 ? future : sorted).slice(0, maxItems);
  }, [events, now, maxItems]);

  if (upcoming.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center" style={{ color: palette.textMuted }}>
        <CalendarDays className="h-7 w-7 opacity-40" />
        <p className="text-sm font-medium">Yaklaşan etkinlik bulunmuyor.</p>
      </div>
    );
  }

  const badgeStyle = (type: CalendarEvent['type']) => {
    if (type === 'sinav') return { bg: palette.badgeUrgentBg, color: palette.badgeUrgentText };
    if (type === 'tatil') return { bg: palette.badgeSuccessBg, color: palette.badgeSuccessText };
    if (type === 'toren' || type === 'toplanti') return { bg: palette.badgeWarnBg, color: palette.badgeWarnText };
    return { bg: palette.badgeInfoBg, color: palette.badgeInfoText };
  };

  return (
    <div className="flex h-full flex-col gap-2 overflow-hidden">
      {upcoming.map((ev) => {
        const diff = daysUntil(ev.date, now);
        const diffLabel =
          diff === 0 ? 'Bugün' : diff === 1 ? 'Yarın' : diff > 1 ? `${diff} gün` : 'Geçti';
        const bs = badgeStyle(ev.type);
        return (
          <div
            key={ev.id}
            className="flex flex-1 items-center gap-3 rounded-lg border px-3 py-2"
            style={{ backgroundColor: palette.surfaceElevated, borderColor: palette.border }}
          >
            <div
              className="flex h-11 w-14 shrink-0 flex-col items-center justify-center rounded-md text-center"
              style={{ backgroundColor: palette.accentSoft, color: accent }}
            >
              <span className="tabular-nums text-xs font-bold leading-tight">
                {formatShortTurkishDate(ev.date)}
              </span>
              <span className="tabular-nums text-[10px] opacity-80">{diffLabel}</span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className="rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase"
                  style={{ backgroundColor: bs.bg, color: bs.color }}
                >
                  {EVENT_TYPE_LABEL[ev.type]}
                </span>
                {ev.location && (
                  <span className="truncate text-[11px]" style={{ color: palette.textMuted }}>
                    {ev.location}
                  </span>
                )}
              </div>
              <div
                className="truncate font-semibold leading-tight mt-0.5"
                style={{ color: palette.textPrimary, fontSize: 'calc(0.9rem * var(--font-scale))' }}
              >
                {ev.title}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
