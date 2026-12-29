import {createClient} from '@supabase/supabase-js'
const URL_=import.meta.env.VITE_SUPABASE_URL
// Ни один запрос не висит бесконечно; чтение (GET) повторяется один раз
async function safeFetch(input:RequestInfo|URL,init:RequestInit={}):Promise<Response>{
  const isGet=(init.method||'GET').toUpperCase()==='GET'
  const ms=String(input).includes('/storage/')?90000:12000
  for(let i=0;;i++){
    const ctl=new AbortController(),stop=()=>ctl.abort()
    init.signal?.addEventListener('abort',stop)
    const t=setTimeout(stop,ms)
    try{
      const r=await fetch(input,{...init,signal:ctl.signal})
      // тело читаем под тем же таймаутом: соединение может зависнуть и после заголовков
      const body=await r.arrayBuffer()
      return new Response([101,204,205,304].includes(r.status)?null:body,{status:r.status,statusText:r.statusText,headers:r.headers})
    }catch(e){if(!isGet||i>=1||init.signal?.aborted)throw e}
    finally{clearTimeout(t);init.signal?.removeEventListener('abort',stop)}
  }
}
export const db=createClient(URL_,import.meta.env.VITE_SUPABASE_ANON_KEY,{global:{fetch:safeFetch}})
export const VENUE=import.meta.env.VITE_VENUE||'hookah-land'
export type Row={id:string;name:string;sort:number;image:string|null;hidden:boolean;note?:string|null;description?:string|null;volume?:string|null;price?:number|null;category_id?:string}
export type Cat=Row&{products:Row[]}
export type Data={venue:{id:string;name:string;address:string};cats:Cat[]}
const KEY='hl_menu_'+VENUE
export function getCached():Data|undefined{
  try{const d=JSON.parse(localStorage.getItem(KEY)||'null');return Array.isArray(d?.cats)?d:undefined}catch{return undefined}
}
// Копия меню с вашего домена (public/menu.json) для самого первого открытия
export async function getSnapshot():Promise<Data|undefined>{
  try{const r=await fetch(import.meta.env.BASE_URL+'menu.json',{cache:'no-cache'});const d=await r.json();return Array.isArray(d?.cats)?d:undefined}catch{return undefined}
}
const bySort=(a:Row,b:Row)=>a.sort-b.sort
// Один запрос вместо двух
export async function load():Promise<Data>{
  const{data,error}=await db.from('venues').select('id,name,address,categories(*,products(*))').eq('slug',VENUE).single()
  if(error)throw error
  const{categories,...venue}=data as unknown as Data['venue']&{categories:Cat[]}
  const res:Data={venue,cats:categories.sort(bySort).map(c=>({...c,products:c.products.sort(bySort)}))}
  try{localStorage.setItem(KEY,JSON.stringify(res))}catch{}
  return res
}
