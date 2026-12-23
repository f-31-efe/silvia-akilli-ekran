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

  const pageSize = widget.settings?.autoScroll !== false ? Math.max(1,activeStaff.length) : 6;
  const totalPages = Math.max(1, Math.ceil(activeStaff.length / pageSize));
  const intervalMs = Math.max(5, widget.settings?.intervalSeconds ?? 8) * 1000;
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

  const visible = activeStaff.slice(page * pageSize, page * pageSize + pageSize);

  return (
    <div className="flex h-full flex-col justify-between gap-2 overflow-hidden">
      <div key={page} className="silvia-fade-in grid flex-1 grid-cols-2 gap-2 content-start overflow-hidden">
        {visible.map((m) => {
          const photo = resolveMediaUrl(m.photoUrl, serverUrl);
          return (
            <div
              key={m.id}
              className="flex items-center gap-2.5 rounded-lg border px-2.5 py-2"
              style={{ backgroundColor: palette.surfaceElevated, borderColor: palette.border }}
            >
              {photo ? (
                <img
                  src={photo}
                  alt={m.name}
                  className="h-10 w-10 shrink-0 rounded-full object-cover border"
                  style={{ borderColor: palette.borderStrong }}
                />
              ) : (
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                  style={{ backgroundColor: palette.accentSoft, color: accent }}
                >
                  {initials(m.name)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div
                  className="truncate font-semibold leading-tight"
                  style={{ color: palette.textPrimary, fontSize: 'calc(0.88rem * var(--font-scale))' }}
                >
                  {m.name}
                </div>
                <div className="truncate text-[11px] mt-0.5" style={{ color: accent }}>
                  {m.role}
                </div>
                <div className="truncate text-[10px]" style={{ color: palette.textMuted }}>
                  {m.branch}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-[11px]" style={{ color: palette.textMuted }}>
          <span className="tabular-nums">
            Sayfa {page + 1} / {totalPages}
          </span>
          <div className="flex gap-1">
            {Array.from({ length: totalPages }).map((_, i) => (
              <span
                key={i}
                className="h-1.5 rounded-full transition-all"
                style={{
                  width: i === page ? 16 : 6,
                  backgroundColor: i === page ? accent : palette.borderStrong,
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
