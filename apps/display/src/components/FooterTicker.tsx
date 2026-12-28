import { DEVELOPER_BRAND_NAME, type BrandingConfig, type FooterTickerConfig, type ThemePalette } from '@silvia/shared';

interface Props {
  footer: FooterTickerConfig;
  branding: BrandingConfig;
  palette: ThemePalette;
  accent: string;
  connected: boolean;
  demoMode: boolean;
  heightOverridePx?: number;
}

export function FooterTicker({ footer, branding, palette, accent, connected, demoMode, heightOverridePx }: Props) {
  if (!footer.visible) return null;

  const items = footer.items.length > 0 ? footer.items : [branding.schoolName];
  const duration = Math.max(14, footer.speedSeconds || 38);

  return (
    <footer
      className="flex shrink-0 items-center overflow-hidden"
      style={{
        height: `${heightOverridePx ?? footer.heightPx}px`,
        backgroundColor: palette.tickerBg,
        color: palette.tickerText,
      }}
    >
      {/* Sol durum etiketi */}
      {footer.showStatusDot && (
        <div
          className="silvia-ticker-label z-10 flex h-full shrink-0 items-center gap-2 whitespace-nowrap border-r px-4 text-[11px] font-semibold uppercase tracking-wider"
          style={{
            backgroundColor: palette.tickerBg,
            borderColor: 'rgba(255,255,255,0.12)',
          }}
        >
          <span
            className="h-2 w-2 rounded-full"
            style={{
              backgroundColor: demoMode ? '#F59E0B' : connected ? '#34D399' : '#F87171',
            }}
          />
          <span>{demoMode ? 'Önizleme' : connected ? 'Canlı' : 'Çevrimdışı'}</span>
        </div>
      )}

      {/* Kayan yazı bandı */}
      <div className="silvia-edge-fade relative flex-1 min-w-0 overflow-hidden">
        <div
          className="silvia-marquee-track items-center gap-10 whitespace-nowrap text-sm font-medium"
          style={{ animationDuration: `${duration}s` }}
        >
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center gap-10 pr-10">
              {items.map((text, idx) => (
                <span key={`${dup}-${idx}`} className="inline-flex items-center gap-3">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: accent }}
                  />
                  <span>{text}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Sağ: Sılvıa Studıo atfı */}
      {footer.showDeveloperCredit && (
        <div
          className="z-10 flex h-full shrink-0 items-center whitespace-nowrap border-l px-4 text-[11px] font-semibold tracking-wide"
          style={{
            backgroundColor: palette.tickerBg,
            borderColor: 'rgba(255,255,255,0.12)',
            color: palette.isDark ? '#EAB308' : '#92400E',
            opacity: 1,
          }}
        >
          {DEVELOPER_BRAND_NAME}
        </div>
      )}
    </footer>
  );
}
