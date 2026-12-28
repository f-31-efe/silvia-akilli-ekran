import { useMemo, type CSSProperties } from 'react';
import {
  Bell,
  BookOpen,
  CalendarDays,
  Film,
  Flag,
  Home,
  Image as ImageIcon,
  Layers,
  Newspaper,
  ShieldCheck,
  Users,
  Utensils,
} from 'lucide-react';
import {
  computeBellStatus,
  DAY_LABELS_TR,
  formatShortTurkishDate,
  getFontCssFamily,
  getThemeDefinition,
  getTurkishDayOfWeek,
  resolveVisualEffects,
  visualSurfaceTokens,
  type BoardSnapshot,
  type WidgetConfig,
  type WidgetType,
  WIDGET_CATALOG,
} from '@silvia/shared';
import { resolveAdminMediaUrl } from '../lib/api';

const ICONS: Record<WidgetType, typeof Bell> = {
  announcements: Bell,
  'live-schedule': BookOpen,
  photos: ImageIcon,
  videos: Film,
  news: Newspaper,
  'duty-teachers': ShieldCheck,
  staff: Users,
  calendar: CalendarDays,
  'dorm-menu': Utensils,
  'dorm-duty': Home,
  'special-day': Flag,
  'custom-panel': Layers,
};

interface Props {
  snapshot: BoardSnapshot;
  selectedWidgetId?: string | null;
  onSelectWidget?: (id: string) => void;
  compact?: boolean;
}

/**
 * Gerçek zamanlı 16:9 akıllı tahta önizleme bileşeni.
 * Taslak değişikliklerini tema, font, yerleşim ve içeriklerle birebir yansıtır.
 */
