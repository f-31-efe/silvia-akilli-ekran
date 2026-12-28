import { useEffect, useMemo, useState } from 'react';
import { Newspaper } from 'lucide-react';
import { formatShortTurkishDate, type NewsItem, type ThemePalette, type WidgetConfig } from '@silvia/shared';
import { resolveMediaUrl } from '../lib/storage';
import { CachedImage } from '../components/CachedImage';

interface Props {
  news: NewsItem[];
  widget: WidgetConfig;
  serverUrl: string;
  palette: ThemePalette;
  accent: string;
}

export function NewsWidget({ news, widget, serverUrl, palette, accent }: Props) {
  const activeNews = useMemo(() => news.filter((n) => n.active), [news]);
  const intervalMs = Math.max(4, widget.settings?.intervalSeconds ?? 8) * 1000;
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (activeNews.length <= 1) {
      setIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setIdx((i) => (i + 1) % activeNews.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [activeNews.length, intervalMs]);

  if (activeNews.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center" style={{ color: palette.textMuted }}>
        <Newspaper className="h-7 w-7 opacity-40" />
        <p className="text-sm font-medium">Yayınlanmış okul haberi yok.</p>
      </div>
    );
  }

  const current = activeNews[idx % activeNews.length];
  const imgSrc = resolveMediaUrl(current.imageUrl, serverUrl);

  return (
    <div key={current.id} className="silvia-fade-in flex h-full flex-col gap-2.5 overflow-hidden">
      {imgSrc && (
        <div className="relative h-[48%] min-h-[90px] w-full overflow-hidden rounded-lg" style={{ backgroundColor: palette.bgSecondary }}>
          <CachedImage src={imgSrc} alt={current.title} className="h-full w-full object-cover" />
          {current.category?.trim() && <span
            className="absolute left-2.5 top-2.5 rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide"
            style={{ backgroundColor: accent, color: palette.accentText }}
          >{current.category}</span>}
        </div>
      )}
      <div className="flex flex-1 flex-col justify-between min-h-0">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: palette.textMuted }}>
            <span>{current.author || 'Dörtyol Fen Lisesi'}</span>
            {current.date?.trim() && <span className="tabular-nums">{formatShortTurkishDate(current.date)}</span>}
          </div>
          {current.title?.trim() && <h3 className="font-heading mt-1 line-clamp-2 font-semibold leading-snug" style={{ color: palette.textPrimary, fontSize: 'calc(1rem * var(--font-scale))' }}>{current.title}</h3>}
          {current.summary?.trim() && <p className="mt-1 line-clamp-3 leading-relaxed" style={{ color: palette.textSecondary, fontSize: 'calc(0.84rem * var(--font-scale))' }}>{current.summary}</p>}
        </div>

        {activeNews.length > 1 && (
          <div className="mt-2 flex items-center justify-between">
            <span className="tabular-nums text-[11px]" style={{ color: palette.textMuted }}>
              Haber {idx + 1} / {activeNews.length}
            </span>
            <div className="flex gap-1">
              {activeNews.map((n, i) => (
                <span
                  key={n.id}
                  className="h-1.5 rounded-full transition-all"
                  style={{
                    width: i === idx ? 16 : 6,
                    backgroundColor: i === idx ? accent : palette.borderStrong,
                  }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
