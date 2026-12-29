import {createRoot} from 'react-dom/client'
import {useEffect,useState} from 'react'
import {load,getCached,getSnapshot,Data} from './db'
import Admin from './Admin'
import './style.css'
// соединение с Supabase и запрос меню начинаются сразу, не дожидаясь отрисовки
document.head.append(Object.assign(document.createElement('link'),{rel:'preconnect',href:import.meta.env.VITE_SUPABASE_URL,crossOrigin:'anonymous'}))
let early:Promise<Data>|null=location.hash==='#/admin'?null:load()
early?.catch(()=>{})
const Pic=({src,className=''}:{src:string|null;className?:string})=>src
  ?<img src={src} alt="" loading="lazy" onLoad={e=>e.currentTarget.classList.add('on')} onError={e=>e.currentTarget.style.display='none'} className={'ph h-full w-full object-cover '+className}/>:null
const Head=({name,address}:{name:string;address:string})=>
  <header className="flex items-center justify-between gap-3 px-5 py-3">
    <a href="#/" className="flex items-center gap-2 rounded-md bg-[#F3EFE8] px-2 py-1.5"><img src="/img/mark.png" alt="" className="h-7"/><img src="/img/word.png" alt={name} className="h-3"/></a>
    <p className="text-right text-[10px] leading-4 text-[#96918A]"><span className="tracking-[.3em] text-[#B18A55]">DIGITAL MENU</span><br/>{address}</p>
  </header>
function Menu({id}:{id:string}){
  const[d,setD]=useState<Data|undefined>(getCached);const[err,setErr]=useState(false)
  const get=()=>{
    setErr(false)
    const req=early||load();early=null
    let fresh=false
    // кэш уже на экране; если его нет, показываем копию с домена, пока идёт запрос
    if(!getCached())getSnapshot().then(s=>{if(s&&!fresh){setD(s);setErr(false)}})
    req.then(x=>{fresh=true;setD(x)},()=>setErr(true))
  }
  useEffect(()=>{get()},[])
  useEffect(()=>{window.scrollTo(0,0)},[id])
  if(err&&!d)return <p className="p-10 text-center">Меню не загрузилось. <button className="b" onClick={get}>Повторить</button></p>
  if(!d)return <p className="animate-pulse p-24 text-center tracking-[.4em] text-[#B18A55]">HOOKAH LAND</p>
  const cats=d.cats.filter(c=>!c.hidden),cat=cats.find(c=>c.id===id)
  if(cat){const items=cat.products.filter(p=>!p.hidden);return <main key={id} className="in mx-auto max-w-3xl pb-16">
    <Head {...d.venue}/>
    <section className="relative h-64 overflow-hidden bg-[#191919] sm:h-80"><Pic src={cat.image}/>
      <div className="shade absolute inset-0"/>
      <a href="#/" className="absolute left-4 top-4 flex min-h-11 items-center rounded-full border border-white/20 bg-black/50 px-5 text-sm backdrop-blur">← Меню</a>
      <h1 className="absolute inset-x-5 bottom-4 text-5xl leading-none">{cat.name}</h1></section>
    {cat.note&&<p className="mx-5 mt-6 whitespace-pre-line border-l border-[#B18A55] pl-4 text-sm leading-7 text-[#96918A]">{cat.note}</p>}
    <ul className="px-5">{items.map(p=><li key={p.id} className="rv flex gap-4 border-b border-white/10 py-6">
      {p.image&&<div className="size-24 shrink-0 overflow-hidden rounded-xl"><Pic src={p.image}/></div>}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-3"><h2 className="text-2xl leading-tight">{p.name}</h2><span className="min-w-4 flex-1 border-b border-dotted border-[#B18A55]/40"/>
          {p.price!=null&&<b className="whitespace-nowrap font-normal text-[#B18A55]">{p.price.toLocaleString('ru')} ₽</b>}</div>
        {p.volume&&<p className="mt-1 text-[11px] tracking-[.2em] text-[#96918A]">{p.volume}</p>}
        {p.description&&<p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#96918A]">{p.description}</p>}
      </div></li>)}</ul>
    {!items.length&&<p className="p-5 text-[#96918A]">Позиции скоро появятся.</p>}
  </main>}
  return <main className="in mx-auto max-w-5xl pb-12">
    <Head {...d.venue}/>
    <section className="relative h-[56svh] max-h-[560px] min-h-80 overflow-hidden bg-[#121212]"><Pic src="/img/c/hero.jpg" className="zoom"/>
      <div className="shade absolute inset-0"/>
      <div className="rise absolute inset-x-5 bottom-6">
        <h1 className="text-6xl uppercase leading-[.9] tracking-wide sm:text-8xl">Hookah<br/>Land</h1>
        <p className="mt-3 text-[#F3EFE8]/80">Больше, чем просто отдых.</p>
        <button onClick={()=>document.getElementById('menu')?.scrollIntoView({behavior:'smooth'})} className="mt-5 min-h-11 border-b border-[#B18A55] text-xs tracking-[.35em] text-[#B18A55]">EXPLORE OUR MENU ↓</button></div></section>
    <nav id="menu" className="grid grid-cols-2 gap-2.5 px-3 pt-8 md:grid-cols-4">{cats.map((c,i)=>{const wide=i===0||i===cats.length-1;return <a key={c.id} href={'#/c/'+c.id}
      className={'card rv group relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#191919] to-[#121212] '+(wide?'col-span-2 aspect-[16/9] md:col-span-4 md:aspect-[3/1]':'aspect-[4/5]')}>
      <Pic src={c.image} className="group-hover:scale-105 group-active:scale-105"/><div className="shade absolute inset-0"/>
      <div className="absolute inset-x-3.5 bottom-3.5"><i className="mb-2 block h-px w-7 bg-[#B18A55]"/><h2 className={'leading-none '+(wide?'text-4xl':'text-[22px]')}>{c.name}</h2></div></a>})}</nav>
    <p className="mt-10 text-center text-[10px] tracking-[.4em] text-[#96918A]">18+</p>
  </main>
}
function App(){
  const[h,setH]=useState(location.hash)
  useEffect(()=>{const f=()=>setH(location.hash);addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[])
  return h==='#/admin'?<Admin/>:<Menu id={h.split('/c/')[1]||''}/>
}
createRoot(document.getElementById('root')!).render(<App/>)
