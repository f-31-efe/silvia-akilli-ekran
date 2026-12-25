import { useEffect, useRef, useState } from 'react';
import {HelpTip} from '../components/HelpTip';
import {CustomBlocksEditor} from '../components/CustomBlocksEditor';
import {ImageCropModal} from '../components/ImageCropModal';
import {api} from '../lib/api';
import {
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Move,
  Plus,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import {
  inspectLayout,
  alignLayout,
  GRID_COLS,
  GRID_ROWS,
  getThemeDefinition,
  WIDGET_CATALOG,
  type AppearanceConfig,
  type BoardSnapshot,
  type ContentData,
  type LayoutConfig,
  type WidgetConfig,
} from '@silvia/shared';

interface Props {
  snapshot: BoardSnapshot;
  onSaveLayout: (layout: LayoutConfig) => Promise<void>;
  onResetDefaults: () => Promise<void>;
  onPublish:()=>void;
  onUpdateAppearance: (patch: Partial<AppearanceConfig>) => Promise<void>;
  requiredFields?: AppearanceConfig['requiredFields'];
  onUpdateRequiredFields?: (value: NonNullable<AppearanceConfig['requiredFields']>) => Promise<void>;
}

type DragState = {
  id: string;
  mode: 'move' | 'resize';
  startX: number;
  startY: number;
  origX: number;
  origY: number;
  origW: number;
  origH: number;
  cellW: number;
  cellH: number;
};

export function LayoutBuilderPage({ snapshot, onSaveLayout, onResetDefaults,onPublish, onUpdateAppearance, requiredFields = {}, onUpdateRequiredFields }: Props) {
  const [layout, setLayout] = useState<LayoutConfig>(snapshot.layout);
  const [selectedId, setSelectedId] = useState<string | null>(
    snapshot.layout.widgets.find((w) => w.visible)?.id ?? snapshot.layout.widgets[0]?.id ?? null
  );
  const [tickerDraft, setTickerDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const past=useRef<LayoutConfig[]>([]), future=useRef<LayoutConfig[]>([]);
  const dragOriginal=useRef<LayoutConfig|null>(null);
  const [message,setMessage]=useState('');
  const [zoom,setZoom]=useState(100);
  const [showGuides,setShowGuides]=useState(true);
  const [cropPanelOpen,setCropPanelOpen]=useState(false);
  const [spacePan,setSpacePan]=useState(false);
  const scrollWrapRef=useRef<HTMLDivElement|null>(null);
  const panRef=useRef<{x:number;y:number;sl:number;st:number}|null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const layoutRef = useRef<LayoutConfig>(layout);
  layoutRef.current = layout;

  useEffect(() => {
    setLayout(snapshot.layout);
  }, [snapshot.layout]);

  const theme = getThemeDefinition(snapshot.appearance.themeId);
  const accent = snapshot.appearance.accentOverride?.trim() || theme.palette.accent;
  const cols = layout.cols || GRID_COLS;
  const rows = layout.rows || GRID_ROWS;

  const remember=(before:LayoutConfig)=>{
    past.current=[...past.current.slice(-49),structuredClone(before)];future.current=[];
  };
  const commitLayout = async (next: LayoutConfig,record=true) => {
    if(record) remember(layoutRef.current);
    setLayout(next);
    setSaving(true);
    try {
      await onSaveLayout(next);
    } finally {
      setSaving(false);
    }
  };

  // Pointer sürükle-bırak ve boyutlandırma
  useEffect(() => {
    if (!dragState) return;

    const onMove = (e: PointerEvent) => {
      const dxCells = Math.round((e.clientX - dragState.startX) / dragState.cellW);
      const dyCells = Math.round((e.clientY - dragState.startY) / dragState.cellH);

      setLayout((prev) => ({
        ...prev,
        widgets: prev.widgets.map((w) => {
          if (w.id !== dragState.id) return w;
          const meta = WIDGET_CATALOG.find((m) => m.type === w.type);
          const minW = meta?.minW ?? 2;
          const minH = meta?.minH ?? 2;

          if (dragState.mode === 'move') {
            const nx = Math.max(0, Math.min(cols - w.w, dragState.origX + dxCells));
            const ny = Math.max(0, Math.min(rows - w.h, dragState.origY + dyCells));
            return { ...w, x: nx, y: ny };
          } else {
            const nw = Math.max(minW, Math.min(cols - w.x, dragState.origW + dxCells));
            const nh = Math.max(minH, Math.min(rows - w.y, dragState.origH + dyCells));
            return { ...w, w: nw, h: nh };
          }
        }),
      }));
    };

    const onUp = () => {
      setDragState(null);
      if(dragOriginal.current && JSON.stringify(dragOriginal.current)!==JSON.stringify(layoutRef.current)) {
        remember(dragOriginal.current);void onSaveLayout(layoutRef.current);
      }
      dragOriginal.current=null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragState, cols, rows, onSaveLayout]);

  const startDrag = (e: React.PointerEvent, w: WidgetConfig, mode: 'move' | 'resize') => {
    e.stopPropagation();
    dragOriginal.current=structuredClone(layoutRef.current);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    setSelectedId(w.id);
    setDragState({
      id: w.id,
      mode,
      startX: e.clientX,
      startY: e.clientY,
      origX: w.x,
      origY: w.y,
      origW: w.w,
      origH: w.h,
      cellW: rect.width / cols,
      cellH: rect.height / rows,
    });
  };

  const updateWidget = (id: string, patch: Partial<WidgetConfig>) => {
    const next: LayoutConfig = {
      ...layout,
      widgets: layout.widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    };
    void commitLayout(next);
  };

  const shiftZ = (id: string, delta: number) => {
    const target = layout.widgets.find((w) => w.id === id);
    if (!target) return;
    updateWidget(id, { zIndex: Math.max(1, target.zIndex + delta) });
  };

  const issues=inspectLayout(layout);
  const problem=new Set([...issues.overlapping,...issues.outside]);
  const undo=()=>{
    const previous=past.current.pop();if(!previous)return;
    future.current.push(structuredClone(layoutRef.current));void commitLayout(previous,false);setMessage('Değişiklik geri alındı.');
  };
  const redo=()=>{
    const next=future.current.pop();if(!next)return;
    past.current.push(structuredClone(layoutRef.current));void commitLayout(next,false);setMessage('Değişiklik yinelendi.');
  };
  const fix=()=>{
    const next=alignLayout(layoutRef.current);
    if(!next || inspectLayout(next).outside.length || inspectLayout(next).overlapping.length) {
      setMessage('Kartlar bu tuvale sığmıyor. Bazı kartları gizleyin.');return;
    }
    void commitLayout(next);setMessage('Tüm paneller dengeli hizalandı.');
  };
  const fixCompact=()=>{
    const active=[...layoutRef.current.widgets.filter(w=>w.visible)].sort((a,b)=>a.y-b.y||a.x-b.x);
    let cx=0,cy=0,rowH=0;
    const placed=new Map<string,WidgetConfig>();
    for(const w of active){
      const ww=Math.min(cols,w.w),hh=Math.min(rows,w.h);
      if(cx+ww>cols){cx=0;cy=Math.min(rows-hh,cy+rowH);rowH=0;}
      placed.set(w.id,{...w,x:cx,y:Math.min(rows-hh,cy),w:ww,h:hh});
      cx+=ww;rowH=Math.max(rowH,hh);
    }
    void commitLayout({...layoutRef.current,widgets:layoutRef.current.widgets.map(w=>placed.get(w.id)??w)});
    setMessage('Kartlar boşluksuz sıkıştırıldı.');
  };
  const fixEqualGrid=()=>{
    const active=layoutRef.current.widgets.filter(w=>w.visible);
    if(!active.length)return;
    const perRow=Math.ceil(Math.sqrt(active.length));
    const numRows=Math.ceil(active.length/perRow);
    const cellW=Math.max(1,Math.floor(cols/perRow));
    const cellH=Math.max(1,Math.floor(rows/numRows));
    const placed=new Map<string,WidgetConfig>();
    active.forEach((w,i)=>{
      const cIdx=i%perRow,rIdx=Math.floor(i/perRow);
      placed.set(w.id,{...w,x:cIdx*cellW,y:rIdx*cellH,w:cellW,h:cellH});
    });
    void commitLayout({...layoutRef.current,widgets:layoutRef.current.widgets.map(w=>placed.get(w.id)??w)});
    setMessage('Kartlar eşit dağıtıldı.');
  };
  const matchSelectedSize=(axis:'w'|'h')=>{
    if(!selectedId)return;
    const sel=layoutRef.current.widgets.find(w=>w.id===selectedId);
    if(!sel)return;
    void commitLayout({...layoutRef.current,widgets:layoutRef.current.widgets.map(w=>w.visible?{...w,[axis]:sel[axis],x:Math.min(w.x,cols-(axis==='w'?sel.w:w.w)),y:Math.min(w.y,rows-(axis==='h'?sel.h:w.h))}:w)});
    setMessage(axis==='w'?'Tüm görünür kartlar aynı genişliğe getirildi.':'Tüm görünür kartlar aynı yüksekliğe getirildi.');
  };

  useEffect(()=>{
    const kd=(e:KeyboardEvent)=>{if(e.code==='Space'&&!['INPUT','TEXTAREA','SELECT'].includes((e.target as HTMLElement)?.tagName||''))setSpacePan(true);};
    const ku=(e:KeyboardEvent)=>{if(e.code==='Space')setSpacePan(false);};
    window.addEventListener('keydown',kd);window.addEventListener('keyup',ku);
    return()=>{window.removeEventListener('keydown',kd);window.removeEventListener('keyup',ku);};
  },[]);
  const selected = layout.widgets.find((w) => w.id === selectedId) ?? null;
  const selectedFieldSettings: Partial<Record<WidgetConfig['type'], { section: keyof ContentData; fields: { id: string; label: string }[] }>> = {
    announcements:{section:'announcements',fields:[{id:'title',label:'Başlık'},{id:'body',label:'Açıklama'},{id:'date',label:'Tarih'}]},
    news:{section:'news',fields:[{id:'title',label:'Başlık'},{id:'summary',label:'Özet'},{id:'date',label:'Tarih'}]},
    staff:{section:'staff',fields:[{id:'name',label:'Ad soyad'},{id:'role',label:'Görev'},{id:'branch',label:'Branş'},{id:'photoUrl',label:'Fotoğraf'}]},
    'dorm-menu':{section:'dormMenus',fields:[{id:'date',label:'Tarih'},{id:'lunch',label:'Öğle menüsü'},{id:'lunchCalories',label:'Kalori'}]},
    'dorm-duty':{section:'dormDuties',fields:[{id:'teacher',label:'Öğretmen'},{id:'role',label:'Görev'},{id:'shift',label:'Vardiya'}]},
    'duty-teachers':{section:'dutyTeachers',fields:[{id:'area',label:'Kat / Bölüm'},{id:'teacher',label:'Öğretmen'},{id:'timeRange',label:'Saat aralığı'}]},
    calendar:{section:'calendarEvents',fields:[{id:'title',label:'Etkinlik adı'},{id:'date',label:'Tarih'},{id:'location',label:'Yer'}]},
    photos:{section:'photos',fields:[{id:'title',label:'Başlık'},{id:'caption',label:'Açıklama'}]},
    videos:{section:'videos',fields:[{id:'title',label:'Başlık'},{id:'description',label:'Açıklama'}]},
    'live-schedule':{section:'lessons',fields:[{id:'className',label:'Sınıf'},{id:'subject',label:'Ders'},{id:'teacher',label:'Öğretmen'}]},
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!selectedId || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT','TEXTAREA','SELECT'].includes(target.tagName)) return;
      const current = layoutRef.current.widgets.find((w) => w.id === selectedId);
      if (!current) return;
      event.preventDefault();
      const step = event.shiftKey ? 0.5 : 1;
      const dx = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0;
      const dy = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0;
      const next = { ...layoutRef.current, widgets: layoutRef.current.widgets.map((w) => w.id === selectedId
        ? { ...w, x: Math.max(0, Math.min(cols - w.w, w.x + dx)), y: Math.max(0, Math.min(rows - w.h, w.y + dy)) } : w) };
      void commitLayout(next);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedId, cols, rows, onSaveLayout]);

  const setGridResolution = (nextCols: number) => {
    const nextRows = Math.round(nextCols * 2 / 3);
    const sx = nextCols / cols;
    const sy = nextRows / rows;
    const next = { ...layoutRef.current, cols: nextCols, rows: nextRows, widgets: layoutRef.current.widgets.map((w) => {
      const wWidth = Math.max(1, Math.min(nextCols, Math.round(w.w * sx)));
      const wHeight = Math.max(1, Math.min(nextRows, Math.round(w.h * sy)));
      return { ...w, x: Math.max(0, Math.min(nextCols - wWidth, Math.round(w.x * sx))), y: Math.max(0, Math.min(nextRows - wHeight, Math.round(w.y * sy))), w: wWidth, h: wHeight };
    }) };
    void commitLayout(next);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Görsel Düzenleyici (16:9 Tuval)</h2>
          <p className="text-xs text-slate-500">
            Modülleri sürükleyerek taşıyın, sağ alt köşeden boyutlandırın. Değişiklikler taslağa otomatik kaydedilir.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {saving && <span className="text-xs text-slate-500">Kaydediliyor…</span>}
          <button
            type="button"
            onClick={() => void onResetDefaults()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Varsayılan Düzene Dön
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        <button className="rounded border px-3 py-2" onClick={undo}>Geri Al</button>
        <button className="rounded border px-3 py-2" onClick={redo}>Yinele</button>
        <button className="rounded bg-slate-900 px-3 py-2 text-white" onClick={fix}>Dengeli Hizala <HelpTip text="Kartları ızgaraya dizer ve çakışma ile taşmaları gidermeye çalışır."/></button>
        <button className="rounded border px-2.5 py-2" onClick={fixCompact}>Boşluksuz Sıkıştır</button>
        <button className="rounded border px-2.5 py-2" onClick={fixEqualGrid}>Eşit Dağıt</button>
        <button className="rounded border px-2.5 py-2" onClick={()=>matchSelectedSize('w')}>Aynı Genişlik</button>
        <button className="rounded border px-2.5 py-2" onClick={()=>matchSelectedSize('h')}>Aynı Yükseklik</button>
        <button className="rounded border px-3 py-2" onClick={()=>document.getElementById('saved-presets')?.scrollIntoView()}>Şablonlar <HelpTip text="Hazır düzeni önizleyip uygulayabilir veya kendi düzeninizi kaydedebilirsiniz."/></button>
        <button className="rounded border px-3 py-2" onClick={()=>void commitLayout(layoutRef.current,false)}>Taslağı Kaydet</button>
        <button className="rounded bg-blue-700 px-3 py-2 text-white" onClick={onPublish}>Ekranlara Yayınla</button>
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
        <span className="font-semibold text-slate-700">Tuval yakınlaştırma</span>
        {[25,50,75,100,150,200].map((value) => <button key={value} type="button" onClick={() => setZoom(value)} className={`rounded border px-2 py-1 ${zoom===value?'border-blue-600 bg-blue-50 text-blue-700':'border-slate-200'}`}>%{value}</button>)}
        <button type="button" onClick={() => setZoom(100)} className="rounded border px-2 py-1">Ekrana Sığdır</button>
        <input aria-label="Tuval yakınlaştırma yüzdesi" type="range" min={25} max={200} step={5} value={zoom} onChange={e=>setZoom(Number(e.target.value))} />
        <span className="tabular-nums">%{zoom}</span>
        <span className="mx-1 h-5 border-l" />
        <span className="font-semibold text-slate-700">Izgara</span>
        {[12,16,24].map((value) => <button key={value} type="button" onClick={() => setGridResolution(value)} className={`rounded border px-2 py-1 ${cols===value?'border-blue-600 bg-blue-50 text-blue-700':'border-slate-200'}`}>{value} sütun</button>)}
        <label className="inline-flex items-center gap-1.5"><input type="checkbox" checked={showGuides} onChange={e=>setShowGuides(e.target.checked)} />Kılavuz çizgileri</label>
        <label className="inline-flex items-center gap-1.5">Dış boşluk (px)<input type="number" min={0} max={48} value={snapshot.appearance.gapPx} onChange={e=>void onUpdateAppearance({gapPx:Math.max(0,Math.min(48,Number(e.target.value)))})} className="w-16 rounded border px-1.5 py-1" /></label>
        <label className="inline-flex items-center gap-1.5">İç boşluk (px)<input type="number" min={0} max={48} value={snapshot.appearance.cardPaddingPx} onChange={e=>void onUpdateAppearance({cardPaddingPx:Math.max(0,Math.min(48,Number(e.target.value)))})} className="w-16 rounded border px-1.5 py-1" /></label>
      </div>
      {(problem.size>0 || message) && <div role="status" className={`rounded-lg border p-3 text-sm ${problem.size?'border-orange-400 bg-orange-50 text-orange-900':'bg-green-50 text-green-900'}`}>
        {problem.size>0 ? [issues.overlapping.length && `${issues.overlapping.length} kart çakışıyor`,
          issues.outside.length && `${issues.outside.length} kart ekran dışına taşıyor`].filter(Boolean).join(' · ') : message}
      </div>}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Sol/Orta: İnteraktif 12x8 Tuval */}
        <div className="space-y-4 xl:col-span-8">
          <div
            ref={scrollWrapRef}
            onPointerDown={(e)=>{if(spacePan||e.button===1){e.preventDefault();panRef.current={x:e.clientX,y:e.clientY,sl:scrollWrapRef.current?.scrollLeft??0,st:scrollWrapRef.current?.scrollTop??0};(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);}}}
            onPointerMove={(e)=>{if(!panRef.current||!scrollWrapRef.current)return;scrollWrapRef.current.scrollLeft=panRef.current.sl-(e.clientX-panRef.current.x);scrollWrapRef.current.scrollTop=panRef.current.st-(e.clientY-panRef.current.y);}}
            onPointerUp={()=>{panRef.current=null;}}
            className={`overflow-auto rounded-xl border border-slate-300 bg-slate-900 p-3 shadow-sm ${spacePan?'cursor-grab active:cursor-grabbing':''}`}
          >
            {/* Üst bilgi çubuğu simülasyonu */}
            {layout.header.visible && (
              <div
                className="mb-2 flex items-center justify-between rounded-md px-3 py-1.5 text-xs"
                style={{
                  backgroundColor: theme.palette.headerBg,
                  color: theme.palette.headerText,
                  borderBottom: `2px solid ${accent}`,
                }}
              >
                <span className="font-semibold">{snapshot.branding.schoolName}</span>
                <span className="tabular-nums opacity-80">Üst Bilgi Çubuğu · {layout.header.heightPx}px</span>
              </div>
            )}

            {/* 12x8 Grid tuvali */}
            <div
              ref={canvasRef}
              className="relative aspect-video select-none rounded-md"
              style={{
                width: `${zoom}%`,
                backgroundColor: theme.palette.bg,
                backgroundImage: showGuides ? (dragState ? 'linear-gradient(to right, rgba(37,99,235,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(37,99,235,0.5) 1px, transparent 1px)' :
                    'linear-gradient(to right, rgba(100,116,139,0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(100,116,139,0.18) 1px, transparent 1px)') : undefined,
                backgroundSize: `${100 / cols}% ${100 / rows}%`,
              }}
            >
              {layout.widgets
                .filter((w) => w.visible)
                .sort((a, b) => a.zIndex - b.zIndex)
                .map((w) => {
                  const isSelected = w.id === selectedId;
                  return (
                    <div
                      key={w.id}
                      onPointerDown={(e) => startDrag(e, w, 'move')}
                      className={`absolute flex flex-col justify-between overflow-hidden rounded-lg border p-2 transition-shadow cursor-grab active:cursor-grabbing ${
                        isSelected ? 'ring-2 ring-blue-500 shadow-lg' : 'hover:border-blue-400'
                      }`}
                      style={{
                        left: `${(w.x / cols) * 100}%`,
                        top: `${(w.y / rows) * 100}%`,
                        width: `${(w.w / cols) * 100}%`,
                        height: `${(w.h / rows) * 100}%`,
                        zIndex: w.zIndex + (isSelected ? 20 : 0),
                        backgroundColor: theme.palette.surface,
                        borderColor: problem.has(w.id) ? '#ea580c' : isSelected ? '#2563EB' : theme.palette.borderStrong,
                        borderWidth:problem.has(w.id)?3:1,
                        color: theme.palette.textPrimary,
                      }}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-[11px] font-bold leading-tight truncate">
                            <Move className="h-3 w-3 shrink-0 opacity-50" />
                            <span className="truncate">{w.title}</span>
                          </div>
                          <div
                            className="mt-0.5 tabular-nums text-[9px]"
                            style={{ color: theme.palette.textMuted }}
                          >
                            {w.w}×{w.h} · ({w.x},{w.y}) · z:{w.zIndex}
                          </div>
                        </div>
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => updateWidget(w.id, { visible: false })}
                          title="Gizle"
                          className="rounded p-0.5 opacity-60 hover:bg-slate-200 hover:opacity-100"
                        >
                          <EyeOff className="h-3 w-3 text-slate-700" />
                        </button>
                      </div>

                      {isSelected && <div className="flex flex-wrap gap-1" onPointerDown={e=>e.stopPropagation()}>
                        {([['Küçük',3,2],['Orta',4,3],['Geniş',6,3],['Tam Satır',cols,2]] as const).map(([label,ww,hh])=>
                          <button key={label} className="rounded bg-slate-200 px-1 text-[9px] text-slate-900" onClick={()=>
                            updateWidget(w.id,{w:Math.min(ww,cols),h:Math.min(hh,rows),x:Math.min(w.x,cols-Math.min(ww,cols)),y:Math.min(w.y,rows-Math.min(hh,rows))})}>{label}</button>)}
                      </div>}
                      <div className="flex items-center justify-between">
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-medium"
                          style={{ backgroundColor: theme.palette.accentSoft, color: accent }}
                        >
                          {WIDGET_CATALOG.find((m) => m.type === w.type)?.label}
                        </span>

                        {/* Boyutlandırma tutamacı */}
                        <div
                          onPointerDown={(e) => startDrag(e, w, 'resize')}
                          title="Boyutlandırmak için sürükleyin"
                          className="h-3.5 w-3.5 cursor-nwse-resize rounded-sm border-b-2 border-r-2 border-blue-600"
                        />
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Alt kayan yazı simülasyonu */}
            {layout.footer.visible && (
              <div
                className="mt-2 flex items-center justify-between rounded-md px-3 py-1 text-[10px]"
                style={{
                  backgroundColor: theme.palette.tickerBg,
                  color: theme.palette.tickerText,
                }}
              >
                <span className="truncate">{layout.footer.items[0] || 'Kayan yazı bandı'}</span>
                <span className="opacity-70">{layout.footer.items.length} mesaj</span>
              </div>
            )}
          </div>

          {/* Üst ve Alt Bilgi Çubuğu Ayarları */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Üst Bilgi Çubuğu</h3>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={layout.header.visible}
                    onChange={(e) =>
                      void commitLayout({
                        ...layout,
                        header: { ...layout.header, visible: e.target.checked },
                      })
                    }
                  />
                  Göster
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {[
                  ['showLogo', 'Okul Logosu'],
                  ['showSchoolName', 'Okul Adı'],
                  ['showClock', 'Canlı Saat'],
                  ['showDate', 'Tarih'],
                  ['showBellCountdown', 'Ders Geri Sayım'],
                  ['showSubtitle', 'Alt Başlık'],
                ].map(([key, label]) => (
                  <label key={key} className="inline-flex items-center gap-1.5 text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(layout.header[key as keyof typeof layout.header])}
                      onChange={(e) =>
                        void commitLayout({
                          ...layout,
                          header: { ...layout.header, [key]: e.target.checked },
                        })
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
              <input
                type="text"
                value={layout.header.subtitleText}
                onChange={(e) =>
                  setLayout({ ...layout, header: { ...layout.header, subtitleText: e.target.value } })
                }
                onBlur={() => void commitLayout(layout)}
                placeholder="Üst çubuk alt başlığı"
                className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-blue-500"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">Alt Kayan Yazı (Ticker)</h3>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={layout.footer.visible}
                    onChange={(e) =>
                      void commitLayout({
                        ...layout,
                        footer: { ...layout.footer, visible: e.target.checked },
                      })
                    }
                  />
                  Göster
                </label>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tickerDraft}
                  onChange={(e) => setTickerDraft(e.target.value)}
                  placeholder="Yeni kayan yazı mesajı..."
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs outline-none focus:border-blue-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!tickerDraft.trim()) return;
                    void commitLayout({
                      ...layout,
                      footer: { ...layout.footer, items: [...layout.footer.items, tickerDraft.trim()] },
                    });
                    setTickerDraft('');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ekle
                </button>
              </div>
              <ul className="max-h-28 space-y-1.5 overflow-y-auto pr-1">
                {layout.footer.items.map((txt, idx) => (
                  <li
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <span className="truncate">{txt}</span>
                    <button
                      type="button"
                      onClick={() =>
                        void commitLayout({
                          ...layout,
                          footer: {
                            ...layout.footer,
                            items: layout.footer.items.filter((_, i) => i !== idx),
                          },
                        })
                      }
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
              <label className="block text-[11px] text-slate-500">
                Akış hızı (saniye): <strong>{layout.footer.speedSeconds}s</strong>
                <input
                  type="range"
                  min={16}
                  max={80}
                  value={layout.footer.speedSeconds}
                  onChange={(e) =>
                    void commitLayout({
                      ...layout,
                      footer: { ...layout.footer, speedSeconds: Number(e.target.value) },
                    })
                  }
                  className="mt-1 w-full"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Sağ Panel: Modül Listesi + Seçili Modül Özellikleri */}
        <div className="space-y-4 xl:col-span-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">Ekran Modülleri</h3>
            <ul className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
              {layout.widgets.map((w) => {
                const active = w.id === selectedId;
                return (
                  <li
                    key={w.id}
                    onClick={() => setSelectedId(w.id)}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition ${
                      active
                        ? 'border-blue-500 bg-blue-50/70'
                        : 'border-slate-100 bg-slate-50 hover:border-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-slate-800">{w.title.trim() || WIDGET_CATALOG.find((m) => m.type === w.type)?.label || 'Panel'}</div>
                      <div className="text-[10px] text-slate-500">
                        {WIDGET_CATALOG.find((m) => m.type === w.type)?.label} · {w.w}×{w.h}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        updateWidget(w.id, { visible: !w.visible });
                      }}
                      className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-semibold ${
                        w.visible
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {w.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      {w.visible ? 'Açık' : 'Gizli'}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {selected && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Seçili Modül Ayarları</h3>
              <div className="flex flex-wrap gap-2 text-xs">
                <button className="rounded border px-2 py-1" onClick={()=>updateWidget(selected.id,{y:Math.max(0,selected.y-1)})}>Yukarı</button>
                <button className="rounded border px-2 py-1" onClick={()=>updateWidget(selected.id,{y:Math.max(0,Math.min(rows-selected.h,selected.y+1))})}>Aşağı</button>
                <button className="rounded border px-2 py-1" onClick={()=>updateWidget(selected.id,{w:Math.min(cols-selected.x,selected.w+1)})}>Genişlet</button>
                <button className="rounded border px-2 py-1" onClick={()=>updateWidget(selected.id,{visible:false})}>Gizle</button>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600">Kart Başlığı</label>
                <input
                  type="text"
                  value={selected.title}
                  onChange={(e) => updateWidget(selected.id, { title: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-4 gap-2 text-xs">
                {(['x', 'y', 'w', 'h'] as const).map((field) => (
                  <label key={field} className="block text-slate-500 uppercase">
                    {({x:'X (sütun)',y:'Y (satır)',w:'Genişlik',h:'Yükseklik'} as const)[field]}
                    <input
                      type="number"
                      min={field === 'x' || field === 'y' ? 0 : 1}
                      max={field === 'x' ? cols-selected.w : field === 'y' ? rows-selected.h : field === 'w' ? cols-selected.x : rows-selected.y}
                      step={0.5}
                      value={selected[field]}
                      onChange={(e) => {
                        const value=Number(e.target.value); if (!Number.isFinite(value)) return;
                        const max=field==='x'?cols-selected.w:field==='y'?rows-selected.h:field==='w'?cols-selected.x:rows-selected.y;
                        updateWidget(selected.id,{[field]:Math.max(field==='x'||field==='y'?0:1,Math.min(max,value))});
                      }}
                      className="mt-1 w-full rounded border border-slate-200 px-2 py-1 text-slate-900"
                    />
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                <label className="flex items-center gap-2"><input type="checkbox" checked={selected.settings?.showTitle !== false} onChange={e=>updateWidget(selected.id,{settings:{...selected.settings,showTitle:e.target.checked}})} />Panel başlığını göster</label>
                <label className="flex items-center gap-2"><input type="checkbox" checked={selected.settings?.showIcon !== false} onChange={e=>updateWidget(selected.id,{settings:{...selected.settings,showIcon:e.target.checked}})} />Başlık ikonunu göster</label>
                <label className="text-slate-600">Yazı ölçeği · %{Math.round((selected.settings?.fontScale ?? 1)*100)}<input type="range" min={0.8} max={1.4} step={0.05} value={selected.settings?.fontScale ?? 1} onChange={e=>updateWidget(selected.id,{settings:{...selected.settings,fontScale:Number(e.target.value)}})} className="mt-1 w-full" /></label>
                <label className="text-slate-600">Zemin opaklığı · %{selected.settings?.backgroundOpacity ?? 100}<input type="range" min={35} max={100} step={5} value={selected.settings?.backgroundOpacity ?? 100} onChange={e=>updateWidget(selected.id,{settings:{...selected.settings,backgroundOpacity:Number(e.target.value)}})} className="mt-1 w-full" /></label>
                <label className="text-slate-600">İç boşluk (px)<input type="number" min={0} max={48} value={selected.settings?.paddingPx ?? snapshot.appearance.cardPaddingPx} onChange={e=>updateWidget(selected.id,{settings:{...selected.settings,paddingPx:Math.max(0,Math.min(48,Number(e.target.value)))}})} className="mt-1 w-full rounded border p-1" /></label>
                <label className="text-slate-600">Panel aralığı (px)<input type="number" min={0} max={32} value={selected.settings?.gapPx ?? snapshot.appearance.gapPx} onChange={e=>updateWidget(selected.id,{settings:{...selected.settings,gapPx:Math.max(0,Math.min(32,Number(e.target.value)))}})} className="mt-1 w-full rounded border p-1" /></label>
                <label className="col-span-2 flex items-center gap-2 text-slate-600">Panel vurgu rengi <input type="color" value={selected.settings?.accentOverride || accent} onChange={e=>updateWidget(selected.id,{settings:{...selected.settings,accentOverride:e.target.value}})} /><button type="button" className="underline" onClick={()=>updateWidget(selected.id,{settings:{...selected.settings,accentOverride:undefined}})}>Varsayılanı kullan</button></label>
              </div>
              {selectedFieldSettings[selected.type] && onUpdateRequiredFields && <div className="rounded-lg border border-slate-200 p-3">
                <h4 className="text-xs font-semibold">Alan Ayarları <HelpTip text="Bu modülün içerik kayıtlarında hangi alanların boş bırakılamayacağını seçin."/></h4>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                  {selectedFieldSettings[selected.type]!.fields.map((field)=>{
                    const section=selectedFieldSettings[selected.type]!.section;
                    const checked=(requiredFields[section]??[]).includes(field.id);
                    return <label key={field.id} className="flex items-center gap-1.5"><input type="checkbox" checked={checked} onChange={e=>{
                      const current=requiredFields[section]??[];
                      const next=e.target.checked?[...current,field.id]:current.filter((id)=>id!==field.id);
                      void onUpdateRequiredFields({...requiredFields,[section]:next});
                    }}/>{field.label}</label>;
                  })}
                </div>
              </div>}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftZ(selected.id, 1)}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50"
                >
                  <ArrowUp className="h-3.5 w-3.5" /> Öne Al (z+1)
                </button>
                <button
                  type="button"
                  onClick={() => shiftZ(selected.id, -1)}
                  className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50"
                >
                  <ArrowDown className="h-3.5 w-3.5" /> Arkaya Al (z-1)
                </button>
              </div>

              {selected.type !== 'photos' && selected.type !== 'videos' && <div className="space-y-2 text-xs">
                <label className="block text-xs text-slate-600">Otomatik kaydırma
                  <select className="mt-1 w-full rounded border p-2" value={selected.settings?.autoScroll == null ? 'default' : selected.settings.autoScroll ? 'on' : 'off'}
                    onChange={e=>updateWidget(selected.id,{settings:{...selected.settings,autoScroll:e.target.value==='default'?undefined:e.target.value==='on'}})}>
                    <option value="default">Varsayılanı kullan</option><option value="on">Açık</option><option value="off">Kapalı</option>
                  </select>
                </label>
                <label className="block text-xs text-slate-600">Kaydırma hızı
                  <select className="mt-1 w-full rounded border p-2" value={selected.settings?.scrollSpeed??'default'}
                    onChange={e=>updateWidget(selected.id,{settings:{...selected.settings,scrollSpeed:e.target.value==='default'?undefined:e.target.value as 'slow'|'medium'|'fast'}})}>
                    <option value="default">Varsayılanı kullan</option><option value="slow">Yavaş</option><option value="medium">Orta</option><option value="fast">Hızlı</option>
                  </select>
                </label>
                {selected.type==='live-schedule'&&<label className="text-xs">Ders görünümü <HelpTip text="Izgara kartları, Liste sınıfları hizalı satırlar halinde gösterir."/><select className="w-full rounded border p-2" value={selected.settings?.lessonView??'grid'}
                  onChange={e=>updateWidget(selected.id,{settings:{...selected.settings,lessonView:e.target.value as 'grid'|'list'}})}>
                  <option value="grid">Kart ızgara</option><option value="list">Liste (otomatik kaydırmalı)</option>
                </select></label>}
                {selected.type==='staff'&&<div className="space-y-2">
                  <label className="block text-xs">Kadro görünümü
                    <select className="mt-1 w-full rounded border p-2" value={selected.settings?.staffView??'list'}
                      onChange={e=>updateWidget(selected.id,{settings:{...selected.settings,staffView:e.target.value as 'list'|'slide'}})}>
                      <option value="list">Liste</option><option value="slide">Slayt</option>
                    </select>
                  </label>
                  {selected.settings?.staffView==='slide'&&<label className="block text-xs">Slayt başına kart sayısı (1–4)
                    <select className="mt-1 w-full rounded border p-2" value={selected.settings?.staffCardsPerSlide??2}
                      onChange={e=>updateWidget(selected.id,{settings:{...selected.settings,staffCardsPerSlide:Number(e.target.value)}})}>
                      {[1,2,3,4].map(n=><option key={n} value={n}>{n} kart</option>)}
                    </select>
                  </label>}
                </div>}
              </div>}
              {(selected.type === 'announcements' ||
                selected.type === 'photos' ||
                selected.type === 'news' ||
                selected.type === 'staff') && (
                <label className="block text-xs text-slate-600">
                  Geçiş süresi (saniye): <strong>{selected.settings?.intervalSeconds ?? 7}s</strong>
                  <input
                    type="range"
                    min={3}
                    max={25}
                    value={selected.settings?.intervalSeconds ?? 7}
                    onChange={(e) =>
                      updateWidget(selected.id, {
                        settings: { ...selected.settings, intervalSeconds: Number(e.target.value) },
                      })
                    }
                    className="mt-1 w-full"
                  />
                </label>
              )}

              {selected.type === 'videos' && (
                <div className="flex gap-4 text-xs text-slate-700">
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={selected.settings?.muted ?? true}
                      onChange={(e) =>
                        updateWidget(selected.id, {
                          settings: { ...selected.settings, muted: e.target.checked },
                        })
                      }
                    />
                    Sessiz Oynat
                  </label>
                  <label className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={selected.settings?.loop ?? true}
                      onChange={(e) =>
                        updateWidget(selected.id, {
                          settings: { ...selected.settings, loop: e.target.checked },
                        })
                      }
                    />
                    Döngü
                  </label>
                </div>
              )}

              {selected.type === 'dorm-menu' && (
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={selected.settings?.showCalories ?? true}
                    onChange={(e) =>
                      updateWidget(selected.id, {
                        settings: { ...selected.settings, showCalories: e.target.checked },
                      })
                    }
                  />
                  Kalori bilgisini göster
                </label>
              )}

              <CustomBlocksEditor
                blocks={selected.settings?.customBlocks ?? []}
                onChange={(customBlocks) =>
                  updateWidget(selected.id, {
                    settings: { ...selected.settings, customBlocks },
                  })
                }
              />

              <div className="space-y-2 rounded-lg border border-slate-200 p-3 text-xs">
                <div className="font-semibold text-slate-800">Panel Görseli (Arka Plan)</div>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-medium hover:bg-slate-100">
                    {selected.settings?.panelImageUrl ? 'Değiştir' : 'Görsel Ekle'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        const asset = await api.uploadMedia(f, 'image');
                        updateWidget(selected.id, {
                          settings: { ...selected.settings, panelImageUrl: asset.url, panelImageOpacity: selected.settings?.panelImageOpacity ?? 0.2 },
                        });
                        setCropPanelOpen(true);
                      }}
                    />
                  </label>
                  {selected.settings?.panelImageUrl && (
                    <>
                      <button type="button" onClick={() => setCropPanelOpen(true)} className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1.5 font-medium text-blue-700">Kırp / Odak</button>
                      <button type="button" onClick={() => updateWidget(selected.id, { settings: { ...selected.settings, panelImageUrl: undefined } })} className="rounded border border-red-200 bg-red-50 px-2.5 py-1.5 font-medium text-red-700">Kaldır</button>
                    </>
                  )}
                </div>
                {selected.settings?.panelImageUrl && (
                  <label className="block text-slate-600">
                    Opaklık · %{Math.round((selected.settings.panelImageOpacity ?? 0.2) * 100)}
                    <input type="range" min={0.05} max={1} step={0.05} value={selected.settings.panelImageOpacity ?? 0.2}
                      onChange={(e) => updateWidget(selected.id, { settings: { ...selected.settings, panelImageOpacity: Number(e.target.value) } })} className="mt-1 w-full" />
                  </label>
                )}
              </div>
              {cropPanelOpen && selected.settings?.panelImageUrl && (
                <ImageCropModal
                  imageUrl={selected.settings.panelImageUrl}
                  initialTransform={selected.settings.panelImageTransform}
                  onSaveTransform={(panelImageTransform) => {
                    updateWidget(selected.id, { settings: { ...selected.settings, panelImageTransform } });
                    setCropPanelOpen(false);
                  }}
                  onSaveCroppedFile={(panelImageUrl, panelImageTransform) => {
                    updateWidget(selected.id, { settings: { ...selected.settings, panelImageUrl, panelImageTransform } });
                    setCropPanelOpen(false);
                  }}
                  onClose={() => setCropPanelOpen(false)}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
