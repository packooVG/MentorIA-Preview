const VERSION='offline-1.0.0';
const PREFIX='mentoria-public-offline-';
const CACHE=PREFIX+VERSION;
const ASSETS=['/offline/','/offline/client.mjs','/offline/core.mjs','/offline/style.css','/offline/manifest.webmanifest','/offline/icon.svg'];
const allowed=new Set(ASSETS);
self.addEventListener('install',event=>{event.waitUntil((async()=>{
 const cache=await caches.open(CACHE);try{for(const path of ASSETS){
 const r=await fetch(path,{credentials:'omit',cache:'no-store',redirect:'error'});
 if(!r.ok||r.type!=='basic'||r.headers.get('X-MentorIA-Public')!=='1'||r.headers.get('X-MentorIA-Offline-Version')!==VERSION)throw Error('Asset not public or wrong revision');
 await cache.put(path,r);
 }}catch(e){await caches.delete(CACHE);throw e}
})())});
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);
 if(r.method!=='GET'||u.origin!==self.location.origin||u.search||!allowed.has(u.pathname)||r.headers.has('authorization')||r.headers.has('range'))return;
 event.respondWith((async()=>{const cache=await caches.open(CACHE),hit=await cache.match(u.pathname);return hit||new Response('Recurso offline no disponible. Conecta y reinstala.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}})})());
});
// Updates wait for all controlled clients to close. No unconditional skipWaiting.
self.addEventListener('message',event=>{if(event.data?.type==='VERSION')event.ports[0]?.postMessage({version:VERSION,assets:ASSETS.length})});
