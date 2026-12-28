import { useMemo } from 'react';
import { Flag } from 'lucide-react';
import {
  activeSpecialDay,
  SPECIAL_DAYS,
  type SpecialDayConfig,
  type SpecialDayTemplate,
  type ThemePalette,
} from '@silvia/shared';
import { resolveMediaUrl } from '../lib/storage';
import { CachedImage } from '../components/CachedImage';

interface Props {
  config?: SpecialDayConfig;
  now: Date;
  serverUrl: string;
  palette: ThemePalette;
  accent: string;
}

function nextUpcomingDay(config: SpecialDayConfig | undefined, now: Date): { day: SpecialDayTemplate; daysLeft: number } | undefined {
  const custom = config?.custom ?? [];
  const all = [
    ...SPECIAL_DAYS.map((d) => custom.find((x) => x.id === d.id) ?? d),
    ...custom.filter((d) => !SPECIAL_DAYS.some((x) => x.id === d.id)),
  ];
  const pool = config?.enabledIds?.length ? all.filter((d) => config.enabledIds.includes(d.id)) : all;
  const list = pool.length ? pool : all;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let best: { day: SpecialDayTemplate; daysLeft: number } | undefined;
  for (const day of list) {
    const [mStr, dStr] = day.date.split('-');
    const m = Number(mStr) - 1;
    const d = Number(dStr);
    if (!Number.isFinite(m) || !Number.isFinite(d)) continue;
    let target = new Date(now.getFullYear(), m, d);
    if (target < today) target = new Date(now.getFullYear() + 1, m, d);
    const daysLeft = Math.round((target.getTime() - today.getTime()) / 86_400_000);
    if (!best || daysLeft < best.daysLeft) best = { day, daysLeft };
  }
  return best;
}

export function SpecialDayWidget({ config, now, serverUrl, palette, accent }: Props) {
  const active = useMemo(() => activeSpecialDay(config, now), [config, now]);
  const upcoming = useMemo(() => (active ? undefined : nextUpcomingDay(config, now)), [active, config, now]);
  const day = active ?? upcoming?.day;

  if (!day) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-center" style={{ color: palette.textMuted }}>
        <Flag className="h-7 w-7 opacity-40" />
        <p className="text-sm font-medium">Tanımlı özel gün bulunmuyor.</p>
      </div>
    );
  }

  return (
    <div
      className="flex h-full flex-col items-center justify-center gap-2 rounded-xl border p-4 text-center overflow-hidden"
      style={{
        backgroundColor: active ? day.bg : palette.surfaceElevated,
        color: active ? day.ink : palette.textPrimary,
        borderColor: active ? day.accent : palette.border,
        borderTopWidth: 4,
        borderTopColor: day.accent || accent,
      }}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider" style={{ color: day.accent || accent }}>
        <Flag className="h-3.5 w-3.5" />
        <span>{active ? 'Bugünün Özel Günü' : upcoming?.daysLeft === 0 ? 'Bugün' : `${upcoming?.daysLeft} gün kaldı`}</span>
      </div>
      {day.imageUrl && (
        <CachedImage
          src={resolveMediaUrl(day.imageUrl, serverUrl)}
          alt={day.title}
          className="max-h-24 w-auto rounded-lg object-contain"
        />
      )}
      <h3 className="font-heading font-bold leading-snug" style={{ fontSize: 'calc(1.05rem * var(--font-scale))' }}>
        {day.title}
      </h3>
      {day.quote && (
        <p className="line-clamp-2 text-xs italic opacity-85">{day.quote}</p>
      )}
      {day.program && (
        <p className="line-clamp-3 whitespace-pre-line text-[11px] opacity-80">{day.program}</p>
      )}
    </div>
  );
}
