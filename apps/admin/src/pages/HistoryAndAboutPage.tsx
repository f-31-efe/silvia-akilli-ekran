import {useEffect,useState} from 'react';
import {HelpTip} from '../components/HelpTip';
import {LEGAL_DOCUMENTS} from '@silvia/shared';
import { History, RotateCcw, Download, Upload } from 'lucide-react';
import { DEVELOPER_BRAND_NAME, getThemeDefinition, type BoardSnapshot, type BrandingConfig } from '@silvia/shared';
import { api, resolveAdminMediaUrl, type PublishHistorySummary } from '../lib/api';

interface HistoryProps {
  history: PublishHistorySummary[];
  currentVersion: number;
  onRollback: (recordId: string) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
  onBackupRestored: () => void;
}

export function HistoryPage({
  history,
  currentVersion,
  onRollback,
  onNotify,
  onBackupRestored,
}: HistoryProps) {
  const handleImport = async (file: File) => {
    try {
      if (file.name.toLowerCase().endsWith('.zip')) {
        const res = await api.importBackupZip(file);
        onBackupRestored();
        onNotify(`Tam yedek yüklendi (${res.restoredFiles} medya dosyası geri getirildi). Ekranlara aktarmak için Yayınla butonuna basın.`);
      } else {
        const text = await file.text();
        const json = JSON.parse(text) as BoardSnapshot;
        await api.importBackup(json);
        onBackupRestored();
        onNotify('JSON yedeği taslağa yüklendi. Ekranlara aktarmak için Yayınla butonuna basın.');
      }
    } catch (err) {
      onNotify(`Yedek okunamadı: ${(err as Error).message}`, true);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Yayın Geçmişi ve Yedekleme <HelpTip text="Önceki yayınları görüp istediğiniz sürümü geri yükleyebilirsiniz."/></h2>
          <p className="text-xs text-slate-500">
            Önceki yayınlara tek tıkla geri dönebilir veya tüm sistem içeriğini JSON olarak yedekleyebilirsiniz.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/backup/export-zip"
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
          >
            <Download className="h-3.5 w-3.5" /> Tam Yedek (ZIP)
          </a>
          <a
            href="/api/backup/export"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> JSON Yedek
          </a>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800">
            <Upload className="h-3.5 w-3.5" /> Yedekten Geri Yükle
            <input
              type="file"
              accept=".zip,.json,application/zip,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImport(f);
              }}
            />
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {history.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Yayın geçmişi henüz oluşmadı.</div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {history.map((item) => {
              const isLatest = item.version === currentVersion;
              const theme = getThemeDefinition(item.themeId);
              return (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                      <History className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums text-sm font-bold text-slate-900">
                          Sürüm v{item.version}
                        </span>
                        {isLatest && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                            Aktif Yayın
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.note} · {theme.name} · {item.visibleWidgetCount} modül ·{' '}
                        {new Date(item.publishedAt).toLocaleString('tr-TR')}
                      </div>
                    </div>
                  </div>
                  {!isLatest && (
                    <button
                      type="button"
                      onClick={() => void onRollback(item.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Bu Sürüme Dön
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

export function AboutPage({ branding,info,version,deviceCount }: { branding: BrandingConfig;info?:import('@silvia/shared').ServerInfo|null;version:string;deviceCount:number }) {
  const [sbUrl,setSbUrl]=useState('');
  const [sbKey,setSbKey]=useState('');
  const [sbEmail,setSbEmail]=useState('');
  const [sbPass,setSbPass]=useState('');
  const [sbSchool,setSbSchool]=useState('dfl-main');
  const [sbStatus,setSbStatus]=useState<{configured:boolean;connected:boolean;state:string;lastError?:string;lastSyncAt?:string}|null>(null);
  const [sbBusy,setSbBusy]=useState(false);

  useEffect(()=>{
    void api.getSupabaseStatus().then((st)=>{
      setSbStatus(st);
      if(st.url) setSbUrl(st.url);
      if(st.email) setSbEmail(st.email);
      if(st.schoolId) setSbSchool(st.schoolId);
    }).catch(()=>{});
  },[]);

  const saveSb=async(e:React.FormEvent)=>{
    e.preventDefault();
    setSbBusy(true);
    try{
      const st=await api.saveSupabaseConfig({url:sbUrl,anonKey:sbKey,email:sbEmail,password:sbPass,schoolId:sbSchool||'dfl-main'});
      setSbStatus(st);
      setSbPass('');
    }catch(err){
      setSbStatus({configured:true,connected:false,state:'error',lastError:(err as Error).message});
    }finally{setSbBusy(false);}
  };

  return (
    <div className="max-w-3xl space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold text-slate-900">Uzaktan Yönetim (Supabase) <HelpTip text="Ayarlar boş bırakılırsa sistem yalnızca yerel ağda çalışmaya devam eder."/></h2>
              <p className="text-xs text-slate-500">Okul dışından mobil uygulama ile anlık durum, komut ve yayın senkronizasyonu.</p>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${sbStatus?.connected?'bg-emerald-100 text-emerald-800':sbStatus?.state==='error'?'bg-red-100 text-red-700':'bg-slate-100 text-slate-600'}`}>
              {sbStatus?.connected?'Bağlı':sbStatus?.state==='error'?'Hata':sbStatus?.state==='connecting'?'Bağlanıyor':'Devre Dışı'}
            </span>
          </div>
          <form onSubmit={saveSb} className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <label className="block sm:col-span-2">Supabase URL
              <input type="url" required value={sbUrl} onChange={e=>setSbUrl(e.target.value)} placeholder="https://xxxx.supabase.co" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"/>
            </label>
            <label className="block sm:col-span-2">Anon Key
              <input type="password" required value={sbKey} onChange={e=>setSbKey(e.target.value)} placeholder="Supabase anon key" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"/>
            </label>
            <label className="block">Yönetici E-posta
              <input type="email" required value={sbEmail} onChange={e=>setSbEmail(e.target.value)} placeholder="admin@okul.edu.tr" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"/>
            </label>
            <label className="block">Şifre
              <input type="password" required value={sbPass} onChange={e=>setSbPass(e.target.value)} placeholder="••••••••" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"/>
            </label>
            <label className="block sm:col-span-2">Okul Kodu (school_id)
              <input type="text" value={sbSchool} onChange={e=>setSbSchool(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"/>
            </label>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button type="submit" disabled={sbBusy} className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                {sbBusy?'Bağlanıyor…':'Kaydet & Bağlan'}
              </button>
              {sbStatus?.configured && (
                <button type="button" onClick={async()=>{const st=await api.clearSupabaseConfig();setSbStatus(st);setSbKey('');setSbPass('');}} className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  Bağlantıyı Kaldır
                </button>
              )}
            </div>
          </form>
          {sbStatus?.lastError && <p className="text-xs text-red-700">{sbStatus.lastError}</p>}
          {sbStatus?.lastSyncAt && <p className="text-[11px] text-slate-500">Son eşitleme: {new Date(sbStatus.lastSyncAt).toLocaleString('tr-TR')}</p>}
        </section>

        <div className="rounded-2xl border bg-white p-5 space-y-3">
          <h2 className="font-semibold">Yasal Bilgiler</h2>
          {LEGAL_DOCUMENTS.map(d=><details key={d.title}><summary className="cursor-pointer text-sm font-medium">{d.title}</summary>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{d.text}</p></details>)}
        </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-8">
        <div className="flex flex-wrap items-center gap-6">
          <img
            src={resolveAdminMediaUrl(branding.developerLogoUrl)}
            alt={DEVELOPER_BRAND_NAME}
            className="h-24 w-24 rounded-xl bg-[#050D20] p-1.5 object-contain"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-700">
              {branding.developerTagline}
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">
              Sılvıa Ekran &amp; Sılvıa Yönetim Paneli
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              <strong>{branding.schoolName}</strong> için <strong>{DEVELOPER_BRAND_NAME}</strong> tarafından geliştirilen yerel ağ (Wi-Fi/LAN) tabanlı akıllı tahta bilgilendirme sistemi.
            </p>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3 text-xs">
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
            <div className="text-slate-500">Sürüm</div>
            <div className="mt-1 font-bold text-slate-900">v{version}</div>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
            <div className="text-slate-500">Çalışma Mimarisi</div>
            <div className="mt-1 font-bold text-slate-900">Yerel Ağ (Offline Öncelikli)</div>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50 p-4">
            <div className="text-slate-500">Geliştirici</div>
            <div className="mt-1 font-bold text-slate-900">{DEVELOPER_BRAND_NAME}</div>
          </div>
        </div>

        <section className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <h3 className="font-semibold text-slate-900">Sistem Bilgileri <HelpTip text="Bu bilgiler Yönetim Paneli’nin çalıştığı bilgisayarı ve aktif yerel sunucuyu gösterir."/></h3>
          <dl className="mt-3 grid gap-3 text-xs sm:grid-cols-2">
            <div><dt className="text-slate-500">Yerel ağ adresi <HelpTip text="Tahtaların bağlandığı yerel sunucu adresidir."/></dt><dd className="mt-1 break-all font-medium">{info?.primaryUrl??'Bağlantı bilgisi alınamadı'}</dd></div>
            <div><dt className="text-slate-500">Aktif veri klasörü <HelpTip text="Yayınlar ve yönetim verileri bu klasörde saklanır."/></dt><dd className="mt-1 break-all font-medium">{info?.dataDir??'Bilgi alınamadı'}</dd></div>
            <div><dt className="text-slate-500">Medya klasörü <HelpTip text="Yüklenen okul görselleri ve videoları burada bulunur."/></dt><dd className="mt-1 break-all font-medium">{info?.uploadsDir??'Bilgi alınamadı'}</dd></div>
            <div><dt className="text-slate-500">Bağlı ekran sayısı <HelpTip text="Şu an yönetim sunucusuna çevrimiçi bağlı akıllı tahtaları gösterir."/></dt><dd className="mt-1 font-medium">{deviceCount} cihaz kayıtlı</dd></div>
            <div><dt className="text-slate-500">Sürüm</dt><dd className="mt-1 font-medium">v{version}</dd></div>
          </dl>
          <p className="mt-3 text-xs text-slate-600">Başlangıçta çalıştırma: sağ alt sistem tepsisindeki menüden açılıp kapatılabilir.</p>
        </section>
        <div className="mt-6 border-t border-slate-100 pt-5 text-xs leading-relaxed text-slate-600">
          <p>
            Sistem internet bağlantısı kesilse bile aynı yerel ağ (Wi-Fi/Ethernet) üzerinde çalışmaya devam eder. Akıllı tahta istemcisi son yayınlanan veriyi önbellekte saklar ve bağlantı yeniden kurulduğunda otomatik senkronize olur.
          </p>
          <p className="mt-2 text-slate-500">
            © {new Date().getFullYear()} {DEVELOPER_BRAND_NAME} · {branding.schoolName}
          </p>
        </div>
      </div>
    </div>
  );
}
