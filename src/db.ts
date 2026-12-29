import {createClient} from '@supabase/supabase-js'
export const db=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY)
export const VENUE=import.meta.env.VITE_VENUE||'hookah-land'
export type Row={id:string;name:string;sort:number;image:string|null;hidden:boolean;note?:string|null;description?:string|null;volume?:string|null;price?:number|null;category_id?:string}
export type Cat=Row&{products:Row[]}
export type Data={venue:{id:string;name:string;address:string};cats:Cat[]}
const KEY='hl_menu_'+VENUE
export function getCached():Data|undefined{
  try{const raw=localStorage.getItem(KEY);return raw?JSON.parse(raw):undefined}catch{return undefined}
}
async function fetchOnce():Promise<Data>{
  const v=await db.from('venues').select('*').eq('slug',VENUE).single()
  if(v.error)throw v.error
  const c=await db.from('categories').select('*,products(*)').eq('venue_id',v.data.id).order('sort').order('sort',{referencedTable:'products'})
  if(c.error)throw c.error
  const res={venue:v.data as{id:string;name:string;address:string},cats:c.data as Cat[]}
  try{localStorage.setItem(KEY,JSON.stringify(res))}catch{}
  return res
}
export async function load():Promise<Data>{
  for(let i=0;i<2;i++){
    try{
      return await Promise.race([
        fetchOnce(),
        new Promise<never>((_,rej)=>setTimeout(()=>rej(new Error('timeout')),3500))
      ])
    }catch(e){if(i===1)throw e}
  }
  return fetchOnce()
}
