import {memo, type ReactNode} from 'react';
import {AutoScroll} from './AutoScroll';
import {hasWidgetContent} from '@silvia/shared';
import {
  Bell,
  BookOpen,
  CalendarDays,
  Film,
  Home,
  Image as ImageIcon,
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
}: Props) {
  const isMedia = widget.type === 'photos' || widget.type === 'videos';

  const renderContent = () => {
    switch (widget.type) {
      case 'announcements':
        return (
          <AnnouncementsWidget
            items={content.announcements}
            widget={widget}
            palette={palette}
            accent={accent}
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
            accent={accent}
          />
        );
      case 'photos':
        return (
          <PhotosWidget
            photos={content.photos}
            widget={widget}
            serverUrl={serverUrl}
            palette={palette}
            accent={accent}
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
            accent={accent}
          />
        );
      case 'duty-teachers':
        return (
          <DutyTeachersWidget
            entries={content.dutyTeachers}
            now={now}
            palette={palette}
            accent={accent}
          />
        );
      case 'staff':
        return (
          <StaffWidget
            staff={content.staff}
            widget={widget}
            serverUrl={serverUrl}
            palette={palette}
            accent={accent}
          />
        );
      case 'calendar':
        return (
          <CalendarWidget
            events={content.calendarEvents}
            widget={widget}
            now={now}
            palette={palette}
            accent={accent}
          />
        );
      case 'dorm-menu':
        return (
          <DormMenuWidget
            menus={content.dormMenus}
            widget={widget}
            now={now}
            palette={palette}
            accent={accent}
          />
        );
      case 'dorm-duty':
        return (
          <DormDutyWidget
            duties={content.dormDuties}
            now={now}
            palette={palette}
            accent={accent}
          />
        );
      default:
        return null;
    }
  };

  return (
    <section
      className="flex min-h-0 flex-col overflow-hidden border"
      style={{
        gridColumn: `${widget.x + 1} / span ${widget.w}`,
        gridRow: `${widget.y + 1} / span ${widget.h}`,
        zIndex: widget.zIndex,
        backgroundColor: palette.surface,
        borderColor: palette.border,
        borderRadius: `${radiusPx}px`,
        boxShadow: palette.isDark
          ? '0 1px 0 rgba(255,255,255,0.03)'
          : '0 1px 2px rgba(15, 23, 42, 0.04)',
      }}
    >
      {/* Kart başlığı */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2.5"
        style={{
          borderColor: palette.border,
          backgroundColor: palette.isDark ? palette.surfaceElevated : palette.surface,
        }}
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md"
            style={{ backgroundColor: palette.accentSoft, color: accent }}
          >
            {WIDGET_ICONS[widget.type]}
          </span>
          <h2
            className="font-heading font-semibold tracking-tight leading-snug"
            style={{
              color: palette.textPrimary,
              overflowWrap: 'anywhere',
              fontSize: 'calc(0.9rem * var(--font-scale))',
            }}
            title={widget.title}
          >
            {widget.title}
          </h2>
        </div>
        <span
          className="hidden h-1.5 w-6 shrink-0 rounded-full opacity-75 2xl:block"
          style={{ backgroundColor: accent }}
        />
      </div>

      {/* İçerik gövdesi */}
      <div
        className="min-h-0 flex-1 overflow-hidden"
        style={{ padding: isMedia ? `${Math.max(6, Math.round(paddingPx * 0.5))}px` : `${paddingPx}px` }}
      >
        {!hasWidgetContent(widget.type,content) ? <div className="flex h-full items-center justify-center text-center text-sm"
          style={{color:palette.textMuted}}>Bu modül için henüz içerik eklenmedi.</div> : isMedia ? renderContent() : <AutoScroll enabled={widget.settings?.autoScroll !== false}
          speed={widget.settings?.scrollSpeed}>{renderContent()}</AutoScroll>}
      </div>
    </section>
  );
}

export const WidgetCard = memo(WidgetCardView, (a,b) =>
  a.widget === b.widget && a.content === b.content && a.palette === b.palette &&
  a.accent === b.accent && a.serverUrl === b.serverUrl && a.radiusPx === b.radiusPx &&
  a.paddingPx === b.paddingPx && (a.widget.type === 'live-schedule'
    ? a.now.getTime() === b.now.getTime() : a.now.toDateString() === b.now.toDateString())
);
