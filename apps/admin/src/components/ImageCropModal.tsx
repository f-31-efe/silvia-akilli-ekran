import { useRef, useState } from 'react';
import { RotateCw, X, Check, Crop } from 'lucide-react';
import type { ImageFitMode, ImageTransform } from '@silvia/shared';
import { api, resolveAdminMediaUrl } from '../lib/api';

interface Props {
  imageUrl: string;
  initialTransform?: ImageTransform;
  aspectClass?: string;
  onSaveTransform: (transform: ImageTransform) => void;
  onSaveCroppedFile: (newUrl: string, transform: ImageTransform) => void;
  onClose: () => void;
}

export function ImageCropModal({
  imageUrl,
  initialTransform,
  aspectClass = 'aspect-video',
  onSaveTransform,
  onSaveCroppedFile,
  onClose,
}: Props) {
  const [fit, setFit] = useState<ImageFitMode>(initialTransform?.fit ?? 'auto');
  const [posX, setPosX] = useState<number>(initialTransform?.posX ?? 50);
  const [posY, setPosY] = useState<number>(initialTransform?.posY ?? 50);
  const [zoom, setZoom] = useState<number>(initialTransform?.zoom ?? 1);
  const [rotate, setRotate] = useState<0 | 90 | 180 | 270>(initialTransform?.rotate ?? 0);
  const [savingCrop, setSavingCrop] = useState(false);
  const [error, setError] = useState('');

  const dragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  const src = resolveAdminMediaUrl(imageUrl);
  const currentTransform: ImageTransform = { fit, posX: Math.round(posX), posY: Math.round(posY), zoom, rotate };

  const onPointerDown = (e: React.PointerEvent) => {
    dragRef.current = { x: e.clientX, y: e.clientY, px: posX, py: posY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current || !boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const dx = ((e.clientX - dragRef.current.x) / Math.max(1, rect.width)) * 100;
    const dy = ((e.clientY - dragRef.current.y) / Math.max(1, rect.height)) * 100;
    setPosX(Math.max(0, Math.min(100, dragRef.current.px - dx)));
    setPosY(Math.max(0, Math.min(100, dragRef.current.py - dy)));
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  const handleRealCropSave = async () => {
    setSavingCrop(true);
    setError('');
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Görsel okunamadı (CORS veya dosya hatası).'));
        img.src = src;
      });

      const outW = 1280;
      const outH = 720;
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas başlatılamadı.');

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, outW, outH);

      const isRotated = rotate === 90 || rotate === 270;
      const natW = isRotated ? img.naturalHeight : img.naturalWidth;
      const natH = isRotated ? img.naturalWidth : img.naturalHeight;

      const scaleBase = fit === 'contain'
        ? Math.min(outW / natW, outH / natH)
        : Math.max(outW / natW, outH / natH);
      const scale = scaleBase * zoom;
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;

      const offsetX = ((posX - 50) / 100) * (natW * scale - outW);
      const offsetY = ((posY - 50) / 100) * (natH * scale - outH);

      ctx.save();
      ctx.translate(outW / 2 - offsetX, outH / 2 - offsetY);
      ctx.rotate((rotate * Math.PI) / 180);
      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      if (!blob) throw new Error('Görsel oluşturulamadı.');
      const file = new File([blob], `cropped-${Date.now()}.jpg`, { type: 'image/jpeg' });
      const asset = await api.uploadMedia(file, 'image');
      onSaveCroppedFile(asset.url, { fit: 'cover', posX: 50, posY: 50, zoom: 1, rotate: 0 });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingCrop(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900">Fotoğraf Düzenleyici (Odak / Kırp / Ölçekle)</h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div
          ref={boxRef}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          className={`relative w-full ${aspectClass} max-h-[340px] cursor-grab active:cursor-grabbing overflow-hidden rounded-xl border border-slate-300 bg-slate-900 select-none`}
        >
          <img
            src={src}
            alt=""
            draggable={false}
            className="h-full w-full transition-transform duration-150"
            style={{
              objectFit: fit === 'contain' ? 'contain' : 'cover',
              objectPosition: `${posX}% ${posY}%`,
              transform: `scale(${zoom}) rotate(${rotate}deg)`,
            }}
          />
          <div className="pointer-events-none absolute inset-0 border border-white/20" />
          <span className="pointer-events-none absolute bottom-2 left-2 rounded bg-slate-950/70 px-2 py-0.5 text-[10px] text-white">
            Odak: %{Math.round(posX)}, %{Math.round(posY)} · Sürükleyerek ayarlayın
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
          <label className="block text-slate-700">
            Yakınlaştırma: <strong>%{Math.round(zoom * 100)}</strong>
            <input type="range" min={1} max={2.5} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="mt-1 w-full" />
          </label>
          <label className="block text-slate-700">
            Sığdırma Modu
            <select value={fit} onChange={(e) => setFit(e.target.value as ImageFitMode)} className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-xs">
              <option value="auto">Otomatik (Akıllı Sığdır)</option>
              <option value="cover">Kapla (cover)</option>
              <option value="contain">Sığdır (contain)</option>
            </select>
          </label>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => setRotate(((rotate + 90) % 360) as 0 | 90 | 180 | 270)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium hover:bg-slate-50"
            >
              <RotateCw className="h-3.5 w-3.5" /> 90° Döndür ({rotate}°)
            </button>
          </div>
        </div>

        {error && <p className="text-xs text-red-600">{error}</p>}

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
            Vazgeç
          </button>
          <button
            type="button"
            disabled={savingCrop}
            onClick={() => void handleRealCropSave()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
          >
            <Crop className="h-3.5 w-3.5" /> {savingCrop ? 'Kırpılıyor…' : 'Kırpıp Yeni Dosya Kaydet'}
          </button>
          <button
            type="button"
            onClick={() => onSaveTransform(currentTransform)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Check className="h-3.5 w-3.5" /> Odak/Ayar Kaydet
          </button>
        </div>
      </div>
    </div>
  );
}
