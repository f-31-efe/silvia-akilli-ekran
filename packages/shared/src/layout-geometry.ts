import type { LayoutConfig, WidgetConfig } from './types.js';

export function inspectLayout(layout: LayoutConfig) {
  const { cols, rows } = layout;
  const active = layout.widgets.filter(w => w.visible);
  const isHalfCell = (n:number) => Number.isFinite(n) && Math.abs(n*2-Math.round(n*2)) < 1e-8;
  const outside = active.filter(w => ![w.x,w.y,w.w,w.h].every(isHalfCell) ||
    w.x < 0 || w.y < 0 || w.w < 1 || w.h < 1 || w.x+w.w > cols || w.y+w.h > rows).map(w=>w.id);
  const overlapping = new Set<string>();
  for (let i=0;i<active.length;i++) for(let j=i+1;j<active.length;j++) {
    const a=active[i], b=active[j];
    if(a.x < b.x+b.w && a.x+a.w > b.x && a.y < b.y+b.h && a.y+a.h > b.y) {
      overlapping.add(a.id); overlapping.add(b.id);
    }
  }
  return {outside, overlapping:[...overlapping]};
}

export function alignLayout(layout: LayoutConfig): LayoutConfig | null {
  const {cols,rows}=layout;
  if(!Number.isInteger(cols)||!Number.isInteger(rows)||cols<1||rows<1) return null;
  const active=layout.widgets.filter(w=>w.visible);
  if(active.length>cols*rows) return null;
  const occupied=new Set<string>(), result=new Map<string,WidgetConfig>();
  const number=(n:number,f:number)=>Number.isFinite(n)?Math.round(n):f;
  const ordered=[...active].sort((a,b)=>number(a.y,0)-number(b.y,0)||number(a.x,0)-number(b.x,0)||a.zIndex-b.zIndex);
  for (let index=0;index<ordered.length;index++) {
    const w=ordered[index];
    const width=Math.max(1,Math.min(cols,number(w.w,1))), height=Math.max(1,Math.min(rows,number(w.h,1)));
    const sizes: {w:number;h:number}[]=[];
    for(let h=1;h<=height;h++) for(let x=1;x<=width;x++) sizes.push({w:x,h});
    sizes.sort((a,b)=>b.w*b.h-a.w*a.h || Math.abs(a.w/ a.h-width/height)-Math.abs(b.w/b.h-width/height));
    let placed:WidgetConfig|undefined;
    for(const size of sizes) {
      const candidates:{x:number;y:number;distance:number}[]=[];
      for(let y=0;y<=rows-size.h;y++) for(let x=0;x<=cols-size.w;x++) {
        let free=true;
        for(let dy=0;dy<size.h;dy++) for(let dx=0;dx<size.w;dx++) if(occupied.has(`${x+dx},${y+dy}`)) free=false;
        if(free) candidates.push({x,y,distance:Math.abs(x-number(w.x,0))+Math.abs(y-number(w.y,0))});
      }
      candidates.sort((a,b)=>a.distance-b.distance||a.y-b.y||a.x-b.x);
      if(candidates.length) {
        const {x,y}=candidates[0];
        placed={...w,x,y,...size};
        for(let dy=0;dy<size.h;dy++) for(let dx=0;dx<size.w;dx++) occupied.add(`${x+dx},${y+dy}`);
        break;
      }
    }
    if(!placed) {
      // Repack at one cell each if earlier large cards consumed all free cells.
      const positions=ordered.map((_,i)=>({x:i%cols,y:Math.floor(i/cols)}));
      ordered.forEach((item,i)=>result.set(item.id,{...item,...positions[i],w:1,h:1}));
      break;
    }
    result.set(w.id,placed);
  }
  return {...layout,widgets:layout.widgets.map(w=>result.get(w.id)??w)};
}
