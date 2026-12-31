import {afterEach,describe,expect,it,vi} from 'vitest';
import {productOptions,searchOptions,searchKey,productKey,reconcileProduct} from '../src/features/products/queries';
import {createQueryClient} from '../src/shared/query-client';
import {mapSearchProduct,searchProducts} from '../src/features/products/api';
import {assessProduct} from '../src/features/food-safety';
import {DEFAULT_PROFILE} from '../src/shared/domain';
const raw={code:'8412345678905',product_name_es:'Kiwi fresco',brands:'Marca',ingredients_text_es:'kiwi',allergens_tags:[],traces_tags:[],categories_tags:['en:kiwis']};
const raw2={...raw,code:'8412345678906',product_name_es:'Kiwi envasado'};
const json=(value:unknown,status=200,headers:Record<string,string>={})=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json',...headers}});
const clients:ReturnType<typeof createQueryClient>[]=[];
const makeClient=()=>{const c=createQueryClient();clients.push(c);return c};
afterEach(()=>{for(const client of clients.splice(0))client.clear();vi.unstubAllGlobals();vi.useRealTimers()});
describe('TanStack Query: consultas y reutilización',()=>{
 it('una página precalcula las valoraciones y no vuelve a pedir fichas completas',async()=>{
  const fetch=vi.fn(async()=>json({hits:[raw,raw2],page_count:1}));vi.stubGlobal('fetch',fetch);
  const c=makeClient();
  const options=searchOptions(c,' Kiwi  ',true);
  const [a,b]=await Promise.all([c.fetchInfiniteQuery(options),c.fetchInfiniteQuery(searchOptions(c,'kiwi',true))]);
  expect(fetch).toHaveBeenCalledTimes(1);expect(a).toEqual(b);
  expect(a.pages[0].products.map(p=>assessProduct(p,DEFAULT_PROFILE).status)).toEqual(['ok','ok']);
  await Promise.all([c.fetchQuery(productOptions(raw.code)),c.fetchQuery(productOptions(raw2.code))]);
  expect(fetch).toHaveBeenCalledTimes(1);
  await c.fetchInfiniteQuery(searchOptions(c,'KIWI',true));expect(fetch).toHaveBeenCalledTimes(1);
 });
 it('una búsqueda parcial no se confunde con etiqueta completa y se enriquece una sola vez',async()=>{
  const partial={...raw,ingredients_text_es:'',traces_tags:undefined};
  const fetch=vi.fn(async(url:string)=>url.includes('/product/')?json({product:raw}):json({hits:[partial],page_count:1}));vi.stubGlobal('fetch',fetch);
  const c=makeClient(),a=await c.fetchInfiniteQuery(searchOptions(c,'kiwi',true));
  expect(assessProduct(a.pages[0].products[0],DEFAULT_PROFILE).status).toBe('unknown');
  expect(c.getQueryData(productKey(raw.code))).toBeUndefined();
  const [one,two]=await Promise.all([c.fetchQuery(productOptions(raw.code)),c.fetchQuery(productOptions(raw.code))]);
  expect(one).toEqual(two);expect(one.product?.ingredients).toBe('kiwi');expect(fetch).toHaveBeenCalledTimes(2);
  reconcileProduct(c,one);const refreshed=c.getQueryData<typeof a>(searchKey('kiwi',true));
  expect(assessProduct(refreshed!.pages[0].products[0],DEFAULT_PROFILE).status).toBe('ok');
 });
 it('las claves distinguen país pero unifican espacios, mayúsculas y código',()=>{
  expect(searchKey(' Kiwi   Gold ',true)).toEqual(searchKey('kiwi gold',true));
  expect(searchKey('kiwi',true)).not.toEqual(searchKey('kiwi',false));
  expect(productKey(' 8412345678905 ')).toEqual(productKey(raw.code));
 });
 it('cancela solicitudes obsoletas sin fallback',async()=>{
  let aborted=false;
  const fetch=vi.fn((_url:string,options:RequestInit)=>new Promise<Response>((_resolve,reject)=>{
   options.signal?.addEventListener('abort',()=>{aborted=true;reject(new DOMException('Aborted','AbortError'))},{once:true});
  }));vi.stubGlobal('fetch',fetch);
  const c=makeClient(),pending=c.fetchInfiniteQuery(searchOptions(c,'kiwi',true)).catch(e=>e);
  await vi.waitFor(()=>expect(fetch).toHaveBeenCalledTimes(1));
  await c.cancelQueries({queryKey:searchKey('kiwi',true),exact:true});
  await pending;expect(aborted).toBe(true);expect(fetch).toHaveBeenCalledTimes(1);
 });
 it('no considera una etiqueta incompleta como apta, aunque conozca el ingrediente',()=>{
  const p=mapSearchProduct({...raw,traces_tags:undefined});
  expect(p.searchComplete).toBe(false);expect(assessProduct(p,DEFAULT_PROFILE).status).toBe('unknown');
 });
 it('respeta Retry-After y no duplica peticiones tras un 429',async()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-30T12:00:00Z'));
  const fetch=vi.fn(async()=>json({},429,{'Retry-After':'60'}));vi.stubGlobal('fetch',fetch);
  await expect(searchProducts('kiwi')).rejects.toThrow('ocupada');
  await expect(searchProducts('manzana')).rejects.toThrow('ocupada');expect(fetch).toHaveBeenCalledTimes(1);
  vi.setSystemTime(new Date('2026-12-30T12:01:01Z'));fetch.mockResolvedValueOnce(json({hits:[],page_count:1}));
  await expect(searchProducts('manzana')).resolves.toMatchObject({products:[]});expect(fetch).toHaveBeenCalledTimes(2);
 });
});
