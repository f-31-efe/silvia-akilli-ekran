import {SmartData} from '../components/SmartData';
import {QuickPasteDialog} from '../components/QuickPasteDialog';
import {ImageCropModal} from '../components/ImageCropModal';
import {parseFlexibleDate} from '@silvia/shared';
import { useEffect, useState } from 'react';
import {Inbox} from 'lucide-react';
import {
  Plus,
  Trash2,
  Upload,
  Download,
  FileUp,
  Pin,
  GripVertical,
  Pencil,
  Check,
  X,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import {
  computeBellStatus,
  formatBellRange,
  getClassGradeAccent,
  getScheduledClassRows,
  getTurkishDayOfWeek,
  compareClassNames,
  normalizeScheduleDay,
  ALL_DAYS_TR,
  DAY_LABELS_TR,
  generateId,
  getIsoDateString,
  normalizeDayOfWeek,
  objectsToCsv,
  parseCsvRows,
  WEEKDAYS_TR,
  type AnnouncementPriority,
  type CalendarEventType,
  type AppearanceConfig,
  type ContentData,
  type DayOfWeek,
  type ImageTransform,
  type LayoutConfig,
} from '@silvia/shared';
import { api, downloadTextFile, resolveAdminMediaUrl } from '../lib/api';

export type ContentTabKey =
  | 'announcements'
  | 'photos'
  | 'videos'
  | 'news'
  | 'schedule'
  | 'duty'
  | 'staff'
  | 'calendar'
  | 'dorm-menu'
  | 'dorm-duty';

interface Props {
  activeTab: ContentTabKey;
  content: ContentData;
  layout?: LayoutConfig;
  onSaveSection: <K extends keyof ContentData>(section: K, items: ContentData[K]) => Promise<void>;
  onSaveContent?: <K extends keyof ContentData>(section: K, items: ContentData[K]) => Promise<void>;
  onSaveLayout?: (layout: LayoutConfig) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
  requiredFields?: AppearanceConfig['requiredFields'];
  onUpdateRequiredFields?: (value: NonNullable<AppearanceConfig['requiredFields']>) => Promise<void>;
}

const REQUIRED_FIELD_OPTIONS: Partial<Record<ContentTabKey, { section: keyof ContentData; fields: { id: string; label: string }[] }>> = {
  announcements: { section: 'announcements', fields: [{id:'title',label:'Başlık'},{id:'body',label:'Açıklama'},{id:'date',label:'Tarih'}] },
  photos: { section: 'photos', fields: [{id:'title',label:'Başlık'},{id:'caption',label:'Açıklama'}] },
  videos: { section: 'videos', fields: [{id:'title',label:'Başlık'},{id:'description',label:'Açıklama'}] },
  news: { section: 'news', fields: [{id:'title',label:'Başlık'},{id:'summary',label:'Özet'},{id:'date',label:'Tarih'},{id:'category',label:'Kategori'}] },
  schedule: { section: 'lessons', fields: [{id:'className',label:'Sınıf'},{id:'subject',label:'Ders'},{id:'teacher',label:'Öğretmen'}] },
  duty: { section: 'dutyTeachers', fields: [{id:'area',label:'Kat / Bölüm'},{id:'teacher',label:'Öğretmen'},{id:'timeRange',label:'Saat aralığı'}] },
  staff: { section: 'staff', fields: [{id:'name',label:'Ad soyad'},{id:'role',label:'Görev'},{id:'branch',label:'Branş'},{id:'photoUrl',label:'Fotoğraf'}] },
  calendar: { section: 'calendarEvents', fields: [{id:'title',label:'Etkinlik adı'},{id:'date',label:'Tarih'},{id:'location',label:'Yer'},{id:'description',label:'Açıklama'}] },
  'dorm-menu': { section: 'dormMenus', fields: [{id:'date',label:'Tarih'},{id:'lunch',label:'Öğle menüsü'},{id:'lunchCalories',label:'Kalori'}] },
  'dorm-duty': { section: 'dormDuties', fields: [{id:'teacher',label:'Öğretmen'},{id:'role',label:'Görev'},{id:'shift',label:'Vardiya'}] },
};

const META: Record<ContentTabKey, { title: string; subtitle: string }> = {
  announcements: { title: 'Duyurular', subtitle: 'Önem derecesine göre etiketlenen ve ekranda otomatik dönen duyurular.' },
  photos: { title: 'Resim Galerisi', subtitle: 'Slayt gösterisinde yayınlanacak yerel okul fotoğraflarını yükleyin.' },
  videos: { title: 'Videolar', subtitle: 'Yerel MP4/WebM tanıtım ve etkinlik videolarını yönetin.' },
  news: { title: 'Okul Haberleri', subtitle: 'Görsel, özet ve kategori destekli okul haber kartları.' },
  schedule: { title: 'Ders Programı ve Zil Saatleri', subtitle: 'Sınıf bazlı aktif dersleri ve zil saatlerini CSV ile toplu yönetebilirsiniz.' },
  duty: { title: 'Nöbetçi Öğretmenler', subtitle: 'Güne ve kat/bölüme göre otomatik değişen nöbet listesi.' },
  staff: { title: 'Öğretmenler / Kadro', subtitle: 'Okul yönetimi, öğretmen ve rehberlik kadrosu.' },
  calendar: { title: 'Akademik ve Etkinlik Takvimi', subtitle: 'Yaklaşan sınavlar, törenler, toplantılar ve tatiller.' },
  'dorm-menu': { title: 'Pansiyon Yemek Listesi', subtitle: 'Günlük öğle yemeği menüsü ve kalori bilgisi.' },
  'dorm-duty': { title: 'Pansiyon Nöbetçi Öğretmenleri', subtitle: 'Pansiyon belletmen ve gece nöbeti listesi.' },
};

export function ContentPage({ activeTab, content, layout, onSaveSection, onSaveLayout, onNotify, requiredFields = {}, onUpdateRequiredFields }: Props) {
  const isRequired = (section: keyof ContentData, field: string) => (requiredFields[section] ?? []).includes(field);
  const [busy, setBusy] = useState(false);
  const [quickPaste,setQuickPaste]=useState(false);
  const [dragPhotoId, setDragPhotoId] = useState<string | null>(null);
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [editPhotoTitle, setEditPhotoTitle] = useState('');
  const [editPhotoCaption, setEditPhotoCaption] = useState('');
  const [editPhotoDuration, setEditPhotoDuration] = useState('');
  const [editPhotoFit, setEditPhotoFit] = useState<'cover' | 'contain'>('cover');
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<string[]>([]);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [cropTarget, setCropTarget] = useState<{
    kind: 'photo' | 'staff' | 'staff-form' | 'announcement' | 'announcement-form';
    id?: string;
    url: string;
    transform?: ImageTransform;
    aspectClass?: string;
  } | null>(null);
  const [editingVideoId, setEditingVideoId] = useState<string | null>(null);
  const [editVideoTitle, setEditVideoTitle] = useState('');
  const [editVideoDesc, setEditVideoDesc] = useState('');

  // Form durumları
  const [annForm, setAnnForm] = useState({
    title: '',
    body: '',
    priority: 'normal' as AnnouncementPriority,
    category: 'Genel',
    date: getIsoDateString(),
    pinned: false,
    imageUrl: '',
    imagePosition: 'top' as 'top' | 'left' | 'thumb',
    imageTransform: undefined as ImageTransform | undefined,
  });

  const [photoTitle, setPhotoTitle] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');

  const [videoTitle, setVideoTitle] = useState('');
  const [videoDesc, setVideoDesc] = useState('');

  const [newsForm, setNewsForm] = useState({
    title: '',
    summary: '',
    category: 'Etkinlik',
    author: 'Okul Müdürlüğü',
    date: getIsoDateString(),
    imageUrl: '',
  });

  const [lessonDay, setLessonDay] = useState<DayOfWeek>(() => {
    const today = getTurkishDayOfWeek();
    return today === 'cumartesi' || today === 'pazar' ? 'pazartesi' : today;
  });
  const [schedulePreviewNow, setSchedulePreviewNow] = useState(() => new Date());
  const [lessonPreviewPeriod, setLessonPreviewPeriod] = useState<'real' | number>('real');
  const [lessonForm, setLessonForm] = useState({
    period: 1,
    className: '9-A',
    subject: '',
    teacher: '',
    room: '',
  });

  useEffect(() => {
    if (activeTab !== 'schedule') return;
    const timer = window.setInterval(() => setSchedulePreviewNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, [activeTab]);
  const scheduleStatus = computeBellStatus(content.bellSchedule, schedulePreviewNow);
  const schedulePreviewPeriod = lessonPreviewPeriod === 'real'
    ? scheduleStatus.currentPeriod ?? scheduleStatus.nextPeriod ?? 1
    : lessonPreviewPeriod;
  const schedulePreviewBell = content.bellSchedule.find((item) => !item.isBreak && Number(item.period) === Number(schedulePreviewPeriod));
  const schedulePreviewRows = getScheduledClassRows(content.lessons, lessonDay, schedulePreviewPeriod);

  const [dutyDay, setDutyDay] = useState<DayOfWeek>('pazartesi');
  const [dutyForm, setDutyForm] = useState({
    area: 'Zemin Kat',
    teacher: '',
    timeRange: '08:00 – 15:40',
    note: '',
  });

  const [staffForm, setStaffForm] = useState({
    name: '',
    role: '',
    branch: '',
    group: 'ogretmen' as 'yonetim' | 'ogretmen' | 'rehberlik' | 'personel',
    photoUrl: '',
    imageTransform: undefined as ImageTransform | undefined,
  });

  const [evForm, setEvForm] = useState({
    title: '',
    date: getIsoDateString(),
    type: 'etkinlik' as CalendarEventType,
    location: '',
  });

  const [menuDay, setMenuDay] = useState<DayOfWeek>('pazartesi');
  const initialMenu = content.dormMenus.find((m) => m.dayOfWeek === 'pazartesi');
  const [menuForm, setMenuForm] = useState({
    lunch: initialMenu?.lunch.join(', ') ?? '',
    lunchCalories: initialMenu?.lunchCalories ?? 800,
  });

  const [ddutyForm, setDdutyForm] = useState({
    day: 'pazartesi' as DayOfWeek,
    teacher: '',
    role: 'Belletmen',
    shift: '16:30 – 08:00',
    floor: 'Erkek Pansiyonu',
  });

  const handleUploadAsset = async (file: File, kind: 'image' | 'video'): Promise<string | null> => {
    setBusy(true);
    try {
      const asset = await api.uploadMedia(file, kind);
      return asset.url;
    } catch (err) {
      onNotify((err as Error).message, true);
      return null;
    } finally {
      setBusy(false);
    }
  };

  const clearSection = <K extends keyof ContentData>(section: K, label: string) => {
    if (!window.confirm(`${label} listesinin tamamını temizlemek istediğinize emin misiniz?`)) return;
    void onSaveSection(section, [] as unknown as ContentData[K]);
    onNotify(`${label} temizlendi.`);
  };

  const info = META[activeTab];
  const sectionMap:Record<ContentTabKey,keyof ContentData>={announcements:'announcements',photos:'photos',
    videos:'videos',news:'news',schedule:'lessons',duty:'dutyTeachers',staff:'staff',calendar:'calendarEvents',
    'dorm-menu':'dormMenus','dorm-duty':'dormDuties'};
  const excelTabs:ContentTabKey[]=['schedule','duty','dorm-menu','dorm-duty','calendar','staff'];

  return (
    <div id="content-editor" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{info.title}</h2>
          <p className="text-xs text-slate-500">{info.subtitle}</p>
        </div>
        {(['announcements','duty','dorm-menu','calendar'] as ContentTabKey[]).includes(activeTab)&&
          <button className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800" onClick={()=>setQuickPaste(true)}>Metin Yapıştırarak Ekle</button>}
        {REQUIRED_FIELD_OPTIONS[activeTab] && onUpdateRequiredFields && <details className="w-full rounded-lg border border-slate-200 bg-white p-3">
          <summary className="cursor-pointer text-xs font-semibold text-slate-700">Alan Ayarları · Zorunlu / İsteğe bağlı</summary>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs">
            {REQUIRED_FIELD_OPTIONS[activeTab]!.fields.map((field) => {
              const section = REQUIRED_FIELD_OPTIONS[activeTab]!.section;
              const checked = (requiredFields[section] ?? []).includes(field.id);
              return <label key={field.id} className="inline-flex items-center gap-1.5"><input type="checkbox" checked={checked} onChange={e=>{
                const current = requiredFields[section] ?? [];
                const next = e.target.checked ? [...current,field.id] : current.filter((id)=>id!==field.id);
                void onUpdateRequiredFields({...requiredFields,[section]:next});
              }} />{field.label} zorunlu</label>;
            })}
          </div>
          <p className="mt-2 text-[11px] text-slate-500">İşaretli alan boşsa kaydetme uyarı verir. İsteğe bağlı alanlar boşken ekranda boş etiket gösterilmez.</p>
        </details>}
      </div>

        {content[sectionMap[activeTab]].length===0 && <section className="rounded-xl border border-slate-200 bg-white p-5">
          <Inbox className="h-6 w-6 text-slate-500"/>
          <h3 className="mt-2 font-semibold">Henüz kayıt yok</h3>
          <p className="text-sm text-slate-500">Bu bölümün ilk okul kaydını ekleyebilirsiniz.</p>
          <div className="mt-3 flex gap-3 text-sm">
            <button className="rounded bg-slate-900 px-3 py-2 text-white" onClick={()=>{
              const root=document.getElementById('content-editor');
              const input=root?.querySelector<HTMLElement>('form input, input[type=file], form textarea');
              input?.scrollIntoView({block:'center'});input?.focus();
            }}>İlk Kaydı Ekle</button>
            {excelTabs.includes(activeTab)&&<button className="rounded border px-3 py-2" onClick={()=>{
              const d=document.querySelector<HTMLDetailsElement>('#content-editor details');
              if(d){d.open=true;d.scrollIntoView({block:'center'})}
            }}>Excel'den Aktar</button>}
          </div>
        </section>}
      {/* 1. DUYURULAR */}
        {(['schedule','duty','dorm-menu','dorm-duty','calendar','staff'] as ContentTabKey[]).includes(activeTab) && (
          <details className="rounded-xl border border-slate-200 bg-white p-4">
            <summary className="cursor-pointer text-sm font-semibold">Aylık tablo ve Akıllı Excel İçe Aktar</summary>
            <div className="mt-4"><SmartData key={activeTab}
              initialTarget={({schedule:'lessons',duty:'dutyTeachers','dorm-menu':'dormMenus','dorm-duty':'dormDuties',calendar:'calendarEvents',staff:'staff'} as const)[activeTab as 'schedule'|'duty'|'dorm-menu'|'dorm-duty'|'calendar'|'staff']}
              content={content} onSave={onSaveSection} onNotify={onNotify}/></div>
          </details>
        )}

      {activeTab === 'announcements' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isRequired('announcements','title') && !annForm.title.trim()) return;
              const next = [
                {
                  id: generateId('ann'),
                  title: annForm.title.trim(),
                  body: annForm.body.trim(),
                  priority: annForm.priority,
                  category: annForm.category.trim() || 'Genel',
                  date: annForm.date,
                  pinned: annForm.pinned,
                  active: true,
                  imageUrl: annForm.imageUrl || undefined,
                  imagePosition: annForm.imageUrl ? annForm.imagePosition : undefined,
                  imageTransform: annForm.imageUrl ? annForm.imageTransform : undefined,
                },
                ...content.announcements,
              ];
              void onSaveSection('announcements', next);
              setAnnForm({ ...annForm, title: '', body: '', pinned: false, imageUrl: '', imageTransform: undefined });
              onNotify('Duyuru taslağa eklendi.');
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <input
                type="text"
                required={isRequired('announcements','title')}
                value={annForm.title}
                onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                placeholder="Duyuru başlığı"
                className="md:col-span-2 rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
              />
              <select
                value={annForm.priority}
                onChange={(e) => setAnnForm({ ...annForm, priority: e.target.value as AnnouncementPriority })}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="normal">Normal</option>
                <option value="onemli">Önemli</option>
                <option value="acil">Acil</option>
              </select>
              <input
                type="text"
                value={annForm.category}
                onChange={(e) => setAnnForm({ ...annForm, category: e.target.value })}
                placeholder="Kategori (Sınav, Bilim...)"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              required={isRequired('announcements','body')}
                value={annForm.body}
              onChange={(e) => setAnnForm({ ...annForm, body: e.target.value })}
              placeholder="Duyuru metni"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-500"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs">
                <input
                  type="date"
                  required={isRequired('announcements','date')}
                value={annForm.date}
                  onChange={(e) => setAnnForm({ ...annForm, date: e.target.value })}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
                <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={annForm.pinned}
                    onChange={(e) => setAnnForm({ ...annForm, pinned: e.target.checked })}
                  />
                  Üste sabitle
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" /> {annForm.imageUrl ? 'Görseli Değiştir' : 'Görsel Ekle'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      const url = await handleUploadAsset(f, 'image');
                      if (url) {
                        setAnnForm((p) => ({ ...p, imageUrl: url }));
                        setCropTarget({ kind: 'announcement-form', url, transform: annForm.imageTransform });
                      }
                    }}
                  />
                </label>
                {annForm.imageUrl && (
                  <>
                    <select
                      value={annForm.imagePosition}
                      onChange={(e) => setAnnForm({ ...annForm, imagePosition: e.target.value as 'top' | 'left' | 'thumb' })}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5"
                    >
                      <option value="top">Üstte</option>
                      <option value="left">Solda</option>
                      <option value="thumb">Küçük</option>
                    </select>
                    <button type="button" onClick={() => setCropTarget({ kind: 'announcement-form', url: annForm.imageUrl, transform: annForm.imageTransform })} className="rounded border border-blue-200 bg-blue-50 px-2 py-1 text-blue-700">Kırp</button>
                    <button type="button" onClick={() => setAnnForm({ ...annForm, imageUrl: '', imageTransform: undefined })} className="rounded border border-red-200 bg-red-50 px-2 py-1 text-red-700">Kaldır</button>
                  </>
                )}
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" /> Duyuru Ekle
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
              <span className="text-sm font-semibold text-slate-900">
                Duyuru Listesi ({content.announcements.length})
              </span>
              {content.announcements.length > 0 && (
                <button
                  type="button"
                  onClick={() => clearSection('announcements', 'Duyurular')}
                  className="text-xs font-medium text-red-600 hover:underline"
                >
                  Tümünü Temizle
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {content.announcements.map((a) => (
                <div key={a.id} className="flex items-start justify-between gap-4 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                          a.priority === 'acil'
                            ? 'bg-red-100 text-red-800'
                            : a.priority === 'onemli'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {a.priority}
                      </span>
                      <span className="text-xs font-semibold text-slate-900">{a.title}</span>
                      {a.pinned && <Pin className="h-3 w-3 text-amber-600" />}
                      <span className="text-[11px] text-slate-400">{a.date} · {a.category}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">{a.body}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                      {a.imageUrl && <img src={resolveAdminMediaUrl(a.imageUrl)} alt="" className="h-8 w-12 rounded object-cover border" />}
                      <label className="cursor-pointer rounded border border-slate-200 px-2 py-0.5 text-slate-600 hover:bg-slate-50">
                        {a.imageUrl ? 'Görsel Değiştir' : 'Görsel Ekle'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (!f) return;
                            const url = await handleUploadAsset(f, 'image');
                            if (url) {
                              void onSaveSection('announcements', content.announcements.map((x) => (x.id === a.id ? { ...x, imageUrl: url, imagePosition: x.imagePosition ?? 'top' } : x)));
                              setCropTarget({ kind: 'announcement', id: a.id, url, transform: a.imageTransform });
                            }
                          }}
                        />
                      </label>
                      {a.imageUrl && (
                        <>
                          <select
                            value={a.imagePosition ?? 'top'}
                            onChange={(e) => void onSaveSection('announcements', content.announcements.map((x) => (x.id === a.id ? { ...x, imagePosition: e.target.value as 'top' | 'left' | 'thumb' } : x)))}
                            className="rounded border border-slate-200 bg-white px-1.5 py-0.5"
                          >
                            <option value="top">Üstte</option>
                            <option value="left">Solda</option>
                            <option value="thumb">Küçük</option>
                          </select>
                          <button type="button" onClick={() => setCropTarget({ kind: 'announcement', id: a.id, url: a.imageUrl!, transform: a.imageTransform })} className="rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-blue-700">Kırp</button>
                          <button type="button" onClick={() => void onSaveSection('announcements', content.announcements.map((x) => (x.id === a.id ? { ...x, imageUrl: undefined, imageTransform: undefined } : x)))} className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-red-700">Kaldır</button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button type="button" onClick={() => void onSaveSection('announcements',[...content.announcements,{...a,id:generateId('ann'),title:a.title+' (kopya)',date:getIsoDateString()}])} className="rounded border px-2 py-1 text-[11px]">Çoğalt</button>
                    <button
                      type="button"
                      onClick={() =>
                        void onSaveSection(
                          'announcements',
                          content.announcements.map((x) => (x.id === a.id ? { ...x, active: !x.active } : x))
                        )
                      }
                      className={`rounded px-2.5 py-1 text-[11px] font-semibold ${
                        a.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {a.active ? 'Aktif' : 'Pasif'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void onSaveSection(
                          'announcements',
                          content.announcements.filter((x) => x.id !== a.id)
                        )
                      }
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
              {content.announcements.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-500">Henüz duyuru eklenmemiş.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 2. RESİMLER */}
      {activeTab === 'photos' && (() => {
        const orderedPhotos = [...content.photos].sort((a, b) => a.order - b.order);
        const photoWidget = layout?.widgets.find((w) => w.type === 'photos');

        const reorderPhotos = (list: typeof orderedPhotos) => {
          const normalized = list.map((item, i) => ({ ...item, order: i + 1 }));
          void onSaveSection('photos', normalized);
        };

        const movePhoto = (idx: number, delta: number) => {
          const nextIdx = idx + delta;
          if (nextIdx < 0 || nextIdx >= orderedPhotos.length) return;
          const copy = [...orderedPhotos];
          const [moved] = copy.splice(idx, 1);
          copy.splice(nextIdx, 0, moved);
          reorderPhotos(copy);
        };

        const handleDropPhoto = (targetId: string) => {
          if (!dragPhotoId || dragPhotoId === targetId) {
            setDragPhotoId(null);
            return;
          }
          const copy = [...orderedPhotos];
          const fromIdx = copy.findIndex((p) => p.id === dragPhotoId);
          const toIdx = copy.findIndex((p) => p.id === targetId);
          if (fromIdx === -1 || toIdx === -1) return;
          const [moved] = copy.splice(fromIdx, 1);
          copy.splice(toIdx, 0, moved);
          reorderPhotos(copy);
          setDragPhotoId(null);
          onNotify('Fotoğraf sırası güncellendi.');
        };

        const updatePhotoSettings = (patch: { intervalSeconds?: number; transition?: 'fade' | 'slide' | 'none' }) => {
          if (!layout || !onSaveLayout || !photoWidget) return;
          void onSaveLayout({
            ...layout,
            widgets: layout.widgets.map((w) =>
              w.id === photoWidget.id ? { ...w, settings: { ...w.settings, ...patch } } : w
            ),
          });
        };

        return (
          <div className="space-y-5">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <input
                  type="text"
                  value={photoTitle}
                  onChange={(e) => setPhotoTitle(e.target.value)}
                  placeholder="Fotoğraf başlığı (opsiyonel)"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder="Kısa açıklama (opsiyonel)"
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadProgress
                    ? `Yükleniyor (${uploadProgress.done}/${uploadProgress.total})…`
                    : busy
                    ? 'Yükleniyor…'
                    : 'Toplu Fotoğraf Yükle (JPG / PNG / WebP)'}
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={async (e) => {
                      const files = Array.from(e.target.files ?? []);
                      e.target.value = '';
                      if (files.length === 0) return;
                      if ((isRequired('photos','title') && files.length === 1 && !photoTitle.trim()) || (isRequired('photos','caption') && !photoCaption.trim())) {
                        onNotify('Fotoğraf başlığı veya açıklaması zorunlu. Önce alanı doldurun.', true);
                        return;
                      }
                      setUploadProgress({ done: 0, total: files.length });
                      const added: typeof orderedPhotos = [];
                      for (let i = 0; i < files.length; i++) {
                        const f = files[i];
                        const url = await handleUploadAsset(f, 'image');
                        setUploadProgress({ done: i + 1, total: files.length });
                        if (url) {
                          added.push({
                            id: generateId('ph'),
                            title: files.length === 1 ? photoTitle.trim() : '',
                            caption: photoCaption.trim() || undefined,
                            imageUrl: url,
                            order: orderedPhotos.length + added.length + 1,
                            active: true,
                            fit: 'cover',
                          });
                        }
                      }
                      setUploadProgress(null);
                      if (added.length > 0) {
                        await onSaveSection('photos', [...orderedPhotos, ...added]);
                        if (added.length === 1) setCropTarget({ kind: 'photo', id: added[0].id, url: added[0].imageUrl });
                        setPhotoTitle('');
                        setPhotoCaption('');
                        onNotify(`${added.length} fotoğraf galeriye eklendi.`);
                      }
                    }}
                  />
                </label>

                {photoWidget && onSaveLayout && (
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                    <label className="inline-flex items-center gap-2">
                      <span>Slayt Süresi: <strong>{photoWidget.settings?.intervalSeconds ?? 6}s</strong></span>
                      <input
                        type="range"
                        min={3}
                        max={20}
                        value={photoWidget.settings?.intervalSeconds ?? 6}
                        onChange={(e) => updatePhotoSettings({ intervalSeconds: Number(e.target.value) })}
                        className="w-24"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <span>Efekt:</span>
                      <select
                        value={photoWidget.settings?.transition ?? 'fade'}
                        onChange={(e) =>
                          updatePhotoSettings({ transition: e.target.value as 'fade' | 'slide' | 'none' })
                        }
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value="fade">Yumuşak Geçiş</option>
                        <option value="slide">Yatay Kayma</option>
                        <option value="none">Anında</option>
                      </select>
                    </label>
                  </div>
                )}

                {orderedPhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={() => clearSection('photos', 'Resim Galerisi')}
                    className="text-xs font-medium text-red-600 hover:underline"
                  >
                    Tümünü Temizle
                  </button>
                )}
              </div>
              {orderedPhotos.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPhotoIds(
                        selectedPhotoIds.length === orderedPhotos.length
                          ? []
                          : orderedPhotos.map((p) => p.id)
                      )
                    }
                    className="rounded border border-slate-200 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {selectedPhotoIds.length === orderedPhotos.length ? 'Seçimi Temizle' : 'Tümünü Seç'}
                  </button>
                  {selectedPhotoIds.length > 0 && (
                    <>
                      <span className="text-slate-500">{selectedPhotoIds.length} seçili</span>
                      <button
                        type="button"
                        onClick={() => {
                          void onSaveSection(
                            'photos',
                            orderedPhotos.map((x) => selectedPhotoIds.includes(x.id) ? { ...x, active: true } : x)
                          );
                          onNotify('Seçili fotoğraflar açıldı.');
                        }}
                        className="rounded bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-800 hover:bg-emerald-200"
                      >
                        Toplu Aç
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void onSaveSection(
                            'photos',
                            orderedPhotos.map((x) => selectedPhotoIds.includes(x.id) ? { ...x, active: false } : x)
                          );
                          onNotify('Seçili fotoğraflar kapatıldı.');
                        }}
                        className="rounded bg-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-300"
                      >
                        Toplu Kapa
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!window.confirm(`${selectedPhotoIds.length} fotoğraf silinsin mi?`)) return;
                          reorderPhotos(orderedPhotos.filter((x) => !selectedPhotoIds.includes(x.id)));
                          setSelectedPhotoIds([]);
                          onNotify('Seçili fotoğraflar silindi.');
                        }}
                        className="rounded bg-red-100 px-2.5 py-1 font-semibold text-red-700 hover:bg-red-200"
                      >
                        Toplu Sil
                      </button>
                    </>
                  )}
                </div>
              )}
              {orderedPhotos.length > 1 && (
                <p className="text-[11px] text-slate-400">
                  İpucu: Kartları sürükleyip bırakarak veya ok düğmeleriyle slayt sırasını değiştirebilirsiniz.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {orderedPhotos.map((ph, idx) => {
                const isEditing = editingPhotoId === ph.id;
                const isDragging = dragPhotoId === ph.id;
                const isSelected = selectedPhotoIds.includes(ph.id);
                return (
                  <div
                    key={ph.id}
                    draggable={!isEditing}
                    onDragStart={() => setDragPhotoId(ph.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropPhoto(ph.id)}
                    onDragEnd={() => setDragPhotoId(null)}
                    className={`overflow-hidden rounded-xl border bg-white transition ${
                      isDragging ? 'border-blue-500 opacity-60 ring-2 ring-blue-300' : isSelected ? 'border-blue-500 ring-1 ring-blue-200' : 'border-slate-200'
                    }`}
                  >
                    <div className="relative aspect-video bg-slate-100">
                      <img
                        src={resolveAdminMediaUrl(ph.imageUrl)}
                        alt={ph.title}
                        className={`h-full w-full ${ph.fit === 'contain' ? 'object-contain' : 'object-cover'}`}
                      />
                      <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded bg-slate-900/75 px-2 py-0.5 text-[10px] font-semibold text-white cursor-grab">
                        <GripVertical className="h-3 w-3" /> #{idx + 1}
                      </span>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) =>
                          setSelectedPhotoIds((prev) =>
                            e.target.checked ? [...prev, ph.id] : prev.filter((id) => id !== ph.id)
                          )
                        }
                        title="Seç"
                        className="absolute right-2 top-2 h-4 w-4 cursor-pointer accent-blue-600"
                      />
                    </div>

                    <div className="p-3 space-y-2">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={editPhotoTitle}
                            onChange={(e) => setEditPhotoTitle(e.target.value)}
                            placeholder="Başlık"
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                          <input
                            type="text"
                            value={editPhotoCaption}
                            onChange={(e) => setEditPhotoCaption(e.target.value)}
                            placeholder="Açıklama"
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                          <div className="grid grid-cols-2 gap-1.5 text-xs">
                            <input
                              type="number"
                              min={2}
                              max={60}
                              value={editPhotoDuration}
                              onChange={(e) => setEditPhotoDuration(e.target.value)}
                              placeholder="Süre (sn)"
                              className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                            <select
                              value={editPhotoFit}
                              onChange={(e) => setEditPhotoFit(e.target.value as 'cover' | 'contain')}
                              className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                            >
                              <option value="cover">Kapla</option>
                              <option value="contain">Sığdır</option>
                            </select>
                          </div>
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                if ((isRequired('photos','title') && !editPhotoTitle.trim()) || (isRequired('photos','caption') && !editPhotoCaption.trim())) { onNotify('Fotoğraf başlığı veya açıklaması zorunlu.',true); return; }
                                const dur = editPhotoDuration.trim() ? Math.max(2, Number(editPhotoDuration)) : undefined;
                                void onSaveSection(
                                  'photos',
                                  orderedPhotos.map((x) =>
                                    x.id === ph.id
                                      ? {
                                          ...x,
                                          title: editPhotoTitle.trim(),
                                          caption: editPhotoCaption.trim() || undefined,
                                          durationSeconds: dur && Number.isFinite(dur) ? dur : undefined,
                                          fit: editPhotoFit,
                                        }
                                      : x
                                  )
                                );
                                setEditingPhotoId(null);
                                onNotify('Fotoğraf bilgisi güncellendi.');
                              }}
                              className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              <Check className="h-3 w-3" /> Kaydet
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPhotoId(null)}
                              className="inline-flex items-center gap-1 rounded bg-slate-200 px-2 py-1 text-[11px] text-slate-700"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-slate-900">{ph.title || <span className="italic text-slate-400">Başlıksız</span>}</div>
                            {ph.caption && <div className="truncate text-[11px] text-slate-500">{ph.caption}</div>}
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {ph.durationSeconds ? `${ph.durationSeconds}s` : 'Varsayılan süre'} · {ph.fit === 'contain' ? 'Sığdır' : 'Kapla'}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <label className="cursor-pointer rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-50">
                              Değiştir
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={async (event) => {
                                  const file = event.target.files?.[0];
                                  event.target.value = '';
                                  if (!file) return;
                                  const url = await handleUploadAsset(file, 'image');
                                  if (!url) return;
                                  void onSaveSection('photos', orderedPhotos.map((item) => item.id === ph.id ? { ...item, imageUrl: url, imageTransform: undefined, fit: 'cover' } : item));
                                  setCropTarget({ kind: 'photo', id: ph.id, url });
                                }}
                              />
                            </label>
                            <button
                              type="button"
                              title="Düzenle / Kırp"
                              onClick={() => setCropTarget({ kind: 'photo', id: ph.id, url: ph.imageUrl, transform: ph.imageTransform ?? { fit: ph.fit } })}
                              className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700"
                            >
                              Düzenle / Kırp
                            </button>
                            <button
                              type="button"
                              title="Düzenle"
                              onClick={() => {
                                setEditingPhotoId(ph.id);
                                setEditPhotoTitle(ph.title);
                                setEditPhotoCaption(ph.caption ?? '');
                                setEditPhotoDuration(ph.durationSeconds ? String(ph.durationSeconds) : '');
                                setEditPhotoFit(ph.fit ?? 'cover');
                              }}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void onSaveSection(
                                  'photos',
                                  orderedPhotos.map((x) => (x.id === ph.id ? { ...x, active: !x.active } : x))
                                )
                              }
                              className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                                ph.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {ph.active ? 'Açık' : 'Gizli'}
                            </button>
                            <button
                              type="button"
                              onClick={() => reorderPhotos(orderedPhotos.filter((x) => x.id !== ph.id))}
                              className="rounded p-1 text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}

                      {!isEditing && orderedPhotos.length > 1 && (
                        <div className="flex justify-end gap-1 pt-1 border-t border-slate-100">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePhoto(idx, -1)}
                            className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-50 disabled:opacity-30"
                            title="Sola / Öne Taşı"
                          >
                            <ArrowLeft className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === orderedPhotos.length - 1}
                            onClick={() => movePhoto(idx, 1)}
                            className="rounded border border-slate-200 p-1 text-slate-500 hover:bg-slate-50 disabled:opacity-30"
                            title="Sağa / Arkaya Taşı"
                          >
                            <ArrowRight className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* 3. VİDEOLAR */}
      {activeTab === 'videos' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <input
                type="text"
                value={videoTitle}
                required={isRequired('videos','title')}
                onChange={(e) => setVideoTitle(e.target.value)}
                placeholder="Video başlığı"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                value={videoDesc}
                required={isRequired('videos','description')}
                onChange={(e) => setVideoDesc(e.target.value)}
                placeholder="Kısa açıklama (isteğe bağlı)"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">
              <Upload className="h-3.5 w-3.5" />
              {busy ? 'Yükleniyor…' : 'Yerel Video Yükle (MP4 / WebM · max 150 MB)'}
              <input
                type="file"
                accept="video/mp4,video/webm"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const url = await handleUploadAsset(f, 'video');
                  if (!url) return;
                  if (isRequired('videos','description') && !videoDesc.trim()) { onNotify('Video açıklaması zorunlu. Önce alanı doldurun.', true); return; }
                  void onSaveSection('videos', [
                    ...content.videos,
                    {
                      id: generateId('vid'),
                      title: videoTitle.trim() || f.name.replace(/\.[^.]+$/, ''),
                      description: videoDesc.trim() || undefined,
                      videoUrl: url,
                      order: content.videos.length + 1,
                      active: true,
                    },
                  ]);
                  setVideoTitle('');
                  setVideoDesc('');
                  onNotify('Video yüklendi.');
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[...content.videos]
              .sort((a, b) => a.order - b.order)
              .map((v) => {
                const isEditing = editingVideoId === v.id;
                return (
                  <div key={v.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                    <video src={resolveAdminMediaUrl(v.videoUrl)} controls className="aspect-video w-full bg-black" />
                    <div className="p-3">
                      {isEditing ? (
                        <div className="space-y-2">
                          <input
                            type="text"
                            required={isRequired('videos','title')}
                            value={editVideoTitle}
                            onChange={(e) => setEditVideoTitle(e.target.value)}
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                          <input
                            type="text"
                            required={isRequired('videos','description')}
                            value={editVideoDesc}
                            onChange={(e) => setEditVideoDesc(e.target.value)}
                            placeholder="Açıklama"
                            className="w-full rounded border border-slate-300 px-2 py-1 text-xs"
                          />
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                void onSaveSection(
                                  'videos',
                                  content.videos.map((x) =>
                                    x.id === v.id
                                      ? { ...x, title: editVideoTitle.trim(), description: editVideoDesc.trim() || undefined }
                                      : x
                                  )
                                );
                                setEditingVideoId(null);
                                onNotify('Video bilgisi güncellendi.');
                              }}
                              className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              Kaydet
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingVideoId(null)}
                              className="rounded bg-slate-200 px-2 py-1 text-[11px] text-slate-700"
                            >
                              Vazgeç
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-xs font-semibold text-slate-900">{v.title}</div>
                            {v.description && <div className="truncate text-[11px] text-slate-500">{v.description}</div>}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingVideoId(v.id);
                                setEditVideoTitle(v.title);
                                setEditVideoDesc(v.description ?? '');
                              }}
                              className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void onSaveSection('videos', content.videos.filter((x) => x.id !== v.id))}
                              className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            {content.videos.length === 0 && (
              <div className="col-span-full rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
                Henüz video yüklenmemiş. Videolar modülünü Düzenleyici üzerinden ekranda aktif edebilirsiniz.
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. HABERLER */}
      {activeTab === 'news' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isRequired('news','title') && !newsForm.title.trim()) return;
              void onSaveSection('news', [
                {
                  id: generateId('news'),
                  title: newsForm.title.trim(),
                  summary: newsForm.summary.trim(),
                  category: newsForm.category,
                  author: newsForm.author,
                  date: newsForm.date,
                  imageUrl: newsForm.imageUrl || undefined,
                  active: true,
                },
                ...content.news,
              ]);
              setNewsForm({ ...newsForm, title: '', summary: '', imageUrl: '' });
              onNotify('Haber eklendi.');
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <input
                type="text"
                required={isRequired('news','title')}
                value={newsForm.title}
                onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
                placeholder="Haber başlığı"
                className="md:col-span-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required={isRequired('news','category')}
                value={newsForm.category}
                onChange={(e) => setNewsForm({ ...newsForm, category: e.target.value })}
                placeholder="Kategori"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              required={isRequired('news','summary')}
                value={newsForm.summary}
              onChange={(e) => setNewsForm({ ...newsForm, summary: e.target.value })}
              placeholder="Haber özeti"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <input
                  type="date"
                  required={isRequired('news','date')}
                value={newsForm.date}
                  onChange={(e) => setNewsForm({ ...newsForm, date: e.target.value })}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  {newsForm.imageUrl ? 'Görsel Yüklendi' : 'Kapak Görseli Seç'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await handleUploadAsset(f, 'image');
                      if (url) setNewsForm((prev) => ({ ...prev, imageUrl: url }));
                    }}
                  />
                </label>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" /> Haber Ekle
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {content.news.map((n) => (
              <div key={n.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white flex flex-col">
                {n.imageUrl && (
                  <img src={resolveAdminMediaUrl(n.imageUrl)} alt={n.title} className="h-32 w-full object-cover" />
                )}
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold text-blue-700">
                      {n.category} · <span className="text-slate-400 font-normal">{n.date}</span>
                    </div>
                    <h4 className="mt-1 text-sm font-semibold text-slate-900 line-clamp-2">{n.title}</h4>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">{n.summary}</p>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void onSaveSection('news', content.news.filter((x) => x.id !== n.id))}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. DERS PROGRAMI & ZİL */}
      {activeTab === 'schedule' && (
        <div className="space-y-5">
          {/* Zil Saatleri */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">Zil ve Ders Saatleri</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextPeriod = content.bellSchedule.filter((x) => !x.isBreak).length + 1;
                    void onSaveSection('bellSchedule', [
                      ...content.bellSchedule,
                      { period: nextPeriod, label: `${nextPeriod}. Ders`, start: '08:20', end: '09:00', isBreak: false },
                    ]);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" /> Saat / Ara Ekle
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const standard = [
                      { period: 1, label: '1. Ders', start: '08:20', end: '09:00' },
                      { period: 2, label: '2. Ders', start: '09:10', end: '09:50' },
                      { period: 3, label: '3. Ders', start: '10:00', end: '10:40' },
                      { period: 4, label: '4. Ders', start: '10:50', end: '11:30' },
                      { period: 5, label: '5. Ders', start: '11:40', end: '12:20' },
                      { period: 0, label: 'Öğle Arası', start: '12:20', end: '13:10', isBreak: true },
                      { period: 6, label: '6. Ders', start: '13:10', end: '13:50' },
                      { period: 7, label: '7. Ders', start: '14:00', end: '14:40' },
                      { period: 8, label: '8. Ders', start: '14:50', end: '15:30' },
                    ];
                    void onSaveSection('bellSchedule', standard);
                    onNotify('Standart 8 ders zil çizelgesi dolduruldu.');
                  }}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Standart 8 Ders Doldur
                </button>
              </div>
            </div>
            {content.bellSchedule.length === 0 ? (
              <p className="text-xs text-slate-500">Zil çizelgesi boş. "Standart 8 Ders Doldur" veya "+ Saat / Ara Ekle" kullanın.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
                {content.bellSchedule.map((b, idx) => (
                  <div key={idx} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                    <input
                      type="text"
                      value={b.label}
                      onChange={(e) => {
                        const next = [...content.bellSchedule];
                        next[idx] = { ...b, label: e.target.value };
                        void onSaveSection('bellSchedule', next);
                      }}
                      placeholder="Etiket"
                      className="min-w-[96px] flex-1 rounded border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-800"
                    />
                    <input
                      type="time"
                      value={b.start}
                      onChange={(e) => {
                        const next = [...content.bellSchedule];
                        next[idx] = { ...b, start: e.target.value };
                        void onSaveSection('bellSchedule', next);
                      }}
                      className="rounded border border-slate-200 bg-white px-1.5 py-1 tabular-nums"
                    />
                    <span>–</span>
                    <input
                      type="time"
                      value={b.end}
                      onChange={(e) => {
                        const next = [...content.bellSchedule];
                        next[idx] = { ...b, end: e.target.value };
                        void onSaveSection('bellSchedule', next);
                      }}
                      className="rounded border border-slate-200 bg-white px-1.5 py-1 tabular-nums"
                    />
                    <label className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                      <input
                        type="checkbox"
                        checked={Boolean(b.isBreak)}
                        onChange={(e) => {
                          const next = [...content.bellSchedule];
                          next[idx] = { ...b, isBreak: e.target.checked, period: e.target.checked ? 0 : (b.period || idx + 1) };
                          void onSaveSection('bellSchedule', next);
                        }}
                      />
                      Ara
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        void onSaveSection(
                          'bellSchedule',
                          content.bellSchedule.filter((_, i) => i !== idx)
                        )
                      }
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Sil"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold tracking-tight text-slate-900">Saat / Ders Önizle</h3>
                <p className="mt-0.5 text-[11px] text-slate-500">Seçili günün şubelerini ders saatine göre birlikte kontrol edin.</p>
              </div>
              <select
                value={lessonPreviewPeriod === 'real' ? 'real' : String(lessonPreviewPeriod)}
                onChange={(event) => setLessonPreviewPeriod(event.target.value === 'real' ? 'real' : Number(event.target.value))}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                aria-label="Saat / Ders Önizle"
              >
                <option value="real">Gerçek Zaman</option>
                {Array.from({ length: 8 }, (_, index) => index + 1).map((period) => (
                  <option key={period} value={period}>{period}. Ders</option>
                ))}
              </select>
            </div>
            <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2 text-xs">
              <span className="font-semibold text-slate-800">
                {lessonPreviewPeriod === 'real' ? scheduleStatus.label : String(schedulePreviewPeriod) + '. Ders Önizleme'}
              </span>
              <span className="tabular-nums text-slate-500">
                {schedulePreviewBell ? formatBellRange(schedulePreviewBell) : 'Zil saati tanımlı değil'}
              </span>
            </div>
            {lessonPreviewPeriod === 'real' && (scheduleStatus.state === 'after-school' || scheduleStatus.state === 'weekend') ? (
              <p className="mt-3 rounded-lg bg-slate-50 px-3 py-4 text-center text-xs font-medium text-slate-500">
                {scheduleStatus.state === 'weekend' ? 'Hafta sonu · İyi dinlenmeler' : 'Ders Dışı · İyi dinlenmeler'}
              </p>
            ) : schedulePreviewRows.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">Bu gün için sınıf programı bulunmuyor.</p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
                {schedulePreviewRows.map((row) => {
                  const gradeAccent = getClassGradeAccent(row.className) || '#64748B';
                  const details = [row.teacher, row.room].filter((value) => value?.trim()).join(' / ');
                  return (
                    <div key={row.className} className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2">
                      <span className="shrink-0 rounded-md px-2 py-1 text-[11px] font-bold tabular-nums" style={{ color: '#0F172A', backgroundColor: gradeAccent + '18', borderLeft: '2px solid ' + gradeAccent }}>
                        {row.className}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-900">{row.subject}</div>
                        {details && <div className="truncate text-[10px] text-slate-500">{details}</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* CSV & Ders ekleme */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS_TR.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setLessonDay(d)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      lessonDay === d
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {DAY_LABELS_TR[d]}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const csv = objectsToCsv(
                      content.lessons as unknown as Record<string, unknown>[],
                      [
                        { key: 'day', header: 'gun' },
                        { key: 'period', header: 'ders_no' },
                        { key: 'className', header: 'sinif' },
                        { key: 'subject', header: 'ders' },
                        { key: 'teacher', header: 'ogretmen' },
                        { key: 'room', header: 'derslik' },
                      ]
                    );
                    downloadTextFile('ders-programi.csv', csv);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" /> CSV Dışa Aktar
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100">
                  <FileUp className="h-3.5 w-3.5" /> CSV İçe Aktar
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const rows = parseCsvRows(await f.text());
                      const dataRows = rows.slice(1).filter((r) => r.length >= 5);
                      if (dataRows.length === 0) {
                        onNotify('CSV içinde geçerli satır bulunamadı.', true);
                        return;
                      }
                      const imported = dataRows.map((r) => ({
                        id: generateId('lsn'),
                        day: normalizeDayOfWeek(r[0]),
                        period: Math.max(1, Number(r[1]) || 1),
                        className: r[2],
                        subject: r[3],
                        teacher: r[4],
                        room: r[5] || undefined,
                      }));
                      void onSaveSection('lessons', imported);
                      onNotify(`${imported.length} ders kaydı CSV'den yüklendi.`);
                    }}
                  />
                </label>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (isRequired('lessons','subject') && !lessonForm.subject.trim()) return;
                void onSaveSection('lessons', [
                  ...content.lessons,
                  {
                    id: generateId('lsn'),
                    day: lessonDay,
                    period: Number(lessonForm.period),
                    className: lessonForm.className.trim(),
                    subject: lessonForm.subject.trim(),
                    teacher: lessonForm.teacher.trim(),
                    room: lessonForm.room.trim() || undefined,
                  },
                ]);
                setLessonForm({ ...lessonForm, subject: '', teacher: '' });
                onNotify('Ders eklendi.');
              }}
              className="grid grid-cols-2 gap-2 md:grid-cols-6"
            >
              <input
                type="number"
                min={1}
                max={10}
                value={lessonForm.period}
                onChange={(e) => setLessonForm({ ...lessonForm, period: Number(e.target.value) })}
                placeholder="Saat"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                required={isRequired('lessons','className')}
                value={lessonForm.className}
                onChange={(e) => setLessonForm({ ...lessonForm, className: e.target.value })}
                placeholder="Sınıf (9-A)"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                required={isRequired('lessons','subject')}
                value={lessonForm.subject}
                onChange={(e) => setLessonForm({ ...lessonForm, subject: e.target.value })}
                placeholder="Ders adı"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                required={isRequired('lessons','teacher')}
                value={lessonForm.teacher}
                onChange={(e) => setLessonForm({ ...lessonForm, teacher: e.target.value })}
                placeholder="Öğretmen"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                value={lessonForm.room}
                onChange={(e) => setLessonForm({ ...lessonForm, room: e.target.value })}
                placeholder="Derslik"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                + Ekle
              </button>
            </form>

            <div className="overflow-x-auto max-h-96 overflow-y-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Ders</th>
                    <th className="px-3 py-2">Sınıf</th>
                    <th className="px-3 py-2">Branş</th>
                    <th className="px-3 py-2">Öğretmen</th>
                    <th className="px-3 py-2">Derslik</th>
                    <th className="px-3 py-2 text-right">Sil</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {content.lessons
                    .filter((l) => normalizeScheduleDay(l.day) === lessonDay)
                    .sort((a, b) => a.period - b.period || compareClassNames(a.className, b.className))
                    .map((l) => (
                      <tr key={l.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-semibold tabular-nums">{l.period}. Ders</td>
                        <td className="px-3 py-2 font-semibold text-blue-700">{l.className}</td>
                        <td className="px-3 py-2">{l.subject}</td>
                        <td className="px-3 py-2 text-slate-600">{l.teacher}</td>
                        <td className="px-3 py-2 text-slate-500">{l.room || '—'}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => void onSaveSection('lessons', content.lessons.filter((x) => x.id !== l.id))}
                            className="text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 6. NÖBETÇİ ÖĞRETMENLER */}
      {activeTab === 'duty' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS_TR.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDutyDay(d)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      dutyDay === d ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {DAY_LABELS_TR[d]}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      'nobetci-ogretmenler.csv',
                      objectsToCsv(
                        content.dutyTeachers as unknown as Record<string, unknown>[],
                        [
                          { key: 'day', header: 'gun' },
                          { key: 'area', header: 'alan' },
                          { key: 'teacher', header: 'ogretmen' },
                          { key: 'timeRange', header: 'saat' },
                          { key: 'note', header: 'not' },
                        ]
                      )
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  <Download className="h-3.5 w-3.5" /> CSV Dışa Aktar
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                  <FileUp className="h-3.5 w-3.5" /> CSV İçe Aktar
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const rows = parseCsvRows(await f.text()).slice(1).filter((r) => r.length >= 3);
                      const imported = rows.map((r) => ({
                        id: generateId('duty'),
                        day: normalizeDayOfWeek(r[0]),
                        area: r[1],
                        teacher: r[2],
                        timeRange: r[3] || '08:00 – 15:40',
                        note: r[4] || undefined,
                      }));
                      void onSaveSection('dutyTeachers', imported);
                      onNotify(`${imported.length} nöbet kaydı içe aktarıldı.`);
                    }}
                  />
                </label>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (isRequired('dutyTeachers','teacher') && !dutyForm.teacher.trim()) return;
                void onSaveSection('dutyTeachers', [
                  ...content.dutyTeachers,
                  { id: generateId('duty'), day: dutyDay, ...dutyForm },
                ]);
                setDutyForm({ ...dutyForm, teacher: '', note: '' });
                onNotify('Nöbet kaydı eklendi.');
              }}
              className="grid grid-cols-1 gap-2 sm:grid-cols-5"
            >
              <input
                type="text"
                required={isRequired('dutyTeachers','area')}
                value={dutyForm.area}
                onChange={(e) => setDutyForm({ ...dutyForm, area: e.target.value })}
                placeholder="Kat / Bölüm"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                required={isRequired('dutyTeachers','teacher')}
                value={dutyForm.teacher}
                onChange={(e) => setDutyForm({ ...dutyForm, teacher: e.target.value })}
                placeholder="Öğretmen adı"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                required={isRequired('dutyTeachers','timeRange')}
                value={dutyForm.timeRange}
                onChange={(e) => setDutyForm({ ...dutyForm, timeRange: e.target.value })}
                placeholder="Saat aralığı"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                value={dutyForm.note}
                onChange={(e) => setDutyForm({ ...dutyForm, note: e.target.value })}
                placeholder="Not (opsiyonel)"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm"
              />
              <button type="submit" className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">
                + Ekle
              </button>
            </form>

            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {content.dutyTeachers
                .filter((d) => d.day === dutyDay)
                .map((d) => (
                  <div key={d.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                    <div>
                      <span className="font-semibold text-blue-700 mr-2">{d.area}</span>
                      <span className="font-medium text-slate-900">{d.teacher}</span>
                      <span className="ml-2 text-xs text-slate-500">{d.timeRange} {d.note ? `· ${d.note}` : ''}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onSaveSection('dutyTeachers', content.dutyTeachers.filter((x) => x.id !== d.id))}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* 7. ÖĞRETMENLER / KADRO */}
      {activeTab === 'staff' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isRequired('staff','name') && !staffForm.name.trim()) return;
              if (isRequired('staff','photoUrl') && !staffForm.photoUrl) { onNotify('Öğretmen fotoğrafı zorunlu. Önce fotoğraf yükleyin.',true); return; }
              void onSaveSection('staff', [
                ...content.staff,
                {
                  id: generateId('st'),
                  name: staffForm.name.trim(),
                  role: staffForm.role.trim(),
                  branch: staffForm.branch.trim(),
                  group: staffForm.group,
                  photoUrl: staffForm.photoUrl || undefined,
                  imageTransform: staffForm.photoUrl ? staffForm.imageTransform : undefined,
                  order: content.staff.length + 1,
                  active: true,
                },
              ]);
              setStaffForm({ ...staffForm, name: '', role: '', branch: '', photoUrl: '', imageTransform: undefined });
              onNotify('Kadro üyesi eklendi.');
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input
                type="text"
                required={isRequired('staff','name')}
                value={staffForm.name}
                onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                placeholder="Ad Soyad"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required={isRequired('staff','role')}
                value={staffForm.role}
                onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                placeholder="Görev (Müdür, Fizik Öğr.)"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required={isRequired('staff','branch')}
                value={staffForm.branch}
                onChange={(e) => setStaffForm({ ...staffForm, branch: e.target.value })}
                placeholder="Branş"
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
              <select
                value={staffForm.group}
                onChange={(e) => setStaffForm({ ...staffForm, group: e.target.value as typeof staffForm.group })}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                <option value="yonetim">Yönetim</option>
                <option value="ogretmen">Öğretmen</option>
                <option value="rehberlik">Rehberlik</option>
                <option value="personel">Personel</option>
              </select>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5" />
                {staffForm.photoUrl ? 'Fotoğrafı Değiştir' : 'Fotoğraf Yükle (Opsiyonel)'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    const url = await handleUploadAsset(f, 'image');
                    if (url) {
                      setStaffForm((p) => ({ ...p, photoUrl: url }));
                      setCropTarget({ kind: 'staff-form', url, transform: staffForm.imageTransform, aspectClass: 'aspect-square' });
                    }
                  }}
                />
              </label>
              {staffForm.photoUrl && (
                <button type="button" onClick={() => setCropTarget({ kind: 'staff-form', url: staffForm.photoUrl, transform: staffForm.imageTransform, aspectClass: 'aspect-square' })} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  Düzenle / Kırp
                </button>
              )}
              <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
                + Kadroya Ekle
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {content.staff.map((m) => (
              <div key={m.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  {m.photoUrl ? (
                    <img src={resolveAdminMediaUrl(m.photoUrl)} alt={m.name} className="h-10 w-10 rounded-full object-cover" style={{ objectPosition: String(m.imageTransform?.posX ?? 50) + '% ' + String(m.imageTransform?.posY ?? 50) + '%', transform: (m.imageTransform?.zoom && m.imageTransform.zoom !== 1) || m.imageTransform?.rotate ? 'scale(' + String(m.imageTransform?.zoom ?? 1) + ') rotate(' + String(m.imageTransform?.rotate ?? 0) + 'deg)' : undefined }} />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">
                      {m.name.slice(0, 2).toLocaleUpperCase('tr-TR')}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-slate-900">{m.name}</div>
                    <div className="truncate text-xs text-slate-500">{[m.role,m.branch].filter((value)=>value?.trim()).join(' · ')}</div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <label className="cursor-pointer rounded border border-slate-200 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 hover:bg-slate-50">
                    Değiştir
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        const url = await handleUploadAsset(f, 'image');
                        if (url) {
                          void onSaveSection('staff', content.staff.map((x) => (x.id === m.id ? { ...x, photoUrl: url } : x)));
                          setCropTarget({ kind: 'staff', id: m.id, url, transform: m.imageTransform, aspectClass: 'aspect-square' });
                        }
                      }}
                    />
                  </label>
                  {m.photoUrl && (
                    <>
                      <button
                        type="button"
                        onClick={() => setCropTarget({ kind: 'staff', id: m.id, url: m.photoUrl!, transform: m.imageTransform, aspectClass: 'aspect-square' })}
                        className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700"
                      >
                        Düzenle / Kırp
                      </button>
                      <button
                        type="button"
                        onClick={() => void onSaveSection('staff', content.staff.map((x) => (x.id === m.id ? { ...x, photoUrl: undefined, imageTransform: undefined } : x)))}
                        className="rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-medium text-red-700"
                      >
                        Kaldır
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => void onSaveSection('staff', content.staff.filter((x) => x.id !== m.id))}
                    className="ml-1 text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. AKADEMİK TAKVİM */}
      {activeTab === 'calendar' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isRequired('calendarEvents','title') && !evForm.title.trim()) return;
              void onSaveSection('calendarEvents', [
                ...content.calendarEvents,
                { id: generateId('ev'), ...evForm, title: evForm.title.trim(), location: evForm.location.trim() || undefined },
              ]);
              setEvForm({ ...evForm, title: '', location: '' });
              onNotify('Takvim etkinliği eklendi.');
            }}
            className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-5"
          >
            <input
              type="text"
              required={isRequired('calendarEvents','title')}
              value={evForm.title}
              onChange={(e) => setEvForm({ ...evForm, title: e.target.value })}
              placeholder="Etkinlik / Sınav adı"
              className="sm:col-span-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="date"
              required={isRequired('calendarEvents','date')}
              value={evForm.date}
              onChange={(e) => setEvForm({ ...evForm, date: e.target.value })}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input type="text" required={isRequired('calendarEvents','location')} value={evForm.location}
              onChange={e=>setEvForm({...evForm,location:e.target.value})} placeholder="Yer (isteğe bağlı)"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
            <select
              value={evForm.type}
              onChange={(e) => setEvForm({ ...evForm, type: e.target.value as CalendarEventType })}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              <option value="sinav">Sınav</option>
              <option value="etkinlik">Etkinlik</option>
              <option value="toren">Tören</option>
              <option value="toplanti">Toplantı</option>
              <option value="tatil">Tatil</option>
            </select>
            <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
              + Ekle
            </button>
          </form>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white overflow-hidden">
            {[...content.calendarEvents]
              .sort((a, b) => a.date.localeCompare(b.date))
              .map((ev) => (
                <div key={ev.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="flex items-center gap-3">
                    {ev.date?.trim() && <span className="tabular-nums rounded bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{ev.date}</span>}
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{ev.title}</div>
                      <div className="text-xs text-slate-500 capitalize">
                        {ev.type} {ev.location ? `· ${ev.location}` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSaveSection('calendarEvents', content.calendarEvents.filter((x) => x.id !== ev.id))}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* 9. PANSİYON YEMEK LİSTESİ */}
      {activeTab === 'dorm-menu' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {ALL_DAYS_TR.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setMenuDay(d);
                      const existing = content.dormMenus.find((m) => m.dayOfWeek === d);
                      if (existing) {
                        setMenuForm({
                          lunch: existing.lunch.join(', '),
                          lunchCalories: existing.lunchCalories ?? 800,
                        });
                      }
                    }}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                      menuDay === d ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {DAY_LABELS_TR[d]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    'pansiyon-yemek-listesi.csv',
                    objectsToCsv(
                      content.dormMenus as unknown as Record<string, unknown>[],
                      [
                        { key: 'dayOfWeek', header: 'gun' },
                        { key: 'lunch', header: 'ogle' },
                        { key: 'lunchCalories', header: 'ogle_kcal' },
                      ]
                    )
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
              >
                <Download className="h-3.5 w-3.5" /> CSV Dışa Aktar
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const splitList = (s: string) => s.split(/[,|]/).map((x) => x.trim()).filter(Boolean);
                const exists = content.dormMenus.find((m) => m.dayOfWeek === menuDay);
                const updated = {
                  id: exists?.id ?? `menu-${menuDay}`,
                  date: exists?.date ?? getIsoDateString(),
                  dayOfWeek: menuDay,
                  lunch: splitList(menuForm.lunch),
                  lunchCalories: Number.isFinite(menuForm.lunchCalories) ? menuForm.lunchCalories : undefined,
                };
                const next = exists
                  ? content.dormMenus.map((m) => (m.dayOfWeek === menuDay ? updated : m))
                  : [...content.dormMenus, updated];
                void onSaveSection('dormMenus', next);
                onNotify(`${DAY_LABELS_TR[menuDay]} yemek menüsü güncellendi.`);
              }}
              className="space-y-3"
            >
              {[
                { key: 'lunch', calKey: 'lunchCalories', label: 'Öğle Yemeği (virgülle ayırın)' },
              ].map((meal) => (
                <div key={meal.key} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <input
                    type="text"
                    value={menuForm[meal.key as 'lunch']}
                    onChange={(e) => setMenuForm({ ...menuForm, [meal.key]: e.target.value })}
                    placeholder={meal.label}
                    className="sm:col-span-9 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    required={isRequired('dormMenus','lunchCalories')}
                    value={menuForm[meal.calKey as 'lunchCalories']}
                    onChange={(e) => setMenuForm({ ...menuForm, [meal.calKey]: Number(e.target.value) })}
                    placeholder="kcal"
                    className="sm:col-span-3 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              ))}
              <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
                {DAY_LABELS_TR[menuDay]} Menüsünü Kaydet
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 10. PANSİYON NÖBETÇİLERİ */}
      {activeTab === 'dorm-duty' && (
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isRequired('dormDuties','teacher') && !ddutyForm.teacher.trim()) return;
              void onSaveSection('dormDuties', [
                ...content.dormDuties,
                { id: generateId('dduty'), ...ddutyForm, teacher: ddutyForm.teacher.trim() },
              ]);
              setDdutyForm({ ...ddutyForm, teacher: '' });
              onNotify('Pansiyon nöbeti eklendi.');
            }}
            className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-6"
          >
            <select
              value={ddutyForm.day}
              onChange={(e) => setDdutyForm({ ...ddutyForm, day: e.target.value as DayOfWeek })}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm"
            >
              {ALL_DAYS_TR.map((d) => (
                <option key={d} value={d}>{DAY_LABELS_TR[d]}</option>
              ))}
            </select>
            <input
              type="text"
              required={isRequired('dormDuties','teacher')}
              value={ddutyForm.teacher}
              onChange={(e) => setDdutyForm({ ...ddutyForm, teacher: e.target.value })}
              placeholder="Öğretmen / Belletmen"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required={isRequired('dormDuties','role')}
              value={ddutyForm.role}
              onChange={(e) => setDdutyForm({ ...ddutyForm, role: e.target.value })}
              placeholder="Görev"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={ddutyForm.floor}
              onChange={(e) => setDdutyForm({ ...ddutyForm, floor: e.target.value })}
              placeholder="Bölüm / Kat"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required={isRequired('dormDuties','shift')}
              value={ddutyForm.shift}
              onChange={(e) => setDdutyForm({ ...ddutyForm, shift: e.target.value })}
              placeholder="Saat"
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white">
              + Ekle
            </button>
          </form>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white overflow-hidden">
            {content.dormDuties.map((d) => (
              <div key={d.id} className="flex items-center justify-between px-5 py-2.5 text-sm">
                <div>
                  <span className="mr-2 rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {DAY_LABELS_TR[d.day]}
                  </span>
                  <span className="font-semibold text-slate-900">{d.teacher}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    {[d.role,d.floor,d.shift].filter((value)=>value?.trim()).join(' · ')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void onSaveSection('dormDuties', content.dormDuties.filter((x) => x.id !== d.id))}
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      {quickPaste&&<QuickPasteDialog title={info.title} example="Duyuruda her satır bir başlık; | işaretinden sonrası açıklama. Nöbette Alan | Öğretmen. Takvimde GG.AA.YYYY | Başlık. Yemekte her satır bir yemek." onClose={()=>setQuickPaste(false)} onAdd={async lines=>{
        if(activeTab==='announcements') await onSaveSection('announcements',[...content.announcements,...lines.map(line=>{const [title,...body]=line.split('|');return {id:generateId('ann'),title:title.trim(),body:body.join('|').trim(),priority:'normal' as const,category:'Genel',date:getIsoDateString(),active:true}})]);
        else if(activeTab==='duty') await onSaveSection('dutyTeachers',[...content.dutyTeachers,...lines.map(line=>{const [area,teacher]=line.split('|');if(!teacher?.trim())throw Error('Her nöbet satırını Alan | Öğretmen biçiminde yazın.');return {id:generateId('duty'),day:dutyDay,area:area.trim(),teacher:teacher.trim(),timeRange:'08:00 – 15:40'}})]);
        else if(activeTab==='dorm-menu') await onSaveSection('dormMenus',[...content.dormMenus,{id:generateId('menu'),date:getIsoDateString(),dayOfWeek:menuDay,lunch:lines.flatMap(x=>x.split(/[,;]/).map(s=>s.trim()).filter(Boolean))}]);
        else if(activeTab==='calendar') await onSaveSection('calendarEvents',[...content.calendarEvents,...lines.map(line=>{const [dateText,...title]=line.split('|');const date=parseFlexibleDate(dateText.trim());if(!date||!title.join('|').trim())throw Error('Takvim satırı GG.AA.YYYY | Başlık biçiminde olmalı.');return {id:generateId('event'),date,title:title.join('|').trim(),type:'etkinlik' as const}})]);
        onNotify('Yapıştırılan kayıtlar taslağa eklendi.');
      }}/>}
      {cropTarget && (
        <ImageCropModal
          imageUrl={cropTarget.url}
          initialTransform={cropTarget.transform}
          aspectClass={cropTarget.aspectClass}
          onSaveTransform={(transform) => {
            if (cropTarget.kind === 'photo' && cropTarget.id) {
              void onSaveSection('photos', content.photos.map((x) => (x.id === cropTarget.id ? { ...x, imageTransform: transform } : x)));
            } else if (cropTarget.kind === 'staff' && cropTarget.id) {
              void onSaveSection('staff', content.staff.map((x) => (x.id === cropTarget.id ? { ...x, imageTransform: transform } : x)));
            } else if (cropTarget.kind === 'staff-form') {
              setStaffForm((p) => ({ ...p, imageTransform: transform }));
            } else if (cropTarget.kind === 'announcement' && cropTarget.id) {
              void onSaveSection('announcements', content.announcements.map((x) => (x.id === cropTarget.id ? { ...x, imageTransform: transform } : x)));
            } else if (cropTarget.kind === 'announcement-form') {
              setAnnForm((p) => ({ ...p, imageTransform: transform }));
            }
            setCropTarget(null);
            onNotify('Görsel odak/ölçek ayarları kaydedildi.');
          }}
          onSaveCroppedFile={(newUrl, transform) => {
            if (cropTarget.kind === 'photo' && cropTarget.id) {
              void onSaveSection('photos', content.photos.map((x) => (x.id === cropTarget.id ? { ...x, imageUrl: newUrl, imageTransform: transform, fit: 'cover' } : x)));
            } else if (cropTarget.kind === 'staff' && cropTarget.id) {
              void onSaveSection('staff', content.staff.map((x) => (x.id === cropTarget.id ? { ...x, photoUrl: newUrl, imageTransform: transform } : x)));
            } else if (cropTarget.kind === 'staff-form') {
              setStaffForm((p) => ({ ...p, photoUrl: newUrl, imageTransform: transform }));
            } else if (cropTarget.kind === 'announcement' && cropTarget.id) {
              void onSaveSection('announcements', content.announcements.map((x) => (x.id === cropTarget.id ? { ...x, imageUrl: newUrl, imageTransform: transform, fit: 'cover' } : x)));
            } else if (cropTarget.kind === 'announcement-form') {
              setAnnForm((p) => ({ ...p, imageUrl: newUrl, imageTransform: transform }));
            }
            setCropTarget(null);
            onNotify('Kırpılmış yeni görsel kaydedildi.');
          }}
          onClose={() => setCropTarget(null)}
        />
      )}
    </div>
  );
}
