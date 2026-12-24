import {ArrowRight,BookOpen,ClipboardList,LayoutGrid,Monitor} from 'lucide-react';
type Props={go:(tab:string)=>void};
const cards=[
 {icon:Monitor,title:'Hızlı başlangıç',text:'Sunucu bilgisayarını açın, tahta aynı yerel ağa bağlı olsun. Eşleme kodunu Cihazlar bölümünden girin.',tab:'devices',label:'Cihaz eşlemeye git'},
 {icon:ClipboardList,title:'Veri ve Excel girişi',text:'Bir içerik modülü seçin. Formdan kayıt ekleyin ya da Excel/CSV şablonunu indirip dosyanızı aktarın.',tab:'content:announcements',label:'Duyurulara git'},
 {icon:LayoutGrid,title:'Düzenleyici ipuçları',text:'Kartı sürükleyerek taşıyın, köşesinden boyutlandırın. Çakışma uyarısında Otomatik Düzelt’i kullanın.',tab:'layout',label:'Düzenleyiciye git'},
 {icon:BookOpen,title:'Sık sorulanlar',text:'Tahta bağlanmıyorsa IP adresini ve aynı ağda olduğunu kontrol edin. IP değiştiyse cihaz ayarlarından sunucu adresini güncelleyin. Kayıt silinmişse yedeği geri yükleyin.',tab:'devices',label:'Bağlantıyı kontrol et'},
];
export function HowToUsePage({go}:Props){return <div className="space-y-5">
 <div><h2 className="text-xl font-semibold">Nasıl Kullanılır?</h2><p className="mt-1 text-sm text-slate-600">Silvia Yönetim Paneli için kısa başlangıç rehberi.</p></div>
 <div className="grid gap-4 md:grid-cols-2">{cards.map(c=>{const Icon=c.icon;return <article key={c.title} className="rounded-xl border bg-white p-5">
  <Icon className="h-6 w-6 text-blue-700"/><h3 className="mt-3 font-semibold">{c.title}</h3><p className="mt-2 min-h-14 text-sm leading-6 text-slate-600">{c.text}</p>
  <button onClick={()=>go(c.tab)} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-blue-700">{c.label}<ArrowRight className="h-4 w-4"/></button>
 </article>})}</div>
 </div>}
