import { useEffect, useMemo, useState } from 'react';
import { Clock, BookOpen } from 'lucide-react';
import {
  computeBellStatus,
  DAY_LABELS_TR,
  type BellPeriod,
  type DayOfWeek,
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

  // Hafta sonu veya ders sonrası boş görünmemesi için gösterilecek gün ve ders saatini akıllıca seç
  const displayDay: DayOfWeek =
    bell.dayOfWeek === 'cumartesi' || bell.dayOfWeek === 'pazar' ? 'pazartesi' : bell.dayOfWeek;

  const isPreviewFallback =
    bell.state === 'weekend' || bell.state === 'after-school' || !bell.currentPeriod;

  const displayPeriod = bell.currentPeriod ?? bell.nextPeriod ?? 1;

  const todaysLessons = useMemo(() => {
    const exact = lessons.filter((l) => l.day === displayDay && l.period === displayPeriod);
    if (exact.length > 0) return exact;
    return lessons.filter((l) => l.period === displayPeriod).slice(0, 6);
  }, [lessons, displayDay, displayPeriod]);

  // Çok sınıf varsa otomatik sayfalama
  const listMode = widget.settings?.lessonView === 'list';
  const pageSize = listMode || widget.settings?.autoScroll !== false ? Math.max(1,todaysLessons.length) : 6;
  const totalPages = Math.max(1, Math.ceil(todaysLessons.length / pageSize));
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (totalPages <= 1) {
      setPage(0);
      return;
    }
    const timer = window.setInterval(() => setPage((p) => (p + 1) % totalPages), 9000);
    return () => window.clearInterval(timer);
  }, [totalPages]);

  const visibleLessons = todaysLessons.slice(page * pageSize, page * pageSize + pageSize);

  const periodObj = bellSchedule.find((b) => b.period === displayPeriod && !b.isBreak);

  if (lessons.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center" style={{ color: palette.textMuted }}>
        <BookOpen className="h-7 w-7 opacity-40" />
        <p className="text-sm font-medium">Ders programı henüz eklenmemiş.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-2.5 overflow-hidden">
      {/* Durum şeridi */}
      <div
        className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2"
        style={{ backgroundColor: palette.accentSoft, borderColor: palette.border }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Clock className="h-4 w-4 shrink-0" style={{ color: accent }} />
          <div className="min-w-0">
            <div className="truncate text-xs font-bold uppercase tracking-wider" style={{ color: accent }}>
              {bell.state === 'lesson'
                ? `${displayPeriod}. Ders · Aktif`
                : bell.state === 'break'
                ? `Teneffüs · Sıradaki: ${displayPeriod}. Ders`
                : bell.state === 'after-school' ? 'Dersler Tamamlandı' : `${DAY_LABELS_TR[displayDay]} · ${displayPeriod}. Ders Önizleme`}
            </div>
            <div className="truncate text-[11px]" style={{ color: palette.textSecondary }}>
              {bell.state === 'after-school' ? 'Dersler tamamlandı' : periodObj ? `${periodObj.start} – ${periodObj.end}` : bell.subLabel}
            </div>
          </div>
        </div>
        {bell.remainingSeconds > 0 && (
          <div
            className="tabular-nums rounded-md px-2.5 py-1 text-sm font-bold"
            style={{ backgroundColor: accent, color: palette.accentText }}
          >
            {bell.remainingFormatted}
          </div>
        )}
      </div>

      {/* Sınıf bazlı tablo */}
      <div className="flex-1 overflow-hidden">
        <div className={listMode ? "grid gap-1.5 content-start" : "grid h-full grid-cols-2 gap-2 content-start"}>
          {visibleLessons.map((lesson) => (
            listMode ? <div key={lesson.id} className="grid grid-cols-[0.7fr_0.7fr_1.5fr_1.5fr] gap-2 rounded border px-2 py-1.5 text-sm"
              style={{backgroundColor:palette.surfaceElevated,borderColor:palette.border,color:palette.textPrimary}}>
              <strong style={{color:accent}}>{lesson.className}</strong><span>{lesson.room?.trim()||''}</span>
              <span>{lesson.subject}</span><span>{lesson.teacher}</span>
            </div> : <div
              key={lesson.id}
              className="flex items-center gap-2.5 rounded-lg border px-3 py-2"
              style={{
                backgroundColor: palette.surfaceElevated,
                borderColor: palette.border,
              }}
            >
              <div
                className="flex h-10 w-12 shrink-0 flex-col items-center justify-center rounded-md font-bold"
                style={{ backgroundColor: palette.bgSecondary, color: accent }}
              >
                <span className="text-sm leading-none">{lesson.className}</span>
                {lesson.room && (
                  <span className="mt-0.5 text-[9px] font-medium opacity-80">{lesson.room}</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div
                  className="break-words font-semibold leading-tight"
                  style={{ color: palette.textPrimary, fontSize: 'calc(0.9rem * var(--font-scale))' }}
                >
                  {lesson.subject}
                </div>
                <div
                  className="break-words text-xs mt-0.5"
                  style={{ color: palette.textMuted }}
                >
                  {lesson.teacher}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
