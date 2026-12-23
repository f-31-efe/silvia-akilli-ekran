import type { FontFamilyId, ThemeDefinition, ThemeId } from './types.js';

export interface FontDefinition {
  id: FontFamilyId;
  label: string;
  cssFamily: string;
  googleImport: string;
  styleNote: string;
}

export const FONT_OPTIONS: FontDefinition[] = [
  {
    id: 'plus-jakarta',
    label: 'Plus Jakarta Sans',
    cssFamily: "'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif",
    googleImport: 'Plus+Jakarta+Sans:wght@400;500;600;700;800',
    styleNote: 'Modern, dengeli ve uzaktan yüksek okunabilirlik',
  },
  {
    id: 'ibm-plex',
    label: 'IBM Plex Sans',
    cssFamily: "'IBM Plex Sans', 'Segoe UI', system-ui, sans-serif",
    googleImport: 'IBM+Plex+Sans:wght@400;500;600;700',
    styleNote: 'Kurumsal, teknik ve net rakam görünümü',
  },
  {
    id: 'inter',
    label: 'Inter',
    cssFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
    googleImport: 'Inter:wght@400;500;600;700;800',
    styleNote: 'Sade, nötr ve her ekran boyutunda berrak',
  },
  {
    id: 'source-serif',
    label: 'Source Serif 4',
    cssFamily: "'Source Serif 4', Georgia, 'Times New Roman', serif",
    googleImport: 'Source+Serif+4:wght@500;600;700',
    styleNote: 'Klasik akademik başlıklar için seçkin serif',
  },
  {
    id: 'merriweather',
    label: 'Merriweather',
    cssFamily: "'Merriweather', Georgia, serif",
    googleImport: 'Merriweather:wght@400;700',
    styleNote: 'Sıcak, geleneksel ve edebi okunabilirlik',
  },
  {
    id: 'outfit',
    label: 'Outfit',
    cssFamily: "'Outfit', 'Segoe UI', system-ui, sans-serif",
    googleImport: 'Outfit:wght@400;500;600;700',
    styleNote: 'Geometrik ve çağdaş başlık karakteri',
  },
];

export const GOOGLE_FONTS_STYLESHEET_URL =
  'https://fonts.googleapis.com/css2?' +
  FONT_OPTIONS.map((f) => `family=${f.googleImport}`).join('&') +
  '&display=swap';

export function getFontCssFamily(id: FontFamilyId): string {
  return FONT_OPTIONS.find((f) => f.id === id)?.cssFamily ?? FONT_OPTIONS[0].cssFamily;
}

