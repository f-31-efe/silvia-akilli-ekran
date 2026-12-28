import { useState } from 'react';
import { Check, Upload } from 'lucide-react';
import {
  FONT_OPTIONS,
  THEME_LIST,
  resolveVisualEffects,
  type AppearanceConfig,
  type BackgroundStyle,
  type BoardSnapshot,
  type BrandingConfig,
  type FontFamilyId,
  type ThemeId,
  type SurfaceMaterial,
} from '@silvia/shared';
import { api, resolveAdminMediaUrl } from '../lib/api';
import {LocalAiStatus} from '../components/LocalAiStatus';
import {HelpTip} from '../components/HelpTip';
import { BoardPreview } from '../components/BoardPreview';

interface Props {
  snapshot: BoardSnapshot;
  onClearContent:()=>Promise<void>;
  onUpdateAppearance: (patch: Partial<AppearanceConfig>) => Promise<void>;
  onUpdateBranding: (patch: Partial<BrandingConfig>) => Promise<void>;
  onNotify: (msg: string, isError?: boolean) => void;
}

const BG_STYLES: { id: BackgroundStyle; label: string }[] = [
  { id: 'solid', label: 'Düz Zemin' },
  { id: 'tinted-frame', label: 'Kurumsal Ton' },
  { id: 'subtle-grid', label: 'İnce Izgara' },
  { id: 'soft-dots', label: 'Hafif Nokta' },
  { id: 'school-photo', label: 'Okul Fotoğrafı' },
  { id: 'custom-gradient', label: 'Özel Gradyan' },
];

