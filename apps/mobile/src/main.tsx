import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {LEGAL_DOCUMENTS,createDefaultSnapshot,THEME_LIST,generateId,type BoardSnapshot} from '@silvia/shared';
import './style.css';
type Tab='Genel'|'Duyurular'|'Görünüm'|'Taslak';
const key='silvia-mobile-draft';
function load():BoardSnapshot {
 try {const s=localStorage.getItem(key);return s?JSON.parse(s) as BoardSnapshot:createDefaultSnapshot()}catch{return createDefaultSnapshot()}
}
function App(){
 const [draft,setDraft]=useState(load),[tab,setTab]=useState<Tab>('Genel');
 const [title,setTitle]=useState(''),[body,setBody]=useState('');
 function save(next:BoardSnapshot){setDraft(next);localStorage.setItem(key,JSON.stringify(next))}
 function add(){if(!title.trim()||!body.trim())return;save({...draft,content:{...draft.content,announcements:[...draft.content.announcements,{id:generateId('ann'),title:title.trim(),body:body.trim(),priority:'normal',category:'Genel',date:new Date().toISOString().slice(0,10),active:true}]}});setTitle('');setBody('')}
 function exportDraft(){const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='silvia-taslak.json';a.click();URL.revokeObjectURL(url)}
 return <div className="app">
  <header><div className="eyebrow">SILVIA STUDIO</div><h1>{tab}</h1><p>Dörtyol Fen Lisesi</p></header>
  <main>
   {tab==='Genel'&&<><section><h2>Yerel çalışma alanı</h2><p>Bu sürüm cihazda taslak düzenler. Canlı sistem bağlantısı henüz etkin değil.</p></section>
    <section><h2>Son taslak</h2><div className="stats"><span><b>{draft.content.announcements.length}</b>Duyuru</span><span><b>{draft.content.dormMenus.length}</b>Yemek kaydı</span></div></section></>}
   {tab==='Duyurular'&&<><section><h2>Yeni duyuru</h2><input placeholder="Başlık" value={title} onChange={e=>setTitle(e.target.value)}/><textarea placeholder="Duyuru metni" value={body} onChange={e=>setBody(e.target.value)}/><button disabled={!title.trim()||!body.trim()} onClick={add}>Taslağa ekle</button></section>
    {draft.content.announcements.map(a=><section key={a.id}><h2>{a.title}</h2><p>{a.body}</p><button className="quiet" onClick={()=>save({...draft,content:{...draft.content,announcements:draft.content.announcements.filter(x=>x.id!==a.id)}})}>Taslağından kaldır</button></section>)}</>}
   {tab==='Görünüm'&&<section><h2>Tema seçimi</h2><div className="themes">{THEME_LIST.map(t=><button key={t.id} style={{background:t.palette.bg,color:t.palette.textPrimary,borderColor:t.palette.accent}} onClick={()=>save({...draft,appearance:{...draft.appearance,themeId:t.id}})}>{t.name}{draft.appearance.themeId===t.id?' ✓':''}</button>)}</div></section>}
   {tab==='Taslak'&&<section><h2>Yasal Bilgiler</h2>{LEGAL_DOCUMENTS.map(d=><details key={d.title}><summary>{d.title}</summary><p style={{whiteSpace:'pre-wrap'}}>{d.text}</p></details>)}</section>}
   {tab==='Taslak'&&<section><h2>Yerel taslak</h2><p>Değişiklikler bu cihazda saklanır.</p><button onClick={exportDraft}>JSON dışa aktar</button></section>}
  </main>
  <nav>{(['Genel','Duyurular','Görünüm','Taslak'] as Tab[]).map(t=><button key={t} className={tab===t?'selected':''} onClick={()=>setTab(t)}>{t}</button>)}</nav>
 </div>
}
createRoot(document.getElementById('root')!).render(<App/>);
