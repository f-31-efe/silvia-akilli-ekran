import { useEffect, useState } from 'react';
import { CalendarDays, Layers } from 'lucide-react';
import type { CustomBlock, ThemePalette } from '@silvia/shared';
import { resolveMediaUrl } from '../lib/storage';
import { CachedImage } from '../components/CachedImage';

interface Props {
  blocks: CustomBlock[];
  now: Date;
  serverUrl: string;
  palette: ThemePalette;
  accent: string;
}

function MiniSlider({ images, serverUrl }: { images: string[]; serverUrl: string }) {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    if (images.length <= 1) {
      setIdx(0);
      return;
    }
    const t = window.setInterval(() => setIdx((i) => (i + 1) % images.length), 5000);
    return () => window.clearInterval(t);
  }, [images.length]);

  if (images.length === 0) return null;
  const src = resolveMediaUrl(images[idx % images.length], serverUrl);
  return (
    <div className="relative overflow-hidden rounded-lg bg-slate-900/10">
      <CachedImage src={src} alt="" className="max-h-40 w-full object-cover" loading="lazy" />
      {images.length > 1 && (
        <div className="absolute bottom-1.5 right-2 flex gap-1">
          {images.map((_, i) => (
            <span
              key={i}
              className="h-1.5 rounded-full"
              style={{ width: i === idx % images.length ? 12 : 5, backgroundColor: i === idx % images.length ? '#fff' : 'rgba(255,255,255,.5)' }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function CustomPanelWidget({ blocks, now, serverUrl, palette, accent }: Props) {
  const visible = blocks.filter((b) => b.visible);

  if (visible.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center" style={{ color: palette.textMuted }}>
        <Layers className="h-7 w-7 opacity-40" />
        <p className="text-sm font-medium">Henüz blok eklenmemiş.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {visible.map((b) => {
        if (b.type === 'text') {
          return (
            <div key={b.id} className="rounded-lg border p-3" style={{ backgroundColor: palette.surfaceElevated, borderColor: palette.border }}>
              {b.title && <h4 className="font-heading text-sm font-semibold" style={{ color: accent }}>{b.title}</h4>}
              {b.text && <p className="mt-1 whitespace-pre-line text-xs leading-relaxed" style={{ color: palette.textPrimary }}>{b.text}</p>}
            </div>
          );
        }
        if (b.type === 'list') {
          return (
            <div key={b.id} className="rounded-lg border p-3" style={{ backgroundColor: palette.surfaceElevated, borderColor: palette.border }}>
              {b.title && <h4 className="font-heading mb-1.5 text-sm font-semibold" style={{ color: accent }}>{b.title}</h4>}
              <ul className="space-y-1 text-xs" style={{ color: palette.textPrimary }}>
                {(b.items ?? []).filter(Boolean).map((it, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>
          );
        }
        if (b.type === 'table') {
          const headers = b.headers ?? [];
          const rows = b.rows ?? [];
          return (
            <div key={b.id} className="overflow-hidden rounded-lg border" style={{ borderColor: palette.border }}>
              {b.title && (
                <div className="border-b px-3 py-1.5 text-xs font-semibold" style={{ backgroundColor: palette.accentSoft, color: accent, borderColor: palette.border }}>
                  {b.title}
                </div>
              )}
              <table className="w-full text-left text-xs">
                {headers.length > 0 && (
                  <thead style={{ backgroundColor: palette.bgSecondary, color: palette.textSecondary }}>
                    <tr>
                      {headers.map((h, i) => (
                        <th key={i} className="px-2.5 py-1.5 font-semibold">{h}</th>
                      ))}
                    </tr>
                  </thead>
                )}
                <tbody>
                  {rows.map((row, ri) => (
                    <tr key={ri} className="border-t" style={{ borderColor: palette.border, color: palette.textPrimary }}>
                      {row.map((cell, ci) => (
                        <td key={ci} className="px-2.5 py-1.5">{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (b.type === 'image') {
          return (
            <div key={b.id} className="space-y-1.5">
              {b.title && <h4 className="font-heading text-xs font-semibold" style={{ color: accent }}>{b.title}</h4>}
              <MiniSlider images={b.images ?? []} serverUrl={serverUrl} />
            </div>
          );
        }
        if (b.type === 'countdown') {
          const target = b.targetDate ? new Date(`${b.targetDate}T00:00:00`) : null;
          const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          const diff = target && Number.isFinite(target.getTime())
            ? Math.round((target.getTime() - today.getTime()) / 86_400_000)
            : null;
          return (
            <div
              key={b.id}
              className="flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5"
              style={{ backgroundColor: palette.accentSoft, borderColor: palette.border }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <CalendarDays className="h-4 w-4 shrink-0" style={{ color: accent }} />
                <div className="min-w-0">
                  <div className="truncate text-xs font-semibold" style={{ color: palette.textPrimary }}>{b.title || 'Tarih Sayacı'}</div>
                  {b.targetDate && <div className="tabular-nums text-[10px]" style={{ color: palette.textMuted }}>{b.targetDate}</div>}
                </div>
              </div>
              <div className="tabular-nums shrink-0 rounded-md px-2.5 py-1 text-sm font-bold" style={{ backgroundColor: accent, color: palette.accentText }}>
                {diff === null ? '—' : diff === 0 ? 'Bugün' : diff > 0 ? `${diff} gün` : `${Math.abs(diff)} gün önce`}
              </div>
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}
