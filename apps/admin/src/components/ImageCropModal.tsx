import { useId, useRef, useState, type CSSProperties } from 'react';
import { Check, Crop, FlipHorizontal, FlipVertical, RotateCcw, RotateCw, X } from 'lucide-react';
import type { ImageFitMode, ImageTransform } from '@silvia/shared';
import { api, resolveAdminMediaUrl } from '../lib/api';

type CropPreset = 'free' | 'circle' | 'square' | '16:9' | '4:3' | '3:2' | '4:5';

interface Props {
  imageUrl: string;
  initialTransform?: ImageTransform;
  aspectClass?: string;
  onSaveTransform?: (transform: ImageTransform) => void;
  onSaveCroppedFile: (newUrl: string, transform: ImageTransform) => void;
  onClose: () => void;
}

const PRESET_RATIOS: Record<Exclude<CropPreset, 'free'>, number> = {
  circle: 1,
  square: 1,
  '16:9': 16 / 9,
  '4:3': 4 / 3,
  '3:2': 3 / 2,
  '4:5': 4 / 5,
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function ImageCropModal({
  imageUrl,
  initialTransform,
  aspectClass = 'aspect-video',
  onSaveCroppedFile,
  onClose,
}: Props) {
  const initialPreset: CropPreset = aspectClass === 'aspect-square' ? 'circle' : '16:9';
  const [preset, setPreset] = useState<CropPreset>(initialPreset);
  const [freeWidth, setFreeWidth] = useState(72);
  const [freeHeight, setFreeHeight] = useState(72);
  const [fit, setFit] = useState<ImageFitMode>(initialTransform?.fit === 'contain' ? 'contain' : 'cover');
  const [posX, setPosX] = useState<number>(initialTransform?.posX ?? 50);
  const [posY, setPosY] = useState<number>(initialTransform?.posY ?? 50);
  const [zoom, setZoom] = useState<number>(clamp(initialTransform?.zoom ?? 1, 0.5, 3));
  const initialRotation = initialTransform?.rotate ?? 0;
  const [rotate, setRotate] = useState<number>(initialRotation > 180 ? initialRotation - 360 : initialRotation);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [savingCrop, setSavingCrop] = useState(false);
  const [error, setError] = useState('');

  const dragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const resizeRef = useRef<{ x: number; y: number; width: number; height: number; mode: string } | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const maskId = 'crop-mask-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const ratio = preset === 'free'
    ? (freeWidth / Math.max(1, freeHeight)) * (16 / 9)
    : PRESET_RATIOS[preset];

  const frameStyle: CSSProperties = preset === 'free'
    ? { width: freeWidth + '%', height: freeHeight + '%' }
    : ratio >= 16 / 9
    ? { width: '100%', height: ((16 / 9) / ratio) * 100 + '%' }
    : { width: (ratio / (16 / 9)) * 100 + '%', height: '100%' };

  const frameWidth = preset === 'free' ? freeWidth : ratio >= 16 / 9 ? 100 : (ratio / (16 / 9)) * 100;
  const frameHeight = preset === 'free' ? freeHeight : ratio >= 16 / 9 ? ((16 / 9) / ratio) * 100 : 100;
  const frameLeft = (100 - frameWidth) / 2;
  const frameTop = (56.25 - frameHeight) / 2;
  const isCircle = preset === 'circle';
  const src = resolveAdminMediaUrl(imageUrl);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    const resizeHandle = target.closest<HTMLElement>('[data-crop-resize]');
    if (resizeHandle && preset === 'free' && boxRef.current) {
      resizeRef.current = {
        x: event.clientX,
        y: event.clientY,
        width: freeWidth,
        height: freeHeight,
        mode: resizeHandle.dataset.cropResize ?? 'both',
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      return;
    }
    dragRef.current = { x: event.clientX, y: event.clientY, px: posX, py: posY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    if (resizeRef.current) {
      const start = resizeRef.current;
      const dx = ((event.clientX - start.x) / Math.max(1, rect.width)) * 100;
      const dy = ((event.clientY - start.y) / Math.max(1, rect.height)) * 100;
      if (start.mode === 'width' || start.mode === 'both') setFreeWidth(clamp(start.width + dx, 24, 100));
      if (start.mode === 'height' || start.mode === 'both') setFreeHeight(clamp(start.height + dy, 24, 100));
      return;
    }
    if (!dragRef.current) return;
    const dx = ((event.clientX - dragRef.current.x) / Math.max(1, rect.width)) * 100;
    const dy = ((event.clientY - dragRef.current.y) / Math.max(1, rect.height)) * 100;
    setPosX(clamp(dragRef.current.px - dx, 0, 100));
    setPosY(clamp(dragRef.current.py - dy, 0, 100));
  };

  const onPointerUp = () => {
    dragRef.current = null;
    resizeRef.current = null;
  };

  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    event.preventDefault();
    setZoom((current) => clamp(current * (event.deltaY < 0 ? 1.06 : 0.94), 0.5, 3));
  };

  const autoFit = () => {
    setFit('cover');
    setPosX(50);
    setPosY(50);
    setZoom(1);
  };

  const reset = () => {
    setPreset(initialPreset);
    setFreeWidth(72);
    setFreeHeight(72);
    setFit('cover');
    setPosX(50);
    setPosY(50);
    setZoom(1);
    setRotate(0);
    setFlipH(false);
    setFlipV(false);
    setBrightness(100);
    setContrast(100);
    setSaturation(100);
    setError('');
  };

  const handleRealCropSave = async () => {
    setSavingCrop(true);
    setError('');
    try {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('Görsel okunamadı. Dosyanın sunucuda bulunduğunu kontrol edin.'));
        image.src = src;
      });

      const outputWidth = ratio >= 1 ? 1600 : Math.max(480, Math.round(1600 * ratio));
      const outputHeight = ratio >= 1 ? Math.max(480, Math.round(1600 / ratio)) : 1600;
      const canvas = document.createElement('canvas');
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Kırpma tuvali başlatılamadı.');

      context.fillStyle = '#111827';
      context.fillRect(0, 0, outputWidth, outputHeight);
      const scaleBase = fit === 'contain'
        ? Math.min(outputWidth / image.naturalWidth, outputHeight / image.naturalHeight)
        : Math.max(outputWidth / image.naturalWidth, outputHeight / image.naturalHeight);
      const drawWidth = image.naturalWidth * scaleBase;
      const drawHeight = image.naturalHeight * scaleBase;
      const shiftX = (outputWidth - drawWidth) * (posX / 100 - 0.5);
      const shiftY = (outputHeight - drawHeight) * (posY / 100 - 0.5);

      context.save();
      context.translate(outputWidth / 2, outputHeight / 2);
      context.rotate((rotate * Math.PI) / 180);
      context.scale(flipH ? -zoom : zoom, flipV ? -zoom : zoom);
      context.filter = 'brightness(' + brightness + '%) contrast(' + contrast + '%) saturate(' + saturation + '%)';
      context.drawImage(image, shiftX - drawWidth / 2, shiftY - drawHeight / 2, drawWidth, drawHeight);
      context.restore();

      if (isCircle) {
        const circleCanvas = document.createElement('canvas');
        circleCanvas.width = outputWidth;
        circleCanvas.height = outputHeight;
        const circleContext = circleCanvas.getContext('2d');
        if (!circleContext) throw new Error('Yuvarlak kırpma tuvali başlatılamadı.');
        circleContext.save();
        circleContext.beginPath();
        circleContext.arc(outputWidth / 2, outputHeight / 2, Math.min(outputWidth, outputHeight) / 2, 0, Math.PI * 2);
        circleContext.clip();
        circleContext.drawImage(canvas, 0, 0);
        circleContext.restore();
        canvas.width = circleCanvas.width;
        canvas.height = circleCanvas.height;
        const finalContext = canvas.getContext('2d');
        if (!finalContext) throw new Error('Kırpılmış görsel tamamlanamadı.');
        finalContext.drawImage(circleCanvas, 0, 0);
      }

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, isCircle ? 'image/png' : 'image/jpeg', 0.94));
      if (!blob) throw new Error('Kırpılmış görsel oluşturulamadı.');
      const extension = isCircle ? 'png' : 'jpg';
      const file = new File([blob], 'silvia-crop-' + Date.now() + '.' + extension, { type: blob.type });
      const asset = await api.uploadMedia(file, 'image');
      onSaveCroppedFile(asset.url, { fit: 'cover', posX: 50, posY: 50, zoom: 1, rotate: 0 });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Görsel kırpılırken beklenmeyen bir sorun oluştu.');
    } finally {
      setSavingCrop(false);
    }
  };

  const filterStyle = 'brightness(' + brightness + '%) contrast(' + contrast + '%) saturate(' + saturation + '%)';
  const transformStyle =
    'scaleX(' + (flipH ? -1 : 1) + ') scaleY(' + (flipV ? -1 : 1) + ') scale(' + zoom + ') rotate(' + rotate + 'deg)';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm">
      <div className="max-h-[94vh] w-full max-w-4xl space-y-4 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold tracking-tight text-slate-900">Görsel Kırpma ve Düzenleme</h3>
            <p className="mt-1 text-xs text-slate-500">Tuvali sürükleyin, yakınlaştırın ve sonucu kırpılmış dosya olarak kaydedin.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Kapat" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          ref={boxRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={handleWheel}
          className="relative mx-auto touch-none select-none overflow-hidden rounded-xl border border-slate-300 bg-slate-950" style={{ width: 'min(100%, 605px)', aspectRatio: '16 / 9' }}
          aria-label="Kırpma tuvali"
        >
          <div
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
            style={{ ...frameStyle, borderRadius: isCircle ? '50%' : 0 }}
          >
            <div className="absolute inset-0 overflow-hidden border-2 border-white/90 shadow-[0_0_0_1px_rgba(15,23,42,0.55)]" style={{ borderRadius: isCircle ? '50%' : 0 }}>
              <img
                src={src}
                alt=""
                draggable={false}
                className="h-full w-full"
                style={{
                  objectFit: fit === 'contain' ? 'contain' : 'cover',
                  objectPosition: posX + '% ' + posY + '%',
                  transform: transformStyle,
                  filter: filterStyle,
                }}
              />
            </div>
            {preset === 'free' && (
              <>
                <button type="button" data-crop-resize="width" aria-label="Kırpma genişliğini değiştir" className="absolute -right-2 top-1/2 h-8 w-3 -translate-y-1/2 cursor-ew-resize rounded-full border border-slate-700 bg-white shadow" />
                <button type="button" data-crop-resize="height" aria-label="Kırpma yüksekliğini değiştir" className="absolute -bottom-2 left-1/2 h-3 w-8 -translate-x-1/2 cursor-ns-resize rounded-full border border-slate-700 bg-white shadow" />
                <button type="button" data-crop-resize="both" aria-label="Kırpma boyutunu değiştir" className="absolute -bottom-2 -right-2 h-5 w-5 cursor-nwse-resize rounded-full border border-slate-700 bg-white shadow" />
              </>
            )}
          </div>

          <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 56.25" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <mask id={maskId} maskUnits="userSpaceOnUse">
                <rect width="100" height="56.25" fill="white" />
                {isCircle ? (
                  <circle cx="50" cy="28.125" r={Math.min(frameWidth, frameHeight) / 2} fill="black" />
                ) : (
                  <rect x={frameLeft} y={frameTop} width={frameWidth} height={frameHeight} fill="black" />
                )}
              </mask>
            </defs>
            <rect width="100" height="56.25" fill="#020617" fillOpacity="0.62" mask={'url(#' + maskId + ')'} />
            {isCircle ? (
              <circle cx="50" cy="28.125" r={Math.min(frameWidth, frameHeight) / 2} fill="none" stroke="white" strokeWidth="0.28" />
            ) : (
              <rect x={frameLeft} y={frameTop} width={frameWidth} height={frameHeight} fill="none" stroke="white" strokeWidth="0.28" />
            )}
          </svg>
          <span className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-slate-950/75 px-2 py-1 text-[10px] font-medium text-white">
            Sürükle: konum · Tekerlek: yakınlaştır
          </span>
        </div>

        <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-medium text-slate-700">
            Kırpma oranı
            <select
              value={preset}
              onChange={(event) => setPreset(event.target.value as CropPreset)}
              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs"
            >
              <option value="free">Serbest</option>
              <option value="circle">Yuvarlak Profil (1:1)</option>
              <option value="square">1:1 Kare</option>
              <option value="16:9">16:9 Geniş</option>
              <option value="4:3">4:3</option>
              <option value="3:2">3:2</option>
              <option value="4:5">4:5 Dikey</option>
            </select>
          </label>
          <label className="text-xs font-medium text-slate-700">
            Yakınlaştırma · %{Math.round(zoom * 100)}
            <input type="range" min={0.5} max={3} step={0.01} value={zoom} onChange={(event) => setZoom(Number(event.target.value))} className="mt-2 w-full accent-slate-800" />
          </label>
          <label className="text-xs font-medium text-slate-700">
            Sığdırma
            <select value={fit} onChange={(event) => setFit(event.target.value as ImageFitMode)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs">
              <option value="cover">Kapla (Cover)</option>
              <option value="contain">Sığdır (Contain)</option>
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button type="button" onClick={autoFit} className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100">Otomatik Sığdır</button>
            <button type="button" onClick={reset} className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-100" aria-label="Sıfırla"><RotateCcw className="h-3.5 w-3.5" /></button>
          </div>
        </div>

        <div className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-medium text-slate-700">
            Döndür · {rotate}°
            <input type="range" min={-180} max={180} step={1} value={rotate} onChange={(event) => setRotate(Number(event.target.value))} className="mt-2 w-full accent-slate-800" />
          </label>
          <div className="flex flex-wrap items-end gap-1.5">
            <button type="button" onClick={() => setRotate((value) => clamp(value - 90, -180, 180))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs"><RotateCcw className="h-3.5 w-3.5" />90° Sola</button>
            <button type="button" onClick={() => setRotate((value) => clamp(value + 90, -180, 180))} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs"><RotateCw className="h-3.5 w-3.5" />90° Sağa</button>
          </div>
          <div className="flex items-end gap-1.5">
            <button type="button" aria-pressed={flipH} onClick={() => setFlipH((value) => !value)} className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs aria-pressed:bg-slate-100"><FlipHorizontal className="h-3.5 w-3.5" />Yatay çevir</button>
            <button type="button" aria-pressed={flipV} onClick={() => setFlipV((value) => !value)} className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs aria-pressed:bg-slate-100"><FlipVertical className="h-3.5 w-3.5" />Dikey çevir</button>
          </div>
          <p className="flex items-end text-[11px] leading-relaxed text-slate-500">Beyaz alan kaydedilecek kırpımdır. Yuvarlak profil çıktısı şeffaf PNG olarak kaydedilir.</p>
        </div>

        <div className="grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-3">
          <label className="text-xs font-medium text-slate-700">Parlaklık · %{brightness}
            <input type="range" min={60} max={140} value={brightness} onChange={(event) => setBrightness(Number(event.target.value))} className="mt-2 w-full accent-slate-800" />
          </label>
          <label className="text-xs font-medium text-slate-700">Kontrast · %{contrast}
            <input type="range" min={50} max={150} value={contrast} onChange={(event) => setContrast(Number(event.target.value))} className="mt-2 w-full accent-slate-800" />
          </label>
          <label className="text-xs font-medium text-slate-700">Doygunluk · %{saturation}
            <input type="range" min={0} max={200} value={saturation} onChange={(event) => setSaturation(Number(event.target.value))} className="mt-2 w-full accent-slate-800" />
          </label>
        </div>

        {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <p className="text-[11px] text-slate-500">Düzenleme sonucu yeni bir görsel dosyasına yazılır; mevcut dosya korunur.</p>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">Vazgeç</button>
            <button
              type="button"
              disabled={savingCrop}
              onClick={() => void handleRealCropSave()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-wait disabled:opacity-50"
            >
              <Crop className="h-3.5 w-3.5" /> {savingCrop ? 'Kaydediliyor…' : 'Kırpıp Kaydet'}
              {!savingCrop && <Check className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}