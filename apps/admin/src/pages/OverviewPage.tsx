import {
  Monitor,
  Wifi,
  WifiOff,
  Radio,
  Layers,
  AlertCircle,
  ExternalLink,
  Copy,
  Check,
} from 'lucide-react';
import { useState } from 'react';
import {
  getThemeDefinition,
  type BoardSnapshot,
  type PairedDevice,
  type PendingPairing,
  type ServerInfo,
} from '@silvia/shared';
import { BoardPreview } from '../components/BoardPreview';

interface Props {
  snapshot: BoardSnapshot;
  serverInfo: ServerInfo | null;
  devices: PairedDevice[];
  pendingPairings: PendingPairing[];
  hasUnpublished: boolean;
  onNavigate: (tab: string) => void;
  onPublish: () => void;
}

export function OverviewPage({
  snapshot,
  serverInfo,
  devices,
  pendingPairings,
  hasUnpublished,
  onNavigate,
  onPublish,
}: Props) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const onlineCount = devices.filter((d) => d.online).length;
  const visibleWidgets = snapshot.layout.widgets.filter((w) => w.visible).length;
  const activeTheme = getThemeDefinition(snapshot.appearance.themeId);

  const copyLanUrl = () => {
    const url = serverInfo?.primaryUrl ?? window.location.origin;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <div className="space-y-6">
      {/* Özet kartları */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Bağlı Akıllı Tahta</span>
            <Monitor className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-3xl font-bold text-slate-900">{onlineCount}</span>
            <span className="text-xs text-slate-500">/ {devices.length} kayıtlı cihaz</span>
          </div>
          <div className="mt-2 flex items-center gap-1.5 text-xs">
            {onlineCount > 0 ? (
              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                <Wifi className="h-3.5 w-3.5" /> Canlı bağlantı aktif
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-slate-500">
                <WifiOff className="h-3.5 w-3.5" /> Çevrimiçi ekran yok
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Yayın Durumu</span>
            <Radio className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-3xl font-bold text-slate-900">
              v{serverInfo?.publishedVersion ?? snapshot.version}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                hasUnpublished
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {hasUnpublished ? 'Taslakta değişiklik var' : 'Güncel'}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {hasUnpublished ? (
              <button
                type="button"
                onClick={onPublish}
                className="font-semibold text-blue-700 hover:underline"
              >
                Şimdi ekranlara yayınla →
              </button>
            ) : (
              <span>Tüm ekranlar senkronize</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Aktif Tema ve Modül</span>
            <Layers className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 text-lg font-bold text-slate-900 truncate">{activeTheme.name}</div>
          <div className="mt-1 text-xs text-slate-500">
            {visibleWidgets} aktif modül · {snapshot.content.announcements.filter((a) => a.active).length} duyuru
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Bekleyen Eşleme</span>
            <AlertCircle className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-3xl font-bold text-slate-900">
              {pendingPairings.length}
            </span>
            <span className="text-xs text-slate-500">kod aktif</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('devices')}
            className="mt-2 text-xs font-semibold text-blue-700 hover:underline"
          >
            Cihaz eşleme ekranına git →
          </button>
        </div>
      </div>

      {/* Canlı önizleme + Yerel Ağ Bilgisi */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Canlı Taslak Önizlemesi (16:9)</h2>
              <p className="text-xs text-slate-500">
                Yaptığınız değişiklikler "Yayınla" butonuna bastığınızda bağlı tüm akıllı tahtalara anında aktarılır.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('layout')}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Düzenleyiciyi Aç
            </button>
          </div>
          <BoardPreview snapshot={snapshot} showLessonPreviewPicker />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">Yerel Ağ (Wi-Fi / LAN) Adresi</h3>
            <p className="mt-1 text-xs text-slate-500">
              Aynı Wi-Fi veya okul ağına bağlı akıllı tahtalarda bu sunucu adresini kullanın.
            </p>
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <code className="flex-1 truncate text-xs font-semibold text-slate-800">
                {serverInfo?.primaryUrl ?? 'http://localhost:4180'}
              </code>
              <button
                type="button"
                onClick={copyLanUrl}
                className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-200"
              >
                {copiedUrl ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedUrl ? 'Kopyalandı' : 'Kopyala'}
              </button>
            </div>
            {serverInfo && serverInfo.lanAddresses.length > 1 && (
              <div className="mt-2 text-[11px] text-slate-500">
                Diğer IP’ler: {serverInfo.lanAddresses.join(', ')}
              </div>
            )}
            <a
              href={serverInfo ? `${serverInfo.primaryUrl}/display` : '/display'}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Sılvıa Ekranı Yeni Sekmede Aç
            </a>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 flex-1">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">Kayıtlı Ekranlar</h3>
              <button
                type="button"
                onClick={() => onNavigate('devices')}
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Tümünü Yönet
              </button>
            </div>
            {devices.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                Henüz eşlenmiş akıllı tahta yok.
              </div>
            ) : (
              <ul className="space-y-2">
                {devices.slice(0, 5).map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            d.online ? 'bg-emerald-500' : 'bg-slate-300'
                          }`}
                        />
                        <span className="truncate text-xs font-semibold text-slate-800">{d.name}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {d.resolution || '—'} · v{d.currentVersion ?? '?'}
                      </div>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {d.online ? 'Çevrimiçi' : 'Çevrimdışı'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
