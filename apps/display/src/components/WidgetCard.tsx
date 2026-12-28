import {memo, type CSSProperties, type ReactNode} from 'react';
import {AutoScroll} from './AutoScroll';
import {hasWidgetContent, WIDGET_CATALOG} from '@silvia/shared';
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
import type {
  ContentData,
  ThemePalette,
  WidgetConfig,
  WidgetType,
} from '@silvia/shared';
import { AnnouncementsWidget } from '../widgets/AnnouncementsWidget';
import { LiveScheduleWidget } from '../widgets/LiveScheduleWidget';
import { PhotosWidget } from '../widgets/PhotosWidget';
import { VideosWidget } from '../widgets/VideosWidget';
import { NewsWidget } from '../widgets/NewsWidget';
import { DutyTeachersWidget } from '../widgets/DutyTeachersWidget';
import { StaffWidget } from '../widgets/StaffWidget';
import { CalendarWidget } from '../widgets/CalendarWidget';
import { DormMenuWidget } from '../widgets/DormMenuWidget';
import { DormDutyWidget } from '../widgets/DormDutyWidget';
import { SpecialDayWidget } from '../widgets/SpecialDayWidget';
import { CustomPanelWidget } from '../widgets/CustomPanelWidget';
import { resolveMediaUrl } from '../lib/storage';
import { CachedImage } from './CachedImage';
import type { SpecialDayConfig } from '@silvia/shared';

const WIDGET_ICONS: Record<WidgetType, ReactNode> = {
  announcements: <Bell className="h-4 w-4" />,
  'live-schedule': <BookOpen className="h-4 w-4" />,
  photos: <ImageIcon className="h-4 w-4" />,
  videos: <Film className="h-4 w-4" />,
  news: <Newspaper className="h-4 w-4" />,
  'duty-teachers': <ShieldCheck className="h-4 w-4" />,
  staff: <Users className="h-4 w-4" />,
  calendar: <CalendarDays className="h-4 w-4" />,
  'dorm-menu': <Utensils className="h-4 w-4" />,
  'dorm-duty': <Home className="h-4 w-4" />,
  'special-day': <Flag className="h-4 w-4" />,
  'custom-panel': <Layers className="h-4 w-4" />,
};

interface Props {
  widget: WidgetConfig;
  content: ContentData;
  now: Date;
  serverUrl: string;
  palette: ThemePalette;
  accent: string;
  radiusPx: number;
  paddingPx: number;
  scale: number;
  gapPx: number;
  specialDayConfig?: SpecialDayConfig;
  kenBurns?: boolean;
}

