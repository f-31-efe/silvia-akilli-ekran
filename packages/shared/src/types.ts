export type WidgetType =
  | 'announcements'
  | 'photos'
  | 'videos'
  | 'news'
  | 'live-schedule'
  | 'duty-teachers'
  | 'staff'
  | 'calendar'
  | 'dorm-menu'
  | 'dorm-duty'
  | 'special-day'
  | 'custom-panel';

export type DayOfWeek =
  | 'pazartesi'
  | 'sali'
  | 'carsamba'
  | 'persembe'
  | 'cuma'
  | 'cumartesi'
  | 'pazar';

export const DAY_LABELS_TR: Record<DayOfWeek, string> = {
  pazartesi: 'Pazartesi',
  sali: 'Salı',
  carsamba: 'Çarşamba',
  persembe: 'Perşembe',
  cuma: 'Cuma',
  cumartesi: 'Cumartesi',
  pazar: 'Pazar',
};

export const WEEKDAYS_TR: DayOfWeek[] = [
  'pazartesi',
  'sali',
  'carsamba',
  'persembe',
  'cuma',
];

export const ALL_DAYS_TR: DayOfWeek[] = [
  'pazartesi',
  'sali',
  'carsamba',
  'persembe',
  'cuma',
  'cumartesi',
  'pazar',
];

export interface WidgetMeta {
  type: WidgetType;
  label: string;
  description: string;
  defaultW: number;
  defaultH: number;
  minW: number;
  minH: number;
}

export const WIDGET_CATALOG: WidgetMeta[] = [
  {
    type: 'announcements',
    label: 'Duyurular',
    description: 'Önem derecesine göre etiketlenen, otomatik geçişli okul duyuruları',
    defaultW: 4,
    defaultH: 4,
    minW: 2,
    minH: 2,
  },
  {
    type: 'live-schedule',
    label: 'Anlık Ders Programı',
    description: 'Zil saatine göre otomatik güncellenen sınıf bazlı aktif dersler',
    defaultW: 4,
    defaultH: 4,
    minW: 3,
    minH: 2,
  },
  {
    type: 'photos',
    label: 'Resim Galerisi',
    description: 'Geçiş süresi ve efekti ayarlanabilen fotoğraf slayt gösterisi',
    defaultW: 4,
    defaultH: 4,
    minW: 2,
    minH: 2,
  },
  {
    type: 'videos',
    label: 'Video Oynatıcı',
    description: 'Yerel MP4/WebM videoların sesli/sessiz ve döngüde oynatılması',
    defaultW: 4,
    defaultH: 4,
    minW: 3,
    minH: 2,
  },
  {
    type: 'news',
    label: 'Okul Haberleri',
    description: 'Başlık, özet, tarih ve görsel destekli haber ve etkinlik kartları',
    defaultW: 4,
    defaultH: 4,
    minW: 3,
    minH: 2,
  },
  {
    type: 'duty-teachers',
    label: 'Nöbetçi Öğretmenler',
    description: 'Güne göre otomatik değişen kat ve bölüm nöbetçi listesi',
    defaultW: 4,
    defaultH: 4,
    minW: 2,
    minH: 2,
  },
  {
    type: 'staff',
    label: 'Öğretmenler / Kadro',
    description: 'Okul yöneticileri ve öğretmen kadrosu (branş, görev, fotoğraf)',
    defaultW: 4,
    defaultH: 4,
    minW: 3,
    minH: 2,
  },
  {
    type: 'calendar',
    label: 'Akademik Takvim',
    description: 'Yaklaşan sınavlar, törenler, tatiller ve okul etkinlikleri',
    defaultW: 4,
    defaultH: 4,
    minW: 2,
    minH: 2,
  },
  {
    type: 'dorm-menu',
    label: 'Pansiyon Yemek Listesi',
    description: 'Günlük kahvaltı, öğle ve akşam yemeği menüsü (kalori opsiyonlu)',
    defaultW: 4,
    defaultH: 4,
    minW: 2,
    minH: 2,
  },
  {
    type: 'dorm-duty',
    label: 'Pansiyon Nöbetçileri',
    description: 'Pansiyonda görevli günlük belletmen ve nöbetçi öğretmenler',
    defaultW: 4,
    defaultH: 4,
    minW: 2,
    minH: 2,
  },
  {
    type: 'special-day',
    label: 'Bayram & Özel Günler',
    description: 'Milli bayram ve özel gün kutlama/anma kartı',
    defaultW: 4,
    defaultH: 3,
    minW: 2,
    minH: 2,
  },
  {
    type: 'custom-panel',
    label: 'Serbest Panel (Bloklar)',
    description: 'Metin, tablo, resim, liste ve tarih sayacı blokları',
    defaultW: 4,
    defaultH: 4,
    minW: 2,
    minH: 2,
  },
];