export function AppearancePage({
  snapshot,
  onClearContent,
  onUpdateAppearance,
  onUpdateBranding,
  onNotify,
}: Props) {
  const clearContent=async()=>{
    if(window.confirm('Taslak içeriklerin tamamı ve kayan yazılar silinsin mi? Yayın ve geçmiş korunur.')) await onClearContent();
  };
  const { appearance, branding } = snapshot;
  const visualQuality = appearance.visualQuality ?? 'balanced';
  const visualEffects = resolveVisualEffects(appearance);
  const [presetName, setPresetName] = useState('');
  const [uploading, setUploading] = useState<'school' | 'dev' | null>(null);

  const selectTheme = (themeId: ThemeId) => {
    const t = THEME_LIST.find((x) => x.id === themeId);
    if (!t) return;
    void onUpdateAppearance({
      themeId,
      headingFont: t.defaultHeadingFont,
      bodyFont: t.defaultBodyFont,
      borderRadiusPx: t.defaultBorderRadius,
      gapPx: t.defaultGap,
      backgroundStyle: t.defaultBackgroundStyle,
      accentOverride: undefined,
      material: themeId.startsWith('liquid-') ? 'glass' : 'outlined',
    });
  };

  const handleLogoUpload = async (target: 'school' | 'dev', file: File) => {
    setUploading(target);
    try {
      const asset = await api.uploadMedia(file, 'logo');
      if (target === 'school') {
        await onUpdateBranding({ schoolLogoUrl: asset.url });
      } else {
        await onUpdateBranding({ developerLogoUrl: asset.url });
      }
      onNotify(`${target === 'school' ? 'Okul' : 'Geliştirici'} logosu güncellendi.`);
    } catch (err) {
      onNotify((err as Error).message, true);
    } finally {
      setUploading(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border bg-white p-4 space-y-3">
        <button className="rounded border px-3 py-2 text-sm" onClick={()=>window.dispatchEvent(new Event('silvia:open-guide'))}>Karşılama Rehberini Tekrar Aç</button>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={appearance.hideEmptyWidgets??false}
            onChange={e=>void onUpdateAppearance({hideEmptyWidgets:e.target.checked})}/>
          Boş modülleri ekranda otomatik gizle <HelpTip text="İçerik girilmemiş kartları ekrandan kaldırır. Yeni içerik ekleyince kart yeniden görünür."/>
        </label>
        <button className="rounded border border-red-300 px-3 py-2 text-sm text-red-700" onClick={()=>void clearContent()}>
          Tüm İçerikleri Temizle
        </button>
      </section>
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Görünüm, Tema ve Marka Kimliği</h2>
        <p className="text-xs text-slate-500">
          Hazır temalardan birini seçin, tipografi ve boşlukları Dörtyol Fen Lisesi ekranlarına göre özelleştirin.
        </p>
      </div>

      {/* Canlı önizleme */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7 space-y-6">
          {/* Tema galerisi */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-sm font-semibold text-slate-900">Tema Seçenekleri</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {THEME_LIST.map((t) => {
                const active = appearance.themeId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectTheme(t.id)}
                    className={`group flex flex-col overflow-hidden rounded-xl border text-left transition ${
                      active
                        ? 'border-blue-600 ring-2 ring-blue-500/20'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {/* Mini renk şeridi */}
                    <div
                      className="flex h-16 items-center gap-2 p-3"
                      style={{ backgroundColor: t.palette.bg }}
                    >
                      <div
                        className="h-full w-1/3 rounded border"
                        style={{
                          backgroundColor: t.palette.headerBg,
                          borderColor: t.palette.headerBorder,
                        }}
                      />
                      <div
                        className="h-full flex-1 rounded border p-2 flex flex-col justify-between"
                        style={{
                          backgroundColor: t.palette.surface,
                          borderColor: t.palette.border,
                        }}
                      >
                        <div className="h-1.5 w-10 rounded" style={{ backgroundColor: t.palette.accent }} />
                        <div className="h-1.5 w-16 rounded" style={{ backgroundColor: t.palette.textMuted, opacity: 0.45 }} />
                      </div>
                    </div>
                    <div className="flex items-start justify-between gap-2 bg-white p-3.5">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{t.name}</div>
                        <div className="text-[11px] font-medium text-slate-500">{t.subtitle}</div>
                        <p className="mt-1 text-[11px] text-slate-500 leading-snug">{t.description}</p>
                      </div>
                      {active && (
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
                          <Check className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Yüzey ve Işık Kalitesi</h3>
              <p className="mt-1 text-xs text-slate-500">GPU dostu yüzey ve ışık katmanları. Seçim canlı önizlemeye ve yayın taslağına anında yansır.</p>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {([['clean', 'Sade', 'En düşük GPU yükü'], ['balanced', 'Dengeli', 'Hafif yüzey ve ortam ışığı'], ['cinematic', 'Sinematik', 'Daha belirgin ışık ve yüzey']] as const).map(([mode, label, description]) => (
                <button key={mode} type="button" onClick={() => void onUpdateAppearance({ visualQuality: mode })}
                  aria-pressed={visualQuality === mode}
                  className={`rounded-xl border p-3 text-left transition ${visualQuality === mode ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-500/15' : 'border-slate-200 hover:border-slate-300'}`}>
                  <span className="block text-sm font-semibold text-slate-900">{label}</span>
                  <span className="mt-1 block text-[11px] text-slate-500">{description}</span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="flex items-center gap-2 rounded-lg border border-slate-100 p-2.5 text-xs text-slate-700"><input type="checkbox" disabled={visualQuality === 'clean'} checked={visualEffects.grain} onChange={e => void onUpdateAppearance({ enableGrain: e.target.checked })}/> Mikro yüzey dokusu</label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-100 p-2.5 text-xs text-slate-700"><input type="checkbox" disabled={visualQuality === 'clean'} checked={visualEffects.ambientGlow} onChange={e => void onUpdateAppearance({ enableAmbientGlow: e.target.checked })}/> Vurgu renginden ortam ışığı</label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-100 p-2.5 text-xs text-slate-700"><input type="checkbox" disabled={visualQuality === 'clean'} checked={visualEffects.volumetricLight} onChange={e => void onUpdateAppearance({ enableVolumetricLight: e.target.checked })}/> Hacimsel ışık huzmesi</label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-100 p-2.5 text-xs text-slate-700"><input type="checkbox" disabled={visualQuality === 'clean'} checked={visualEffects.reflections} onChange={e => void onUpdateAppearance({ enableReflections: e.target.checked })}/> Kart yüzeyi parlaması</label>
              <label className="flex items-center gap-2 rounded-lg border border-slate-100 p-2.5 text-xs text-slate-700 sm:col-span-2"><input type="checkbox" disabled={visualQuality === 'clean'} checked={visualEffects.colorGrading} onChange={e => void onUpdateAppearance({ enableColorGrading: e.target.checked })}/> Tema renk tonlaması ve kenar vinyeti</label>
            </div>
            {visualQuality === 'clean' && <p className="text-[11px] text-slate-500">Sade modda GPU yükünü azaltmak için bulanıklık ve ışık katmanları kapalıdır.</p>}
          </section>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Yüzey ve performans</h3>
            <label className="block text-xs">Panel bulanıklığı <HelpTip text="Kartların arkasındaki bulanıklığı ayarlar. Düşük güçlü tahtalarda sıfırlayabilirsiniz."/> · {appearance.blurPx??0}px
              <input type="range" min={0} max={24} value={appearance.blurPx??0} className="block w-full"
                onChange={e=>void onUpdateAppearance({blurPx:Number(e.target.value)})}/>
            </label>
            <label className="block text-xs">Üst ve alt bar <HelpTip text="Barı tam genişlikte veya kenarlardan boşluklu yuvarlak gösterir."/>
              <select className="block w-full rounded border p-2" value={appearance.floatingBars?'floating':'full'}
                onChange={e=>void onUpdateAppearance({floatingBars:e.target.value==='floating'})}>
                <option value="full">Tam genişlik (Klasik)</option><option value="floating">Yuvarlanmış yüzen bar</option>
              </select>
            </label>
            <label className="block text-xs text-slate-700">Yüzey materyali
              <select className="mt-1 block w-full rounded-lg border p-2"
                value={appearance.material ?? (appearance.themeId.startsWith('liquid-') ? 'glass' : 'outlined')}
                onChange={e => void onUpdateAppearance({ material: e.target.value as SurfaceMaterial })}>
                <option value="glass">Cam</option><option value="flat">Mat düz</option><option value="outlined">İnce çerçeveli</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={!!appearance.reducedTransparency}
                onChange={e => void onUpdateAppearance({ reducedTransparency: e.target.checked })}/>
              Yüksek performans / Şeffaflığı azalt
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={appearance.showOfflineIndicator !== false}
                onChange={e => void onUpdateAppearance({ showOfflineIndicator: e.target.checked })}/>
              Bağlantı kopunca küçük &quot;Çevrimdışı Mod&quot; uyarısı göster
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={!!appearance.reducedMotion}
                onChange={e => void onUpdateAppearance({ reducedMotion: e.target.checked })}/>
              Animasyonları Azalt (düşük performanslı tahtalar için)
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={!!appearance.photoKenBurns}
                onChange={e => void onUpdateAppearance({ photoKenBurns: e.target.checked })}/>
              Slaytta hafif yakınlaştırma (Ken Burns)
            </label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <label className="text-slate-700">Üst bar yüksekliği
                <select className="mt-1 block w-full rounded-lg border p-2" value={appearance.headerSize ?? 'normal'}
                  onChange={e => void onUpdateAppearance({ headerSize: e.target.value as 'compact' | 'normal' | 'large' })}>
                  <option value="compact">İnce</option><option value="normal">Normal</option><option value="large">Geniş</option>
                </select>
              </label>
              <label className="text-slate-700">Alt bar yüksekliği
                <select className="mt-1 block w-full rounded-lg border p-2" value={appearance.footerSize ?? 'normal'}
                  onChange={e => void onUpdateAppearance({ footerSize: e.target.value as 'compact' | 'normal' | 'large' })}>
                  <option value="compact">İnce</option><option value="normal">Normal</option><option value="large">Geniş</option>
                </select>
              </label>
              <label className="text-slate-700">Kart kenarlık kalınlığı
                <select className="mt-1 block w-full rounded-lg border p-2" value={appearance.cardBorderWidthPx ?? 1}
                  onChange={e => void onUpdateAppearance({ cardBorderWidthPx: Number(e.target.value) as 0 | 1 | 2 })}>
                  <option value={0}>0 px (Yok)</option><option value={1}>1 px (İnce)</option><option value={2}>2 px (Belirgin)</option>
                </select>
              </label>
              <label className="text-slate-700">Gölge yoğunluğu
                <select className="mt-1 block w-full rounded-lg border p-2" value={appearance.shadowIntensity ?? 'soft'}
                  onChange={e => void onUpdateAppearance({ shadowIntensity: e.target.value as 'none' | 'soft' | 'medium' })}>
                  <option value="none">Yok</option><option value="soft">Hafif</option><option value="medium">Orta</option>
                </select>
              </label>
              <label className="text-slate-700">Harf aralığı · {(appearance.letterSpacingPx ?? 0).toFixed(1)}px
                <input type="range" min={-0.5} max={2} step={0.1} value={appearance.letterSpacingPx ?? 0} className="mt-1 block w-full"
                  onChange={e => void onUpdateAppearance({ letterSpacingPx: Number(e.target.value) })}/>
              </label>
              <label className="text-slate-700">Fotoğraf karartma perdesi · %{Math.round((appearance.backgroundDimOpacity ?? 0.32) * 100)}
                <input type="range" min={0} max={0.85} step={0.05} value={appearance.backgroundDimOpacity ?? 0.32} className="mt-1 block w-full"
                  onChange={e => void onUpdateAppearance({ backgroundDimOpacity: Number(e.target.value) })}/>
              </label>
            </div>
            {appearance.backgroundStyle === 'custom-gradient' && (
              <label className="block text-xs text-slate-700">Özel gradyan CSS
                <input type="text" className="mt-1 block w-full rounded-lg border p-2 text-xs"
                  placeholder="linear-gradient(135deg, #0F2B52 0%, #1E3A5F 50%, #355B4C 100%)"
                  value={appearance.customGradient ?? ''}
                  onChange={e => void onUpdateAppearance({ customGradient: e.target.value })}/>
              </label>
            )}
            <div className="flex flex-wrap gap-2">
              {([['Keskin', 2], ['Dengeli', 12], ['Yuvarlak iOS', 22]] as const).map(([name, radius]) =>
                <button key={name} type="button" className="rounded-lg border px-3 py-1.5 text-xs"
                  onClick={() => void onUpdateAppearance({ borderRadiusPx: radius })}>{name}</button>)}
            </div>
            <div className="flex gap-2">
              <button type="button" className="rounded-lg border px-3 py-1.5 text-xs" onClick={() => void onUpdateAppearance({ gapPx: 20, cardPaddingPx: 20 })}>Ferah</button>
              <button type="button" className="rounded-lg border px-3 py-1.5 text-xs" onClick={() => void onUpdateAppearance({ gapPx: 10, cardPaddingPx: 12 })}>Kompakt</button>
            </div>
            <label className="block text-xs text-slate-700">Özel okul fotoğrafı
              <input type="file" accept="image/*" className="mt-1 block text-xs" onChange={async e => {
                const file = e.target.files?.[0]; if (!file) return;
                try { const asset = await api.uploadMedia(file, 'image');
                  await onUpdateAppearance({ backgroundImageUrl: asset.url, backgroundStyle: 'school-photo' });
                } catch (err) { onNotify((err as Error).message, true); }
              }}/>
            </label>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Özel Temalarım</h3>
            <div className="flex gap-2">
              <input className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" placeholder="Tema adı"
                value={presetName} onChange={e => setPresetName(e.target.value)}/>
              <button type="button" className="rounded-lg bg-slate-900 px-3 text-xs text-white" disabled={!presetName.trim()}
                onClick={() => {
                  const copy = { ...appearance }; delete copy.customThemes;
                  void onUpdateAppearance({ customThemes: [...(appearance.customThemes ?? []),
                    { id: Date.now().toString(), name: presetName.trim(), appearance: copy }] });
                  setPresetName('');
                }}>Kaydet</button>
            </div>
            {(appearance.customThemes ?? []).map(preset => <div key={preset.id} className="flex items-center gap-2">
              <input className="min-w-0 flex-1 rounded border px-2 py-1 text-xs" value={preset.name}
                onChange={e => void onUpdateAppearance({ customThemes: appearance.customThemes?.map(x => x.id === preset.id ? { ...x, name: e.target.value } : x) })}/>
              <button type="button" className="text-xs" onClick={() => void onUpdateAppearance(preset.appearance)}>Uygula</button>
              <button type="button" className="text-xs text-red-700" onClick={() => void onUpdateAppearance({ customThemes: appearance.customThemes?.filter(x => x.id !== preset.id) })}>Sil</button>
            </div>)}
          </div>
          <LocalAiStatus/>
          {/* Tipografi ve ölçü ayarları */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
            <h3 className="text-sm font-semibold text-slate-900">Tipografi ve Yerleşim Ölçüleri</h3>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-700">
                Başlık Yazı Tipi (Türkçe Destekli)
                <select
                  value={appearance.headingFont}
                  onChange={(e) => void onUpdateAppearance({ headingFont: e.target.value as FontFamilyId })}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label} — {f.styleNote}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-700">
                Gövde Yazı Tipi
                <select
                  value={appearance.bodyFont}
                  onChange={(e) => void onUpdateAppearance({ bodyFont: e.target.value as FontFamilyId })}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block text-xs text-slate-600">
                Köşe Yuvarlaklığı: <strong>{appearance.borderRadiusPx}px</strong>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={appearance.borderRadiusPx}
                  onChange={(e) => void onUpdateAppearance({ borderRadiusPx: Number(e.target.value) })}
                  className="mt-1 w-full"
                />
              </label>
              <label className="block text-xs text-slate-600">
                Kartlar Arası Boşluk: <strong>{appearance.gapPx}px</strong>
                <input
                  type="range"
                  min={6}
                  max={28}
                  value={appearance.gapPx}
                  onChange={(e) => void onUpdateAppearance({ gapPx: Number(e.target.value) })}
                  className="mt-1 w-full"
                />
              </label>
              <label className="block text-xs text-slate-600">
                Kart İç Boşluğu: <strong>{appearance.cardPaddingPx}px</strong>
                <input
                  type="range"
                  min={10}
                  max={28}
                  value={appearance.cardPaddingPx}
                  onChange={(e) => void onUpdateAppearance({ cardPaddingPx: Number(e.target.value) })}
                  className="mt-1 w-full"
                />
              </label>
              <label className="block text-xs text-slate-600">
                Genel İçerik Ölçeği: <strong>%{Math.round((appearance.contentScale ?? 1) * 100)}</strong>
                <input type="range" min={0.8} max={1.4} step={0.05} value={appearance.contentScale ?? 1}
                  onChange={(e) => void onUpdateAppearance({ contentScale: Number(e.target.value) })}
                  className="mt-1 w-full" />
              </label>
              <label className="block text-xs text-slate-600">
                Yazı Boyutu Ölçeği: <strong>%{Math.round(appearance.fontScale * 100)}</strong>
                <input
                  type="range"
                  min={0.85}
                  max={1.25}
                  step={0.05}
                  value={appearance.fontScale}
                  onChange={(e) => void onUpdateAppearance({ fontScale: Number(e.target.value) })}
                  className="mt-1 w-full"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100">
              <div>
                <div className="text-xs font-medium text-slate-700 mb-1.5">Arka Plan Stili</div>
                <div className="flex flex-wrap gap-1.5">
                  {BG_STYLES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => void onUpdateAppearance({ backgroundStyle: s.id })}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        appearance.backgroundStyle === s.id
                          ? 'border-blue-600 bg-blue-50 text-blue-700'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-700 mb-1.5">Özel Vurgu Rengi</div>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={appearance.accentOverride || '#0F2B52'}
                    onChange={(e) => void onUpdateAppearance({ accentOverride: e.target.value })}
                    className="h-8 w-10 cursor-pointer rounded border border-slate-200"
                  />
                  {appearance.accentOverride && (
                    <button
                      type="button"
                      onClick={() => void onUpdateAppearance({ accentOverride: undefined })}
                      className="text-xs text-slate-500 hover:text-slate-800 underline"
                    >
                      Tema Rengine Dön
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Marka & Logo Yönetimi */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Okul ve Geliştirici Logoları</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
                <img
                  src={resolveAdminMediaUrl(branding.schoolLogoUrl)}
                  alt="Okul logosu"
                  className="h-14 w-14 rounded-full object-cover bg-white ring-1 ring-slate-200"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-800">Dörtyol Fen Lisesi Logosu</div>
                  <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="h-3 w-3" />
                    {uploading === 'school' ? 'Yükleniyor…' : 'Logo Yükle'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleLogoUpload('school', f);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-lg border border-slate-200 p-3">
                <img
                  src={resolveAdminMediaUrl(branding.developerLogoUrl)}
                  alt="Sılvıa Studıo logosu"
                  className="h-14 w-14 rounded-lg object-contain bg-[#050D20] p-1"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-800">Sılvıa Studıo Logosu</div>
                  <label className="mt-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="h-3 w-3" />
                    {uploading === 'dev' ? 'Yükleniyor…' : 'Logo Yükle'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleLogoUpload('dev', f);
                      }}
                    />
                  </label>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-600">
                Okul Adı
                <input
                  type="text"
                  value={branding.schoolName}
                  onChange={(e) => void onUpdateBranding({ schoolName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-blue-500"
                />
              </label>
              <label className="block text-xs font-medium text-slate-600">
                Açılış Sahnesi Süresi (ms)
                <input
                  type="number"
                  min={2000}
                  max={4500}
                  step={100}
                  value={appearance.splashDurationMs}
                  onChange={(e) =>
                    void onUpdateAppearance({ splashDurationMs: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm outline-none focus:border-blue-500"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Sağ: Sticky Canlı Önizleme */}
        <div className="xl:col-span-5">
          <div className="sticky top-6 rounded-xl border border-slate-200 bg-white p-4">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">Canlı Tema Önizlemesi</h3>
            <BoardPreview snapshot={snapshot} showLessonPreviewPicker />
            <p className="mt-3 text-[11px] text-slate-500 leading-relaxed">
              Türkçe karakter testi: <strong>Dörtyol Fen Lisesi · ğ ü ş ı İ ö ç Ğ Ü Ş Ö Ç</strong>. Tüm temalar yüksek kontrast ve koridor mesafesinden okunabilirlik gözetilerek tasarlanmıştır.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
