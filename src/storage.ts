import {DEFAULT_PROFILE,type Entry,type Profile,type Product} from './domain';
const PREFIX='can-i-eat:v1:';
export function read<T>(key:string, fallback:T):T{try{const value=localStorage.getItem(PREFIX+key);return value?JSON.parse(value) as T:fallback}catch{return fallback}}
export function write<T>(key:string,value:T){try{localStorage.setItem(PREFIX+key,JSON.stringify(value));return true}catch{return false}}
export function loadProfile():Profile{return {...DEFAULT_PROFILE,...read('profile',DEFAULT_PROFILE)}}
export function loadHistory():Entry[]{return read('history',[])}
export function loadFavorites():Entry[]{return read('favorites',[])}
type CacheValue<T>={data:T;time:number};
let dbPromise:Promise<IDBDatabase>|undefined;
function db(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const req=indexedDB.open('can-i-eat-cache',1);req.onupgradeneeded=()=>{req.result.createObjectStore('foodfacts')};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)});return dbPromise}
export async function cacheGet<T>(key:string):Promise<CacheValue<T>|undefined>{try{const database=await db();return await new Promise((resolve,reject)=>{const req=database.transaction('foodfacts').objectStore('foodfacts').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}catch{return undefined}}
export async function cachePut<T>(key:string,data:T){try{const database=await db();await new Promise<void>((resolve,reject)=>{const tx=database.transaction('foodfacts','readwrite');tx.objectStore('foodfacts').put({data,time:Date.now()},key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)})}catch{/* storage can be disabled */}}
export async function clearCache(){try{const database=await db();await new Promise<void>((resolve,reject)=>{const tx=database.transaction('foodfacts','readwrite');tx.objectStore('foodfacts').clear();tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)})}catch{/* unavailable */}}
export async function rememberProduct(p:Product){await cachePut('product:'+p.code,p)}