// 12 sütun x 8 satır esnek 16:9 ızgara
export const GRID_COLS = 12;
export const GRID_ROWS = 8;

export type CustomBlockType = 'text' | 'table' | 'image' | 'list' | 'countdown';

export interface CustomBlock {
  id: string;
  type: CustomBlockType;
  title?: string;
  visible: boolean;
  text?: string;
  headers?: string[];
  rows?: string[][];
  images?: string[];
  items?: string[];
  targetDate?: string;
}

export type ImageFitMode = 'auto' | 'cover' | 'contain';

export interface ImageTransform {
  fit?: ImageFitMode;
  posX?: number; // 0..100
  posY?: number; // 0..100
  zoom?: number; // 1..2.5
  rotate?: 0 | 90 | 180 | 270;
}

export interface WidgetConfig {
  id: string;
  type: WidgetType;
  title: string;
  x: number; // 0..11
  y: number; // 0..7
  w: number; // 1..12
  h: number; // 1..8
  visible: boolean;
  zIndex: number;
  settings?: {
    intervalSeconds?: number;
    muted?: boolean;
    loop?: boolean;
    transition?: 'fade' | 'slide' | 'none';
    showCalories?: boolean;
    autoScroll?: boolean;
    scrollSpeed?: 'slow' | 'medium' | 'fast';
    lessonView?: 'grid' | 'list';
    staffView?: 'list' | 'slide';
    staffCardsPerSlide?: number;
    maxItems?: number;
    showTitle?: boolean;
    showIcon?: boolean;
    fontScale?: number;
    backgroundOpacity?: number;
    accentOverride?: string;
    paddingPx?: number;
    gapPx?: number;
    customBlocks?: CustomBlock[];
    panelImageUrl?: string;
    panelImageOpacity?: number;
    panelImageTransform?: ImageTransform;
  };
}

export interface HeaderBarConfig {
  visible: boolean;
  heightPx: number;
  showLogo: boolean;
  showSchoolName: boolean;
  showClock: boolean;
  showDate: boolean;
  showBellCountdown: boolean;
  showSubtitle: boolean;
  subtitleText: string;
}

export interface FooterTickerConfig {
  visible: boolean;
  heightPx: number;
  speedSeconds: number;
  items: string[];
  showDeveloperCredit: boolean;
  showStatusDot: boolean;
}

export type ThemeId =
  | 'classic-academic'
  | 'modern-light'
  | 'dark-corporate'
  | 'warm-campus'
  | 'liquid-air' | 'liquid-obsidian' | 'soft-paper' | 'midnight-burgundy';

export type FontFamilyId =
  | 'plus-jakarta'
  | 'ibm-plex'
  | 'inter'
  | 'source-serif'
  | 'merriweather'
  | 'outfit';

export type BackgroundStyle = 'solid' | 'subtle-grid' | 'soft-dots' | 'tinted-frame' | 'school-photo' | 'custom-gradient';

export interface ThemePalette {
  bg: string;
  bgSecondary: string;
  surface: string;
  surfaceElevated: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentText: string;
  accentSoft: string;
  secondaryAccent: string;
  headerBg: string;
  headerText: string;
  headerBorder: string;
  tickerBg: string;
  tickerText: string;
  badgeInfoBg: string;
  badgeInfoText: string;
  badgeWarnBg: string;
  badgeWarnText: string;
  badgeUrgentBg: string;
  badgeUrgentText: string;
  badgeSuccessBg: string;
  badgeSuccessText: string;
  isDark: boolean;
}

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  subtitle: string;
  description: string;
  defaultHeadingFont: FontFamilyId;
  defaultBodyFont: FontFamilyId;
  defaultBorderRadius: number;
  defaultGap: number;
  defaultBackgroundStyle: BackgroundStyle;
  palette: ThemePalette;
}

