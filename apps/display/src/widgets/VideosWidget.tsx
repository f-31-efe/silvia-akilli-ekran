import { useEffect, useMemo, useState } from 'react';
import { Film } from 'lucide-react';
import type { ThemePalette, VideoItem, WidgetConfig } from '@silvia/shared';
import { resolveMediaUrl } from '../lib/storage';

interface Props {
  videos: VideoItem[];
  widget: WidgetConfig;
  serverUrl: string;
  palette: ThemePalette;
}

export function VideosWidget({ videos, widget, serverUrl, palette }: Props) {
  const activeVideos = useMemo(
    () => videos.filter((v) => v.active).sort((a, b) => a.order - b.order),
    [videos]
  );

  const [index, setIndex] = useState(0);
  const muted = widget.settings?.muted ?? true;
  const loopSingle = widget.settings?.loop ?? true;

  useEffect(() => {
    if (index >= activeVideos.length) setIndex(0);
  }, [activeVideos.length, index]);

  if (activeVideos.length === 0) {
    return (
      <div
        className="flex h-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 text-center"
        style={{ color: palette.textMuted, borderColor: palette.borderStrong, backgroundColor: palette.surfaceElevated }}
      >
        <Film className="h-8 w-8 opacity-40" />
        <p className="text-sm font-medium">Aktif video bulunmuyor.</p>
        <p className="text-xs opacity-80">Yönetim Paneli → Videolar bölümünden yerel MP4/WebM yükleyebilirsiniz.</p>
      </div>
    );
  }

  const current = activeVideos[index % activeVideos.length];
  const src = resolveMediaUrl(current.videoUrl, serverUrl);
  const poster = resolveMediaUrl(current.posterUrl, serverUrl);

  return (
    <div className="relative h-full w-full overflow-hidden rounded-lg bg-black">
      <video
        key={current.id}
        src={src}
        poster={poster || undefined}
        autoPlay
        muted={muted}
        preload="metadata"
        playsInline
        loop={activeVideos.length === 1 && loopSingle}
        onEnded={() => {
          if (activeVideos.length > 1) {
            setIndex((i) => (i + 1) % activeVideos.length);
          }
        }}
        className="h-full w-full object-cover"
      />
      {current.title && (
        <div
          className="absolute inset-x-0 bottom-0 px-3.5 pb-2.5 pt-8"
          style={{
            background: 'linear-gradient(to top, rgba(0,0,0,0.78) 0%, rgba(0,0,0,0) 100%)',
          }}
        >
          <div className="flex items-center justify-between gap-2 text-white">
            <span className="truncate text-sm font-semibold">{current.title}</span>
            {activeVideos.length > 1 && (
              <span className="tabular-nums text-[11px] opacity-80">
                {index + 1} / {activeVideos.length}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
