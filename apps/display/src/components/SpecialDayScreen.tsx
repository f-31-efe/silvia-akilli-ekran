import type {SpecialDayTemplate} from '@silvia/shared';
import {resolveMediaUrl} from '../lib/storage';
import {CachedImage} from './CachedImage';
export function SpecialDayScreen({day,full,now,serverUrl}:{day:SpecialDayTemplate;full:boolean;now:Date;serverUrl:string}){
 const seconds=day.countdownTime?Math.max(0,Math.floor((new Date(now.toDateString()+' '+day.countdownTime).getTime()-now.getTime())/1000)):0;
 const count=String(Math.floor(seconds/3600)).padStart(2,'0')+':'+String(Math.floor(seconds/60)%60).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
 if(!full)return <div className="px-6 py-2 font-semibold text-center" style={{background:day.bg,color:day.ink,borderBottom:'2px solid '+day.accent}}>{day.title}</div>;
 return <section className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-6 p-[5%] text-center overflow-hidden"
   style={{backgroundColor:day.bg,color:day.ink,borderTop:'10px solid '+day.accent}}>
   <div className="text-sm font-semibold tracking-widest">DÖRTYOL FEN LİSESİ</div>
   <h1 className="font-heading text-[clamp(2rem,5vw,6rem)] font-bold leading-tight">{day.title}</h1>
   {day.imageUrl&&<CachedImage className="max-h-[28vh] max-w-[70vw] rounded-xl object-contain" src={resolveMediaUrl(day.imageUrl,serverUrl)} alt=""/>}
   {day.videoUrl&&<video className="max-h-[28vh] max-w-[70vw] rounded-xl" src={resolveMediaUrl(day.videoUrl,serverUrl)} autoPlay muted loop playsInline/>}
   {day.quote&&<blockquote className="font-heading text-[clamp(1.3rem,2.6vw,3rem)]">{day.quote}</blockquote>}
   {day.program&&<p className="whitespace-pre-line text-[clamp(1rem,1.8vw,2rem)]">{day.program}</p>}
   {seconds>0&&<div className="tabular-nums text-2xl font-bold">{count}</div>}
 </section>
}
