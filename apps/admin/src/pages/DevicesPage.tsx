import {HelpTip} from '../components/HelpTip';
import { useState } from 'react';
import {
  Monitor,
  Link2,
  RefreshCw,
  Send,
  Crosshair,
  Trash2,
  Pencil,
  Wifi,
  WifiOff,
  Check,
  X,
} from 'lucide-react';
import type { PairedDevice, PendingPairing } from '@silvia/shared';
import { api } from '../lib/api';

interface Props {
  devices: PairedDevice[];
  pendingPairings: PendingPairing[];
  onRefresh: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function DevicesPage({ devices, pendingPairings, onRefresh, onNotify }: Props) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('Zemin Kat Koridor Tahtası');
  const [location, setLocation] = useState('Ana Giriş');
  const [pairingBusy, setPairingBusy] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editLocation, setEditLocation] = useState('');

  const [toastTarget, setToastTarget] = useState<PairedDevice | null>(null);
  const [toastTitle, setToastTitle] = useState('Önemli Bilgilendirme');
  const [toastMsg, setToastMsg] = useState('');

  const handlePair = async (e: React.FormEvent) => {
    e.preventDefault();
    setPairingBusy(true);
    try {
      await api.pairDevice(code, name, location);
      onNotify(`"${name}" başarıyla eşlendi.`);
      setCode('');
      onRefresh();
    } catch (err) {
      onNotify((err as Error).message, true);
    } finally {
      setPairingBusy(false);
    }
  };

  const handleCommand = async (
    device: PairedDevice,
    command: 'reload' | 'identify' | 'unpair'
  ) => {
    if (command === 'unpair' && !window.confirm(`"${device.name}" eşlemesini kaldırmak istiyor musunuz?`)) {
      return;
    }
    try {
      if (command === 'unpair') {
        await api.deleteDevice(device.id);
        onNotify(`${device.name} eşlemesi kaldırıldı.`);
      } else {
        const res = await api.sendDeviceCommand(device.id, command);
        onNotify(
          res.delivered
            ? `${device.name} cihazına komut gönderildi.`
            : `${device.name} şu an çevrimdışı.`,
          !res.delivered
        );
      }
      onRefresh();
    } catch (err) {
      onNotify((err as Error).message, true);
    }
  };

  const handleSendToast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toastTarget || !toastMsg.trim()) return;
    try {
      const res = await api.sendDeviceCommand(toastTarget.id, 'toast', {
        title: toastTitle.trim() || undefined,
        message: toastMsg.trim(),
        durationSeconds: 10,
      });
      onNotify(res.delivered ? 'Test mesajı ekrana gönderildi.' : 'Cihaz çevrimdışı.', !res.delivered);
      setToastTarget(null);
      setToastMsg('');
    } catch (err) {
      onNotify((err as Error).message, true);
    }
  };

  const handleSaveRename = async (id: string) => {
    try {
      await api.renameDevice(id, editName, editLocation);
      setEditingId(null);
      onNotify('Cihaz bilgileri güncellendi.');
      onRefresh();
    } catch (err) {
      onNotify((err as Error).message, true);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Cihaz Yönetimi ve Yerel Ağ Eşleme <HelpTip text="Tahtada görünen 6 haneli kodu girin. İki cihaz aynı yerel ağda olmalıdır."/></h2>
        <p className="text-xs text-slate-500">
          Akıllı tahta ilk açıldığında gösterdiği 6 haneli kodu girerek güvenli şekilde eşleyin.
        </p>
      </div>

      {/* Eşleme Formu */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handlePair}
          className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 lg:col-span-7"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Link2 className="h-4 w-4 text-blue-600" />
            Yeni Akıllı Tahta Eşle
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-xs font-medium text-slate-600">
              6 Haneli Eşleme Kodu
              <input
                type="text"
                inputMode="numeric"
                maxLength={7}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                placeholder="123456"
                required
                className="tabular-nums mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-base font-bold tracking-[0.18em] outline-none focus:border-blue-500"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Ekran Adı
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn: Giriş Holü Ekranı"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Konum (Opsiyonel)
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Örn: Zemin Kat"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={pairingBusy || code.length !== 6}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Link2 className="h-3.5 w-3.5" />
            {pairingBusy ? 'Eşleniyor…' : 'Cihazı Eşle'}
          </button>
        </form>

        {/* Ağda Bekleyen Kodlar */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h3 className="mb-3 text-sm font-semibold text-slate-900">
            Ağda Bekleyen Ekranlar ({pendingPairings.length})
          </h3>
          {pendingPairings.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
              Şu anda eşleme kodu gösteren yeni ekran algılanmadı.
            </div>
          ) : (
            <ul className="space-y-2">
              {pendingPairings.map((p) => (
                <li
                  key={p.code}
                  className="flex items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2"
                >
                  <div>
                    <div className="tabular-nums text-sm font-bold tracking-widest text-slate-900">
                      {p.code.slice(0, 3)} {p.code.slice(3, 6)}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {p.ip || 'LAN'} · {p.resolution || '—'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCode(p.code)}
                    className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-600"
                  >
                    Kodu Seç
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Eşlenmiş Cihaz Listesi */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900">Eşlenmiş Akıllı Tahtalar</h3>
          <span className="text-xs text-slate-500">{devices.length} cihaz</span>
        </div>

        {devices.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Henüz eşlenmiş akıllı tahta bulunmuyor.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {devices.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                      d.online ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'
                    }`}
                  >
                    <Monitor className="h-5 w-5" />
                  </div>

                  {editingId === d.id ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="rounded border border-slate-300 px-2 py-1 text-sm"
                      />
                      <input
                        type="text"
                        value={editLocation}
                        onChange={(e) => setEditLocation(e.target.value)}
                        placeholder="Konum"
                        className="rounded border border-slate-300 px-2 py-1 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveRename(d.id)}
                        className="rounded bg-emerald-600 p-1.5 text-white"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded bg-slate-200 p-1.5 text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-semibold text-slate-900">{d.name}</span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            d.online
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {d.online ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                          {d.online ? 'Çevrimiçi' : 'Çevrimdışı'}
                        </span>
                      </div>
                      <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500">
                        {d.location && <span>{d.location}</span>}
                        <span>Çözünürlük: {d.resolution || '—'}</span>
                        <span>IP: {d.ip || '—'}</span>
                        <span>Sürüm: v{d.currentVersion ?? '?'}</span>
                        <span>
                          Son bağlantı:{' '}
                          {new Date(d.lastSeenAt).toLocaleString('tr-TR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(d.id);
                      setEditName(d.name);
                      setEditLocation(d.location || '');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Adlandır
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCommand(d, 'identify')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Crosshair className="h-3.5 w-3.5" /> Tanımla
                  </button>
                  <button
                    type="button"
                    onClick={() => setToastTarget(d)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Send className="h-3.5 w-3.5" /> Test Mesajı
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCommand(d, 'reload')}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Yenile
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCommand(d, 'unpair')}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Kaldır
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Test Mesajı Gönder Modalı */}
      {toastTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleSendToast}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                Test Mesajı Gönder · {toastTarget.name}
              </h3>
              <button type="button" onClick={() => setToastTarget(null)} className="text-slate-400 hover:text-slate-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="block text-xs font-medium text-slate-600">
              Başlık
              <input
                type="text"
                value={toastTitle}
                onChange={(e) => setToastTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Mesaj İçeriği
              <textarea
                rows={3}
                required
                value={toastMsg}
                onChange={(e) => setToastMsg(e.target.value)}
                placeholder="Örn: Bağlantı testi başarılı."
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setToastTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Gönder
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