function WidgetCardView({
  widget,
  content,
  now,
  serverUrl,
  palette,
  accent,
  radiusPx,
  paddingPx,
  scale,
  gapPx,
  specialDayConfig,
  kenBurns,
}: Props) {
  const isMedia = widget.type === 'photos' || widget.type === 'videos';
  const hasContent = hasWidgetContent(widget.type, content) &&
    (widget.type !== 'custom-panel' || widget.settings?.customBlocks?.some((block) => block.visible));
  const widgetAccent = widget.settings?.accentOverride || accent;
  const widgetScale = scale * (widget.settings?.fontScale ?? 1);
  const widgetTitle = widget.title.trim() || WIDGET_CATALOG.find((item) => item.type === widget.type)?.label || 'Panel';

  const renderContent = () => {
    switch (widget.type) {
      case 'announcements':
        return (
          <AnnouncementsWidget
            items={content.announcements}
            widget={widget}
            palette={palette}
            accent={widgetAccent}
            serverUrl={serverUrl}
          />
        );
      case 'live-schedule':
        return (
          <LiveScheduleWidget
            widget={widget}
            lessons={content.lessons}
            bellSchedule={content.bellSchedule}
            now={now}
            palette={palette}
            accent={widgetAccent}
          />
        );
      case 'photos':
        return (
          <PhotosWidget
            photos={content.photos}
            widget={widget}
            serverUrl={serverUrl}
            palette={palette}
            accent={widgetAccent}
            kenBurns={kenBurns}
          />
        );
      case 'videos':
        return (
          <VideosWidget
            videos={content.videos}
            widget={widget}
            serverUrl={serverUrl}
            palette={palette}
          />
        );
      case 'news':
        return (
          <NewsWidget
            news={content.news}
            widget={widget}
            serverUrl={serverUrl}
            palette={palette}
            accent={widgetAccent}
          />
        );
      case 'duty-teachers':
        return (
          <DutyTeachersWidget
            entries={content.dutyTeachers}
            now={now}
            palette={palette}
            accent={widgetAccent}
          />
        );
      case 'staff':
        return (
          <StaffWidget
            staff={content.staff}
            widget={widget}
            serverUrl={serverUrl}
            palette={palette}
            accent={widgetAccent}
          />
        );
      case 'calendar':
        return (
          <CalendarWidget
            events={content.calendarEvents}
            widget={widget}
            now={now}
            palette={palette}
            accent={widgetAccent}
          />
        );
      case 'dorm-menu':
        return (
          <DormMenuWidget
            menus={content.dormMenus}
            widget={widget}
            now={now}
            palette={palette}
            accent={widgetAccent}
          />
        );
      case 'dorm-duty':
        return (
          <DormDutyWidget
            duties={content.dormDuties}
            now={now}
            palette={palette}
            accent={widgetAccent}
          />
        );
      case 'special-day':
        return (
          <SpecialDayWidget
            config={specialDayConfig}
            now={now}
            serverUrl={serverUrl}
            palette={palette}
            accent={widgetAccent}
          />
        );
      case 'custom-panel':
        return (
          <CustomPanelWidget
            blocks={widget.settings?.customBlocks ?? []}
            now={now}
            serverUrl={serverUrl}
            palette={palette}
            accent={widgetAccent}
          />
        );
      default:
        return null;
    }
  };

  return (
    <section
      className="silvia-widget-surface silvia-fade-in relative flex min-h-0 flex-col overflow-hidden border"
      data-widget-type={widget.type}
      style={{
        gridColumn: `${widget.x + 1} / span ${widget.w}`,
        gridRow: `${widget.y + 1} / span ${widget.h}`,
        zIndex: widget.zIndex,
        backgroundColor: `color-mix(in srgb, ${palette.surface} ${widget.settings?.backgroundOpacity ?? 100}%, transparent)`,
        borderColor: widget.settings?.accentOverride || palette.border,
        borderWidth: 'var(--silvia-border-width, 1px)',
        margin: `${(widget.settings?.gapPx ?? gapPx) / 2}px`,
        '--font-scale': String(widgetScale),
        borderRadius: `${radiusPx}px`,
        boxShadow: 'var(--silvia-contact-shadow), var(--silvia-ambient-shadow), var(--silvia-shadow)',
      } as CSSProperties}
    >
      {/* Kart başlığı */}
      {widget.settings?.showTitle !== false && <div
        className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2.5"
        style={{
          borderColor: palette.border,
          backgroundColor: `color-mix(in srgb, ${palette.isDark ? palette.surfaceElevated : palette.surface} ${widget.settings?.backgroundOpacity ?? 100}%, transparent)`,
        }}
      >
        <div className="flex min-w-0 items-center gap-2">
          {widget.settings?.showIcon !== false && <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
            style={{ backgroundColor: palette.accentSoft, color: widgetAccent }}
          >
            {WIDGET_ICONS[widget.type]}
          </span>}
          <h2
            className="font-heading font-semibold tracking-tight leading-snug"
            style={{
              color: palette.textPrimary,
              overflowWrap: 'anywhere',
              fontSize: 'calc(0.9rem * var(--font-scale))',
            }}
            title={widgetTitle}
          >
            {widgetTitle}
          </h2>
        </div>
        <span
          className="hidden h-1.5 w-6 shrink-0 rounded-full opacity-75 2xl:block"
          style={{ backgroundColor: widgetAccent }}
        />
      </div>}

      {/* İçerik gövdesi */}
      <div
        className="relative min-h-0 flex-1 overflow-hidden"
        style={{ padding: isMedia ? `${Math.max(6, Math.round((widget.settings?.paddingPx ?? paddingPx) * 0.5))}px` : `${widget.settings?.paddingPx ?? paddingPx}px`, zoom: widgetScale }}
      >
        {widget.settings?.panelImageUrl && (
          <CachedImage
            src={resolveMediaUrl(widget.settings.panelImageUrl, serverUrl)}
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full"
            style={{
              opacity: Math.max(0.05, Math.min(1, widget.settings.panelImageOpacity ?? 0.2)),
              objectFit: widget.settings.panelImageTransform?.fit === 'contain' ? 'contain' : 'cover',
              objectPosition: `${widget.settings.panelImageTransform?.posX ?? 50}% ${widget.settings.panelImageTransform?.posY ?? 50}%`,
              transform:
                (widget.settings.panelImageTransform?.zoom && widget.settings.panelImageTransform.zoom !== 1) || widget.settings.panelImageTransform?.rotate
                  ? `scale(${widget.settings.panelImageTransform?.zoom ?? 1}) rotate(${widget.settings.panelImageTransform?.rotate ?? 0}deg)`
                  : undefined,
            }}
          />
        )}
        <div className="relative z-[1] h-full min-h-0">
        {!hasContent ? <div className="flex h-full items-center justify-center gap-2 text-center text-xs"
          style={{color:palette.textMuted}}>
          <span className="shrink-0 scale-[0.8] opacity-70">{WIDGET_ICONS[widget.type]}</span>
          <span className="whitespace-nowrap">Henüz içerik yok.</span>
        </div> : isMedia ? renderContent() : <AutoScroll enabled={widget.settings?.autoScroll !== false}
          speed={widget.settings?.scrollSpeed}>{renderContent()}{widget.type !== 'custom-panel' && widget.settings?.customBlocks?.some(b => b.visible) && <div className="mt-2.5"><CustomPanelWidget blocks={widget.settings.customBlocks} now={now} serverUrl={serverUrl} palette={palette} accent={widgetAccent} /></div>}</AutoScroll>}
        </div>
      </div>
    </section>
  );
}

export const WidgetCard = memo(WidgetCardView, (a,b) =>
  a.widget === b.widget && a.content === b.content && a.palette === b.palette &&
  a.accent === b.accent && a.serverUrl === b.serverUrl && a.radiusPx === b.radiusPx &&
  a.paddingPx === b.paddingPx && a.scale === b.scale && a.gapPx === b.gapPx && a.specialDayConfig === b.specialDayConfig && a.kenBurns === b.kenBurns && (a.widget.type === 'live-schedule'
    ? a.now.getTime() === b.now.getTime() : a.now.toDateString() === b.now.toDateString())
);