export const THEMES = {
  'classic-academic': {
    id: 'classic-academic',
    name: 'Klasik Akademik',
    subtitle: 'Lacivert · Fildişi · Şeref Altını',
    description: 'Fen lisesi ciddiyetine uygun, yüksek kontrastlı ve köklü kurumsal görünüm.',
    defaultHeadingFont: 'source-serif',
    defaultBodyFont: 'ibm-plex',
    defaultBorderRadius: 10,
    defaultGap: 14,
    defaultBackgroundStyle: 'tinted-frame',
    palette: {
      bg: '#EEF1F6',
      bgSecondary: '#E3E8F1',
      surface: '#FFFFFF',
      surfaceElevated: '#F8F9FC',
      border: '#D5DCE8',
      borderStrong: '#B7C3D6',
      textPrimary: '#0E1F38',
      textSecondary: '#31445E',
      textMuted: '#607089',
      accent: '#0F2B52',
      accentText: '#FFFFFF',
      accentSoft: '#E4EBF5',
      secondaryAccent: '#A67C1E',
      headerBg: '#0F2B52',
      headerText: '#FFFFFF',
      headerBorder: '#A67C1E',
      tickerBg: '#0B203E',
      tickerText: '#F4F6FA',
      badgeInfoBg: '#E6EEF8',
      badgeInfoText: '#153E75',
      badgeWarnBg: '#FAF1DC',
      badgeWarnText: '#855F0A',
      badgeUrgentBg: '#FCE8E8',
      badgeUrgentText: '#9B1C1C',
      badgeSuccessBg: '#E4F3EC',
      badgeSuccessText: '#16653E',
      isDark: false,
    },
  },
  'modern-light': {
    id: 'modern-light',
    name: 'Modern Aydınlık',
    subtitle: 'Buz Beyazı · Mürekkep · Kobalt',
    description: 'İsviçre tipografisinden esinlenen ferah, keskin çizgili ve minimalist düzen.',
    defaultHeadingFont: 'plus-jakarta',
    defaultBodyFont: 'inter',
    defaultBorderRadius: 14,
    defaultGap: 16,
    defaultBackgroundStyle: 'subtle-grid',
    palette: {
      bg: '#F4F6F9',
      bgSecondary: '#EAEEF4',
      surface: '#FFFFFF',
      surfaceElevated: '#FAFBFC',
      border: '#E1E6EE',
      borderStrong: '#CBD3DF',
      textPrimary: '#111827',
      textSecondary: '#374151',
      textMuted: '#6B7280',
      accent: '#1D4ED8',
      accentText: '#FFFFFF',
      accentSoft: '#EBF1FE',
      secondaryAccent: '#0F766E',
      headerBg: '#FFFFFF',
      headerText: '#111827',
      headerBorder: '#1D4ED8',
      tickerBg: '#111827',
      tickerText: '#F9FAFB',
      badgeInfoBg: '#EBF1FE',
      badgeInfoText: '#1E40AF',
      badgeWarnBg: '#FEF3C7',
      badgeWarnText: '#92400E',
      badgeUrgentBg: '#FEE2E2',
      badgeUrgentText: '#B91C1C',
      badgeSuccessBg: '#DCFCE7',
      badgeSuccessText: '#166534',
      isDark: false,
    },
  },
  'dark-corporate': {
    id: 'dark-corporate',
    name: 'Koyu Kurumsal',
    subtitle: 'Antrasit · Arduvaz · Bordo',
    description: 'Uzun saatler açık kalan koridor ekranları için düşük parlaklıklı, prestijli koyu tema.',
    defaultHeadingFont: 'outfit',
    defaultBodyFont: 'ibm-plex',
    defaultBorderRadius: 12,
    defaultGap: 14,
    defaultBackgroundStyle: 'solid',
    palette: {
      bg: '#13151A',
      bgSecondary: '#191C23',
      surface: '#1C2028',
      surfaceElevated: '#232833',
      border: '#2D3340',
      borderStrong: '#3F4758',
      textPrimary: '#F3F0EA',
      textSecondary: '#C8CBD2',
      textMuted: '#8F96A3',
      accent: '#B8324A',
      accentText: '#FFFFFF',
      accentSoft: '#351D24',
      secondaryAccent: '#C99B49',
      headerBg: '#0E1014',
      headerText: '#F3F0EA',
      headerBorder: '#B8324A',
      tickerBg: '#0B0C10',
      tickerText: '#E8E4DC',
      badgeInfoBg: '#1E2A3D',
      badgeInfoText: '#93C5FD',
      badgeWarnBg: '#362A16',
      badgeWarnText: '#F5C469',
      badgeUrgentBg: '#3D1B22',
      badgeUrgentText: '#FCA5A5',
      badgeSuccessBg: '#173026',
      badgeSuccessText: '#86EFAC',
      isDark: true,
    },
  },
  'warm-campus': {
    id: 'warm-campus',
    name: 'Sıcak Kampüs',
    subtitle: 'Krem · Adaçayı · Pişmiş Toprak',
    description: 'Sakin, göz yormayan, doğal kâğıt dokusu hissinde sıcak ve davetkâr kampüs paleti.',
    defaultHeadingFont: 'merriweather',
    defaultBodyFont: 'inter',
    defaultBorderRadius: 16,
    defaultGap: 16,
    defaultBackgroundStyle: 'soft-dots',
    palette: {
      bg: '#F4EFE6',
      bgSecondary: '#EAE2D3',
      surface: '#FFFDF8',
      surfaceElevated: '#F9F5EC',
      border: '#DDD3C1',
      borderStrong: '#C5B8A0',
      textPrimary: '#23201A',
      textSecondary: '#4A4338',
      textMuted: '#786F60',
      accent: '#355B4C',
      accentText: '#FFFFFF',
      accentSoft: '#E5EFEA',
      secondaryAccent: '#A65E3E',
      headerBg: '#2C4B3F',
      headerText: '#FAF7F1',
      headerBorder: '#C78A5B',
      tickerBg: '#233A31',
      tickerText: '#F6F2E9',
      badgeInfoBg: '#E5EFEA',
      badgeInfoText: '#284A3C',
      badgeWarnBg: '#F6E7D7',
      badgeWarnText: '#8B4523',
      badgeUrgentBg: '#F7DFDC',
      badgeUrgentText: '#8E2B20',
      badgeSuccessBg: '#E2EFE6',
      badgeSuccessText: '#245836',
      isDark: false,
    },
  },
} as Record<ThemeId, ThemeDefinition>;

