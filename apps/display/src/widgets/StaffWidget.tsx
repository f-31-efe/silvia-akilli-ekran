import { useEffect, useMemo, useState } from 'react';
import { Users } from 'lucide-react';
import type { StaffMember, ThemePalette, WidgetConfig } from '@silvia/shared';
import { resolveMediaUrl } from '../lib/storage';

interface Props {
  staff: StaffMember[];
  widget: WidgetConfig;
  serverUrl: string;
  palette: ThemePalette;
  accent: string;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toLocaleUpperCase('tr-TR');
}

export function StaffWidget({ staff, widget, serverUrl, palette, accent }: Props) {
  const activeStaff = useMemo(
    () => staff.filter((s) => s.active).sort((a, b) => a.order - b.order),
    [staff]
  );

  const isSlide = widget.settings?.staffView === 'slide';
  const cardsPerSlide = Math.max(1, Math.min(4, Math.round(widget.settings?.staffCardsPerSlide ?? 2)));
  const pageSize = isSlide
    ? cardsPerSlide
    : widget.settings?.autoScroll !== false
    ? Math.max(1, activeStaff.length)
    : 6;
  const totalPages = Math.max(1, Math.ceil(activeStaff.length / pageSize));
  const intervalMs = Math.max(3, widget.settings?.intervalSeconds ?? 8) * 1000;
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (totalPages <= 1) {
      setPage(0);
      return;
    }
    const timer = window.setInterval(() => setPage((p) => (p + 1) % totalPages), intervalMs);
    return () => window.clearInterval(timer);
  }, [totalPages, intervalMs]);

  if (activeStaff.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center" style={{ color: palette.textMuted }}>
        <Users className="h-7 w-7 opacity-40" />
        <p className="text-sm font-medium">Öğretmen kadrosu henüz eklenmemiş.</p>
      </div>
    );
  }

  const visible = activeStaff.slice((page % totalPages) * pageSize, (page % totalPages) * pageSize + pageSize);
  const gridClass = isSlide && cardsPerSlide === 1
    ? 'grid flex-1 grid-cols-1 gap-3 content-center'
    : 'grid flex-1 grid-cols-2 gap-2 content-start';

  return (
    <div className="flex h-full flex-col justify-between gap-2 overflow-hidden">
      <div key={page} className={`silvia-fade-in ${gridClass} overflow-hidden`}>
        {visible.map((m) => {
          const photo = resolveMediaUrl(m.photoUrl, serverUrl);
          return (
            <div
              key={m.id}
              className={
                isSlide && cardsPerSlide === 1
                  ? 'flex flex-col items-center justify-center gap-3 rounded-xl border p-4 text-center'
                  : 'flex items-center gap-2.5 rounded-lg border px-2.5 py-2'
              }
              style={{ backgroundColor: palette.surfaceElevated, borderColor: palette.border }}
            >
              {photo ? (
                <div
                  className={
                    isSlide && cardsPerSlide === 1
                      ? 'h-20 w-20 shrink-0 overflow-hidden rounded-full border'
                      : 'h-10 w-10 shrink-0 overflow-hidden rounded-full border'
                  }
                  style={{ borderColor: palette.borderStrong }}
                >
                  <img
                    src={photo}
                    alt={m.name}
                    className="h-full w-full"
                    style={{
                      objectFit: m.imageTransform?.fit === 'contain' ? 'contain' : 'cover',
                      objectPosition: `${m.imageTransform?.posX ?? 50}% ${m.imageTransform?.posY ?? 50}%`,
                      transform:
                        (m.imageTransform?.zoom && m.imageTransform.zoom !== 1) || m.imageTransform?.rotate
                          ? `scale(${m.imageTransform?.zoom ?? 1}) rotate(${m.imageTransform?.rotate ?? 0}deg)`
                          : undefined,
                    }}
                  />
                </div>
              ) : (
                <div
                  className={
                    isSlide && cardsPerSlide === 1
                      ? 'flex h-20 w-20 shrink-0 items-center justify-center rounded-full text-xl font-bold'
                      : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold'
                  }
                  style={{ backgroundColor: palette.accentSoft, color: accent }}
                >
                  {initials(m.name)}
                </div>
              )}
              <div className={isSlide && cardsPerSlide === 1 ? 'min-w-0' : 'min-w-0 flex-1'}>
                {m.name?.trim() && (
                  <div
                    className="truncate font-semibold leading-tight"
                    style={{
                      color: palette.textPrimary,
                      fontSize: isSlide && cardsPerSlide === 1 ? 'calc(1.15rem * var(--font-scale))' : 'calc(0.88rem * var(--font-scale))',
                    }}
                  >
                    {m.name}
                  </div>
                )}
                {m.role?.trim() && (
                  <div
                    className="truncate mt-0.5"
                    style={{ color: accent, fontSize: isSlide && cardsPerSlide === 1 ? 'calc(0.88rem * var(--font-scale))' : '11px' }}
                  >
                    {m.role}
                  </div>
                )}
                {m.branch?.trim() && (
                  <div
                    className="truncate"
                    style={{ color: palette.textMuted, fontSize: isSlide && cardsPerSlide === 1 ? 'calc(0.78rem * var(--font-scale))' : '10px' }}
                  >
                    {m.branch}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-[11px]" style={{ color: palette.textMuted }}>
          <span className="tabular-nums">
            {isSlide ? `${(page % totalPages) + 1} / ${totalPages}` : `Sayfa ${(page % totalPages) + 1} / ${totalPages}`}
          </span>
          <div className="flex items-center gap-1">
            {Array.from({ length: totalPages }).map((_, i) => (
              <span
                key={i}
                className="h-1 rounded-full transition-all duration-300"
                style={{
                  width: i === page % totalPages ? 16 : 5,
                  backgroundColor: i === page % totalPages ? accent : palette.borderStrong,
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
