export type DateOrder='dmy'|'mdy';
export function inferDateOrder(values:string[]):DateOrder {
  let dmy=0,mdy=0;
  for(const s of values){
    const m=s.trim().match(/^(\d{1,2})[/. -](\d{1,2})[/. -](\d{2}|\d{4})$/);
    if(!m)continue;
    const a=Number(m[1]),b=Number(m[2]);
    if(a>12&&b<=12)dmy++;
    if(b>12&&a<=12)mdy++;
  }
  return mdy>dmy?'mdy':'dmy';
}
export function parseFlexibleDate(value:string,order:DateOrder='dmy'):string {
  const s=value.trim();
  let y:number,m:number,d:number;
  const iso=s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  const local=s.match(/^(\d{1,2})\s*([./ -])\s*(\d{1,2})\s*\2\s*(\d{2}|\d{4})$/);
  if(iso){y=Number(iso[1]);m=Number(iso[2]);d=Number(iso[3]);}
  else if(local){
    y=Number(local[4]);if(local[4].length===2)y+=2000;
    const a=Number(local[1]),b=Number(local[3]);
    if(a>12){d=a;m=b;}
    else if(b>12){m=a;d=b;}
    else if(order==='mdy'){m=a;d=b;}
    else{d=a;m=b;}
  } else return '';
  if(y<1900||y>9999||m<1||m>12||d<1||d>31)return '';
  const date=new Date(Date.UTC(y,m-1,d));
  if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)return '';
  return `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
