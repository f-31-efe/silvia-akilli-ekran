import {SPECIAL_DAYS,type SpecialDayConfig,type SpecialDayTemplate} from '@silvia/shared';
import {useState} from 'react';
import {HelpTip} from '../components/HelpTip';
import {api} from '../lib/api';

export function SpecialDaysPage({config,onSave,onPublish,onNotify}:{config?:SpecialDayConfig;onSave:(c:SpecialDayConfig)=>Promise<void>;onPublish:(c:SpecialDayConfig)=>Promise<void>;onNotify:(s:string,e?:boolean)=>void}){
 const [c,set]=useState<SpecialDayConfig>(config??{mode:'off',selectedId:'cumhuriyet',enabledIds:[],presentation:'banner',custom:[]});
 const [preview,setPreview]=useState(false);
 const all=[...SPECIAL_DAYS.map(d=>c.custom?.find(x=>x.id===d.id)??d),...(c.custom??[]).filter(d=>!SPECIAL_DAYS.some(x=>x.id===d.id))];
 const selected=all.find(d=>d.id===c.selectedId)??all[0];
 const isBuiltIn=SPECIAL_DAYS.some(d=>d.id===selected.id);
 function update(patch:Partial<SpecialDayTemplate>){const d={...selected,...patch};set({...c,custom:[...(c.custom??[]).filter(x=>x.id!==d.id),d]})}
 function removeSelected(){
  if(isBuiltIn){
   const nextCustom=(c.custom??[]).filter(x=>x.id!==selected.id);
   set({...c,custom:nextCustom});
   onNotify('Varsayılan şablon değerleri geri yüklendi.');
   return;
  }
  if(!window.confirm(`"${selected.title}" özel gününü silmek istiyor musunuz?`))return;
  const nextCustom=(c.custom??[]).filter(x=>x.id!==selected.id);
  const nextEnabled=c.enabledIds.filter(id=>id!==selected.id);
  set({...c,selectedId:SPECIAL_DAYS[0].id,enabledIds:nextEnabled,custom:nextCustom});
  onNotify('Özel gün silindi.');
 }
 async function video(file:File){try{const a=await api.uploadMedia(file,'video');update({videoUrl:a.url})}catch(e){onNotify(String(e),true)}}
 async function image(file:File){try{const a=await api.uploadMedia(file,'image');update({imageUrl:a.url})}catch(e){onNotify(String(e),true)}}
 return <div className="space-y-5">
  <div>
   <h2 className="text-xl font-semibold">Milli Bayramlar &amp; Özel Günler</h2>
   <p className="text-xs text-slate-500">8 hazır milli bayram ve kendi özel günleriniz. Düzenleyici’den normal kart olarak da ekleyebilir veya tam ekran yayınlayabilirsiniz.</p>
  </div>
  <div className="grid gap-4 rounded-2xl border bg-white p-5">
   <label className="text-sm">Şablon<select className="mt-1 block w-full rounded border p-2" value={selected.id} onChange={e=>{set({...c,selectedId:e.target.value});setPreview(false)}}>
    {all.map(d=><option key={d.id} value={d.id}>{d.title} ({d.date})</option>)}</select></label>
   <div className="flex flex-wrap gap-2">
    <button className="rounded border px-3 py-2 text-sm" onClick={()=>{const d={id:'custom-'+Date.now(),date:'01-01',title:'Özel Okul Günü',accent:'#355B4C',bg:'#F4EFE6',ink:'#23201A',program:''};set({...c,selectedId:d.id,custom:[...(c.custom??[]),d]})}}>+ Özel gün oluştur</button>
    <button className="rounded border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" onClick={removeSelected}>{isBuiltIn?'Varsayılana sıfırla':'Özel günü sil'}</button>
    <select className="rounded border px-2 text-sm" value={c.presentation} onChange={e=>set({...c,presentation:e.target.value as 'full'|'banner'})}><option value="banner">Üst şerit / Kart modu</option><option value="full">Tam ekran mod</option></select>
   </div>
   <label className="text-sm">Başlık<input className="block w-full rounded border p-2" value={selected.title} onChange={e=>update({title:e.target.value})}/></label>
   <label className="text-sm">Her yıl tarih (AA-GG)<input type="date" className="block rounded border p-2" value={'2028-'+selected.date} onChange={e=>{if(e.target.value)update({date:e.target.value.slice(5)})}}/></label>
   <label className="text-sm">Alıntı<input className="block w-full rounded border p-2" value={selected.quote??''} onChange={e=>update({quote:e.target.value})}/></label>
   <label className="text-sm">Tören programı<textarea className="block w-full rounded border p-2" value={selected.program??''} onChange={e=>update({program:e.target.value})}/></label>
   <label className="text-sm">Geri sayım saati<input type="time" className="block rounded border p-2" value={selected.countdownTime??''} onChange={e=>update({countdownTime:e.target.value})}/></label>
   <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
    <label className="text-sm">Görsel yükle<input type="file" accept="image/*" className="block" onChange={e=>{const f=e.target.files?.[0];if(f)void image(f)}}/></label>
    <label className="text-sm">Video yükle<input type="file" accept="video/*" className="block" onChange={e=>{const f=e.target.files?.[0];if(f)void video(f)}}/></label>
   </div>
   <label className="text-sm"><input type="checkbox" checked={c.enabledIds.includes(selected.id)} onChange={e=>set({...c,enabledIds:e.target.checked?[...c.enabledIds,selected.id]:c.enabledIds.filter(id=>id!==selected.id)})}/> Bu günü otomatik etkinleştir <HelpTip text="Seçili özel gün kendi tarihinde otomatik gösterilir."/></label>
   <button className="rounded border px-3 py-2 text-sm" onClick={()=>setPreview(!preview)}>Önizleme</button>
   {preview&&<div className="aspect-video rounded-2xl p-8 flex flex-col justify-center text-center" style={{background:selected.bg,color:selected.ink,borderTop:'5px solid '+selected.accent}}>
    <h3 className="text-2xl font-semibold">{selected.title}</h3><p>{selected.quote}</p><p className="whitespace-pre-line">{selected.program}</p>
   </div>}
   <div className="flex flex-wrap gap-2">
    <button className="rounded border px-3 py-2 text-sm" onClick={()=>void onSave({...c,mode:'auto'})}>Otomatik tarih modunu kaydet</button>
    <button className="rounded bg-blue-700 px-3 py-2 text-sm text-white" onClick={()=>void onPublish({...c,mode:'manual'})}>Şimdi yayınla</button>
    <button className="rounded border px-3 py-2 text-sm" onClick={()=>void onPublish({...c,mode:'off'})}>Normal moda dön</button>
   </div>
  </div>
 </div>
}