export type SurfaceMaterial = 'glass' | 'flat' | 'outlined';
export interface CustomThemePreset {
  id: string;
  name: string;
  appearance: Omit<AppearanceConfig, 'customThemes'>;
}

export interface SpecialDayTemplate {
  id: string; date: string; title: string; accent: string; bg: string; ink: string;
  quote?: string; program?: string; imageUrl?: string; videoUrl?: string; countdownTime?: string;
}
export interface SpecialDayConfig {
  mode: 'off' | 'auto' | 'manual';
  selectedId: string; enabledIds: string[]; presentation: 'full' | 'banner';
  custom?: SpecialDayTemplate[];
}
export interface LayoutPreset {
  id: string; name: string; layout: LayoutConfig; appearance: Omit<AppearanceConfig, 'presets'>;
}
export type VisualQuality = 'clean' | 'balanced' | 'cinematic';

export interface AppearanceConfig {
  visualQuality?: VisualQuality;
  enableGrain?: boolean;
  enableAmbientGlow?: boolean;
  enableVolumetricLight?: boolean;
  enableReflections?: boolean;
  enableColorGrading?: boolean;
  hideEmptyWidgets?: boolean;
  showOfflineIndicator?: boolean;
  contentScale?: number;
  headerSize?: 'compact' | 'normal' | 'large';
  footerSize?: 'compact' | 'normal' | 'large';
  cardBorderWidthPx?: 0 | 1 | 2;
  shadowIntensity?: 'none' | 'soft' | 'medium';
  letterSpacingPx?: number;
  backgroundDimOpacity?: number;
  customGradient?: string;
  requiredFields?: Partial<Record<keyof ContentData, string[]>>;
  blurPx?: number;
  floatingBars?: boolean;
  presets?: LayoutPreset[];
  specialDay?: SpecialDayConfig;
  material?: SurfaceMaterial;
  reducedTransparency?: boolean;
  reducedMotion?: boolean;
  photoKenBurns?: boolean;
  backgroundImageUrl?: string;
  customThemes?: CustomThemePreset[];
  themeId: ThemeId;
  headingFont: FontFamilyId;
  bodyFont: FontFamilyId;
  accentOverride?: string;
  borderRadiusPx: number; // 0..24
  gapPx: number; // 6..28
  cardPaddingPx: number; // 10..28
  backgroundStyle: BackgroundStyle;
  fontScale: number; // 0.85..1.25
  splashDurationMs: number; // 2000..4000
}

export interface BrandingConfig {
  schoolName: string;
  schoolShortName: string;
  schoolSubtitle: string;
  schoolLogoUrl: string;
  developerName: string;
  developerLogoUrl: string;
  developerTagline: string;
}

export interface LayoutConfig {
  cols: number;
  rows: number;
  widgets: WidgetConfig[];
  header: HeaderBarConfig;
  footer: FooterTickerConfig;
}

// ---------- İçerik Modelleri ----------

export type AnnouncementPriority = 'normal' | 'onemli' | 'acil';

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  priority: AnnouncementPriority;
  category: string;
  date: string; // YYYY-MM-DD
  expiresAt?: string;
  active: boolean;
  pinned?: boolean;
  imageUrl?: string;
  imagePosition?: 'top' | 'left' | 'thumb';
  imageTransform?: ImageTransform;
}

export interface MediaAsset {
  id: string;
  kind: 'image' | 'video' | 'logo';
  filename: string;
  originalName: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface PhotoSlideItem {
  id: string;
  title: string;
  caption?: string;
  imageUrl: string;
  order: number;
  active: boolean;
  durationSeconds?: number;
  fit?: 'cover' | 'contain';
  imageTransform?: ImageTransform;
}

export interface VideoItem {
  id: string;
  title: string;
  description?: string;
  videoUrl: string;
  posterUrl?: string;
  order: number;
  active: boolean;
}

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  category: string;
  date: string; // YYYY-MM-DD
  imageUrl?: string;
  author?: string;
  active: boolean;
}

