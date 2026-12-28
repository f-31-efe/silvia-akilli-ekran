import { useMemo } from 'react';
import { BookOpen, Clock } from 'lucide-react';
import {
  computeBellStatus,
  formatBellRange,
  getClassGradeAccent,
  getScheduledClassRows,
  type BellPeriod,
  type ScheduleLesson,
  type ThemePalette,
  type WidgetConfig,
} from '@silvia/shared';

interface Props {
  widget: WidgetConfig;
  lessons: ScheduleLesson[];
  bellSchedule: BellPeriod[];
  now: Date;
  palette: ThemePalette;
  accent: string;
}

export function LiveScheduleWidget({ widget, lessons, bellSchedule, now, palette, accent }: Props) {
  const bell = useMemo(() => computeBellStatus(bellSchedule, now), [bellSchedule, now]);
  const periodNumber = bell.currentPeriod ?? bell.nextPeriod ??
    bellSchedule.filter((period) => !period.isBreak).sort((a, b) => a.period - b.period)[0]?.period ?? 1;
  const period = bellSchedule.find((item) => !item.isBreak && Number(item.period) === Number(periodNumber));
  const rows = useMemo(
    () => getScheduledClassRows(lessons, bell.dayOfWeek, periodNumber),
    [lessons, bell.dayOfWeek, periodNumber]
  );
  const listMode = widget.settings?.lessonView === 'list';
  const outOfSchool = bell.state === 'after-school' || bell.state === 'weekend';

  const statusTitle = bell.state === 'lesson' && period
    ? String(periodNumber) + '. Ders · ' + formatBellRange(period)
    : bell.state === 'break'
    ? 'Teneffüs · Sıradaki: ' + String(periodNumber) + '. Ders'
    : bell.state === 'before-school'
    ? 'İlk Derse Kalan'
    : bell.state === 'weekend'
    ? 'Hafta Sonu · İyi dinlenmeler'
    : bell.state === 'after-school'
    ? 'Ders Dışı · İyi dinlenmeler'
    : 'Ders Dışı';

  const statusSubtitle = bell.state === 'lesson'
    ? 'Ders bitimine ' + bell.remainingFormatted
    : bell.state === 'break'
    ? (period ? formatBellRange(period) : bell.subLabel) + ' · ' + bell.remainingFormatted
    : bell.state === 'before-school'
    ? (period ? formatBellRange(period) : bell.subLabel) + ' · ' + bell.remainingFormatted
    : bell.state === 'weekend' || bell.state === 'after-school'
    ? ''
    : bell.subLabel;

  if (lessons.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center" style={{ color: palette.textMuted }}>
        <BookOpen className="h-7 w-7 opacity-40" />
        <p className="text-sm font-medium">Ders programı henüz eklenmemiş.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 overflow-hidden">
      <div
        className={`flex ${outOfSchool ? 'min-h-0 flex-1 justify-center' : 'shrink-0 justify-between'} items-center gap-3 rounded-lg border px-3 py-2`}
        style={{ backgroundColor: palette.accentSoft, borderColor: palette.border }}
      >
        <div className={`flex min-w-0 items-center gap-2 ${outOfSchool ? 'flex-col text-center' : ''}`}>
          <Clock className="h-4 w-4 shrink-0" style={{ color: accent }} />
          <div className="min-w-0">
            <div className="truncate text-xs font-bold leading-tight tracking-tight" style={{ color: palette.textPrimary }}>
              {statusTitle}
            </div>
            {!outOfSchool && <div className="truncate text-[11px] tabular-nums" style={{ color: palette.textSecondary }}>{statusSubtitle}</div>}
          </div>
        </div>
        {!outOfSchool && bell.remainingSeconds > 0 && (
          <div
            className="shrink-0 rounded-md px-2.5 py-1 text-sm font-bold tabular-nums"
            style={{ backgroundColor: accent, color: palette.accentText }}
          >
            {bell.remainingFormatted}
          </div>
        )}
      </div>

      {!outOfSchool && (rows.length === 0 ? (
        <div className="flex min-h-0 flex-1 items-center justify-center text-sm" style={{ color: palette.textMuted }}>
          Bu ders saati için sınıf tanımı bulunmuyor.
        </div>
      ) : (
        <div
          className="grid min-h-0 flex-1 content-start gap-1.5 overflow-y-auto"
          style={{ gridTemplateColumns: listMode ? 'minmax(0, 1fr)' : 'repeat(2, minmax(0, 1fr))' }}
        >
          {rows.map((row) => {
            const gradeAccent = getClassGradeAccent(row.className) || accent;
            const details = [row.teacher, row.room].filter((value) => value?.trim()).join(' / ');
            return (
              <div
                key={row.className}
                className="flex min-w-0 items-center gap-2 rounded-md border px-2 py-1.5"
                style={{
                  backgroundColor: palette.surfaceElevated,
                  borderColor: palette.border,
                  borderLeft: '2px solid ' + gradeAccent,
                }}
              >
                <span
                  className="shrink-0 rounded px-1.5 py-1 text-[10px] font-bold tabular-nums"
                  style={{
                    backgroundColor: 'color-mix(in srgb, ' + gradeAccent + ' 16%, ' + palette.surface + ')',
                    color: palette.textPrimary,
                  }}
                >
                  {row.className}
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className="line-clamp-2 break-words font-semibold leading-tight"
                    style={{ color: palette.textPrimary, fontSize: 'calc(0.82rem * var(--font-scale))' }}
                  >
                    {row.subject}
                  </div>
                  {details && (
                    <div className="mt-0.5 truncate text-[10px]" style={{ color: palette.textMuted }}>
                      {details}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
