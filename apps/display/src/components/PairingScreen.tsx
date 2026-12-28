import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Wifi, WifiOff, RefreshCw, Settings2, MonitorPlay } from 'lucide-react';
import { DEVELOPER_BRAND_NAME } from '@silvia/shared';
import type { BrandingConfig } from '@silvia/shared';
import { resolveMediaUrl } from '../lib/storage';
import { CachedImage } from './CachedImage';

interface Props {
  branding: BrandingConfig;
  serverUrl: string;
  connected: boolean;
  pairingCode: string | null;
  onUpdateServerUrl: (url: string) => void;
  onRequestNewCode: () => void;
  onEnterDemoMode: () => void;
}

export function PairingScreen({
  branding,
  serverUrl,
  connected,
  pairingCode,
  onUpdateServerUrl,
  onRequestNewCode,
  onEnterDemoMode,
}: Props) {
  const [editingServer, setEditingServer] = useState(false);
  const [draftUrl, setDraftUrl] = useState(serverUrl);

  const formattedCode = pairingCode
    ? `${pairingCode.slice(0, 3)} ${pairingCode.slice(3, 6)}`
    : '--- ---';

  const qrPayload = JSON.stringify({
    app: 'silvia-akilli-ekran',
    code: pairingCode ?? '',
    server: serverUrl,
  });

  const schoolLogo = resolveMediaUrl(branding.schoolLogoUrl, serverUrl);
  const devLogo = resolveMediaUrl(branding.developerLogoUrl, serverUrl);

  return (
    <div
      className="flex h-full w-full flex-col justify-between p-10"
      style={{
        backgroundColor: '#0F172A',
        color: '#F8FAFC',
      }}
    >
      {/* Üst başlık */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <CachedImage src={schoolLogo} alt={branding.schoolName} className="h-14 w-14 rounded-full object-cover bg-white ring-1 ring-white/20" />
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-white">
              {branding.schoolName}
            </h1>
            <p className="text-sm text-slate-300">Sılvıa Ekran · İlk Kurulum ve Cihaz Eşleme</p>
          </div>
        </div>

        <div
          className="flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold"
          style={{
            backgroundColor: connected ? 'rgba(16,185,129,0.12)' : 'rgba(239,68,68,0.14)',
            borderColor: connected ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.35)',
            color: connected ? '#6EE7B7' : '#FCA5A5',
          }}
        >
          {connected ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
          <span>{connected ? 'Yerel sunucuya bağlı' : 'Sunucu bekleniyor'}</span>
        </div>
      </div>

      {/* Orta eşleme kartı */}
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-8 rounded-2xl border border-slate-700/70 bg-slate-900/80 p-10 md:grid-cols-12">
        <div className="flex flex-col justify-center gap-6 md:col-span-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-amber-400">
              Yerel Ağ (Wi-Fi / LAN) Eşlemesi
            </p>
            <h2 className="font-heading mt-2 text-3xl font-semibold text-white">
              Bu ekranı Yönetim Paneli’nden eşleyin
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">
              Yönetim Paneli → <span className="font-semibold text-white">Cihazlar</span> ekranına gidin ve aşağıdaki 6 haneli eşleme kodunu girin. Eşleme tamamlandığında yayınlanan içerikler bu ekrana otomatik aktarılacaktır.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="rounded-xl border-2 border-amber-400/50 bg-slate-950 px-7 py-4">
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">
                Eşleme Kodu
              </div>
              <div className="tabular-nums mt-1 text-5xl font-bold tracking-[0.14em] text-white">
                {formattedCode}
              </div>
            </div>

            {connected && (
              <button
                type="button"
                onClick={onRequestNewCode}
                className="flex items-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Yeni Kod
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 text-xs text-slate-400">
            <span>Sunucu: <strong className="text-slate-200">{serverUrl}</strong></span>
            <button
              type="button"
              onClick={() => {
                setDraftUrl(serverUrl);
                setEditingServer((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded border border-slate-700 px-2.5 py-1 text-slate-300 hover:bg-slate-800"
            >
              <Settings2 className="h-3.5 w-3.5" />
              IP Değiştir
            </button>
            <button
              type="button"
              onClick={onEnterDemoMode}
              className="inline-flex items-center gap-1.5 rounded border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-amber-300 hover:bg-amber-500/20"
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              Örnek Görünümü Aç
            </button>
          </div>

          {editingServer && (
            <form
              className="flex max-w-md items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateServerUrl(draftUrl);
                setEditingServer(false);
              }}
            >
              <input
                type="text"
                value={draftUrl}
                onChange={(e) => setDraftUrl(e.target.value)}
                placeholder="http://192.168.1.25:4180"
                className="flex-1 rounded-lg border border-slate-600 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
              >
                Kaydet
              </button>
            </form>
          )}
        </div>

        {/* QR Kod alanı */}
        <div className="flex flex-col items-center justify-center gap-4 border-t border-slate-800 pt-6 md:col-span-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
          <div className="rounded-2xl bg-white p-5">
            {pairingCode ? (
              <QRCodeSVG value={qrPayload} size={200} level="M" />
            ) : (
              <div className="flex h-[200px] w-[200px] items-center justify-center text-center text-xs font-medium text-slate-500">
                Sunucu bağlantısı kurulduğunda QR kod oluşturulacak
              </div>
            )}
          </div>
          <p className="text-center text-xs text-slate-400">
            QR kod eşleme kodunu ve sunucu adresini içerir.
            <br />
            Çözünürlük: {window.innerWidth}×{window.innerHeight}
          </p>
        </div>
      </div>

      {/* Alt bilgi */}
      <div className="flex items-center justify-between text-xs text-slate-400">
        <div className="flex items-center gap-2.5">
          <CachedImage src={devLogo} alt={DEVELOPER_BRAND_NAME} className="h-5 w-auto object-contain" />
          <span>{branding.developerTagline} · Yerel ağ öncelikli çevrimdışı destekli mimari</span>
        </div>
        <span>İpucu: Ayarlar menüsü için Ctrl+Shift+A veya F2 tuşuna basabilirsiniz</span>
      </div>
    </div>
  );
}
