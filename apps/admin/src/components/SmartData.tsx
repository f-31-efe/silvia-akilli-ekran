import {useMemo,useState} from 'react';
import {HelpTip} from './HelpTip';
import {parseFlexibleDate,inferDateOrder,type DateOrder,ALL_DAYS_TR,DAY_LABELS_TR,getIsoDateString,type ContentData,type DayOfWeek} from '@silvia/shared';

type Target = 'dormMenus'|'dutyTeachers'|'dormDuties'|'lessons'|'calendarEvents'|'staff';
type Row = Record<string,string>;
type Field = {key:string; label:string; aliases:string[]; required?:boolean};
const date:Field={key:'date',label:'Tarih',aliases:['tarih','gun tarih','date']};
const day:Field={key:'day',label:'Gün',aliases:['gun','hafta gunu','day']};
const teacher:Field={key:'teacher',label:'Öğretmen',aliases:['ogretmen','belletmen','nobetci','teacher'],required:true};
const fields:Record<Target,Field[]>={
 dormMenus:[date,{key:'lunch',label:'Öğle Yemeği',aliases:['ogle','ogle yemegi','lunch'],required:true},{key:'lunchCalories',label:'Öğle kcal',aliases:['ogle kcal','lunch calories']}],
 dutyTeachers:[day,{key:'area',label:'Nöbet yeri',aliases:['nobet yeri','kat','gorev','alan','area'],required:true},teacher,{key:'timeRange',label:'Saat',aliases:['saat','time']}],
 dormDuties:[day,teacher,{key:'role',label:'Görev',aliases:['gorev','role']},{key:'shift',label:'Saat',aliases:['saat','vardiya','shift']},{key:'floor',label:'Kat',aliases:['kat','bolum','floor']}],
 lessons:[day,{key:'period',label:'Ders no',aliases:['ders no','ders saati','period']},{key:'className',label:'Sınıf',aliases:['sinif','class'],required:true},{key:'subject',label:'Ders',aliases:['ders','brans','subject'],required:true},teacher],
 calendarEvents:[date,{key:'title',label:'Başlık',aliases:['baslik','etkinlik','sinav','title'],required:true},{key:'type',label:'Tür',aliases:['tur','type']},{key:'location',label:'Yer',aliases:['yer','konum','location']}],
 staff:[{key:'name',label:'Ad soyad',aliases:['ad soyad','isim','ad','name'],required:true},{key:'role',label:'Görev',aliases:['gorev','role']},{key:'branch',label:'Branş',aliases:['brans','alan','branch']}]};
