import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2, Upload } from 'lucide-react';
import { generateId, type CustomBlock, type CustomBlockType } from '@silvia/shared';
import { api } from '../lib/api';

interface Props {
  blocks: CustomBlock[];
  onChange: (next: CustomBlock[]) => void;
}

const LABELS: Record<CustomBlockType, string> = {
  text: 'Metin / Duyuru',
  table: 'Özel Tablo',
  image: 'Resim / Mini Slayt',
  list: 'Liste / Maddeler',
  countdown: 'Tarih Sayacı',
};

export function CustomBlocksEditor({ blocks, onChange }: Props) {
  const addBlock = (type: CustomBlockType) => {
    const base: CustomBlock = { id: generateId('blk'), type, title: LABELS[type], visible: true };
    if (type === 'text') base.text = '';
    if (type === 'list') base.items = [''];
    if (type === 'table') { base.headers = ['Sütun 1', 'Sütun 2']; base.rows = [['', '']]; }
    if (type === 'image') base.images = [];
    if (type === 'countdown') base.targetDate = new Date().toISOString().slice(0, 10);
    onChange([...blocks, base]);
  };

  const update = (id: string, patch: Partial<CustomBlock>) => {
    onChange(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const move = (idx: number, delta: number) => {
    const to = idx + delta;
    if (to < 0 || to >= blocks.length) return;
    const copy = [...blocks];
    const [m] = copy.splice(idx, 1);
    copy.splice(to, 0, m);
    onChange(copy);
  };

  return (
    <div className="space-y-2.5 rounded-lg border border-slate-200 p-3">
      <div className="text-xs font-semibold text-slate-800">Alt Bloklar (Çoklu Panel Eklentisi)</div>
      <div className="flex flex-wrap gap-1.5">
        {(['text', 'table', 'image', 'list', 'countdown'] as CustomBlockType[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => addBlock(t)}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium hover:bg-slate-100"
          >
            <Plus className="h-3 w-3" /> {LABELS[t]}
          </button>
        ))}
      </div>

      {blocks.length === 0 ? (
        <p className="text-[11px] text-slate-500">Bu panele özel metin, tablo, resim, liste veya sayaç bloğu ekleyebilirsiniz.</p>
      ) : (
        <div className="space-y-2">
          {blocks.map((b, idx) => (
            <div key={b.id} className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-xs">
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-semibold text-slate-700">{LABELS[b.type]}</span>
                <div className="flex items-center gap-1">
                  <button type="button" disabled={idx === 0} onClick={() => move(idx, -1)} className="rounded p-1 hover:bg-slate-200 disabled:opacity-30"><ArrowUp className="h-3 w-3" /></button>
                  <button type="button" disabled={idx === blocks.length - 1} onClick={() => move(idx, 1)} className="rounded p-1 hover:bg-slate-200 disabled:opacity-30"><ArrowDown className="h-3 w-3" /></button>
                  <button type="button" onClick={() => update(b.id, { visible: !b.visible })} className="rounded p-1 hover:bg-slate-200">
                    {b.visible ? <Eye className="h-3 w-3 text-emerald-700" /> : <EyeOff className="h-3 w-3 text-slate-400" />}
                  </button>
                  <button type="button" onClick={() => onChange(blocks.filter((x) => x.id !== b.id))} className="rounded p-1 text-red-600 hover:bg-red-50"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>

              <input
                type="text"
                value={b.title ?? ''}
                onChange={(e) => update(b.id, { title: e.target.value })}
                placeholder="Blok başlığı"
                className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
              />

              {b.type === 'text' && (
                <textarea
                  rows={2}
                  value={b.text ?? ''}
                  onChange={(e) => update(b.id, { text: e.target.value })}
                  placeholder="Metin / duyuru içeriği"
                  className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                />
              )}

              {b.type === 'list' && (
                <textarea
                  rows={3}
                  value={(b.items ?? []).join('\n')}
                  onChange={(e) => update(b.id, { items: e.target.value.split('\n') })}
                  placeholder="Her satıra bir madde yazın"
                  className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                />
              )}

              {b.type === 'countdown' && (
                <input
                  type="date"
                  value={b.targetDate ?? ''}
                  onChange={(e) => update(b.id, { targetDate: e.target.value })}
                  className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                />
              )}

              {b.type === 'image' && (
                <div className="space-y-1.5">
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium hover:bg-slate-100">
                    <Upload className="h-3 w-3" /> Görsel Ekle ({(b.images ?? []).length})
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files ?? []);
                        e.target.value = '';
                        const uploaded: string[] = [];
                        for (const f of files) {
                          const asset = await api.uploadMedia(f, 'image');
                          uploaded.push(asset.url);
                        }
                        if (uploaded.length) update(b.id, { images: [...(b.images ?? []), ...uploaded] });
                      }}
                    />
                  </label>
                  {(b.images ?? []).length > 0 && (
                    <button type="button" onClick={() => update(b.id, { images: [] })} className="ml-2 text-[11px] text-red-600 underline">
                      Görselleri temizle
                    </button>
                  )}
                </div>
              )}

              {b.type === 'table' && (() => {
                const headers = b.headers ?? ['Sütun 1', 'Sütun 2'];
                const rows = b.rows ?? [['', '']];
                return (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap gap-1">
                      <button type="button" onClick={() => update(b.id, { headers: [...headers, `Sütun ${headers.length + 1}`], rows: rows.map((r) => [...r, '']) })} className="rounded border bg-white px-1.5 py-0.5 text-[10px]">+ Sütun</button>
                      {headers.length > 1 && <button type="button" onClick={() => update(b.id, { headers: headers.slice(0, -1), rows: rows.map((r) => r.slice(0, -1)) })} className="rounded border bg-white px-1.5 py-0.5 text-[10px]">- Sütun</button>}
                      <button type="button" onClick={() => update(b.id, { rows: [...rows, headers.map(() => '')] })} className="rounded border bg-white px-1.5 py-0.5 text-[10px]">+ Satır</button>
                      {rows.length > 1 && <button type="button" onClick={() => update(b.id, { rows: rows.slice(0, -1) })} className="rounded border bg-white px-1.5 py-0.5 text-[10px]">- Satır</button>}
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-[10px]">
                        <thead>
                          <tr>
                            {headers.map((h, ci) => (
                              <th key={ci} className="p-0.5">
                                <input
                                  type="text"
                                  value={h}
                                  onChange={(e) => update(b.id, { headers: headers.map((x, i) => (i === ci ? e.target.value : x)) })}
                                  className="w-full rounded border border-slate-200 bg-white px-1 py-0.5 font-semibold"
                                />
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((row, ri) => (
                            <tr key={ri}>
                              {row.map((cell, ci) => (
                                <td key={ci} className="p-0.5">
                                  <input
                                    type="text"
                                    value={cell}
                                    onChange={(e) => update(b.id, { rows: rows.map((r, rIdx) => (rIdx === ri ? r.map((c, cIdx) => (cIdx === ci ? e.target.value : c)) : r)) })}
                                    className="w-full rounded border border-slate-200 bg-white px-1 py-0.5"
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
