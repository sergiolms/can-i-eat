import type {Product} from './domain';
import {rankProducts} from './search';
import {cacheGet,cachePut} from './storage';
const CONTACT='CanIEat/0.1 (https://github.com/sergiolms/can-i-eat)';
const FIELDS='code,product_name,product_name_es,brands,ingredients_text,ingredients_text_es,allergens_tags,traces_tags,categories_tags,image_front_small_url,image_front_url,quantity,last_modified_t,nutriments,lang';
const WEEK=7*86400000;
function str(v:unknown){return typeof v==='string'?v:''}
function tags(v:unknown){return Array.isArray(v)?v.filter((x):x is string=>typeof x==='string'):[]}
function localized(v:unknown):string{if(typeof v==='string')return v;if(v&&typeof v==='object'&&!Array.isArray(v)){const obj=v as Record<string,unknown>;return str(obj.es)||str(obj.main)||str(obj.en)||Object.values(obj).find((x):x is string=>typeof x==='string')||''}return ''}
function nutrient(v:unknown){return typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100&&(v===0||v>=0.0001)?Math.round(v*100)/100:undefined}
function safeImage(v:unknown){const s=str(v);try{const u=new URL(s);return u.protocol==='https:'&&u.hostname.endsWith('openfoodfacts.org')?s:''}catch{return ''}}
export function mapProduct(raw:Record<string,unknown>):Product{
 const n=raw.nutriments&&typeof raw.nutriments==='object'?raw.nutriments as Record<string,unknown>:{};
 return {code:str(raw.code)||str(raw._id)||str(raw.id),name:str(raw.product_name_es)||localized(raw.product_name)||'Producto sin nombre',brand:Array.isArray(raw.brands)?tags(raw.brands).map(x=>x.replace(/^xx:/,'')).join(', '):str(raw.brands),ingredients:str(raw.ingredients_text_es)||localized(raw.ingredients_text),ingredientsLanguage:str(raw.ingredients_text_es)?'es':str(raw.lang)||undefined,allergens:tags(raw.allergens_tags),traces:tags(raw.traces_tags),categories:tags(raw.categories_tags),image:safeImage(raw.image_front_small_url)||safeImage(raw.image_front_url),quantity:str(raw.quantity),modified:typeof raw.last_modified_t==='number'?raw.last_modified_t:undefined,sugars:nutrient(n.sugars_100g),carbohydrates:nutrient(n.carbohydrates_100g)}
}
export function normalizeCode(input:string){const code=input.replace(/\s/g,'');return /^\d{8}$|^\d{12,14}$/.test(code)?code:null}
async function request(url:string,signal?:AbortSignal):Promise<Record<string,unknown>>{
 const timeout=AbortSignal.timeout(18000);
 const response=await fetch(url,{signal:signal?AbortSignal.any([signal,timeout]):timeout,headers:{Accept:'application/json',...(url.includes('search.openfoodfacts.org')?{}:{'X-User-Agent':CONTACT})},referrerPolicy:'strict-origin-when-cross-origin'});
 if(response.status===404)return {status:0};
 if(response.status===429||response.status===503)throw Error('La base de datos está ocupada. Inténtalo más tarde.');
 if(!response.ok)throw Error('No se pudo consultar la base de datos ('+response.status+').');
 return response.json();
}
export async function getProduct(input:string,signal?:AbortSignal):Promise<{product:Product|null;cached:boolean;stale?:boolean}>{
 const code=normalizeCode(input);if(!code)throw Error('Introduce un código de 8, 12, 13 o 14 dígitos.');
 const key='product:'+code;const cache=await cacheGet<Product>(key);
 if(cache&&Date.now()-cache.time<WEEK)return {product:cache.data,cached:true};
 try{
  const params=new URLSearchParams({fields:FIELDS,lc:'es',cc:'es',app_name:'CanIEat',app_version:'0.1'});
  const data=await request('https://world.openfoodfacts.org/api/v3/product/'+encodeURIComponent(code)+'?'+params,signal);
  if(!data.product||typeof data.product!=='object')return {product:null,cached:false};
  const p=mapProduct(data.product as Record<string,unknown>);if(!p.code)p.code=code;await cachePut(key,p);return {product:p,cached:false}
 }catch(error){if(signal?.aborted)throw error;if(cache)return {product:cache.data,cached:true,stale:true};throw error}
}
export async function searchProducts(query:string,page=1,spain=true,signal?:AbortSignal):Promise<{products:Product[];more:boolean;cached:boolean;stale?:boolean}>{
 query=query.trim();if(query.length<2)throw Error('Escribe al menos dos caracteres.');
 const key='search:'+query.toLowerCase()+':'+page+':'+spain;const cached=await cacheGet<{products:Product[];more:boolean}>(key);
 if(cached&&Date.now()-cached.time<86400000)return {...cached.data,products:rankProducts(cached.data.products,query),cached:true};
 try{
  const params=new URLSearchParams({q:query.replace(/[^\p{L}\p{N}\s-]/gu,' ')+(spain?' countries:"en:spain"':''),langs:'es,en',page:String(page),page_size:'16',fields:FIELDS});
  let products:Product[],more:boolean;
  try{
   const data=await request('https://search.openfoodfacts.org/search?'+params,signal);
   if(!Array.isArray(data.hits))throw Error('Formato de búsqueda no reconocido.');
   products=data.hits.map((p:Record<string,unknown>)=>mapProduct(p)).filter(p=>p.code&&p.name!=='Producto sin nombre');
   more=typeof data.page_count==='number'?page<data.page_count:products.length===16;
  }catch(e){
   if(signal?.aborted)throw e;
   const fallback=new URLSearchParams({search_terms:query,search_simple:'1',action:'process',json:'1',page:String(page),page_size:'16',fields:FIELDS,app_name:'CanIEat',app_version:'0.1'});
   const data=await request('https://'+(spain?'es':'world')+'.openfoodfacts.org/cgi/search.pl?'+fallback,signal);
   if(!Array.isArray(data.products))throw Error('La búsqueda no está disponible en este momento.');
   products=data.products.map((p:Record<string,unknown>)=>mapProduct(p)).filter(p=>p.code);more=typeof data.count==='number'?data.count>page*16:products.length===16;
  }
  products=rankProducts(products,query);
  await cachePut(key,{products,more});
  return {products,more,cached:false}
 }catch(e){if(signal?.aborted)throw e;if(cached)return {...cached.data,products:rankProducts(cached.data.products,query),cached:true,stale:true};throw e}
}
export const OFF_ATTRIBUTION=CONTACT;