const names:Record<Target,string>={dormMenus:'Pansiyon yemek listesi',dutyTeachers:'Nöbetçi öğretmenler',dormDuties:'Pansiyon nöbetçileri',lessons:'Ders programı',calendarEvents:'Akademik takvim',staff:'Öğretmen kadrosu'};
const norm=(s:string)=>s.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/[^a-z0-9]+/g,' ').trim();
function parseDay(s:string):DayOfWeek|undefined {
 return ALL_DAYS_TR.find(d=>norm(d)===norm(s)||norm(DAY_LABELS_TR[d])===norm(s));
}
function id(){return 'row-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9)}
function convert(target:Target,r:Row,index:number,order:DateOrder):Record<string,unknown>{
 const d=parseFlexibleDate(r.date||'',order), dayValue=parseDay(r.day||'') || (d?ALL_DAYS_TR[(new Date(d+'T12:00:00').getDay()+6)%7]:undefined);
 const base={id:r.__id||id()};
 switch(target){
 case 'dormMenus': return {...base,date:d,dayOfWeek:dayValue,lunch:(r.lunch||'').split(/[,|]/).map(s=>s.trim()).filter(Boolean),lunchCalories:Number(r.lunchCalories)||undefined};
 case 'dutyTeachers':return {...base,day:dayValue||'pazartesi',area:r.area,teacher:r.teacher,timeRange:r.timeRange||undefined};
 case 'dormDuties':return {...base,day:dayValue||'pazartesi',date:d||undefined,teacher:r.teacher,role:r.role||'Belletmen',shift:r.shift||'',floor:r.floor||undefined};
 case 'lessons':return {...base,day:dayValue||'pazartesi',period:Number(r.period)||1,className:r.className,subject:r.subject,teacher:r.teacher};
 case 'calendarEvents':return {...base,title:r.title,date:d,type:['sinav','toren','tatil','etkinlik','toplanti'].includes(norm(r.type||''))?norm(r.type||''):'etkinlik',location:r.location||undefined};
 case 'staff':return {...base,name:r.name,role:r.role||'Öğretmen',branch:r.branch||'',group:'ogretmen',order:index,active:true};
 }
}
export function SmartData({content,onSave,onNotify,initialTarget='dormMenus'}:{initialTarget?:Target;content:ContentData;onSave:<K extends keyof ContentData>(k:K,v:ContentData[K])=>Promise<void>;onNotify:(s:string,error?:boolean)=>void}){
 const [target,setTarget]=useState<Target>(initialTarget),[month,setMonth]=useState(getIsoDateString().slice(0,7));
 const [weekStart,setWeekStart]=useState(()=>{const d=new Date();d.setDate(d.getDate()-(d.getDay()+6)%7);return getIsoDateString(d)});
 const [rows,setRows]=useState<Row[]>([]),[mode,setMode]=useState<'grid'|'import'>('grid');
 const [headers,setHeaders]=useState<string[]>([]),[raw,setRaw]=useState<string[][]>([]),[mapping,setMapping]=useState<Record<string,number>>({});
 const [overwrite,setOverwrite]=useState(false),[model,setModel]=useState(''),[models,setModels]=useState<string[]>([]),[aiStatus,setAiStatus]=useState('Kontrol edilmedi');
 const [weekends,setWeekends]=useState(false);
 const [dateOrder,setDateOrder]=useState<'auto'|DateOrder>('auto');
 const [errors,setErrors]=useState<{row?:number;field?:string;message:string}[]>([]);
 const fs=fields[target];
 const weekly=['dutyTeachers','dormDuties','lessons'].includes(target);
 const dates=useMemo(()=>{
  if(weekly){const start=new Date(weekStart+'T12:00:00');return Array.from({length:7},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);return getIsoDateString(d)})}
  const [y,m]=month.split('-').map(Number);return Array.from({length:new Date(y,m,0).getDate()},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))
 },[month,weekStart,weekly]);
 function grid(t:Target=target,ds=dates){
  const existing=content[t] as unknown as Record<string,unknown>[];
  return ds.flatMap(d=>{
   const dw=ALL_DAYS_TR[(new Date(d+'T12:00:00').getDay()+6)%7];
   const matches=existing.filter(x=>x.date===d || (!x.date && (x.day===dw||x.dayOfWeek===dw)));
   return (matches.length?matches:[undefined]).map(r=>{
    const out:Row={date:d,day:dw};if(r?.id)out.__id=String(r.id);
    for(const f of fields[t])if(r && r[f.key]!=null)out[f.key]=Array.isArray(r[f.key])?(r[f.key] as string[]).join(', '):String(r[f.key]);
    return out;
   });
  });
 }
 function copyPreviousWeek(){
  const a=shown.map(r=>({...r}));
  for(let i=0;i<a.length;i++){
   const d=new Date(a[i].date+'T12:00:00');d.setDate(d.getDate()-7);const prev=getIsoDateString(d);
   const src=grid(target,[prev])[0];
   for(const f of fs)if(!['date','day'].includes(f.key))a[i][f.key]=src[f.key]||'';
  }
  setRows(a);
 }
 const shown=rows.length?rows: mode==='grid'?grid():[];
 function setCell(i:number,k:string,v:string){setErrors([]);const next=shown.map(r=>({...r}));next[i][k]=v;setRows(next)}
 function changeTarget(t:Target){setErrors([]);setTarget(t);setRows([]);setHeaders([]);setRaw([]);setMapping({})}
 function validate(r:Row){return fs.filter(f=>f.required&&!r[f.key]?.trim()).map(f=>f.key)}
 async function save(){
  const order=dateOrder==='auto'?inferDateOrder(shown.map(r=>r.date||'')):dateOrder;
  const entries=shown.map((r,i)=>({r,i})).filter(({r})=>fs.some(f=>!['date','day'].includes(f.key)&&r[f.key]?.trim()));
  const problems:{row?:number;field?:string;message:string}[]=[];
  if(!entries.length)problems.push({message:'Kaydedilecek kayıt yok. En az bir satıra içerik girin veya Excel sütunlarını eşleştirin.'});
  for(const {r,i} of entries){
   for(const key of validate(r)){
    const label=fs.find(f=>f.key===key)?.label||key;
    problems.push({row:i,field:key,message:label+' alanı zorunlu. Bu hücreyi doldurun.'});
   }
   if((target==='calendarEvents'||target==='dormMenus')&&!parseFlexibleDate(r.date||'',order))
    problems.push({row:i,field:'date',message:r.date?'Tarih geçersiz ('+r.date+'). Örnek: 14 12 2026 veya 2026-12-14.':'Tarih eksik. Örnek: 14 12 2026.'});
   if(r.day&&!parseDay(r.day))problems.push({row:i,field:'day',message:'Gün tanınmadı ('+r.day+'). Örnek: Pazartesi.'});
   if(target==='lessons'&&r.period&&(!Number.isInteger(Number(r.period))||Number(r.period)<1))
    problems.push({row:i,field:'period',message:'Ders no pozitif bir tam sayı olmalı.'});
   if(target==='dormMenus'&&r.lunchCalories&&(!Number.isFinite(Number(r.lunchCalories))||Number(r.lunchCalories)<0))
    problems.push({row:i,field:'lunchCalories',message:'Öğle kcal boş bırakılabilir veya sıfırdan büyük bir sayı olmalı.'});
  }
  if(problems.length){setErrors(problems);onNotify(problems.length+' hata var. Ayrıntılar tablonun üstünde.',true);return}
  setErrors([]);
  const valid=entries.map(x=>x.r);
  const added=valid.map((r,i)=>convert(target,r,i,order)) as unknown as ContentData[Target];
  const old=content[target] as unknown as Record<string,unknown>[];
  const key=(x:Record<string,unknown>)=>{const {id:unused,...rest}=x;return JSON.stringify(rest)};
  const incoming=added as unknown as Record<string,unknown>[];
  const merged=overwrite?added:[...old.map(o=>incoming.find(n=>n.id===o.id)??o),
   ...incoming.filter(n=>!old.some(o=>o.id===n.id||key(o)===key(n)))] as unknown as ContentData[Target];
  try{await onSave(target,merged);onNotify('Toplu kayıt taslağa eklendi.');setRows([])}catch(e){const message='Kayıt sunucuya yazılamadı. '+String(e);setErrors([{message}]);onNotify(message,true)}
 }
 async function template(){
  const XLSX=await import('xlsx');const sheet=XLSX.utils.aoa_to_sheet([fs.map(f=>f.label)]);
  const book=XLSX.utils.book_new();XLSX.utils.book_append_sheet(book,sheet,'Şablon');XLSX.writeFile(book,target+'-sablon.xlsx');
 }
 async function load(file:File){
  try{
   if(file.size>20*1024*1024)throw Error('Dosya 20 MB sınırını aşıyor.');
   const XLSX=await import('xlsx');const book=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:true});
   const sheet=book.Sheets[book.SheetNames[0]];
   const matrix=XLSX.utils.sheet_to_json<unknown[]>(sheet,{header:1,defval:'',raw:false,dateNF:'yyyy-mm-dd'}) as unknown[][];
   for(const m of sheet['!merges']||[]){const v=matrix[m.s.r]?.[m.s.c]??'';for(let r=m.s.r;r<=m.e.r;r++){matrix[r]??=[];for(let c=m.s.c;c<=m.e.c;c++)if(!matrix[r][c])matrix[r][c]=v}}
   const data=matrix.map(r=>r.map(v=>String(v??'').trim())).filter(r=>r.some(Boolean));
   let best=0,score=-1;
   data.slice(0,30).forEach((r,i)=>{const n=r.filter(c=>fs.some(f=>[f.label,...f.aliases].some(a=>norm(a)===norm(c)))).length;if(n>score){score=n;best=i}});
   if(!data.length)throw Error('Dosya boş.');
   const h=data[best];const map:Record<string,number>={};
   fs.forEach(f=>{map[f.key]=h.findIndex(c=>[f.label,...f.aliases].some(a=>norm(a)===norm(c)))});
   setHeaders(h);setRaw(data.slice(best+1));setMapping(map);setRows([]);setMode('import');
  }catch(e){const message='Dosya okunamadı. '+String(e);setErrors([{message}]);onNotify(message,true)}
 }
 function previewImport(){
  setRows(raw.map(r=>Object.fromEntries(fs.map(f=>[f.key,r[mapping[f.key]]||'']))));setMode('import');
 }
 async function checkAI(){
  try{const r=await fetch('/api/local-ai/status');if(!r.ok)throw Error();const j=await r.json();setModels(j.models||[]);setModel(j.models?.[0]||'');setAiStatus(j.models?.length?'Bağlı':'Model bulunamadı')}
  catch{setModels([]);setAiStatus('Ollama çevrimdışı · sütun eşleştirme kullanılabilir')}
 }
 async function aiMap(){
  try{const r=await fetch('/api/local-ai/map',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model,headers,fields:fs.map(f=>f.key),sample:raw.slice(0,8)})});if(!r.ok)throw Error();const j=await r.json();setMapping(Object.fromEntries(fs.map(f=>[f.key,Number.isInteger(j[f.key])&&j[f.key]>=0&&j[f.key]<headers.length?j[f.key]:-1])));setAiStatus('Öneri hazır, eşleştirmeleri kontrol edin')}
  catch{setAiStatus('AI yanıtı alınamadı, elle eşleştirebilirsiniz')}
 }
 return <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
  <h2 className="font-semibold text-slate-900">Aylık veri girişi ve akıllı içe aktarma <HelpTip text="Excel şablonunu doldurun, sütunları eşleyin ve önizlemeden sonra taslağa ekleyin."/></h2>
  <div className="flex flex-wrap gap-3">
   <select className="rounded border p-2 text-sm" value={target} onChange={e=>changeTarget(e.target.value as Target)}>{Object.entries(names).map(([k,n])=><option key={k} value={k}>{n}</option>)}</select>
   <button className="rounded border px-3 text-xs" onClick={()=>{setMode('grid');setRows([])}}>Aylık tablo</button>
   <button className="rounded border px-3 text-xs" onClick={()=>{setMode('import');setRows([])}}>Excel / CSV</button>
   <button className="rounded border px-3 text-xs" onClick={()=>void template()}>Boş .xlsx şablonu</button><button className="rounded border px-3 text-xs" onClick={()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([fs.map(f=>f.label).join(',')+'\r\n'],{type:'text/csv;charset=utf-8'}));a.download=target+'-sablon.csv';a.click();URL.revokeObjectURL(a.href)}}>Boş .csv şablonu</button>
  </div>
  {mode==='grid'&&<div className="flex flex-wrap gap-2 text-xs">
   {weekly?<input type="date" value={weekStart} onChange={e=>{if(e.target.value){setWeekStart(e.target.value);setRows([])}}}/>:
   <input type="month" value={month} onChange={e=>{if(e.target.value){setMonth(e.target.value);setRows([])}}}/>}
   <button className="rounded border px-2" onClick={copyPreviousWeek}>Geçen haftayı kopyala</button>
   <button className="rounded border px-2" onClick={()=>{const a=shown.map(r=>({...r}));for(let i=7;i<a.length;i++)for(const f of fs)if(!['date','day'].includes(f.key))a[i][f.key]=a[i-7][f.key]||'';setRows(a)}}>İlk haftayı aya kopyala</button>
   <button className="rounded border px-2" onClick={()=>{const a=shown.map(r=>({...r}));for(let i=1;i<a.length;i++)for(const f of fs)if(!['date','day'].includes(f.key))a[i][f.key]=a[0][f.key]||'';setRows(a)}}>Tüm aya uygula</button>
   <button className="rounded border px-2" onClick={()=>{const next=!weekends;setWeekends(next);if(!next)setRows(shown.map(r=>['cumartesi','pazar'].includes(r.day)?{date:r.date,day:r.day}:r))}}>{weekends?'Hafta sonunu boş bırak':'Hafta sonunu boş bırak / kopyala'}</button>
   {weekends&&<button className="rounded border px-2" onClick={()=>setRows(shown.map((r,i)=>['cumartesi','pazar'].includes(r.day)?{...shown[Math.max(0,i-1)],date:r.date,day:r.day}:r))}>Hafta sonuna önceki günü kopyala</button>}
  </div>}
  {mode==='import'&&<div className="space-y-3">
   <input type="file" accept=".xlsx,.xls,.csv" onChange={e=>{const f=e.target.files?.[0];if(f)void load(f)}}/>
   <div className="flex flex-wrap items-center gap-2 text-xs"><button className="rounded border px-2 py-1" onClick={()=>void checkAI()}>Yerel AI durumunu test et</button>{aiStatus}
    <select value={model} onChange={e=>setModel(e.target.value)}>{models.map(m=><option key={m}>{m}</option>)}</select>
    <button disabled={!model||!headers.length} className="rounded border px-2 py-1" onClick={()=>void aiMap()}>AI ile eşleştir</button>
   </div>
   {!!headers.length&&<><div className="grid gap-2 sm:grid-cols-2">{fs.map(f=><label key={f.key} className="text-xs">{f.label}
    <select className="ml-2 rounded border p-1" value={mapping[f.key]??-1} onChange={e=>setMapping({...mapping,[f.key]:Number(e.target.value)})}>
     <option value={-1}>Eşleştirilmedi</option>{headers.map((h,i)=><option key={i} value={i}>{h||'Sütun '+(i+1)}</option>)}
    </select></label>)}</div>
    <button className="rounded border px-3 py-2 text-xs" onClick={previewImport}>Önizlemeyi oluştur</button></>}
  </div>}
  {(target==='dormMenus'||target==='calendarEvents')&&<label className="flex items-center gap-2 text-xs text-slate-600">
   Tarih sırası <HelpTip text="Otomatik sıra çoğu tarihi tanır. Gerekirse Gün / Ay / Yıl seçin."/>
   <select className="rounded border p-2" value={dateOrder} onChange={e=>{setDateOrder(e.target.value as 'auto'|DateOrder);setErrors([])}}>
    <option value="auto">Otomatik</option><option value="dmy">Gün / Ay / Yıl</option><option value="mdy">Ay / Gün / Yıl</option>
   </select>
   <span>Örnek: 14 12 2026</span>
  </label>}
  {!!errors.length&&<div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">
   <strong>{errors.length} sorun bulundu</strong>
   <ul className="mt-2 max-h-52 space-y-1 overflow-auto">{errors.slice(0,100).map((e,i)=><li key={i}>
    {e.row!=null?<button className="text-left underline" onClick={()=>document.getElementById('smart-'+e.row+'-'+e.field)?.focus()}>
     Satır {e.row+1} · {fs.find(f=>f.key===e.field)?.label??e.field}: {e.message}</button>:e.message}
   </li>)}</ul>{errors.length>100&&<p>İlk 100 sorun gösteriliyor.</p>}
  </div>}
  {(mode==='grid'||rows.length>0)&&<><div className="max-h-[480px] overflow-auto"><table className="w-full border-collapse text-xs"><thead className="sticky top-0 bg-slate-100"><tr>
   {mode==='grid'&&!fs.some(f=>f.key==='date')&&<th className="p-2">Tarih</th>}
   {fs.map(f=><th className="border p-2" key={f.key}>{f.label}</th>)}</tr></thead>
   <tbody>{shown.map((r,i)=><tr key={i}>
    {mode==='grid'&&!fs.some(f=>f.key==='date')&&<td className="border p-2">{r.date}</td>}
    {fs.map((f,j)=><td key={f.key} className={'border '+(validate(r).includes(f.key)?'bg-amber-100':'')}><input id={'smart-'+i+'-'+f.key} className="w-full min-w-20 bg-transparent p-2" value={r[f.key]||''}
      onChange={e=>setCell(i,f.key,e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();const table=e.currentTarget.closest('table');const inputs=table?.querySelectorAll('tbody input');const next=inputs?.[(i+1)*fs.length+j] as HTMLInputElement|undefined;next?.focus()}}}/></td>)}
   </tr>)}</tbody></table></div>
   {mode==='grid'&&weekly&&<button className="rounded border px-3 py-1 text-xs" onClick={()=>setRows([...shown,{date:dates[0],day:ALL_DAYS_TR[(new Date(dates[0]+'T12:00:00').getDay()+6)%7]}])}>Satır ekle</button>}
   <div className="flex flex-wrap items-center gap-3 text-xs">
    <select value={overwrite?'replace':'merge'} onChange={e=>setOverwrite(e.target.value==='replace')} className="rounded border p-2">
     <option value="merge">Birleştir / eksikleri ekle</option><option value="replace">Tüm modül verisinin üzerine yaz</option>
    </select><button className="rounded-lg bg-slate-900 px-4 py-2 text-white" onClick={()=>void save()}>Taslağa kaydet</button>
   </div></>}
 </section>
}
