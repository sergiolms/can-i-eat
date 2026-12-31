/* App shell + same-origin hashed assets. Never store personal data or third-party requests here. */
const CACHE='can-i-eat-shell-v1';
const BASE=new URL('./',self.location.href);
const OCR_CACHE='can-i-eat-paddle-ocr-v1';
const OCR_BASE=new URL('./paddle-ocr-v1/',BASE).href;
const AUTH_ASSETS=[]; // populated by scripts/version-sw.mjs
const SHELL=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);
 await cache.addAll(SHELL);
 // Vite includes the hashed main JS/CSS in the generated index. Cache all startup assets.
 const response=await cache.match('./index.html');const html=await response.text();
 const assets=[...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map(m=>new URL(m[1],BASE).href).filter(url=>url.startsWith(BASE.href));
 await cache.addAll([...new Set([...assets,...AUTH_ASSETS])]);
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if((key.startsWith('can-i-eat-shell-')&&key!==CACHE)||(key.startsWith('can-i-eat-paddle-ocr-')&&key!==OCR_CACHE))await caches.delete(key);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{const req=event.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==BASE.origin||!u.href.startsWith(BASE.href))return;
 if(req.mode==='navigate'){event.respondWith((async()=>{try{return await fetch(req)}catch{return await (await caches.open(CACHE)).match('./index.html')||Response.error()}})());return}
 event.respondWith((async()=>{const cache=await caches.open(u.href.startsWith(OCR_BASE)?OCR_CACHE:CACHE),hit=await cache.match(req);if(hit)return hit;const response=await fetch(req);if(response.ok)try{await cache.put(req,response.clone())}catch{/* storage quota or private mode: do not fail the request */}return response})());
});
