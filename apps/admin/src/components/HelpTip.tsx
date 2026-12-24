import {useEffect,useRef,useState} from 'react';
import {CircleHelp} from 'lucide-react';
export function HelpTip({text,label='Yardım'}:{text:string;label?:string}){
 const [open,setOpen]=useState(false),root=useRef<HTMLSpanElement>(null);
 const [position,setPosition]=useState({left:12,top:12});
 const show=()=>{const r=root.current?.getBoundingClientRect();if(r)setPosition({left:Math.max(12,Math.min(window.innerWidth-268,r.left+r.width/2-128)),top:Math.min(window.innerHeight-120,r.bottom+8)});setOpen(true)};
 useEffect(()=>{
  if(!open)return;
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};
  const outside=(e:MouseEvent)=>{if(!root.current?.contains(e.target as Node))setOpen(false)};
  document.addEventListener('keydown',key);document.addEventListener('mousedown',outside);
  return()=>{document.removeEventListener('keydown',key);document.removeEventListener('mousedown',outside)};
 },[open]);
 return <span className="relative inline-flex align-middle" ref={root} onMouseEnter={show} onMouseLeave={()=>setOpen(false)}>
  <button type="button" aria-label={label} aria-expanded={open} onClick={()=>open?setOpen(false):show()} onFocus={show}
   className="ml-1 inline-flex h-5 w-5 items-center justify-center rounded-full text-slate-500 hover:bg-blue-50 hover:text-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500">
   <CircleHelp className="h-4 w-4"/>
  </button>
  {open&&<span role="tooltip" className="fixed z-[120] w-64 rounded-lg border border-slate-200 bg-white p-3 text-left text-xs font-normal leading-relaxed text-slate-700 shadow-xl" style={position}>
   {text}
  </span>}
 </span>
}
