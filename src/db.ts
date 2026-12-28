import {createClient} from '@supabase/supabase-js'
export const db=createClient(import.meta.env.VITE_SUPABASE_URL,import.meta.env.VITE_SUPABASE_ANON_KEY)
export const VENUE=import.meta.env.VITE_VENUE||'hookah-land'
export type Row={id:string;name:string;sort:number;image:string|null;hidden:boolean;note?:string|null;description?:string|null;volume?:string|null;price?:number|null;category_id?:string}
export type Cat=Row&{products:Row[]}
export async function load(){
  const v=await db.from('venues').select('*').eq('slug',VENUE).single()
  if(v.error)throw v.error
  const c=await db.from('categories').select('*,products(*)').eq('venue_id',v.data.id).order('sort').order('sort',{referencedTable:'products'})
  if(c.error)throw c.error
  return{venue:v.data as{id:string;name:string;address:string},cats:c.data as Cat[]}
}
