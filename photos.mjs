// Фото с Unsplash (лицензия Unsplash). Скачиваются один раз и отдаются с вашего домена.
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
mkdirSync('public/img/c',{recursive:true})
for(const[k,id]of Object.entries({"hero": "1574238752695-675b86d49267", "hookah": "1635547821500-77542481940c", "extra": "1765293995378-e283e7ff8e3b", "drinks": "1544241907-f3f1f5ded15a", "beer": "1633194454925-4741c7104a1e", "author": "1766232574096-4c4380105cc7", "tea": "1558160074-4d7d8bdf4256", "china": "1531970227416-f0cddeb1f748", "cocktail": "1605270012917-bf157c5a9541", "lemonade": "1499638673689-79a0b5115d87", "dessert": "1655855055440-bb76fc92e1ba", "rules": "1758247706694-7830caadea8d"})){
  const f=`public/img/c/${k}.jpg`;if(existsSync(f))continue
  try{const r=await fetch(`https://images.unsplash.com/photo-${id}?fm=jpg&fit=crop&w=${k==='hero'?1600:800}&q=70`);if(!r.ok)throw r.status
    writeFileSync(f,Buffer.from(await r.arrayBuffer()))}catch(e){console.warn('Не скачалось фото',k,String(e))}
}
