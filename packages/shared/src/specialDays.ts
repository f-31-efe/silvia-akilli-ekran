import type {SpecialDayConfig,SpecialDayTemplate} from './types.js';
const make=(id:string,date:string,title:string,accent:string,bg:string,ink:string,quote?:string):SpecialDayTemplate=>({id,date,title,accent,bg,ink,quote,program:''});
export const SPECIAL_DAYS:SpecialDayTemplate[]=[
 make('cumhuriyet','10-29','29 Ekim Cumhuriyet Bayramı','#C51D34','#FFF5F3','#651122','Egemenlik kayıtsız şartsız milletindir.'),
 make('anma','11-10',"10 Kasım Atatürk’ü Anma Günü",'#766B60','#252526','#F4EEE3'),
 make('nisan','04-23','23 Nisan Ulusal Egemenlik ve Çocuk Bayramı','#C92535','#FFF5F1','#731522'),
 make('mayis','05-19','19 Mayıs Atatürk’ü Anma, Gençlik ve Spor Bayramı','#B81932','#FFF1F1','#651122'),
 make('zafer','08-30','30 Ağustos Zafer Bayramı','#BB1730','#FFF4F0','#641020'),
 make('canakkale','03-18','18 Mart Çanakkale Zaferi ve Şehitleri Anma Günü','#846B52','#302B27','#F7EBDD'),
 make('temmuz','07-15','15 Temmuz Demokrasi ve Millî Birlik Günü','#B91C32','#FFF3EF','#671324'),
 make('ogretmen','11-24','24 Kasım Öğretmenler Günü','#376855','#F2F5E9','#233D31'),
];
export function activeSpecialDay(config:SpecialDayConfig|undefined,now:Date):SpecialDayTemplate|undefined {
 if(!config||config.mode==='off')return undefined;
 const all=[...SPECIAL_DAYS.map(d=>config.custom?.find(x=>x.id===d.id)??d),...(config.custom??[]).filter(d=>!SPECIAL_DAYS.some(x=>x.id===d.id))];
 if(config.mode==='manual')return all.find(d=>d.id===config.selectedId);
 const date=String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
 return all.find(d=>d.date===date&&config.enabledIds.includes(d.id));
}
