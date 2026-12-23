import { useEffect, useMemo, useState } from 'react';
import { Bell, Pin } from 'lucide-react';
import { formatShortTurkishDate, type AnnouncementItem, type ThemePalette, type WidgetConfig } from '@silvia/shared';

interface Props {
  items: AnnouncementItem[];
  widget: WidgetConfig;
  palette: ThemePalette;
  accent: string;
}

const PRIORITY_LABEL: Record<AnnouncementItem['priority'], string> = {
  acil: 'Acil',
  onemli: 'Önemli',
  normal: 'Duyuru',
};

export function AnnouncementsWidget({ items, widget, palette, accent }: Props) {
  const activeItems = useMemo(() => {
    const filtered = items.filter((a) => a.active);
    return filtered.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [items]);

  const intervalMs = Math.max(4, widget.settings?.intervalSeconds ?? 7) * 1000;
  const pageSize = widget.settings?.autoScroll !== false ? Math.max(1,activeItems.length) : activeItems.some((item) => item.body.length > 180 || item.title.length > 65) ? 1 : Math.max(1, Math.min(4, widget.settings?.maxItems ?? 2));
  const [activePage, setActivePage] = useState(0);

  const totalPages = Math.max(1, Math.ceil(activeItems.length / pageSize));

  useEffect(() => {
    if (totalPages <= 1) {
      setActivePage(0);
      return;
    }
    const timer = window.setInterval(() => {
      setActivePage((p) => (p + 1) % totalPages);
    }, intervalMs);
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

  const start = (activePage % totalPages) * pageSize;
  const visible = activeItems.slice(start, start + pageSize);

  const badgeColors = (priority: AnnouncementItem['priority']) => {
    if (priority === 'acil') return { bg: palette.badgeUrgentBg, color: palette.badgeUrgentText };
    if (priority === 'onemli') return { bg: palette.badgeWarnBg, color: palette.badgeWarnText };
    return { bg: palette.badgeInfoBg, color: palette.badgeInfoText };
  };

  return (
    <div className="flex h-full flex-col justify-between gap-2.5 overflow-hidden">
      <div key={activePage} className="silvia-fade-in flex flex-1 flex-col gap-2.5 overflow-hidden">
        {visible.map((item) => {
          const badge = badgeColors(item.priority);
          return (
            <article
              key={item.id}
              className="flex flex-1 flex-col justify-center rounded-lg border px-3.5 py-2.5 transition-colors"
              style={{
                backgroundColor: palette.surfaceElevated,
                borderColor: item.priority === 'acil' ? palette.badgeUrgentText + '44' : palette.border,
                borderLeftWidth: item.priority === 'acil' || item.pinned ? 3 : 1,
                borderLeftColor: item.priority === 'acil' ? palette.badgeUrgentText : item.pinned ? accent : palette.border,
              }}
            >
              <div className="mb-1 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className="rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
                    style={{ backgroundColor: badge.bg, color: badge.color }}
                  >
                    {PRIORITY_LABEL[item.priority]}
                  </span>
                  <span className="text-[11px] font-medium" style={{ color: palette.textMuted }}>
                    {item.category}
                  </span>
                  {item.pinned && <Pin className="h-3 w-3" style={{ color: accent }} />}
                </div>
                <span className="tabular-nums text-[11px]" style={{ color: palette.textMuted }}>
                  {formatShortTurkishDate(item.date)}
                </span>
              </div>
              <h3
                className="font-heading break-words font-semibold leading-snug"
                style={{ color: palette.textPrimary, fontSize: 'calc(0.98rem * var(--font-scale))' }}
              >
                {item.title}
              </h3>
              <p
                className="mt-1 break-words leading-relaxed"
                style={{ color: palette.textSecondary, fontSize: 'calc(0.84rem * var(--font-scale))' }}
              >
                {item.body}
              </p>
            </article>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-end gap-1.5 pt-0.5">
          {Array.from({ length: totalPages }).map((_, idx) => (
            <span
              key={idx}
              className="h-1.5 rounded-full transition-all duration-300"
              style={{
                width: idx === activePage ? 18 : 6,
                backgroundColor: idx === activePage ? accent : palette.borderStrong,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
