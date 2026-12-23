import {useState} from 'react';
export function LocalAiStatus(){
 const [status,setStatus]=useState('Kontrol edilmedi'),[models,setModels]=useState<string[]>([]);
 async function check(){setStatus('Kontrol ediliyor');try{const r=await fetch('/api/local-ai/status');if(!r.ok)throw Error();const d=await r.json() as {models:string[]};setModels(d.models);setStatus('Bağlı')}catch{setModels([]);setStatus('Çevrimdışı · elle eşleştirme kullanılabilir')}}
 return <section className="rounded-xl border bg-white p-5 space-y-2">
  <h3 className="text-sm font-semibold">Yerel AI Durumu</h3>
  <p className="text-xs text-slate-600">{status}</p>
  {!!models.length&&<p className="text-xs">Yüklü modeller · {models.join(', ')}</p>}
  <button className="rounded border px-3 py-2 text-xs" onClick={()=>void check()}>Durumu test et</button>
 </section>
}
