import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  createDefaultSnapshot,
  resolveVisualEffects,
  type BoardSnapshot,
  type PendingPairing,
  type ToastCommandPayload,
} from '@silvia/shared';
import {
  clearStoredAuth,
  getCachedSnapshot,
  getDefaultServerUrl,
  getStoredAuth,
  saveCachedSnapshot,
  saveStoredAuth,
  setServerUrl as persistServerUrl,
} from './lib/storage';
import {activeSpecialDay,hasWidgetContent} from '@silvia/shared';
import {SpecialDayScreen} from './components/SpecialDayScreen';
import { resolveAppearanceStyle } from './lib/themeVars';
import { warmSnapshotMedia } from './lib/mediaCache';
import { SplashScreen } from './components/SplashScreen';
import { PairingScreen } from './components/PairingScreen';
import { HeaderBar } from './components/HeaderBar';
import { FooterTicker } from './components/FooterTicker';
import { WidgetCard } from './components/WidgetCard';
import { WifiOff, Settings, X, Unlink, Search, Power } from 'lucide-react';

export default function App() {
  const [serverUrl, setServerUrlState] = useState<string>(() => getDefaultServerUrl());
  const [snapshot, setSnapshot] = useState<BoardSnapshot>(
    () => getCachedSnapshot() ?? createDefaultSnapshot()
  );
  const [splashDone, setSplashDone] = useState(false);
  const [connected, setConnected] = useState(false);
  const [pairedName, setPairedName] = useState<string | null>(() => getStoredAuth()?.deviceName ?? null);
  const [isPaired, setIsPaired] = useState<boolean>(() => Boolean(getStoredAuth()));
  const [demoMode, setDemoMode] = useState(false);
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [toast, setToast] = useState<ToastCommandPayload | null>(null);
  const [identifying, setIdentifying] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [draftUrl, setDraftUrl] = useState(serverUrl);
  const [cursorHidden, setCursorHidden] = useState(false);
  const [autoStart, setAutoStart] = useState(false);
  const [autoStartBusy,setAutoStartBusy]=useState(false);
  const [autoStartError,setAutoStartError]=useState('');
  const [searchingServer, setSearchingServer] = useState(false);
  const [lastDiscoveryStatus, setLastDiscoveryStatus] = useState<string>('');
  const cornerClicksRef = useRef<{ count: number; lastTs: number }>({ count: 0, lastTs: 0 });

  useEffect(() => {
    const warmActiveMedia = () => {
      if (navigator.onLine) void warmSnapshotMedia(snapshot, serverUrl);
    };
    warmActiveMedia();
    window.addEventListener('online', warmActiveMedia);
    return () => window.removeEventListener('online', warmActiveMedia);
  }, [snapshot, serverUrl]);

  const socketRef = useRef<Socket | null>(null);
  const snapshotVersionRef = useRef<number>(snapshot.version);
  snapshotVersionRef.current = snapshot.version;

  // Canlı saat (saniyede bir güncelleme)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Kiosk yardımcı kısayolu: F2 veya Ctrl+Shift+A ile bakım/sunucu menüsü
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F2' || ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a')) {
        e.preventDefault();
        setDraftUrl(serverUrl);
        setMenuOpen((v) => !v);
      }
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [serverUrl]);

  // Fare imleci 3 saniye hareketsiz kalınca otomatik gizle
  useEffect(() => {
    if (menuOpen) {
      setCursorHidden(false);
      return;
    }
    let timer = window.setTimeout(() => setCursorHidden(true), 3000);
    const onActivity = () => {
      setCursorHidden(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setCursorHidden(true), 3000);
    };
    window.addEventListener('mousemove', onActivity, { passive: true });
    window.addEventListener('mousedown', onActivity, { passive: true });
    window.addEventListener('touchstart', onActivity, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('mousemove', onActivity);
      window.removeEventListener('mousedown', onActivity);
      window.removeEventListener('touchstart', onActivity);
    };
  }, [menuOpen]);

  // Electron masaüstü köprüsü: UDP otomatik sunucu keşfi, ayar kısayolu, Windows açılışında başlat
  useEffect(() => {
    const desktop = window.silviaDesktop;
    if (!desktop) return;
    const offSettings = desktop.onOpenSettings(() => {
      setDraftUrl(serverUrl);
      setMenuOpen(true);
    });
    const offDiscovered = desktop.onDiscoveredServer((discoveredUrl) => {
      if (discoveredUrl && discoveredUrl !== serverUrl) {
        persistServerUrl(discoveredUrl);
        setServerUrlState(discoveredUrl);
      }
    });
    return () => {
      offSettings();
      offDiscovered();
    };
  }, [serverUrl]);

  useEffect(()=>{
    const desktop=window.silviaDesktop;if(!menuOpen||!desktop)return;
    let active=true;setAutoStartBusy(true);setAutoStartError('');
    desktop.getAutoStart().then(v=>{if(active)setAutoStart(Boolean(v))})
      .catch(()=>{if(active)setAutoStartError('Başlangıç ayarı okunamadı.')})
      .finally(()=>{if(active)setAutoStartBusy(false)});
    return()=>{active=false};
  },[menuOpen]);

  const handleCornerTap = () => {
    const nowTs = Date.now();
    const prev = cornerClicksRef.current;
    const count = nowTs - prev.lastTs < 1200 ? prev.count + 1 : 1;
    cornerClicksRef.current = { count, lastTs: nowTs };
    if (count >= 3) {
      cornerClicksRef.current = { count: 0, lastTs: 0 };
      setDraftUrl(serverUrl);
      setMenuOpen(true);
    }
  };

  // Kademeli otomatik UDP sunucu keşfi (2s → 4s → 8s → 15s) bağlantı kopukken
  useEffect(() => {
    const desktop = window.silviaDesktop;
    if (!desktop || connected) return;
    const delays = [2000, 4000, 8000, 15000];
    let step = 0;
    let timer: number | undefined;
    let cancelled = false;
    const attempt = async () => {
      if (cancelled || connected) return;
      const found = await desktop.discoverServer();
      const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      if (found) {
        setLastDiscoveryStatus(`${timeStr} · Bulundu: ${found}`);
        if (found !== serverUrl) {
          persistServerUrl(found);
          setServerUrlState(found);
        }
        return;
      }
      setLastDiscoveryStatus(`${timeStr} · Yanıt yok (${delays[Math.min(step, delays.length - 1)] / 1000}s sonra tekrar)`);
      const nextDelay = delays[Math.min(step, delays.length - 1)];
      step++;
      if (!cancelled) timer = window.setTimeout(() => void attempt(), nextDelay);
    };
    timer = window.setTimeout(() => void attempt(), delays[0]);
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [connected, serverUrl]);

  const handleAutoDiscover = async () => {
    if (!window.silviaDesktop) {
      showToast({
        title: 'Otomatik Bulma',
        message: 'UDP sunucu arama masaüstü (.exe) uygulamasında aktiftir.',
        durationSeconds: 4,
      });
      return;
    }
    setSearchingServer(true);
    try {
      const found = await window.silviaDesktop.discoverServer();
      const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      if (found) {
        setLastDiscoveryStatus(`${timeStr} · Bulundu: ${found}`);
        setDraftUrl(found);
        handleUpdateServerUrl(found);
        showToast({
          title: 'Sunucu Bulundu',
          message: `Otomatik bağlantı kuruldu: ${found}`,
          durationSeconds: 5,
        });
      } else {
        setLastDiscoveryStatus(`${timeStr} · Ağda sunucu bulunamadı`);
        showToast({
          title: 'Sunucu Bulunamadı',
          message: 'Ağda yanıt veren sunucu algılanamadı. Manuel IP girebilirsiniz.',
          durationSeconds: 5,
        });
      }
    } finally {
      setSearchingServer(false);
    }
  };

  const showToast = useCallback((payload: ToastCommandPayload) => {
    setToast(payload);
    const ms = Math.max(3, payload.durationSeconds ?? 8) * 1000;
    window.setTimeout(() => {
      setToast((prev) => (prev === payload ? null : prev));
    }, ms);
  }, []);

  // Socket.IO bağlantısı, eşleme ve otomatik yeniden bağlanma
  useEffect(() => {
    const socket = io(serverUrl, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 8000,
      timeout: 8000,
    });
    socketRef.current = socket;

    const getMeta = () => ({
      resolution: `${window.innerWidth}x${window.innerHeight}`,
      userAgent: navigator.userAgent.slice(0, 120),
      currentVersion: snapshotVersionRef.current,
    });

    socket.on('connect', () => {
      setConnected(true);
      const auth = getStoredAuth();
      if (auth) {
        socket.emit('display:auth', { token: auth.token, ...getMeta() });
      } else {
        socket.emit('display:request-pairing', getMeta());
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('display:pairing-code', (pending: PendingPairing) => {
      setPairingCode(pending.code);
    });

    socket.on(
      'display:paired',
      (data: { deviceId: string; deviceName: string; token: string; snapshot: BoardSnapshot }) => {
        saveStoredAuth({
          token: data.token,
          deviceId: data.deviceId,
          deviceName: data.deviceName,
        });
        setPairedName(data.deviceName);
        setIsPaired(true);
        setDemoMode(false);
        setPairingCode(null);
        setSnapshot(data.snapshot);
        saveCachedSnapshot(data.snapshot);
        showToast({
          title: 'Eşleme Tamamlandı',
          message: `Bu ekran "${data.deviceName}" adıyla Yönetim Paneli'ne bağlandı.`,
          durationSeconds: 6,
        });
      }
    );

    socket.on(
      'display:auth-ok',
      (data: { deviceId: string; deviceName: string; snapshot: BoardSnapshot }) => {
        setPairedName(data.deviceName);
        setIsPaired(true);
        setSnapshot(data.snapshot);
        saveCachedSnapshot(data.snapshot);
      }
    );

    socket.on('display:auth-failed', () => {
      clearStoredAuth();
      setIsPaired(false);
      setPairedName(null);
      socket.emit('display:request-pairing', getMeta());
    });

    socket.on('display:unpaired', () => {
      clearStoredAuth();
      setIsPaired(false);
      setPairedName(null);
      setDemoMode(false);
      socket.emit('display:request-pairing', getMeta());
    });

    socket.on('display:snapshot', (nextSnapshot: BoardSnapshot) => {
      setSnapshot(nextSnapshot);
      saveCachedSnapshot(nextSnapshot);
    });

    socket.on(
      'display:command',
      (msg: { command: string; payload?: ToastCommandPayload }) => {
        if (msg.command === 'reload') {
          window.location.reload();
        } else if (msg.command === 'toast' && msg.payload) {
          showToast(msg.payload);
        } else if (msg.command === 'identify') {
          setIdentifying(true);
          window.setTimeout(() => setIdentifying(false), 5000);
        }
      }
    );

    // Periyodik heartbeat (çözünürlük ve çevrimiçi takibi)
    const heartbeatTimer = window.setInterval(() => {
      if (socket.connected && getStoredAuth()) {
        socket.emit('display:heartbeat', {
          resolution: `${window.innerWidth}x${window.innerHeight}`,
          currentVersion: snapshotVersionRef.current,
          appState: 'active',
        });
      }
    }, 15_000);

    return () => {
      window.clearInterval(heartbeatTimer);
      socket.removeAllListeners();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [serverUrl, showToast]);

  const handleUpdateServerUrl = (nextUrl: string) => {
    const cleaned = nextUrl.trim().replace(/\/+$/, '');
    persistServerUrl(cleaned);
    setServerUrlState(cleaned || window.location.origin);
  };

  const handleRequestNewCode = () => {
    socketRef.current?.emit('display:request-pairing', {
      resolution: `${window.innerWidth}x${window.innerHeight}`,
      userAgent: navigator.userAgent.slice(0, 120),
    });
  };

  const handleUnpairLocal = () => {
    clearStoredAuth();
    setIsPaired(false);
    setPairedName(null);
    setDemoMode(false);
    setMenuOpen(false);
    socketRef.current?.emit('display:request-pairing', {
      resolution: `${window.innerWidth}x${window.innerHeight}`,
    });
  };

  const specialDay = activeSpecialDay(snapshot.appearance.specialDay, now);
  const resolved = useMemo(
    () => resolveAppearanceStyle(snapshot.appearance, serverUrl),
    [snapshot.appearance, serverUrl]
  );

  const visualEffects = resolveVisualEffects(snapshot.appearance);

  const visibleWidgets = useMemo(
    () =>
      snapshot.layout.widgets
        .filter((w) => w.visible && (!snapshot.appearance.hideEmptyWidgets || hasWidgetContent(w.type,snapshot.content)))
        .sort((a, b) => a.zIndex - b.zIndex),
    [snapshot.layout.widgets,snapshot.appearance.hideEmptyWidgets,snapshot.content]
  );

  const showBoard = isPaired || demoMode;

  return (
    <div className={`relative h-screen w-screen overflow-hidden ${cursorHidden ? 'cursor-none' : ''}`}>
      {/* Gizli köşe tıklama alanı (3 hızlı dokunuş/tık ayarları açar) */}
      <button
        type="button"
        onClick={handleCornerTap}
        aria-label="Ayarlar köşesi"
        className="fixed right-0 top-0 z-30 h-14 w-14 opacity-0"
      />
      {/* Açılış sahnesi (Sılvıa Studıo) */}
      {!splashDone && (
        <SplashScreen
          branding={snapshot.branding}
          serverUrl={serverUrl}
          durationMs={snapshot.appearance.splashDurationMs}
          onComplete={() => setSplashDone(true)}
        />
      )}

      {/* Eşleme veya Ana Bilgi Ekranı */}
      {!showBoard ? (
        <PairingScreen
          branding={snapshot.branding}
          serverUrl={serverUrl}
          connected={connected}
          pairingCode={pairingCode}
          onUpdateServerUrl={handleUpdateServerUrl}
          onRequestNewCode={handleRequestNewCode}
          onEnterDemoMode={() => setDemoMode(true)}
        />
      ) : (
        <div
          className={`silvia-board-root relative flex h-full w-full flex-col overflow-hidden ${resolved.patternClass}`}
          style={resolved.style}
          data-visual-quality={visualEffects.quality}
          data-grain={visualEffects.grain ? 'on' : 'off'}
          data-ambient-glow={visualEffects.ambientGlow ? 'on' : 'off'}
          data-volumetric-light={visualEffects.volumetricLight ? 'on' : 'off'}
          data-reflections={visualEffects.reflections ? 'on' : 'off'}
          data-color-grading={visualEffects.colorGrading ? 'on' : 'off'}
          data-glass={visualEffects.quality !== 'clean' && (snapshot.appearance.material ?? (snapshot.appearance.themeId.startsWith('liquid-') ? 'glass' : 'outlined')) === 'glass' && !snapshot.appearance.reducedTransparency ? 'on' : 'off'}
          data-floating={snapshot.appearance.floatingBars ? 'on' : 'off'}
          data-blur={visualEffects.quality !== 'clean' && !snapshot.appearance.reducedTransparency && (snapshot.appearance.blurPx ?? 0) > 0 ? 'on' : 'off'}
          data-reduced-motion={snapshot.appearance.reducedMotion ? 'on' : 'off'}
          data-material={snapshot.appearance.material ?? (snapshot.appearance.themeId.startsWith('liquid-') ? 'glass' : 'outlined')}
        >
          <div className="silvia-surface-layer" aria-hidden="true">
            <span className="silvia-surface-layer__grain" />
            <span className="silvia-surface-layer__glow" />
            <span className="silvia-surface-layer__beam silvia-surface-layer__beam--one" />
            <span className="silvia-surface-layer__beam silvia-surface-layer__beam--two" />
            <span className="silvia-surface-layer__vignette" />
          </div>
          <HeaderBar
            branding={snapshot.branding}
            header={snapshot.layout.header}
            bellSchedule={snapshot.content.bellSchedule}
            now={now}
            serverUrl={serverUrl}
            palette={resolved.theme.palette}
            accent={resolved.accent}
            heightOverridePx={snapshot.appearance.headerSize === 'compact' ? 58 : snapshot.appearance.headerSize === 'large' ? 96 : undefined}
          />

            {specialDay && snapshot.appearance.specialDay?.presentation === 'banner' &&
              <SpecialDayScreen day={specialDay} full={false} now={now} serverUrl={serverUrl}/>}
          {/* 12x8 Esnek Izgara */}
          <main
            className="grid min-h-0 flex-1 overflow-hidden"
            style={{
              gridTemplateColumns: `repeat(${snapshot.layout.cols || 12}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${snapshot.layout.rows || 8}, minmax(0, 1fr))`,
              gap: 0,
              padding: `${snapshot.appearance.gapPx / 2}px`,
            }}
          >
            {visibleWidgets.length === 0 ? (
              <div
                className="col-span-full row-span-full flex items-center justify-center rounded-xl border border-dashed text-center"
                style={{
                  borderColor: resolved.theme.palette.borderStrong,
                  color: resolved.theme.palette.textMuted,
                }}
              >
                <div>
                  <p className="font-heading text-lg font-semibold">Ekranda aktif modül bulunmuyor</p>
                  <p className="mt-1 text-sm">
                    Yönetim Paneli → Düzenleyici üzerinden modül ekleyip yayınlayabilirsiniz.
                  </p>
                </div>
              </div>
            ) : (
              visibleWidgets.map((widget) => (
                <WidgetCard
                  key={widget.id}
                  widget={widget}
                  content={snapshot.content}
                  now={now}
                  serverUrl={serverUrl}
                  palette={resolved.theme.palette}
                  accent={resolved.accent}
                  radiusPx={snapshot.appearance.borderRadiusPx}
                  paddingPx={snapshot.appearance.cardPaddingPx}
                  scale={(snapshot.appearance.contentScale ?? 1) * (snapshot.appearance.fontScale || 1)}
                  gapPx={snapshot.appearance.gapPx}
                  specialDayConfig={snapshot.appearance.specialDay}
                  kenBurns={snapshot.appearance.photoKenBurns}
                />
              ))
            )}
          </main>

            {specialDay && snapshot.appearance.specialDay?.presentation === 'full' &&
              <SpecialDayScreen day={specialDay} full now={now} serverUrl={serverUrl}/>}
          <FooterTicker
            footer={snapshot.layout.footer}
            branding={snapshot.branding}
            palette={resolved.theme.palette}
            accent={resolved.accent}
            connected={connected}
            demoMode={demoMode}
            heightOverridePx={snapshot.appearance.footerSize === 'compact' ? 34 : snapshot.appearance.footerSize === 'large' ? 58 : undefined}
          />

          {/* Bağlantı kopma uyarısı (önbellekten göstermeye devam eder) */}
          {!connected && !demoMode && snapshot.appearance.showOfflineIndicator !== false && (
            <div
              className="fixed right-4 top-20 z-30 flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium"
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.9)',
                borderColor: 'rgba(248, 113, 113, 0.5)',
                color: '#FECACA',
              }}
            >
              <WifiOff className="h-3.5 w-3.5" />
              <span>Çevrimdışı Mod · Önbellekten gösteriliyor</span>
            </div>
          )}

          {/* Ekranı Tanımla vurgusu */}
          {identifying && (
            <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center border-8 border-amber-400 bg-slate-950/60">
              <div className="rounded-2xl bg-slate-900 px-10 py-6 text-center text-white border border-amber-400/50">
                <p className="text-xs uppercase tracking-[0.26em] text-amber-400">Cihaz Tanımlama</p>
                <p className="font-heading mt-2 text-4xl font-bold">{pairedName || 'Akıllı Tahta'}</p>
                <p className="mt-1 text-sm text-slate-300">
                  {window.innerWidth} × {window.innerHeight} · v{snapshot.version}
                </p>
              </div>
            </div>
          )}

          {/* Yönetim Panelinden gelen anlık test/acil bildirim */}
          {toast && (
            <div className="silvia-fade-in fixed left-1/2 top-24 z-40 w-full max-w-xl -translate-x-1/2 px-4">
              <div
                className="rounded-xl border px-6 py-4 text-center"
                style={{
                  backgroundColor: '#0F172A',
                  borderColor: resolved.accent,
                  color: '#FFFFFF',
                  boxShadow: '0 18px 40px rgba(0,0,0,0.35)',
                }}
              >
                {toast.title && (
                  <div className="text-xs font-bold uppercase tracking-widest text-amber-400">
                    {toast.title}
                  </div>
                )}
                <div className="mt-1 text-lg font-semibold leading-snug">{toast.message}</div>
              </div>
            </div>
          )}

          {/* Sağ alt gizli bakım butonu (fareyle üzerine gelince hafif görünür) */}
          <button
            type="button"
            onClick={() => {
              setDraftUrl(serverUrl);
              setMenuOpen(true);
            }}
            title="Bağlantı ayarları (F2)"
            className="fixed bottom-12 right-3 z-20 rounded-full border border-white/20 bg-slate-900/70 p-2 text-white opacity-0 transition hover:opacity-100 focus:opacity-100"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* F2 Bakım / Sunucu Ayar Penceresi */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold">Ekran Bağlantı Ayarları</h3>
              <button type="button" onClick={() => setMenuOpen(false)} className="text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 text-sm">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Yerel Sunucu Adresi</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={draftUrl}
                    onChange={(e) => setDraftUrl(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      handleUpdateServerUrl(draftUrl);
                      setMenuOpen(false);
                    }}
                    className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950"
                  >
                    Bağlan
                  </button>
                </div>
                {window.silviaDesktop && (
                  <>
                    <button
                      type="button"
                      disabled={searchingServer}
                      onClick={() => void handleAutoDiscover()}
                      className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-60"
                    >
                      <Search className="h-3.5 w-3.5" />
                      {searchingServer ? 'Yerel ağ taranıyor…' : 'Ağda Sunucuyu Yeniden Ara'}
                    </button>
                    {lastDiscoveryStatus && (
                      <div className="mt-1.5 text-[11px] text-slate-400">{lastDiscoveryStatus}</div>
                    )}
                  </>
                )}
              </div>

              {window.silviaDesktop && (
                <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5 text-xs">
                  <span className="text-slate-200">Windows açılışında başlat</span>
                  <input
                    type="checkbox"
                    checked={autoStart}
                    disabled={autoStartBusy}
                    onChange={async (e) => {
                      const requested=e.target.checked;
                      setAutoStartBusy(true);setAutoStartError('');
                      try {
                        await window.silviaDesktop!.setAutoStart(requested);
                        const actual=await window.silviaDesktop!.getAutoStart();
                        setAutoStart(Boolean(actual));
                        if(Boolean(actual)!==requested)throw new Error('Windows ayarı doğrulanamadı.');
                      } catch {
                        setAutoStartError('Windows başlangıç ayarı değiştirilemedi. Uygulamayı kurulu EXE üzerinden açıp yeniden deneyin.');
                      } finally {setAutoStartBusy(false)}
                    }}
                    className="h-4 w-4 accent-amber-500"
                  />
                </label>
              )}
              {window.silviaDesktop&&autoStartError&&<p role="alert" className="text-xs text-amber-300">{autoStartError}</p>}
              <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400 space-y-1">
                <div>Durum: <strong className="text-slate-200">{connected ? 'Bağlı' : 'Çevrimdışı'}</strong></div>
                <div>Cihaz: <strong className="text-slate-200">{pairedName || (demoMode ? 'Örnek Mod' : 'Eşlenmemiş')}</strong></div>
                <div>Yayın Sürümü: <strong className="text-slate-200">v{snapshot.version}</strong></div>
                <div>Çözünürlük: <strong className="text-slate-200">{window.innerWidth} × {window.innerHeight}</strong></div>
              </div>
              <div className="flex items-center justify-between pt-2">
                {demoMode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDemoMode(false);
                      setMenuOpen(false);
                    }}
                    className="rounded-lg border border-slate-600 px-3 py-2 text-xs font-semibold hover:bg-slate-800"
                  >
                    Eşleme Ekranına Dön
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleUnpairLocal}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/20"
                  >
                    <Unlink className="h-3.5 w-3.5" />
                    Eşlemeyi Kaldır
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSplashDone(false)}
                  className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Açılış Sahnesini Oynat
                </button>
              </div>
              {window.silviaDesktop && (
                <button
                  type="button"
                  onClick={() => void window.silviaDesktop!.quitApp()}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-500/40 bg-red-600/20 px-3 py-2 text-xs font-semibold text-red-200 hover:bg-red-600/30"
                >
                  <Power className="h-3.5 w-3.5" />
                  Uygulamadan Çık
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
