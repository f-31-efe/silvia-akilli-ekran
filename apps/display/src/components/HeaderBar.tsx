import { useMemo } from 'react';
import { Clock } from 'lucide-react';
import {
  computeBellStatus,
  formatTurkishClock,
  formatTurkishDate,
  type BellPeriod,
  type BrandingConfig,
  type HeaderBarConfig,
  type ThemePalette,
} from '@silvia/shared';
import { resolveMediaUrl } from '../lib/storage';
import { CachedImage } from './CachedImage';

interface Props {
  branding: BrandingConfig;
  header: HeaderBarConfig;
  bellSchedule: BellPeriod[];
  now: Date;
  serverUrl: string;
  palette: ThemePalette;
  accent: string;
  heightOverridePx?: number;
}

export function HeaderBar({
  branding,
  header,
  bellSchedule,
  now,
  serverUrl,
  palette,
  accent,
  heightOverridePx,
}: Props) {
  const bell = useMemo(() => computeBellStatus(bellSchedule, now), [bellSchedule, now]);
  if (!header.visible) return null;

  const schoolLogo = resolveMediaUrl(branding.schoolLogoUrl, serverUrl);
  const borderColor = palette.isDark ? palette.border : palette.headerBorder;
  const headerIsLight = !palette.isDark && palette.headerBg.toLowerCase() === '#ffffff';

  return (
    <header
      className="flex shrink-0 items-center justify-between gap-6 px-6"
      style={{
        height: `${heightOverridePx ?? header.heightPx}px`,
        backgroundColor: palette.headerBg,
        color: palette.headerText,
        borderBottom: `1px solid ${borderColor}`,
      }}
    >
      {/* Sol: Logo + Okul Adı */}
      <div className="flex min-w-0 items-center gap-4">
        {header.showLogo && (
          <CachedImage
            src={schoolLogo}
            alt={branding.schoolName}
            className="h-12 w-12 shrink-0 rounded-full object-cover ring-1 ring-black/10 bg-white"
          />
        )}
        <div className="min-w-0">
          {header.showSchoolName && (
            <h1
              className="font-heading truncate font-bold tracking-tight leading-tight"
              style={{ fontSize: 'calc(1.45rem * var(--font-scale))' }}
            >
              {branding.schoolName}
            </h1>
          )}
          {header.showSubtitle && (
            <p
              className="truncate text-xs tracking-wide"
              style={{ opacity: headerIsLight ? 0.68 : 0.8 }}
            >
              {header.subtitleText || branding.schoolSubtitle}
            </p>
          )}
        </div>
      </div>

      {/* Sağ: Geri Sayım + Saat/Tarih */}
      <div className="flex shrink-0 items-center gap-5">
        {header.showBellCountdown && (
          <div
            className="flex items-center gap-3 rounded-lg border px-4 py-1.5"
            style={{
              backgroundColor: headerIsLight ? palette.accentSoft : 'rgba(255,255,255,0.1)',
              borderColor: headerIsLight ? palette.border : 'rgba(255,255,255,0.18)',
            }}
          >
            <Clock className="h-4 w-4 shrink-0" style={{ color: headerIsLight ? accent : palette.secondaryAccent }} />
            <div className="leading-tight">
              <div className="text-[10px] font-semibold uppercase tracking-wider opacity-85">
                {bell.label}
              </div>
              <div className="tabular-nums text-sm font-bold leading-none mt-1">
                {bell.remainingSeconds > 0 ? bell.remainingFormatted : bell.subLabel || bell.remainingFormatted}
              </div>
            </div>
          </div>
        )}

        {(header.showClock || header.showDate) && (
          <div className="text-right leading-tight">
            {header.showClock && (
              <div
                className="tabular-nums font-bold tracking-tight"
                style={{ fontSize: 'calc(1.55rem * var(--font-scale))', lineHeight: 1.05 }}
              >
                {formatTurkishClock(now)}
              </div>
            )}
            {header.showDate && (
              <div
                className="text-xs font-medium mt-0.5"
                style={{ opacity: headerIsLight ? 0.72 : 0.82 }}
              >
                {formatTurkishDate(now)}
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
