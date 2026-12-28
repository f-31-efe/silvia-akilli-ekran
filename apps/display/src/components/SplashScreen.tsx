import { useEffect, useRef, useState } from 'react';
import { DEVELOPER_BRAND_NAME } from '@silvia/shared';
import type { BrandingConfig } from '@silvia/shared';
import { resolveMediaUrl } from '../lib/storage';
import { CachedImage } from './CachedImage';

interface Props {
  branding: BrandingConfig;
  serverUrl: string;
  durationMs: number;
  onComplete: () => void;
}

export function SplashScreen({ branding, serverUrl, durationMs, onComplete }: Props) {
  const [fadingOut, setFadingOut] = useState(false);
  const completeRef = useRef(onComplete);
  useEffect(() => { completeRef.current = onComplete; }, [onComplete]);

  useEffect(() => {
    const safeDuration = Math.max(2000, Math.min(4500, durationMs || 2800));
    const fadeTimer = window.setTimeout(() => setFadingOut(true), safeDuration - 450);
    const doneTimer = window.setTimeout(() => completeRef.current(), safeDuration);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [durationMs]);

  const devLogo = resolveMediaUrl(branding.developerLogoUrl, serverUrl);
  const schoolLogo = resolveMediaUrl(branding.schoolLogoUrl, serverUrl);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center transition-opacity duration-500"
      style={{
        backgroundColor: '#050D20',
        opacity: fadingOut ? 0 : 1,
        pointerEvents: fadingOut ? 'none' : 'auto',
      }}
    >
      {/* İnce mimari çerçeve */}
      <div
        className="pointer-events-none absolute inset-8 rounded-2xl border"
        style={{ borderColor: 'rgba(249, 115, 22, 0.14)' }}
      />

      <div className="flex flex-col items-center gap-6 px-6 text-center">
        <div className="splash-logo-anim flex items-center justify-center">
          <CachedImage
            src={devLogo}
            alt={DEVELOPER_BRAND_NAME}
            className="splash-brand-image h-auto w-72 object-contain sm:w-96"
          />
        </div>

        <div className="splash-text-anim flex flex-col items-center gap-2.5">
          {/* Türkçe 'İ' dönüşümünü önlemek için lang="en" ve doğrudan ASCII büyük harf */}
          <span
            lang="en"
            className="text-xs font-bold tracking-[0.34em]"
            style={{ color: '#F59E0B', textTransform: 'none' }}
          >
            {branding.developerTagline?.replaceAll('İ', 'I').replaceAll('ı', 'I').toLocaleUpperCase('en-US') || 'CREATED BY SILVIA STUDIO'}
          </span>
          <div className="flex items-center gap-2.5 text-sm" style={{ color: 'rgba(255,255,255,0.72)' }}>
            <CachedImage
              src={schoolLogo}
              alt={branding.schoolName}
              className="h-6 w-6 rounded-full object-cover ring-1 ring-white/25 bg-white"
            />
            <span>Geliştirici: {DEVELOPER_BRAND_NAME} · {branding.schoolName}</span>
          </div>
        </div>

        <div
          className="mt-2 h-[2px] w-52 overflow-hidden rounded-full"
          style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
        >
          <div
            className="splash-bar-anim h-full w-full"
            style={{
              background: 'linear-gradient(90deg, #F59E0B 0%, #EA580C 100%)',
              animationDuration: `${Math.max(2000, Math.min(4500, durationMs || 2800)) - 250}ms`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
