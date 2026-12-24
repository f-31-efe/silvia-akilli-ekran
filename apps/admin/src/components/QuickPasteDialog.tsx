import {useMemo,useState} from 'react';
import {ClipboardPaste,X} from 'lucide-react';
export function QuickPasteDialog({title,example,onClose,onAdd}:{title:string;example:string;onClose:()=>void;onAdd:(lines:string[])=>Promise<void>}){
 const [text,setText]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lines=useMemo(()=>text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),[text]);
 return <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/40 p-4" role="dialog" aria-modal="true" aria-labelledby="paste-title">
  <section className="w-full max-w-xl rounded-2xl bg-white p-5 shadow-xl">
   <div className="flex items-center justify-between"><h2 id="paste-title" className="font-semibold">Metin Yapıştırarak Ekle · {title}</h2><button onClick={onClose} aria-label="Kapat"><X className="h-5 w-5"/></button></div>
   <p className="mt-2 text-xs text-slate-600">{example}</p>
   <textarea autoFocus rows={7} value={text} onChange={e=>setText(e.target.value)} placeholder="Her kaydı ayrı satıra yazın veya yapıştırın." className="mt-3 w-full rounded-lg border p-3 text-sm focus:border-blue-500 focus:outline-none"/>
   <h3 className="mt-3 text-xs font-semibold">Önizleme · {lines.length} kayıt</h3>
   <ul className="mt-1 max-h-36 overflow-auto rounded border bg-slate-50 p-2 text-xs">{lines.slice(0,30).map((line,i)=><li key={i} className="border-b py-1 last:border-0">{i+1}. {line}</li>)}</ul>
   {lines.length>30&&<p className="mt-1 text-xs text-slate-500">İlk 30 satır gösteriliyor.</p>}
   {error&&<p role="alert" className="mt-2 rounded bg-red-50 p-2 text-xs text-red-800">{error}</p>}
   <div className="mt-4 flex justify-end gap-2"><button onClick={onClose} className="rounded border px-3 py-2 text-sm">Vazgeç</button><button disabled={!lines.length||busy} onClick={async()=>{setBusy(true);try{await onAdd(lines);onClose()}catch(e){setError(String(e))}finally{setBusy(false)}}} className="inline-flex items-center gap-2 rounded bg-blue-700 px-3 py-2 text-sm text-white disabled:opacity-50"><ClipboardPaste className="h-4 w-4"/> {busy?'Ekleniyor…':'Satırları ekle'}</button></div>
  </section>
 </div>
}
