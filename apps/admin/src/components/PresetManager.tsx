import {useState} from 'react';
import {type AppearanceConfig,type BoardSnapshot,type LayoutConfig,generateId,createDefaultSnapshot,WIDGET_CATALOG} from '@silvia/shared';
import {BoardPreview} from './BoardPreview';
import {HelpTip} from './HelpTip';
type Preset={id:string;name:string;layout:LayoutConfig;appearance:Omit<AppearanceConfig,'presets'>};
export function PresetManager({snapshot,onSave,onApply}:{snapshot:BoardSnapshot;onSave:(p:Preset[])=>void;onApply:(p:Preset)=>void}){
 const [name,setName]=useState(''),[selected,setSelected]=useState<Preset|null>(null);
 const saved=snapshot.appearance.presets??[];
 const defaults=createDefaultSnapshot();
 const builtins:Preset[]=[
  {id:'builtin-standard',name:'Standart Okul Günü',layout:defaults.layout,appearance:defaults.appearance},
  ...(['live-schedule','calendar','announcements'] as const).map((type,i)=>({
   id:'builtin-'+type,name:['Sınav Haftası','Etkinlik Takvimi','Tören ve Duyurular'][i],
   appearance:{...defaults.appearance,themeId:(['classic-academic','warm-campus','midnight-burgundy'] as const)[i],floatingBars:true,blurPx:12},
   layout:{...defaults.layout,widgets:[type,'announcements' as const].filter((t,j,a)=>a.indexOf(t)===j).map((t,j)=>({
    id:'builtin-'+t,type:t,title:WIDGET_CATALOG.find(w=>w.type===t)?.label??t,
    visible:true,x:j*6,y:0,w:6,h:8,zIndex:j+1
   }))}
  }))
 ];
 const clean=(p:Preset)=>{const {presets: _presets,...a}=p.appearance as AppearanceConfig;return {...p,appearance:a}};
 function add(p:Preset){onSave([...saved,clean(p)])}
 return <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
  <h3 className="font-semibold">Kayıtlı Şablonlar <HelpTip text="Mevcut tema ve kart yerleşimini kaydedin. Önizleyip taslağa uygulayabilirsiniz."/></h3>
  <div className="flex gap-2"><input className="min-w-0 flex-1 rounded border px-3 py-2 text-sm" placeholder="Şablon adı" value={name} onChange={e=>setName(e.target.value)}/>
   <button className="rounded bg-slate-900 px-3 text-xs text-white" disabled={!name.trim()} onClick={()=>{add({id:generateId('preset'),name:name.trim(),layout:structuredClone(snapshot.layout),appearance:{...snapshot.appearance}});setName('')}}>Mevcut düzeni kaydet</button></div>
  {[...builtins,...saved].map(p=><div key={p.id} className="flex flex-wrap items-center gap-2 border-b py-2">
   <span className="flex-1 text-sm">{p.name}</span>
   <button className="text-xs" onClick={()=>setSelected(p)}>Önizle</button>
   <button className="text-xs" onClick={()=>onApply(clean(p))}>Uygula</button>
   <button className="text-xs" onClick={()=>add({...p,id:generateId('preset'),name:p.name+' kopyası'})}>Çoğalt</button>
   {saved.some(x=>x.id===p.id)&&<><button className="text-xs" onClick={()=>{const n=window.prompt('Yeni şablon adı',p.name)?.trim();if(n)onSave(saved.map(x=>x.id===p.id?{...x,name:n}:x))}}>Yeniden adlandır</button>
    <button className="text-xs text-red-700" onClick={()=>onSave(saved.filter(x=>x.id!==p.id))}>Sil</button></>}
  </div>)}
  {selected&&<div><BoardPreview snapshot={{...snapshot,layout:selected.layout,appearance:{...snapshot.appearance,...selected.appearance}}}/><button className="text-xs" onClick={()=>{onApply(clean(selected));setSelected(null)}}>Önizlemeyi uygula</button></div>}
 </section>
}
export type {Preset};
