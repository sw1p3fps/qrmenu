import {createRoot} from 'react-dom/client'
import {useEffect,useState} from 'react'
import {load,Cat} from './db'
import Admin from './Admin'
import './style.css'
type Data=Awaited<ReturnType<typeof load>>
const Pic=({src,className=''}:{src:string|null;className?:string})=>
  <img src={src||'/img/mark.png'} alt="" loading="lazy" className={`aspect-[4/3] w-full ${src?'object-cover':'object-contain p-6 bg-[#F5F1EA]'} ${className}`}/>
function Menu({id}:{id:string}){
  const[d,setD]=useState<Data>();const[err,setErr]=useState(false)
  const get=()=>{setErr(false);load().then(setD,()=>setErr(true))}
  useEffect(() => {
  get()
}, [])
  useEffect(() => {
  window.scrollTo(0, 0)
}, [id])
  if(err)return <p className="p-8 text-center">Меню не загрузилось. <button className="b" onClick={get}>Повторить</button></p>
  if(!d)return <p className="p-8 text-center animate-pulse">Загружаем меню…</p>
  const cats=d.cats.filter(c=>!c.hidden),cat=cats.find(c=>c.id===id)
  if(cat)return <main key={id} className="in mx-auto max-w-3xl p-4">
    <a href="#/" className="b inline-block">← Категории</a>
    <h1 className="my-5 text-4xl">{cat.name}</h1>
    {cat.note&&<p className="mb-5 whitespace-pre-line border-l-2 border-[#A77A3C] pl-4 text-[#A6A19A]">{cat.note}</p>}
    <div className="grid gap-3 sm:grid-cols-2">{cat.products.filter(p=>!p.hidden).map(p=>
      <article key={p.id} className="overflow-hidden rounded-xl bg-[#1C1C1C]">
        <Pic src={p.image||cat.image}/>
        <div className="p-4"><div className="flex justify-between gap-3"><h2 className="text-2xl">{p.name}</h2>
          {p.price!=null&&<b className="whitespace-nowrap text-[#A77A3C]">{p.price} ₽</b>}</div>
          <p className="text-sm text-[#A6A19A] whitespace-pre-line">{[p.volume,p.description].filter(Boolean).join('\n')}</p></div>
      </article>)}</div>
    {!cat.products.some(p=>!p.hidden)&&<p className="text-[#A6A19A]">Позиции скоро появятся. Уточните у персонала.</p>}
  </main>
  return <main className="in mx-auto max-w-3xl pb-10">
    <header className="flex items-center gap-4 bg-[#F5F1EA] p-4 text-[#151515]">
      <img src="/img/mark.png" alt="" className="w-16"/>
      <div className="min-w-0"><img src="/img/word.png" alt={d.venue.name} className="w-full max-w-sm"/><p className="mt-2 text-xs">Digital menu<br/>{d.venue.address}</p></div>
    </header>
    <section className="relative"><img src="/img/grill.jpg" alt="" className="h-72 w-full object-cover"/>
      <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-[#090909] to-transparent p-4">
        <h1 className="text-4xl leading-none">Добро пожаловать в {d.venue.name}</h1><p className="mt-2 text-sm">Выберите категорию и ознакомьтесь с нашим меню</p></div></section>
    <nav className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">{cats.map(c=>
      <a key={c.id} href={'#/c/'+c.id} className="card relative overflow-hidden rounded-xl border border-white/10">
        <Pic src={c.image} className="brightness-75"/><h2 className="absolute inset-x-0 bottom-0 bg-black/75 p-2 text-xl leading-tight">{c.name}</h2></a>)}</nav>
    <p className="text-center text-xs text-[#A6A19A]">18+</p>
  </main>
}
function App(){
  const[h,setH]=useState(location.hash)
  useEffect(()=>{const f=()=>setH(location.hash);addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[])
  return h==='#/admin'?<Admin/>:<Menu id={h.split('/c/')[1]||''}/>
}
createRoot(document.getElementById('root')!).render(<App/>)