export interface BellPeriod {
  period: number; // 1..8
  label: string;
  start: string; // HH:mm
  end: string; // HH:mm
  isBreak?: boolean;
}

export interface ScheduleLesson {
  id: string;
  day: DayOfWeek;
  period: number; // 1..10
  className: string; // ör. "9-A"
  subject: string; // ör. "Matematik"
  teacher: string;
  room?: string;
}

export interface DutyEntry {
  id: string;
  day: DayOfWeek;
  area: string; // ör. "Zemin Kat", "1. Kat", "Bahçe"
  teacher: string;
  timeRange?: string; // ör. "08:00 - 15:30"
  note?: string;
}

export interface StaffMember {
  id: string;
  name: string;
  role: string; // "Okul Müdürü", "Müdür Yardımcısı", "Matematik Öğretmeni"
  branch: string;
  group: 'yonetim' | 'ogretmen' | 'rehberlik' | 'personel';
  photoUrl?: string;
  imageTransform?: ImageTransform;
  order: number;
  active: boolean;
}

export type CalendarEventType = 'sinav' | 'toren' | 'tatil' | 'etkinlik' | 'toplanti';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  endDate?: string;
  type: CalendarEventType;
  location?: string;
  description?: string;
}

export interface DormMenuDay {
  id: string;
  date: string; // YYYY-MM-DD (veya gün adı eşlemesi için dayOfWeek)
  dayOfWeek?: DayOfWeek;
  /** Eski kayıtların okunması için. Yeni kayıtlarda kullanılmaz. */
  breakfast?: string[];
  breakfastCalories?: number;
  lunch: string[];
  lunchCalories?: number;
  dinner?: string[];
  dinnerCalories?: number;
}

export interface DormDutyEntry {
  id: string;
  day: DayOfWeek;
  date?: string; // İsteğe bağlı özel tarih YYYY-MM-DD
  teacher: string;
  role: string; // "Belletmen", "Nöbetçi Öğretmen", "Yurt Müdür Yrd."
  shift: string; // "16:30 - 08:00"
  floor?: string;
}

export interface ContentData {
  announcements: AnnouncementItem[];
  photos: PhotoSlideItem[];
  videos: VideoItem[];
  news: NewsItem[];
  bellSchedule: BellPeriod[];
  lessons: ScheduleLesson[];
  dutyTeachers: DutyEntry[];
  staff: StaffMember[];
  calendarEvents: CalendarEvent[];
  dormMenus: DormMenuDay[];
  dormDuties: DormDutyEntry[];
}

export interface BoardSnapshot {
  version: number;
  updatedAt: string;
  branding: BrandingConfig;
  appearance: AppearanceConfig;
  layout: LayoutConfig;
  content: ContentData;
}

export interface PublishRecord {
  id: string;
  version: number;
  publishedAt: string;
  note: string;
  snapshot: BoardSnapshot;
}

export interface PairedDevice {
  id: string;
  name: string;
  token: string;
  location?: string;
  pairedAt: string;
  lastSeenAt: string;
  online: boolean;
  resolution?: string;
  userAgent?: string;
  ip?: string;
  currentVersion?: number;
  appState?: 'pairing' | 'active' | 'splash';
}

export interface PendingPairing {
  code: string;
  socketId: string;
  createdAt: string;
  expiresAt: string;
  resolution?: string;
  userAgent?: string;
  ip?: string;
}

export interface ServerInfo {
  port: number;
  hostname: string;
  lanAddresses: string[];
  primaryUrl: string;
  displayUrlHint: string;
  version: string;
  uptimeSeconds: number;
  draftVersion: number;
  publishedVersion: number;
  publishedAt: string;
  hasUnpublishedChanges: boolean;
  dataDir?: string;
  uploadsDir?: string;
}

export interface ToastCommandPayload {
  message: string;
  title?: string;
  durationSeconds?: number;
}
