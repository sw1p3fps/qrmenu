import {FormEvent,useEffect,useState} from 'react'
import {db,load,Cat,Row} from './db'
// уменьшает фото до 1280px и пересохраняет в JPEG, чтобы загрузка не обрывалась
async function shrink(file:File):Promise<Blob>{
  try{
    const img=await createImageBitmap(file),k=Math.min(1,1280/Math.max(img.width,img.height))
    const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k)
    const x=c.getContext('2d')!;x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height)
    const out=await new Promise<Blob|null>(r=>c.toBlob(r,'image/jpeg',.78))
    return out&&out.size<file.size?out:file
  }catch{return file}
}
export default function Admin(){
  const[ok,setOk]=useState(false);const[d,setD]=useState<Awaited<ReturnType<typeof load>>>()
  const[open,setOpen]=useState('');const[msg,setMsg]=useState('');const[busy,setBusy]=useState(false)
  const refresh=async()=>{try{setD(await load());return true}catch{setMsg('Не удалось загрузить меню. Нажмите «Повторить»');return false}}
  // две попытки; false = прав нет, ошибка = сеть не ответила
  async function isAdmin(){
    for(let i=0;;i++){
      const{data,error}=await db.rpc('is_admin')
      if(!error)return!!data
      if(i>=1)throw error
    }
  }
  const enter=async()=>{setOk(true);if(await refresh())setMsg('')}
  useEffect(()=>{void(async()=>{
    try{
      const{data}=await db.auth.getSession()
      if(data.session&&await isAdmin())await enter()
    }catch{setMsg('Сеть не отвечает. Обновите страницу')}
  })()},[])
  async function login(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy)return
    const f=new FormData(e.currentTarget)
    setBusy(true);setMsg('Входим…')
    try{
      const{error}=await db.auth.signInWithPassword({email:String(f.get('e')||'').trim(),password:String(f.get('p')||'')})
      if(error){setMsg(error.status===400?'Неверная почта или пароль':'Сеть не отвечает, попробуйте ещё раз');return}
      setMsg('Загружаем меню…')
      let admin:boolean
      // вход уже сохранён, поэтому при зависшей сети делаем за вас то же, что F5
      try{admin=await isAdmin()}catch{location.reload();return}
      if(admin)await enter();else setMsg('У этого аккаунта нет прав администратора')
    }catch{setMsg('Сеть не отвечает, попробуйте ещё раз')}
    finally{setBusy(false)}
  }
  async function run(q:PromiseLike<{error:{message:string}|null}>){const{error}=await q;const text=error?'Не сохранено: '+error.message:'Сохранено';setMsg(text);await refresh()}
  async function move(t:string,list:Row[],i:number,s:number){
    const a=[...list];if(!a[i+s])return;[a[i],a[i+s]]=[a[i+s],a[i]]
    for(const[n,r]of a.entries()){const{error}=await db.from(t).update({sort:n}).eq('id',r.id);if(error){setMsg(error.message);break}}
    refresh()
  }
  if(!ok)return <form onSubmit={login} className="mx-auto grid max-w-sm gap-3 p-6"><h1 className="text-3xl">Вход для администратора</h1>
    <input name="e" type="email" required placeholder="Почта" className="f"/><input name="p" type="password" required placeholder="Пароль" className="f"/><button disabled={busy} className="b disabled:opacity-40">{busy?'Входим…':'Войти'}</button><p>{msg}</p></form>
  if(!d)return <div className="p-6"><p>{msg||'Загрузка…'}</p><button className="b mt-3" onClick={()=>{setMsg('');void refresh()}}>Повторить</button></div>
  function exportMenu(){
    const cats=d!.cats.filter(c=>!c.hidden).map(c=>({...c,products:c.products.filter(p=>!p.hidden)}))
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob([JSON.stringify({venue:d!.venue,cats})],{type:'application/json'}))
    a.download='menu.json';a.click()
  }
  function item({t,r,list,i,extra,k}:{k:string;t:'categories'|'products';r?:Row;list:Row[];i:number;extra?:object}){
    async function save(e:FormEvent<HTMLFormElement>){
      e.preventDefault();const form=e.currentTarget,f=new FormData(form),btn=(e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement;btn.disabled=true
      const v:Record<string,unknown>={name:f.get('name'),hidden:f.has('hidden')}
      if(t==='categories')v.note=f.get('note')||null
      else Object.assign(v,{description:f.get('description')||null,volume:f.get('volume')||null,price:f.get('price')?Number(f.get('price')):null})
      const file=f.get('file') as File
      if(file.size){
        btn.textContent='Загружаем фото…'
        const photo=await shrink(file),ext=photo===file?file.name.split('.').pop():'jpg'
        const path=`${d!.venue.id}/${Date.now()+'-'+Math.random().toString(36).slice(2)}.${ext}`
        const up=await db.storage.from('menu').upload(path,photo,{contentType:photo.type})
        if(up.error){
          btn.disabled=false;btn.textContent='Сохранить'
          const text=`Фото не загрузилось (${Math.round(photo.size/1024)} КБ): ${up.error.message}`
          alert(text);return setMsg(text)
        }
        v.image=db.storage.from('menu').getPublicUrl(path).data.publicUrl
        await db.from('images').insert({venue_id:d!.venue.id,path,url:v.image})
      }
      await run(r?db.from(t).update(v).eq('id',r.id):db.from(t).insert({...v,...extra,sort:list.length}))
      btn.disabled=false;btn.textContent='Сохранить'
    }
    return <details key={k} className="rounded-lg bg-[#1C1C1C] p-3"><summary className="py-2">{r?r.name+(r.hidden?' (скрыто)':''):t==='products'?'+ Добавить блюдо':'+ Добавить категорию'}</summary>
      <form onSubmit={save} className="grid gap-2">
        <input name="name" required defaultValue={r?.name} placeholder="Название" className="f"/>
        {t==='categories'?<textarea name="note" defaultValue={r?.note??''} placeholder="Пояснение в разделе" className="f"/>:<>
          <textarea name="description" defaultValue={r?.description??''} placeholder="Описание, вкусы" className="f"/>
          <input name="volume" defaultValue={r?.volume??''} placeholder="Объём или вес" className="f"/>
          <input name="price" type="number" min="0" defaultValue={r?.price??''} placeholder="Цена, ₽" className="f"/></>}
        {r?.image?<div className="grid gap-2"><p>Сейчас стоит это фото:</p><img src={r.image} alt="" className="h-32 w-full rounded-lg object-cover"/>
          <button type="button" className="b" onClick={()=>confirm('Удалить фото?')&&run(db.from(t).update({image:null}).eq('id',r.id))}>Удалить фото</button></div>:<p>Своего фото нет</p>}
        <label>{r?.image?'Заменить фото':'Добавить фото'} <input name="file" type="file" accept="image/*" className="f"/></label>
        <label><input name="hidden" type="checkbox" defaultChecked={r?.hidden}/> Скрыть из меню</label>
        <button className="b disabled:opacity-40">Сохранить</button>
        {r&&<div className="flex flex-wrap gap-2"><button type="button" className="b" onClick={()=>move(t,list,i,-1)}>Выше</button><button type="button" className="b" onClick={()=>move(t,list,i,1)}>Ниже</button>
          <button type="button" className="b" onClick={()=>confirm(`Удалить «${r.name}»${t==='categories'?' вместе с блюдами':''}?`)&&run(db.from(t).delete().eq('id',r.id))}>Удалить</button></div>}
      </form></details>
  }
  const cat:Cat|undefined=d.cats.find(c=>c.id===open)
  const list:Row[]=cat?cat.products:d.cats
  return <main className="mx-auto grid max-w-xl gap-3 p-4">
    <div className="flex justify-between"><a href="#/" className="b">Открыть меню</a><button className="b" onClick={async()=>{await db.auth.signOut();setOk(false)}}>Выйти</button></div>
    <button className="b" onClick={exportMenu}>Скачать menu.json (быстрый первый запуск)</button>
    <p role="status" className="text-[#A77A3C]">{msg}</p>
    <select className="f" value={open} onChange={e=>setOpen(e.target.value)}><option value="">Все категории</option>{d.cats.map(c=><option key={c.id} value={c.id}>Блюда: {c.name}</option>)}</select>
    {list.map((r,i)=>item({k:r.id,t:cat?'products':'categories',r,list,i}))}
    {item({k:'new'+open+list.length,t:cat?'products':'categories',list,i:0,extra:cat?{category_id:cat.id}:{venue_id:d.venue.id}})}
  </main>
}