// Yeni temalar ortak paletin tamamını kullanır ve eski tema kimliklerini korur.
function addTheme(id: ThemeId, name: string, subtitle: string, base: ThemeId,
  palette: Partial<ThemeDefinition['palette']>, radius: number) {
  THEMES[id] = {
    ...THEMES[base], id, name, subtitle, description: subtitle,
    defaultBorderRadius: radius, defaultHeadingFont: 'inter', defaultBodyFont: 'inter',
    palette: { ...THEMES[base].palette, ...palette },
  };
}
addTheme('liquid-air', 'Liquid Air', 'Buz beyazı · Sistem mavisi', 'modern-light', {
  bg:'#EAF1FA', bgSecondary:'#DDE8F6', surface:'#FFFFFF', surfaceElevated:'#F3F7FD',
  border:'#CCD9EA', accent:'#1769C5', accentSoft:'#E1EDFC', secondaryAccent:'#437FB9',
  headerBg:'#FFFFFF', headerText:'#132B49', headerBorder:'#B7CBE4',
  tickerBg:'#E0EBF9', tickerText:'#193653',
}, 22);
addTheme('liquid-obsidian', 'Liquid Obsidian', 'Gece grafit · Buz mavisi', 'dark-corporate', {
  bg:'#10151D', bgSecondary:'#191F29', surface:'#202833', surfaceElevated:'#27313E',
  border:'#394759', accent:'#82B8FA', accentText:'#10243B', accentSoft:'#263E5B',
  secondaryAccent:'#A5C9F5', headerBg:'#1A2431', headerText:'#F0F5FC',
  headerBorder:'#48617E', tickerBg:'#151D28', tickerText:'#E4EFFC',
}, 22);
addTheme('soft-paper', 'Soft Paper', 'Kâğıt · Mürekkep · İnce çizgiler', 'classic-academic', {
  bg:'#F4F1E9', bgSecondary:'#EAE5D9', surface:'#FCFAF4', surfaceElevated:'#F6F2E8',
  border:'#D8D0BF', accent:'#4A5348', accentSoft:'#E5E8DB', secondaryAccent:'#82694D',
  headerBg:'#FCFAF4', headerText:'#30372E', headerBorder:'#A69C88',
  tickerBg:'#EAE5D9', tickerText:'#30372E',
}, 4);
THEMES['soft-paper'].defaultHeadingFont = 'source-serif';
addTheme('midnight-burgundy', 'Gece Yarısı Bordo', 'Antrasit · Şarap · Krem', 'dark-corporate', {
  bg:'#201B20', bgSecondary:'#292229', surface:'#302830', surfaceElevated:'#392E37',
  border:'#51404B', accent:'#D5879B', accentText:'#311C24', accentSoft:'#4B2B39',
  secondaryAccent:'#D8B894', headerBg:'#261C25', headerText:'#F9EEE6',
  headerBorder:'#9C516A', tickerBg:'#211820', tickerText:'#F3E5DF',
}, 14);
export const THEME_LIST: ThemeDefinition[] = Object.values(THEMES);

export function getThemeDefinition(themeId: ThemeId): ThemeDefinition {
  return THEMES[themeId] ?? THEMES['classic-academic'];
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return `rgba(15, 43, 82, ${alpha})`;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
