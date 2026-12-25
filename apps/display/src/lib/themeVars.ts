import {
  getFontCssFamily,
  getThemeDefinition,
  hexToRgba,
  type AppearanceConfig,
  type ThemeDefinition,
} from '@silvia/shared';
import type { CSSProperties } from 'react';
import { resolveMediaUrl } from './storage';

export interface ResolvedThemeStyle {
  theme: ThemeDefinition;
  accent: string;
  accentSoft: string;
  style: CSSProperties;
  patternClass: string;
}

export function resolveAppearanceStyle(appearance: AppearanceConfig, serverUrl = ''): ResolvedThemeStyle {
  const theme = getThemeDefinition(appearance.themeId);
  const p = theme.palette;
  const accent = appearance.accentOverride?.trim() || p.accent;
  const accentSoft = appearance.accentOverride
    ? hexToRgba(accent, p.isDark ? 0.22 : 0.12)
    : p.accentSoft;

  const patternColor = p.isDark ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.045)';

  let patternClass = '';
  if (appearance.backgroundStyle === 'subtle-grid') {
    patternClass = 'bg-pattern-subtle-grid';
  } else if (appearance.backgroundStyle === 'soft-dots') {
    patternClass = 'bg-pattern-soft-dots';
  }

  const style: CSSProperties = {
    '--font-heading': getFontCssFamily(appearance.headingFont),
    '--font-body': getFontCssFamily(appearance.bodyFont),
    '--font-scale': String((appearance.fontScale || 1) * (appearance.contentScale || 1)),
    '--silvia-bg': p.bg,
    '--silvia-bg-secondary': p.bgSecondary,
    '--silvia-surface': p.surface,
    '--silvia-surface-elevated': p.surfaceElevated,
    '--silvia-border': p.border,
    '--silvia-border-strong': p.borderStrong,
    '--silvia-text': p.textPrimary,
    '--silvia-text-secondary': p.textSecondary,
    '--silvia-text-muted': p.textMuted,
    '--silvia-accent': accent,
    '--silvia-accent-text': p.accentText,
    '--silvia-accent-soft': accentSoft,
    '--silvia-secondary-accent': p.secondaryAccent,
    '--silvia-header-bg': p.headerBg,
    '--silvia-header-text': p.headerText,
    '--silvia-header-border': appearance.accentOverride || p.headerBorder,
    '--silvia-ticker-bg': p.tickerBg,
    '--silvia-ticker-text': p.tickerText,
    '--silvia-radius': `${appearance.borderRadiusPx}px`,
    '--silvia-gap': `${appearance.gapPx}px`,
    '--silvia-pad': `${appearance.cardPaddingPx}px`,
    '--silvia-pattern-color': patternColor,
    '--silvia-blur': `${Math.max(0,Math.min(24,appearance.blurPx??0))}px`,
    '--silvia-material': appearance.material ?? (appearance.themeId.startsWith('liquid-') ? 'glass' : 'outlined'),
    backgroundImage: appearance.backgroundStyle === 'school-photo' && appearance.backgroundImageUrl
      ? `linear-gradient(rgba(0,0,0,.32),rgba(0,0,0,.32)), url(${JSON.stringify(resolveMediaUrl(appearance.backgroundImageUrl, serverUrl))})`
      : appearance.backgroundStyle === 'tinted-frame' ? `linear-gradient(150deg, ${p.bg}, ${p.bgSecondary})` : undefined,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundColor: p.bg,
    color: p.textPrimary,
    fontFamily: getFontCssFamily(appearance.bodyFont),
  } as CSSProperties;

  return { theme, accent, accentSoft, style, patternClass };
}
