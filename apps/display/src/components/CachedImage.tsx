import { useCallback, useEffect, useState, type ImgHTMLAttributes, type SyntheticEvent } from 'react';
import { ImageOff } from 'lucide-react';
import { cacheMedia, readCachedMedia } from '../lib/mediaCache';

interface CachedImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string;
}

interface CachedObjectUrl {
  source: string;
  url: string;
}

function bypassCache(url: string): boolean {
  return /^(data|blob):/i.test(url);
}

export function CachedImage({ src, alt = '', className = '', style, onError, onLoad, ...imageProps }: CachedImageProps) {
  const [cachedObject, setCachedObject] = useState<CachedObjectUrl | null>(null);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const currentCachedUrl = cachedObject && cachedObject.source === src ? cachedObject.url : null;
  const failed = Boolean(src && failedSource === src && !currentCachedUrl);

  useEffect(() => {
    setFailedSource(null);
    setCachedObject(null);
    if (!src || bypassCache(src)) return;
    if (navigator.onLine) {
      void cacheMedia(src);
      return;
    }
    let cancelled = false;
    void readCachedMedia(src).then((blob) => {
      if (cancelled) return;
      if (blob) setCachedObject({ source: src, url: URL.createObjectURL(blob) });
      else setFailedSource(src);
    });
    return () => { cancelled = true; };
  }, [src]);

  useEffect(() => () => {
    if (cachedObject?.url) URL.revokeObjectURL(cachedObject.url);
  }, [cachedObject]);

  const loadFallback = useCallback(async () => {
    if (!src || bypassCache(src)) {
      setFailedSource(src ?? '');
      return;
    }
    const blob = await readCachedMedia(src);
    if (blob) setCachedObject({ source: src, url: URL.createObjectURL(blob) });
    else setFailedSource(src);
  }, [src]);

  const handleError = (event: SyntheticEvent<HTMLImageElement>) => {
    onError?.(event);
    if (currentCachedUrl && event.currentTarget.src === currentCachedUrl) setFailedSource(src ?? '');
    else void loadFallback();
  };

  const handleLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    onLoad?.(event);
    if (src && !bypassCache(src) && !currentCachedUrl && navigator.onLine) void cacheMedia(src);
  };

  if (!src || failed) {
    return (
      <div
        className={`${className} flex items-center justify-center overflow-hidden bg-slate-500/10 text-slate-400`}
        style={style}
        role="img"
        aria-label={alt || 'Görsel yüklenemedi'}
      >
        <ImageOff className="h-5 w-5 shrink-0 opacity-55" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      {...imageProps}
      src={currentCachedUrl ?? src}
      alt={alt}
      className={className}
      style={style}
      onError={handleError}
      onLoad={handleLoad}
    />
  );
}
