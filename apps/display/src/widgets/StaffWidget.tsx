import { useEffect, useMemo, useState } from 'react';
import { Users } from 'lucide-react';
import type { StaffMember, ThemePalette, WidgetConfig } from '@silvia/shared';
import { resolveMediaUrl } from '../lib/storage';
import { CachedImage } from '../components/CachedImage';

interface Props {
  staff: StaffMember[];
  widget: WidgetConfig;
  serverUrl: string;
  palette: ThemePalette;
  accent: string;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toLocaleUpperCase('tr-TR');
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
    setPage((current) => current % totalPages);
    if (totalPages <= 1) return;
    const timer = window.setInterval(() => setPage((current) => (current + 1) % totalPages), intervalMs);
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

  const currentPage = page % totalPages;
  const visible = activeStaff.slice(currentPage * pageSize, currentPage * pageSize + pageSize);
  const slideGridClass = cardsPerSlide === 1
    ? 'grid h-full min-h-0 flex-1 grid-cols-1 grid-rows-1 gap-3'
    : cardsPerSlide === 2
    ? 'grid h-full min-h-0 flex-1 grid-cols-2 grid-rows-1 gap-3'
    : cardsPerSlide === 3
    ? 'grid h-full min-h-0 flex-1 grid-cols-3 grid-rows-1 gap-2'
    : 'grid h-full min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-2';
  const slideAvatarClass = cardsPerSlide === 1
    ? 'h-40 w-40'
    : cardsPerSlide === 2
    ? 'h-28 w-28'
    : cardsPerSlide === 3
    ? 'h-24 w-24'
    : 'h-20 w-20';

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 overflow-hidden">
      <div
        key={currentPage}
        className={`silvia-fade-in min-h-0 overflow-hidden ${isSlide ? slideGridClass : 'grid flex-1 grid-cols-2 content-start gap-2'}`}
      >
        {visible.map((member) => {
          const photo = resolveMediaUrl(member.photoUrl, serverUrl);
          const avatarClass = isSlide ? slideAvatarClass : 'h-10 w-10';
          return (
            <article
              key={member.id}
              className={isSlide
                ? 'silvia-active-slide flex h-full min-h-0 min-w-0 flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border p-2 text-center'
                : 'flex min-w-0 items-center gap-2.5 overflow-hidden rounded-lg border px-2.5 py-2'}
              style={{ backgroundColor: palette.surfaceElevated, borderColor: palette.border }}
            >
              {photo ? (
                <div
                  className={`relative ${avatarClass} shrink-0 overflow-hidden rounded-full border`}
                  style={{ borderColor: palette.borderStrong }}
                >
                  <CachedImage
                    src={photo}
                    alt={member.name}
                    className="h-full w-full object-cover"
                    style={{
                      objectFit: 'cover',
                      objectPosition: `${member.imageTransform?.posX ?? 50}% ${member.imageTransform?.posY ?? 50}%`,
                      transform:
                        (member.imageTransform?.zoom && member.imageTransform.zoom !== 1) || member.imageTransform?.rotate
                          ? `scale(${member.imageTransform?.zoom ?? 1}) rotate(${member.imageTransform?.rotate ?? 0}deg)`
                          : undefined,
                    }}
                  />
                </div>
              ) : (
                <div
                  className={`flex ${avatarClass} shrink-0 items-center justify-center overflow-hidden rounded-full font-bold ${isSlide ? 'text-2xl' : 'text-xs'}`}
                  style={{ backgroundColor: palette.accentSoft, color: accent }}
                  aria-label={`${member.name} için fotoğraf yok`}
                >
                  {initials(member.name)}
                </div>
              )}
              <div className={`min-w-0 ${isSlide ? 'w-full' : 'flex-1'}`}>
                {member.name?.trim() && (
                  <div
                    className={`${isSlide ? 'line-clamp-2 break-words' : 'truncate'} font-semibold leading-tight`}
                    style={{
                      color: palette.textPrimary,
                      fontSize: isSlide && cardsPerSlide === 1
                        ? 'calc(1.35rem * var(--font-scale))'
                        : isSlide
                        ? 'calc(1rem * var(--font-scale))'
                        : 'calc(0.88rem * var(--font-scale))',
                    }}
                  >
                    {member.name}
                  </div>
                )}
                {member.role?.trim() && (
                  <div
                    className={`${isSlide ? 'line-clamp-2 break-words' : 'truncate'} mt-0.5 font-medium`}
                    style={{ color: accent, fontSize: isSlide ? 'calc(0.9rem * var(--font-scale))' : '11px' }}
                  >
                    {member.role}
                  </div>
                )}
                {member.branch?.trim() && (
                  <div
                    className={`${isSlide ? 'line-clamp-2 break-words' : 'truncate'}`}
                    style={{ color: palette.textMuted, fontSize: isSlide ? 'calc(0.8rem * var(--font-scale))' : '10px' }}
                  >
                    {member.branch}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className={`flex shrink-0 items-center ${isSlide ? 'justify-center' : 'justify-between'} text-[11px]`} style={{ color: palette.textMuted }}>
          {!isSlide && <span className="tabular-nums">Sayfa {currentPage + 1} / {totalPages}</span>}
          <div className="flex items-center gap-1" aria-label={`Slayt ${currentPage + 1} / ${totalPages}`}>
            {Array.from({ length: totalPages }).map((_, index) => (
              <span
                key={index}
                className="h-1 rounded-full transition-all duration-500"
                style={{
                  width: index === currentPage ? 16 : 5,
                  backgroundColor: index === currentPage ? accent : palette.borderStrong,
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
