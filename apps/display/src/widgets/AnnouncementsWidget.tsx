import { useEffect, useMemo, useState } from 'react';
import { Bell, Pin } from 'lucide-react';
import { formatShortTurkishDate, type AnnouncementItem, type ThemePalette, type WidgetConfig } from '@silvia/shared';
import { resolveMediaUrl } from '../lib/storage';

interface Props {
  items: AnnouncementItem[];
  widget: WidgetConfig;
  palette: ThemePalette;
  accent: string;
  serverUrl?: string;
}

const PRIORITY_LABEL: Record<AnnouncementItem['priority'], string> = {
  acil: 'Acil',
  onemli: 'Önemli',
  normal: 'Duyuru',
};

export function AnnouncementsWidget({ items, widget, palette, accent, serverUrl = '' }: Props) {
  const activeItems = useMemo(() => {
    const filtered = items.filter((item) => item.active);
    return filtered.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [items]);

  const intervalMs = Math.max(4, widget.settings?.intervalSeconds ?? 7) * 1000;
  const pageSize = widget.settings?.autoScroll !== false
    ? Math.max(1, activeItems.length)
    : activeItems.some((item) => (item.body?.length ?? 0) > 180 || (item.title?.length ?? 0) > 65)
    ? 1
    : Math.max(1, Math.min(4, widget.settings?.maxItems ?? 2));
  const [activePage, setActivePage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(activeItems.length / pageSize));

  useEffect(() => {
    setActivePage((current) => current % totalPages);
    if (totalPages <= 1) return;
    const timer = window.setInterval(() => setActivePage((current) => (current + 1) % totalPages), intervalMs);
    return () => window.clearInterval(timer);
  }, [totalPages, intervalMs]);

  if (activeItems.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center" style={{ color: palette.textMuted }}>
        <Bell className="h-7 w-7 opacity-40" />
        <p className="text-sm font-medium">Yayınlanmış duyuru bulunmuyor.</p>
      </div>
    );
  }

  const currentPage = activePage % totalPages;
  const visible = activeItems.slice(currentPage * pageSize, currentPage * pageSize + pageSize);
  const badgeColors = (priority: AnnouncementItem['priority']) => {
    if (priority === 'acil') return { bg: palette.badgeUrgentBg, color: palette.badgeUrgentText };
    if (priority === 'onemli') return { bg: palette.badgeWarnBg, color: palette.badgeWarnText };
    return { bg: palette.badgeInfoBg, color: palette.badgeInfoText };
  };

  return (
    <div className="relative flex h-full min-h-0 flex-col gap-2.5 overflow-hidden">
      <div key={currentPage} className="silvia-fade-in relative flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden">
        {visible.map((item) => {
          const badge = badgeColors(item.priority);
          const imgSrc = item.imageUrl ? resolveMediaUrl(item.imageUrl, serverUrl) : '';
          const position = item.imagePosition ?? 'top';
          const transform = item.imageTransform;
          const imageClass = position === 'left'
            ? 'relative h-20 w-24 shrink-0 overflow-hidden rounded-md'
            : position === 'thumb'
            ? 'relative h-12 w-12 shrink-0 overflow-hidden rounded-md'
            : 'relative h-24 w-full shrink-0 overflow-hidden rounded-md';

          return (
            <article
              key={item.id}
              className={`silvia-active-slide relative flex min-h-0 flex-1 overflow-hidden rounded-lg border p-2.5 ${
                position === 'left' || position === 'thumb'
                  ? 'flex-row items-center gap-3'
                  : 'flex-col gap-2'
              }`}
              style={{
                backgroundColor: palette.surfaceElevated,
                borderColor: item.priority === 'acil' ? palette.badgeUrgentText + '44' : palette.border,
                borderLeftWidth: item.priority === 'acil' || item.pinned ? 3 : 1,
                borderLeftColor: item.priority === 'acil' ? palette.badgeUrgentText : item.pinned ? accent : palette.border,
              }}
            >
              {imgSrc && (
                <div className={imageClass} style={{ backgroundColor: palette.bgSecondary }}>
                  <img
                    src={imgSrc}
                    alt={item.title || ''}
                    className="h-full w-full"
                    style={{
                      objectFit: transform?.fit === 'contain' ? 'contain' : 'cover',
                      objectPosition: `${transform?.posX ?? 50}% ${transform?.posY ?? 50}%`,
                      transform:
                        (transform?.zoom && transform.zoom !== 1) || transform?.rotate
                          ? `scale(${transform?.zoom ?? 1}) rotate(${transform?.rotate ?? 0}deg)`
                          : undefined,
                    }}
                  />
                </div>
              )}
              <div className="relative z-10 min-w-0 flex-1 overflow-hidden">
                <div className="mb-1 flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                    <span
                      className="shrink-0 rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
                      style={{ backgroundColor: badge.bg, color: badge.color }}
                    >
                      {PRIORITY_LABEL[item.priority]}
                    </span>
                    {item.category?.trim() && (
                      <span className="max-w-full truncate text-[11px] font-medium" style={{ color: palette.textMuted }}>
                        {item.category}
                      </span>
                    )}
                    {item.pinned && <Pin className="h-3 w-3 shrink-0" style={{ color: accent }} />}
                  </div>
                  {item.date?.trim() && (
                    <span className="shrink-0 whitespace-nowrap text-right text-[11px] tabular-nums" style={{ color: palette.textMuted }}>
                      {formatShortTurkishDate(item.date)}
                    </span>
                  )}
                </div>
                {item.title?.trim() && (
                  <h3
                    className="min-w-0 line-clamp-3 break-words font-heading font-semibold leading-snug tracking-tight"
                    style={{ color: palette.textPrimary, fontSize: 'calc(0.98rem * var(--font-scale))' }}
                  >
                    {item.title}
                  </h3>
                )}
                {item.body?.trim() && (
                  <p
                    className="mt-1 min-w-0 line-clamp-4 break-words leading-relaxed"
                    style={{ color: palette.textSecondary, fontSize: 'calc(0.84rem * var(--font-scale))' }}
                  >
                    {item.body}
                  </p>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="relative z-10 flex shrink-0 items-center justify-center gap-1.5 pt-0.5">
          {Array.from({ length: totalPages }).map((_, index) => (
            <span
              key={index}
              className="h-1.5 rounded-full transition-all duration-500"
              style={{
                width: index === currentPage ? 18 : 6,
                backgroundColor: index === currentPage ? accent : palette.borderStrong,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

