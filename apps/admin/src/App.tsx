import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import adminPackage from '../package.json';
import { DEVELOPER_BRAND_NAME } from '@silvia/shared';
import {
  LayoutDashboard,
  LayoutGrid,
  Palette,
  Monitor,
  History,
  Info,
  Bell,
  Image as ImageIcon,
  Film,
  Newspaper,
  BookOpen,
  ShieldCheck,
  Users,
  CalendarDays,
  Utensils,
  Home,
  Send,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type {
  AppearanceConfig,
  BoardSnapshot,
  BrandingConfig,
  ContentData,
  LayoutConfig,
  PairedDevice,
  PendingPairing,
  ServerInfo,
} from '@silvia/shared';
import {inspectLayout} from '@silvia/shared';
import {WelcomeGuide} from './components/WelcomeGuide';

import {HelpTip} from './components/HelpTip';
import { api, resolveAdminMediaUrl, type PublishHistorySummary } from './lib/api';
import type {ContentTabKey} from './pages/ContentPage';
const HowToUsePage=lazy(()=>import('./pages/HowToUsePage').then(m=>({default:m.HowToUsePage})));
const OverviewPage=lazy(()=>import('./pages/OverviewPage').then(m=>({default:m.OverviewPage})));
const LayoutBuilderPage=lazy(()=>import('./pages/LayoutBuilderPage').then(m=>({default:m.LayoutBuilderPage})));
const SpecialDaysPage=lazy(()=>import('./pages/SpecialDaysPage').then(m=>({default:m.SpecialDaysPage})));
const AppearancePage=lazy(()=>import('./pages/AppearancePage').then(m=>({default:m.AppearancePage})));
const DevicesPage=lazy(()=>import('./pages/DevicesPage').then(m=>({default:m.DevicesPage})));
const ContentPage=lazy(()=>import('./pages/ContentPage').then(m=>({default:m.ContentPage})));
const aboutModule=()=>import('./pages/HistoryAndAboutPage');
const AboutPage=lazy(()=>aboutModule().then(m=>({default:m.AboutPage})));
const HistoryPage=lazy(()=>aboutModule().then(m=>({default:m.HistoryPage})));



import {PresetManager} from './components/PresetManager';





type MainTab =
  | 'overview'
  | 'layout'
  | 'appearance'
  | 'special-days'
  | 'devices'
  | 'history'
  | 'about'
  | 'how-to'
  | `content:${ContentTabKey}`;

const NAV_MAIN: { id: MainTab; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Genel Bakış', icon: LayoutDashboard },
  { id: 'layout', label: 'Düzenleyici (Tuval)', icon: LayoutGrid },
  { id: 'appearance', label: 'Tema ve Görünüm', icon: Palette },
  { id: 'special-days', label: 'Milli Bayramlar & Özel Günler', icon: CalendarDays },
  { id: 'devices', label: 'Cihazlar & Eşleme', icon: Monitor },
  { id: 'history', label: 'Yayın Geçmişi', icon: History },
  { id: 'how-to', label: 'Nasıl Kullanılır?', icon: Info },
];

const NAV_CONTENT: { id: ContentTabKey; label: string; icon: typeof Bell }[] = [
  { id: 'announcements', label: 'Duyurular', icon: Bell },
  { id: 'photos', label: 'Resimler', icon: ImageIcon },
  { id: 'videos', label: 'Videolar', icon: Film },
  { id: 'news', label: 'Okul Haberleri', icon: Newspaper },
  { id: 'schedule', label: 'Ders Programı', icon: BookOpen },
  { id: 'duty', label: 'Nöbetçi Öğretmen', icon: ShieldCheck },
  { id: 'staff', label: 'Öğretmen Kadrosu', icon: Users },
  { id: 'calendar', label: 'Akademik Takvim', icon: CalendarDays },
  { id: 'dorm-menu', label: 'Pansiyon Yemek', icon: Utensils },
  { id: 'dorm-duty', label: 'Pansiyon Nöbet', icon: Home },
];

export default function App() {
  const [tab, setTab] = useState<MainTab>('overview');
  const [snapshot, setSnapshot] = useState<BoardSnapshot | null>(null);
  const [serverInfo, setServerInfo] = useState<ServerInfo | null>(null);
  const [devices, setDevices] = useState<PairedDevice[]>([]);
  const [pendingPairings, setPendingPairings] = useState<PendingPairing[]>([]);
  const [history, setHistory] = useState<PublishHistorySummary[]>([]);
  const [hasUnpublished, setHasUnpublished] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showWelcome,setShowWelcome]=useState(()=>localStorage.getItem('silvia-welcome-dismissed')!=='yes');
  useEffect(()=>{const open=()=>setShowWelcome(true);window.addEventListener('silvia:open-guide',open);return()=>window.removeEventListener('silvia:open-guide',open)},[]);
  const [notice, setNotice] = useState<{ msg: string; isError?: boolean } | null>(null);

  const notify = useCallback((msg: string, isError = false) => {
    setNotice({ msg, isError });
    window.setTimeout(() => {
      setNotice((prev) => (prev?.msg === msg ? null : prev));
    }, 3500);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [info, draftRes, devRes, hist] = await Promise.all([
        api.getServerInfo(),
        api.getDraft(),
        api.getDevices(),
        api.getPublishHistory(),
      ]);
      setServerInfo(info);
      setSnapshot(draftRes.snapshot);
      setHasUnpublished(draftRes.hasUnpublishedChanges);
      setDevices(devRes.devices);
      setPendingPairings(devRes.pending);
      setHistory(hist);
      setLoadError(null);
    } catch (err) {
      setLoadError((err as Error).message || 'Sunucuya bağlanılamadı.');
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Gerçek zamanlı yönetim kanalı
  useEffect(() => {
    const socket = io(window.location.origin, {
      transports: ['websocket', 'polling'],
      reconnection: true,
    });
    socket.on('connect', () => {
      socket.emit('admin:join');
    });
    socket.on('admin:devices', (list: PairedDevice[]) => setDevices(list));
    socket.on('admin:pending-pairings', (list: PendingPairing[]) => setPendingPairings(list));
    socket.on('admin:draft-status', (st: { hasUnpublishedChanges: boolean; publishedVersion: number }) => {
      setHasUnpublished(st.hasUnpublishedChanges);
      setServerInfo((prev) => (prev ? { ...prev, publishedVersion: st.publishedVersion } : prev));
    });
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, []);

  const handlePublish = async () => {
    if(snapshot) {
      const issues=inspectLayout(snapshot.layout);
      if((issues.overlapping.length||issues.outside.length) &&
        !window.confirm('Düzen çakışması veya taşma var. Yine de yayınlansın mı? Önce düzenleyicide otomatik düzeltebilirsiniz.')) return;
    }
    setPublishing(true);
    try {
      if (localStorage.getItem('silvia.admin.offlineDraft')) {
        await api.importBackup(snapshot!);
        localStorage.removeItem('silvia.admin.offlineDraft');
      }
      const res = await api.publish('Yönetim panelinden yayınlandı');
      setSnapshot(res.published);
      setHasUnpublished(false);
      const [info, hist] = await Promise.all([api.getServerInfo(), api.getPublishHistory()]);
      setServerInfo(info);
      setHistory(hist);
      notify(`Sürüm v${res.published.version} tüm bağlı akıllı tahtalara yayınlandı.`);
    } catch (err) {
      if (snapshot) {
        try { localStorage.setItem('silvia.admin.offlineDraft', JSON.stringify(snapshot)); } catch {}
      }
      notify(`Bağlantı sorunu — taslak yerelde korundu. (${(err as Error).message})`, true);
    } finally {
      setPublishing(false);
    }
  };

  const handleSaveLayout = useCallback(async (layout: LayoutConfig) => {
    setSnapshot((prev) => {
      const next = prev ? { ...prev, layout } : prev;
      if (next) { try { localStorage.setItem('silvia.admin.offlineDraft', JSON.stringify(next)); } catch {} }
      return next;
    });
    try {
      const res = await api.updateLayout(layout);
      localStorage.removeItem('silvia.admin.offlineDraft');
      setHasUnpublished(res.hasUnpublishedChanges);
    } catch (err) {
      notify(`Taslak yerelde saklandı: ${(err as Error).message}`, true);
    }
  }, [notify]);

  const handleUpdateAppearance = async (patch: Partial<AppearanceConfig>) => {
    setSnapshot((prev) => {
      const next = prev ? { ...prev, appearance: { ...prev.appearance, ...patch } } : prev;
      if (next) { try { localStorage.setItem('silvia.admin.offlineDraft', JSON.stringify(next)); } catch {} }
      return next;
    });
    try {
      const res = await api.updateAppearance(patch);
      localStorage.removeItem('silvia.admin.offlineDraft');
      setHasUnpublished(res.hasUnpublishedChanges);
    } catch (err) {
      notify(`Taslak yerelde saklandı: ${(err as Error).message}`, true);
    }
  };

  const handleUpdateBranding = async (patch: Partial<BrandingConfig>) => {
    setSnapshot((prev) => (prev ? { ...prev, branding: { ...prev.branding, ...patch } } : prev));
    try {
      const res = await api.updateBranding(patch);
      setHasUnpublished(res.hasUnpublishedChanges);
    } catch (err) {
      notify((err as Error).message, true);
    }
  };

  const handleSaveContent = async <K extends keyof ContentData>(section: K, items: ContentData[K]) => {
    const required = snapshot?.appearance.requiredFields?.[section as keyof NonNullable<AppearanceConfig['requiredFields']>] ?? [];
    const fieldLabels: Record<string,string> = { title:'Başlık', body:'Açıklama', date:'Tarih', summary:'Özet', category:'Kategori', className:'Sınıf', subject:'Ders', teacher:'Öğretmen', area:'Kat / Bölüm', timeRange:'Saat aralığı', name:'Ad soyad', role:'Görev', branch:'Branş', photoUrl:'Fotoğraf', location:'Yer', description:'Açıklama', lunch:'Öğle menüsü', lunchCalories:'Kalori', shift:'Vardiya' };
    for (const field of required) {
      const rows = Array.isArray(items) ? items as unknown[] : [];
      const previousRows = (snapshot?.content[section] as unknown[] | undefined) ?? [];
      const previousById = new Map(previousRows.map((row) => [String((row as Record<string, unknown>).id ?? ''), JSON.stringify(row)]));
      const changedRows = rows.filter((row) => {
        const id=String((row as Record<string, unknown>).id ?? '');
        return !id || previousById.get(id) !== JSON.stringify(row);
      });
      const missing = changedRows.some((row) => {
        const value = (row as Record<string, unknown>)[field];
        if (Array.isArray(value)) return value.length === 0 || value.every((part) => !String(part ?? '').trim());
        if (typeof value === 'number') return !Number.isFinite(value);
        return value == null || String(value).trim() === '';
      });
      if (missing) { notify(`${fieldLabels[field] ?? field} alanı zorunlu. Boş kayıtları tamamlayın veya alanı isteğe bağlı yapın.`, true); return; }
    }
    setSnapshot((prev) =>
      prev ? { ...prev, content: { ...prev.content, [section]: items } } : prev
    );
    try {
      const res = await api.updateContentSection(section, items);
      setHasUnpublished(res.hasUnpublishedChanges);
    } catch (err) {
      notify((err as Error).message, true);
    }
  };

  const handleResetDefaults = async () => {
    if (!window.confirm('Taslak düzen ve içerikler varsayılan Dörtyol Fen Lisesi verilerine sıfırlansın mı?')) {
      return;
    }
    try {
      const res = await api.resetDraft();
      setSnapshot(res.snapshot);
      setHasUnpublished(res.hasUnpublishedChanges);
      notify('Taslak varsayılanlara döndürüldü.');
    } catch (err) {
      notify((err as Error).message, true);
    }
  };

  const handleRollback = async (recordId: string) => {
    try {
      const res = await api.rollback(recordId);
      setSnapshot(res.snapshot);
      setHasUnpublished(false);
      const [info, hist] = await Promise.all([api.getServerInfo(), api.getPublishHistory()]);
      setServerInfo(info);
      setHistory(hist);
      notify('Seçilen sürüme geri dönüldü ve ekranlara gönderildi.');
    } catch (err) {
      notify((err as Error).message, true);
    }
  };

  if (loadError && !snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">Yerel Sunucuya Bağlanılamadı</h1>
          <p className="mt-2 text-sm text-slate-600">{loadError}</p>
          <p className="mt-2 text-xs text-slate-400">
            Önce yerel sunucunun (<code>npm run dev:server</code>) çalıştığından emin olun.
          </p>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="mt-5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
          >
            Tekrar Dene
          </button>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Sılvıa Yönetim Paneli yükleniyor…
      </div>
    );
  }

  const onlineCount = devices.filter((d) => d.online).length;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Sol Kenar Çubuğu */}
      <aside className="silvia-admin-sidebar sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white">
        {/* Marka başlığı */}
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <img
            src={resolveAdminMediaUrl(snapshot.branding.schoolLogoUrl)}
            alt={snapshot.branding.schoolName}
            className="h-9 w-9 shrink-0 rounded-full object-cover bg-white ring-1 ring-slate-200"
          />
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-slate-900">
              {snapshot.branding.schoolName}
            </div>
            <div className="truncate text-[11px] text-slate-500">Sılvıa Yönetim Paneli</div>
          </div>
        </div>

        {/* Menü */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div className="space-y-0.5">
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Yönetim
            </div>
            {NAV_MAIN.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.id === 'devices' && pendingPairings.length > 0 && (
                    <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {pendingPairings.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="space-y-0.5">
            <div className="px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              İçerik Modülleri
            </div>
            {NAV_CONTENT.map((item) => {
              const Icon = item.icon;
              const fullId: MainTab = `content:${item.id}`;
              const active = tab === fullId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(fullId)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-blue-50 text-blue-700 font-semibold'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setTab('about')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
                tab === 'about'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Info className="h-4 w-4 shrink-0" />
              <span>Hakkında</span>
            </button>
          </div>
        </nav>

        {/* Alt bilgi - Sılvıa Studıo atfı */}
        <div className="border-t border-slate-200 px-4 py-3 flex items-center gap-2.5">
          <img
            src={resolveAdminMediaUrl(snapshot.branding.developerLogoUrl)}
            alt={DEVELOPER_BRAND_NAME}
            className="h-7 w-7 rounded object-contain bg-[#050D20] p-0.5"
          />
          <div className="min-w-0 leading-tight">
            <div className="truncate text-[11px] font-semibold text-slate-800">
              {DEVELOPER_BRAND_NAME}
            </div>
            <div className="truncate text-[10px] text-slate-400">v{adminPackage.version} · Yerel Ağ</div>
          </div>
        </div>
      </aside>

      {/* Sağ Ana İçerik */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Üst Araç Çubuğu */}
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-6 backdrop-blur">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              <span
                className={`h-2 w-2 rounded-full ${
                  onlineCount > 0 ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              {onlineCount} çevrimiçi ekran
            </span>
            {hasUnpublished ? (
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                Yayınlanmamış taslak değişikliği var <HelpTip text="Değişiklikler henüz tahtalara gitmedi. Ekranlara Yayınla düğmesi taslağı gönderir."/>
              </span>
            ) : (
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
                Yayında · v{serverInfo?.publishedVersion ?? snapshot.version}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={publishing}
            onClick={() => void handlePublish()}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-800 disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {publishing ? 'Yayınlanıyor…' : 'Ekranlara Yayınla'}
          </button>
        </header>

        {/* Sayfa Gövdesi */}
        <main className="flex-1 p-6 max-w-[1600px] w-full mx-auto">
          <Suspense fallback={<div role="status" className="rounded-xl border bg-white p-6 text-sm text-slate-600">Sayfa yükleniyor…</div>}>
            {(tab==='layout'||tab==='appearance')&&<div id="saved-presets" className="mb-5"><PresetManager snapshot={snapshot}
              onSave={presets=>void handleUpdateAppearance({presets})}
              onApply={preset=>void (async()=>{try{
                await api.updateLayout(preset.layout);
                await api.updateAppearance({...preset.appearance,presets:snapshot.appearance.presets});
                await loadAll();notify('Şablon taslağa uygulandı.');
              }catch(e){notify(String(e),true)}})()}/></div>}
          {tab === 'how-to' && <HowToUsePage go={t=>setTab(t as MainTab)}/> }
          {tab === 'overview' && (
            <OverviewPage
              snapshot={snapshot}
              serverInfo={serverInfo}
              devices={devices}
              pendingPairings={pendingPairings}
              hasUnpublished={hasUnpublished}
              onNavigate={(t) => setTab(t as MainTab)}
              onPublish={() => void handlePublish()}
            />
          )}
          {tab === 'layout' && (
            <LayoutBuilderPage
              snapshot={snapshot}
              onSaveLayout={handleSaveLayout}
              onResetDefaults={handleResetDefaults} onPublish={()=>void handlePublish()}
              onUpdateAppearance={handleUpdateAppearance}
              requiredFields={snapshot.appearance.requiredFields}
              onUpdateRequiredFields={async (value) => handleUpdateAppearance({ requiredFields: value })}
            />
          )}
          {tab === 'appearance' && (
            <AppearancePage
              onClearContent={async()=>{try{
                const r=await api.clearContent();setSnapshot(r.snapshot);setHasUnpublished(r.hasUnpublishedChanges);
                notify('Taslak içerikler temizlendi. Ekranlara yansıtmak için yayınlayın.');
              }catch(e){notify(String(e),true)}}}
              snapshot={snapshot}
              onUpdateAppearance={handleUpdateAppearance}
              onUpdateBranding={handleUpdateBranding}
              onNotify={notify}
            />
          )}
          {tab === 'special-days' && <SpecialDaysPage config={snapshot.appearance.specialDay}
              onNotify={notify}
              onSave={c => handleUpdateAppearance({specialDay:c})}
              onPublish={async c => {
                try { await api.updateAppearance({specialDay:c}); await handlePublish(); }
                catch (e) { notify(String(e),true); }
              }}/>}
          {tab === 'devices' && (
            <DevicesPage
              devices={devices}
              pendingPairings={pendingPairings}
              onRefresh={() => void loadAll()}
              onNotify={notify}
            />
          )}
          {tab === 'history' && (
            <HistoryPage
              history={history}
              currentVersion={serverInfo?.publishedVersion ?? snapshot.version}
              onRollback={handleRollback}
              onNotify={notify}
              onBackupRestored={() => void loadAll()}
            />
          )}
          {tab === 'about' && <AboutPage branding={snapshot.branding} info={serverInfo} version={adminPackage.version} deviceCount={devices.filter(d=>d.online).length} />}
          {tab.startsWith('content:') && (
            <ContentPage
              activeTab={tab.replace('content:', '') as ContentTabKey}
              content={snapshot.content}
              layout={snapshot.layout}
              onSaveContent={handleSaveContent}
              onSaveSection={handleSaveContent}
              onSaveLayout={handleSaveLayout}
              onNotify={notify}
              requiredFields={snapshot.appearance.requiredFields}
              onUpdateRequiredFields={async (value) => handleUpdateAppearance({ requiredFields: value })}
            />
          )}
          </Suspense>
        </main>
      </div>

      {/* Bildirim Toast */}
      {showWelcome&&<WelcomeGuide onClose={()=>setShowWelcome(false)}/> }
      {notice && (
        <div className="fixed bottom-5 right-5 z-50">
          <div
            className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg ${
              notice.isError
                ? 'border-red-200 bg-red-50 text-red-800'
                : 'border-emerald-200 bg-white text-slate-900'
            }`}
          >
            {notice.isError ? (
              <AlertCircle className="h-4 w-4 text-red-600" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            )}
            <span>{notice.msg}</span>
          </div>
        </div>
      )}
    </div>
  );
}
