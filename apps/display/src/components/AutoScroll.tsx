import {useEffect,useRef,type ReactNode} from 'react';
export function AutoScroll({children,speed='medium',enabled=true}:{children:ReactNode;speed?:'slow'|'medium'|'fast';enabled?:boolean}){
 const outer=useRef<HTMLDivElement>(null),inner=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const el=outer.current,body=inner.current;if(!el||!body||!enabled)return;
  let frame=0,last=0,direction=1,pause=0,position=0;
  const stop=()=>{cancelAnimationFrame(frame);frame=0;last=0};
  const tick=(time:number)=>{
   const max=el.scrollHeight-el.clientHeight;if(max<=1){stop();el.scrollTop=0;return}
   if(!last)last=time;
   const delta=Math.min(50,time-last);last=time;
   if(time>=pause){
    position=Math.max(0,Math.min(max,position+direction*({slow:18,medium:32,fast:55}[speed])*delta/1000));
    el.scrollTop=position;
    if(el.scrollTop>=max-1){direction=-1;pause=time+1800}
    else if(el.scrollTop<=0&&direction<0){direction=1;pause=time+1800}
   }
   frame=requestAnimationFrame(tick);
  };
  const measure=()=>{stop();el.scrollTop=0;position=0;direction=1;pause=performance.now()+1800;if(el.scrollHeight>el.clientHeight+1)frame=requestAnimationFrame(tick)};
  const observer=new ResizeObserver(measure);observer.observe(el);observer.observe(body);measure();
  return()=>{observer.disconnect();stop()};
 },[enabled,speed]);
 return <div ref={outer} className={enabled?'auto-scroll-viewport':'h-full min-h-0'}>
  <div ref={inner} className={enabled?'auto-scroll-content':'h-full min-h-0'}>{children}</div>
 </div>
}