export function BoardPreview({ snapshot, selectedWidgetId, onSelectWidget, compact }: Props) {
  const theme = useMemo(
    () => getThemeDefinition(snapshot.appearance.themeId),
    [snapshot.appearance.themeId]
  );
  const p = theme.palette;
  const accent = snapshot.appearance.accentOverride?.trim() || p.accent;
  const visualEffects = resolveVisualEffects(snapshot.appearance);
  const surfaceTokens = visualSurfaceTokens(snapshot.appearance, accent, p.isDark, p.secondaryAccent);
  const headingFont = getFontCssFamily(snapshot.appearance.headingFont);
  const bodyFont = getFontCssFamily(snapshot.appearance.bodyFont);
  const bell = useMemo(() => computeBellStatus(snapshot.content.bellSchedule), [snapshot.content.bellSchedule]);
  const todayDay = getTurkishDayOfWeek();
  const displayDay = todayDay === 'cumartesi' || todayDay === 'pazar' ? 'pazartesi' : todayDay;

  const globalScale = (snapshot.appearance.contentScale ?? 1) * (snapshot.appearance.fontScale || 1);
  const visibleWidgets = snapshot.layout.widgets
    .filter((w) => w.visible)
    .sort((a, b) => a.zIndex - b.zIndex);

  const renderWidgetSnippet = (w: WidgetConfig) => {
    const widgetAccent = w.settings?.accentOverride || accent;
    const c = snapshot.content;
    switch (w.type) {
      case 'announcements': {
        const items = c.announcements.filter((a) => a.active).slice(0, 2);
        return items.length ? (
          <div className="space-y-1">
            {items.map((a) => (
              <div
                key={a.id}
                className="rounded px-1.5 py-1 text-[9px]"
                style={{ backgroundColor: p.surfaceElevated, border: `1px solid ${p.border}` }}
              >
                {a.title?.trim() && <div className="truncate font-semibold" style={{ color: p.textPrimary }}>{a.title}</div>}
                {a.body?.trim() && <div className="truncate opacity-75" style={{ color: p.textSecondary }}>{a.body}</div>}
              </div>
            ))}
          </div>
        ) : (
          <div className="text-[9px] opacity-60">Duyuru yok</div>
        );
      }
      case 'live-schedule': {
        const period = bell.currentPeriod ?? bell.nextPeriod ?? 1;
        const list = c.lessons.filter((l) => l.day === displayDay && l.period === period).slice(0, 4);
        return (
          <div className="grid grid-cols-2 gap-1">
            {list.map((l) => (
              <div
                key={l.id}
                className="rounded px-1.5 py-0.5 text-[8px]"
                style={{ backgroundColor: p.surfaceElevated, border: `1px solid ${p.border}` }}
              >
                <span className="font-bold" style={{ color: widgetAccent }}>{l.className}</span>{' '}
                <span className="truncate" style={{ color: p.textPrimary }}>{l.subject}</span>
              </div>
            ))}
          </div>
        );
      }
      case 'photos': {
        const photo = c.photos.find((ph) => ph.active);
        return photo ? (
          <img
            src={resolveAdminMediaUrl(photo.imageUrl)}
            alt={photo.title}
            className="h-full w-full rounded object-cover"
          />
        ) : (
          <div className="text-[9px] opacity-60">Fotoğraf yok</div>
        );
      }
      case 'videos':
        return (
          <div className="flex h-full items-center justify-center rounded bg-slate-900 text-[9px] text-white/80">
            {c.videos.filter((v) => v.active).length} video
          </div>
        );
      case 'news': {
        const item = c.news.find((n) => n.active);
        return item ? (
          <div className="text-[9px] leading-tight">
            <div className="font-semibold line-clamp-2" style={{ color: p.textPrimary }}>{item.title}</div>
            <div className="mt-0.5 line-clamp-2 opacity-75" style={{ color: p.textSecondary }}>{item.summary}</div>
          </div>
        ) : (
          <div className="text-[9px] opacity-60">Haber yok</div>
        );
      }
      case 'duty-teachers': {
        const list = c.dutyTeachers.filter((d) => d.day === displayDay).slice(0, 3);
        return (
          <div className="space-y-1 text-[8px]">
            {list.map((d) => (
              <div key={d.id} className="flex justify-between gap-1 rounded px-1.5 py-0.5" style={{ backgroundColor: p.surfaceElevated }}>
                <span className="font-semibold truncate" style={{ color: widgetAccent }}>{d.area}</span>
                <span className="truncate" style={{ color: p.textPrimary }}>{d.teacher}</span>
              </div>
            ))}
          </div>
        );
      }
      case 'staff':
        return (
          <div className="space-y-0.5 text-[8px]">
            {c.staff.filter((s) => s.active).slice(0, 3).map((s) => (
              <div key={s.id} className="truncate" style={{ color: p.textPrimary }}>
                {s.name?.trim() && <strong>{s.name}</strong>}{s.name?.trim() && s.role?.trim() ? ' · ' : ''}{s.role?.trim() && <span style={{ color: p.textMuted }}>{s.role}</span>}
              </div>
            ))}
          </div>
        );
      case 'calendar':
        return (
          <div className="space-y-1 text-[8px]">
            {c.calendarEvents.slice(0, 3).map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-1">
                <span className="truncate font-medium" style={{ color: p.textPrimary }}>{ev.title}</span>
                <span className="shrink-0 opacity-75" style={{ color: widgetAccent }}>{formatShortTurkishDate(ev.date)}</span>
              </div>
            ))}
          </div>
        );
      case 'dorm-menu': {
        const m = c.dormMenus.find((dm) => dm.dayOfWeek === todayDay) ?? c.dormMenus[0];
        return m ? (
          <div className="space-y-0.5 text-[8px]" style={{ color: p.textSecondary }}>
            <div className="font-semibold" style={{ color: widgetAccent }}>{DAY_LABELS_TR[m.dayOfWeek ?? todayDay]}</div>
            <div className="truncate">Öğle: {m.lunch.slice(0, 3).join(', ')}</div>
            {m.lunchCalories != null && <div>{m.lunchCalories} kcal</div>}
          </div>
        ) : (
          <div className="text-[9px] opacity-60">Menü yok</div>
        );
      }
      case 'dorm-duty':
        return (
          <div className="space-y-0.5 text-[8px]">
            {c.dormDuties.filter((d) => d.day === todayDay).slice(0, 3).map((d) => (
              <div key={d.id} className="truncate" style={{ color: p.textPrimary }}>
                {d.teacher}
              </div>
            ))}
          </div>
        );
      case 'special-day': {
        const sd = snapshot.appearance.specialDay;
        const label = sd?.mode === 'manual' ? 'Manuel Özel Gün' : sd?.mode === 'auto' ? 'Otomatik Takvim' : 'Bayram Kartı';
        return (
          <div className="flex h-full flex-col items-center justify-center rounded p-1 text-center text-[8px]" style={{ backgroundColor: p.surfaceElevated }}>
            <Flag className="mb-0.5 h-3 w-3" style={{ color: widgetAccent }} />
            <div className="font-semibold" style={{ color: p.textPrimary }}>{label}</div>
          </div>
        );
      }
      case 'custom-panel': {
        const count = (w.settings?.customBlocks ?? []).filter((b) => b.visible).length;
        return (
          <div className="flex h-full flex-col items-center justify-center rounded p-1 text-center text-[8px]" style={{ backgroundColor: p.surfaceElevated }}>
            <Layers className="mb-0.5 h-3 w-3" style={{ color: widgetAccent }} />
            <div className="font-semibold" style={{ color: p.textPrimary }}>{count} blok</div>
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div
      className="silvia-board-root relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200 shadow-sm"
      style={{ ...(surfaceTokens as CSSProperties), backgroundColor: p.bg, fontFamily: bodyFont,
        backgroundImage: snapshot.appearance.backgroundStyle === 'school-photo' && snapshot.appearance.backgroundImageUrl
          ? 'linear-gradient(#0005,#0005), url(' + JSON.stringify(resolveAdminMediaUrl(snapshot.appearance.backgroundImageUrl)) + ')'
          : snapshot.appearance.backgroundStyle === 'tinted-frame' ? 'linear-gradient(150deg,' + p.bg + ',' + p.bgSecondary + ')' : undefined,
        backgroundSize: 'cover', backgroundPosition: 'center' }}
      data-visual-quality={visualEffects.quality}
      data-grain={visualEffects.grain ? 'on' : 'off'}
      data-ambient-glow={visualEffects.ambientGlow ? 'on' : 'off'}
      data-volumetric-light={visualEffects.volumetricLight ? 'on' : 'off'}
      data-reflections={visualEffects.reflections ? 'on' : 'off'}
      data-color-grading={visualEffects.colorGrading ? 'on' : 'off'}
      data-material={snapshot.appearance.material ?? (snapshot.appearance.themeId.startsWith('liquid-') ? 'glass' : 'outlined')}
      data-glass={visualEffects.quality !== 'clean' && (snapshot.appearance.material ?? (snapshot.appearance.themeId.startsWith('liquid-') ? 'glass' : 'outlined')) === 'glass' && !snapshot.appearance.reducedTransparency ? 'on' : 'off'}
      data-blur={visualEffects.quality !== 'clean' && !snapshot.appearance.reducedTransparency && (snapshot.appearance.blurPx ?? 0) > 0 ? 'on' : 'off'}
      data-reduced-motion={snapshot.appearance.reducedMotion ? 'on' : 'off'}
    >
      <div className="silvia-surface-layer" aria-hidden="true">
        <span className="silvia-surface-layer__grain" />
        <span className="silvia-surface-layer__glow" />
        <span className="silvia-surface-layer__beam silvia-surface-layer__beam--one" />
        <span className="silvia-surface-layer__beam silvia-surface-layer__beam--two" />
        <span className="silvia-surface-layer__vignette" />
      </div>
      <div className="relative z-[1] flex h-full w-full flex-col">
        {/* Üst çubuk */}
        {snapshot.layout.header.visible && (
          <div
            className="flex shrink-0 items-center justify-between px-3"
            style={{
              height: compact ? '10%' : '11%',
              backgroundColor: visualEffects.quality !== 'clean' && (snapshot.appearance.material ?? (snapshot.appearance.themeId.startsWith('liquid-') ? 'glass' : 'outlined')) === 'glass' && !snapshot.appearance.reducedTransparency
                ? 'color-mix(in srgb,' + p.headerBg + ' 82%, transparent)' : p.headerBg,
              backdropFilter: visualEffects.quality !== 'clean' && (snapshot.appearance.material ?? (snapshot.appearance.themeId.startsWith('liquid-') ? 'glass' : 'outlined')) === 'glass' && !snapshot.appearance.reducedTransparency ? 'blur(var(--silvia-surface-blur, 4px)) saturate(var(--silvia-surface-saturation, 1.035))' : undefined,
              color: p.headerText,
              borderBottom: `2px solid ${snapshot.appearance.accentOverride || p.headerBorder}`,
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              {snapshot.layout.header.showLogo && (
                <img
                  src={resolveAdminMediaUrl(snapshot.branding.schoolLogoUrl)}
                  alt=""
                  className="h-5 w-5 shrink-0 rounded-full object-cover bg-white"
                />
              )}
              <span className="truncate text-[10px] font-bold" style={{ fontFamily: headingFont }}>
                {snapshot.branding.schoolName}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[9px] tabular-nums opacity-90">
              {snapshot.layout.header.showBellCountdown && (
                <span className="rounded px-1.5 py-0.5 bg-white/10">
                  {bell.label} · {bell.remainingFormatted}
                </span>
              )}
              {snapshot.layout.header.showClock && <span className="font-bold">10:42</span>}
            </div>
          </div>
        )}

        {/* 12x8 Izgara */}
        <div
          className="grid min-h-0 flex-1"
          style={{
            gridTemplateColumns: `repeat(${snapshot.layout.cols || 12}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${snapshot.layout.rows || 8}, minmax(0, 1fr))`,
            gap: 0,
            padding: `${snapshot.appearance.gapPx * 0.125}px`,
          }}
        >
          {visibleWidgets.map((w) => {
            const Icon = ICONS[w.type];
            const isSelected = selectedWidgetId === w.id;
            return (
              <div
                key={w.id}
                onClick={onSelectWidget ? () => onSelectWidget(w.id) : undefined}
                data-widget-type={w.type}
                className={`silvia-widget-surface flex min-h-0 flex-col overflow-hidden border transition ${
                  onSelectWidget ? 'cursor-pointer' : ''
                }`}
                style={{
                  gridColumn: `${w.x + 1} / span ${w.w}`,
                  gridRow: `${w.y + 1} / span ${w.h}`,
                  zIndex: w.zIndex,
                  backgroundColor: `color-mix(in srgb, ${p.surface} ${w.settings?.backgroundOpacity ?? 100}%, transparent)`,
                  borderColor: w.settings?.accentOverride || (isSelected ? '#2563EB' : p.border),
                  borderRadius: `${Math.min(10, Math.round(snapshot.appearance.borderRadiusPx * 0.65))}px`,
                  margin: `${(w.settings?.gapPx ?? snapshot.appearance.gapPx) * 0.125}px`,
                  boxShadow: isSelected ? '0 0 0 2px rgba(37,99,235,0.45)' : undefined,
                  '--font-scale': String(globalScale * (w.settings?.fontScale ?? 1)),
                } as CSSProperties}
              >
                {w.settings?.showTitle !== false && <div
                  className="flex shrink-0 items-center gap-1 border-b px-1.5 py-0.5"
                  style={{ borderColor: p.border }}
                >
                  {w.settings?.showIcon !== false && <Icon className="h-2.5 w-2.5 shrink-0" style={{ color: w.settings?.accentOverride || accent }} />}
                  <span
                    className="truncate text-[8px] font-semibold"
                    style={{ color: p.textPrimary, fontFamily: headingFont }}
                  >
                    {w.title.trim() || WIDGET_CATALOG.find((item) => item.type === w.type)?.label || 'Panel'}
                  </span>
                </div>}
                <div className="min-h-0 flex-1 overflow-hidden p-1.5" style={{ zoom: globalScale * (w.settings?.fontScale ?? 1), padding: `${(w.settings?.paddingPx ?? snapshot.appearance.cardPaddingPx) * 0.25}px` }}>
                  {renderWidgetSnippet(w)}
                </div>
              </div>
            );
          })}
        </div>

        {/* Alt kayan yazı çubuğu */}
        {snapshot.layout.footer.visible && (
          <div
            className="flex shrink-0 items-center justify-between gap-2 px-3 text-[8px]"
            style={{
              height: compact ? '6%' : '7%',
              backgroundColor: p.tickerBg,
              color: p.tickerText,
            }}
          >
            <span className="truncate opacity-90">
              {snapshot.layout.footer.items[0] || snapshot.branding.schoolName}
            </span>
            {snapshot.layout.footer.showDeveloperCredit && (
              <span className="shrink-0 font-semibold text-amber-400">{snapshot.branding.developerName}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
