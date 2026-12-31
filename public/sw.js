/* App shell + same-origin static assets. No personal data or third-party requests. */
const CACHE='can-i-eat-shell-v1';
const SHELL_PREFIX='can-i-eat-shell-';
const BASE=new URL('./',self.location.href);
const OCR_CACHE='can-i-eat-paddle-ocr-v1';
const OCR_BASE=new URL('./paddle-ocr-v1/',BASE).href;
const CODE_ASSETS=[]; // populated by scripts/version-sw.mjs
const SHELL=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
const codeUrls=new Set(CODE_ASSETS.map(path=>new URL(path,BASE).href));
const hashedAsset=url=>url.pathname.startsWith(BASE.pathname+'assets/') && /-[\w-]{8,}\.(?:js|mjs|css|wasm)$/.test(url.pathname);
const previousShells=async()=> (await caches.keys()).filter(key=>key.startsWith(SHELL_PREFIX)&&key!==CACHE);
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 // Fetch a coherent build, bypassing an old HTTP cache on update.
 await cache.addAll([...new Set([...SHELL,...CODE_ASSETS])].map(path=>new Request(new URL(path,BASE),{cache:'reload'})));
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 // A tab or installed app can still be running the previous release. Keep its
 // immutable chunks available, but never serve its old HTML as a new launch.
 const previous=await previousShells();
 for(const key of previous.slice(0,-1))await caches.delete(key);
 for(const key of await caches.keys())if(key.startsWith('can-i-eat-paddle-ocr-')&&key!==OCR_CACHE)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==BASE.origin||!u.href.startsWith(BASE.href))return;
 if(req.mode==='navigate'){
  event.respondWith((async()=>{try{return await fetch(req,{cache:'no-cache'})}catch{return await (await caches.open(CACHE)).match('./index.html')||Response.error()}})());return;
 }
 const relative=u.pathname.slice(BASE.pathname.length);
 // Only versioned code and public model/font assets, not arbitrary URLs.
 if(!codeUrls.has(u.href)&&!hashedAsset(u)&&!SHELL.some(path=>new URL(path,BASE).pathname===u.pathname)&&! /^(?:paddle-ocr-v1|ocr-assets|local-ai|pdf-cmaps|pdf-fonts)\//.test(relative))return;
 event.respondWith((async()=>{
  const cache=await caches.open(u.href.startsWith(OCR_BASE)?OCR_CACHE:CACHE);
  const hit=await cache.match(req);if(hit)return hit;
  if(hashedAsset(u)){
   for(const key of (await previousShells()).reverse()){
    const old=await (await caches.open(key)).match(req);if(old)return old;
   }
  }
  const response=await fetch(req);
  if(response.ok)try{await cache.put(req,response.clone())}catch{/* storage quota or private mode: do not fail the request */}
  return response;
 })());
});
