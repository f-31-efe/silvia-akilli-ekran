import { useEffect, useMemo, useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import type { PhotoSlideItem, ThemePalette, WidgetConfig } from '@silvia/shared';
import { resolveMediaUrl } from '../lib/storage';
import { CachedImage } from '../components/CachedImage';

interface Props {
  photos: PhotoSlideItem[];
  widget: WidgetConfig;
  serverUrl: string;
  palette: ThemePalette;
  accent: string;
  kenBurns?: boolean;
}

function userEnteredTitle(title: string, imageUrl: string): string {
  const value = title?.trim() ?? '';
  if (!value) return '';
  const sourceName = imageUrl.split(/[?#]/, 1)[0].split('/').pop() ?? '';
  let decodedName = sourceName;
  try { decodedName = decodeURIComponent(sourceName); } catch { /* keep encoded source name */ }
  const sourceStem = decodedName.replace(/\.[^.]+$/, '');
  if (value.toLocaleLowerCase('tr-TR') === sourceStem.toLocaleLowerCase('tr-TR')) return '';
  if (/^k_\d{6,}_dsc_\d+$/i.test(value)) return '';
  return value;
}
export function PhotosWidget({ photos, widget, serverUrl, palette, accent, kenBurns }: Props) {
  const activePhotos = useMemo(
    () => photos.filter((p) => p.active).sort((a, b) => a.order - b.order),
    [photos]
  );

  const defaultIntervalSec = Math.max(3, widget.settings?.intervalSeconds ?? 6);
  const transition = widget.settings?.transition ?? 'fade';
  const [index, setIndex] = useState(0);

  const current = activePhotos.length > 0 ? activePhotos[index % activePhotos.length] : undefined;
  const currentDurationMs = Math.max(2, current?.durationSeconds ?? defaultIntervalSec) * 1000;

  useEffect(() => {
    if (activePhotos.length <= 1) {
      setIndex(0);
      return;
    }
    const timer = window.setTimeout(() => {
      setIndex((i) => (i + 1) % activePhotos.length);
    }, currentDurationMs);
    return () => window.clearTimeout(timer);
  }, [activePhotos.length, index, currentDurationMs]);

  if (!current) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center" style={{ color: palette.textMuted }}>
        <ImageIcon className="h-7 w-7 opacity-40" />
        <p className="text-sm font-medium">Henüz fotoğraf eklenmemiş.</p>
      </div>
    );
  }

  const src = resolveMediaUrl(current.imageUrl, serverUrl);
  const tr = current.imageTransform;
  const effectiveFit = tr?.fit === 'contain' || (!tr?.fit && current.fit === 'contain') ? 'contain' : 'cover';
  const title = userEnteredTitle(current.title, current.imageUrl);
  const hasCaption = Boolean(title || current.caption?.trim());
  const imgTransform =
    (tr?.zoom && tr.zoom !== 1) || tr?.rotate
      ? `scale(${tr?.zoom ?? 1}) rotate(${tr?.rotate ?? 0}deg)`
      : undefined;

  return (
    <div className="relative h-full w-full overflow-hidden rounded-lg" style={{ backgroundColor: palette.bgSecondary }}>
      <CachedImage
        key={current.id}
        src={src}
        alt={title || ''}
        className={
          transition === 'none'
            ? `h-full w-full ${kenBurns && !imgTransform ? 'silvia-ken-burns' : ''}`
            : transition === 'slide'
            ? `silvia-slide-in h-full w-full`
            : `silvia-fade-in h-full w-full ${kenBurns && !imgTransform ? 'silvia-ken-burns' : ''}`
        }
        style={{
          objectFit: effectiveFit,
          objectPosition: `${tr?.posX ?? 50}% ${tr?.posY ?? 50}%`,
          transform: imgTransform,
        }}
        loading="lazy" decoding="async"
      />
      {hasCaption && (
        <div
          className="absolute inset-x-0 bottom-0 px-4 pb-3 pt-10"
          style={{
            background: 'linear-gradient(to top, rgba(10,14,22,0.84) 0%, rgba(10,14,22,0.42) 60%, rgba(10,14,22,0) 100%)',
          }}
        >
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              {title && (
                <h3 className="font-heading truncate text-sm font-semibold text-white">
                  {title}
                </h3>
              )}
              {current.caption && (
                <p className="truncate text-xs text-white/80 mt-0.5">{current.caption}</p>
              )}
            </div>
            {activePhotos.length > 1 && (
              <div className="flex shrink-0 items-center gap-1 pb-1">
                {activePhotos.map((p, i) => (
                  <span
                    key={p.id}
                    className="h-1.5 rounded-full transition-all duration-300"
                    style={{
                      width: i === index ? 16 : 6,
                      backgroundColor: i === index ? '#FFFFFF' : 'rgba(255,255,255,0.45)',
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {!hasCaption && activePhotos.length > 1 && (
        <div className="absolute bottom-2.5 right-3 flex items-center gap-1">
          {activePhotos.map((p, i) => (
            <span
              key={p.id}
              className="h-1.5 rounded-full"
              style={{
                width: i === index ? 14 : 6,
                backgroundColor: i === index ? accent : 'rgba(255,255,255,0.55)',
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
