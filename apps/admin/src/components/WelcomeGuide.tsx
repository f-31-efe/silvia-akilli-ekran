import {useState} from 'react';
import {ArrowLeft,ArrowRight,X} from 'lucide-react';
const steps=[
 {title:'Okul ekranını bağlayın',text:'Cihazlar & Eşleme bölümünden tahtanın ekrandaki kodunu girin. Yönetim bilgisayarı ve tahta aynı Wi-Fi/LAN ağında olmalıdır.'},
 {title:'İçeriği kolayca girin',text:'İçerik modüllerinde formu kullanın veya ders, nöbet ve yemek çizelgelerini Excel/CSV dosyasından aktarın.'},
 {title:'Düzeni ve temayı seçin',text:'Tuvalde kartları taşıyıp boyutlandırın. Otomatik Düzelt çakışmaları giderir, kayıtlı şablonlar hazır düzenler sunar.'},
 {title:'Önizleyin ve yayınlayın',text:'Taslağı kontrol edin. Ekranlara Yayınla düğmesi bağlı tahtalara güncel düzeni gönderir.'},
 {title:'Yayınları takip edin',text:'Yayın Geçmişi önceki sürümleri gösterir. Gerektiğinde bir sürümü seçip geri yükleyebilirsiniz.'},
];
export function WelcomeGuide({onClose}:{onClose:()=>void}){
 const [step,setStep]=useState(0),[skip,setSkip]=useState(false);
 const close=()=>{if(skip)localStorage.setItem('silvia-welcome-dismissed','yes');onClose()};
 return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
  <section className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
   <div className="flex items-start justify-between"><span className="text-xs font-semibold uppercase tracking-wide text-blue-700">Sılvıa Yönetim Paneli · {step+1}/{steps.length}</span><button onClick={close} aria-label="Kapat"><X className="h-5 w-5"/></button></div>
   <div className="mt-6 min-h-36"><h2 id="welcome-title" className="text-xl font-semibold">{steps[step].title}</h2><p className="mt-3 text-sm leading-6 text-slate-600">{steps[step].text}</p></div>
   <div className="my-4 flex gap-1">{steps.map((_,i)=><span key={i} className={'h-1.5 flex-1 rounded '+(i===step?'bg-blue-700':'bg-slate-200')}/>)}</div>
   <label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" checked={skip} onChange={e=>setSkip(e.target.checked)}/> Bir daha otomatik gösterme</label>
   <div className="mt-5 flex items-center justify-between"><button className="text-xs text-slate-500 underline" onClick={()=>{localStorage.setItem('silvia-welcome-dismissed','yes');onClose()}}>Rehberi Atla</button><button className="inline-flex items-center gap-1 rounded border px-3 py-2 text-sm disabled:opacity-40" disabled={step===0} onClick={()=>setStep(s=>s-1)}><ArrowLeft className="h-4 w-4"/>Geri</button>
    {step<steps.length-1?<button className="inline-flex items-center gap-1 rounded bg-blue-700 px-3 py-2 text-sm text-white" onClick={()=>setStep(s=>s+1)}>İleri<ArrowRight className="h-4 w-4"/></button>:
     <button className="rounded bg-blue-700 px-4 py-2 text-sm text-white" onClick={close}>Başlayalım</button>}
   </div>
  </section>
 </div>
}
