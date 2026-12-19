"use strict";
// Solo recursos estáticos ya utilizados, dentro de esta subruta de GitHub Pages.
// El progreso, la autenticación y las peticiones de Firestore quedan fuera de Cache Storage.
const base=new URL(self.registration.scope),family="atlas-assets-"+base.pathname+"-",version=family+"v25-3.1";
function eligible(s){
 const u=new URL(s);
 if(u.origin==="https://www.gstatic.com")return /^\/firebasejs\/(13\.5\.1|11\.10\.0)\/firebase-(app|auth|firestore)\.js$/.test(u.pathname);
 if(u.origin!==base.origin||!u.pathname.startsWith(base.pathname))return false;
 const key=u.pathname.slice(base.pathname.length);
 return /^(?:|[a-z0-9-]+\.html|lecturas\/[a-z0-9-]+\.html|js\/[a-z0-9-]+\.js|css\/[a-z0-9-]+\.css|assets\/(?:fonts|img)\/[\w.-]+\.(?:woff2|svg|webp|png))$/.test(key);
}
function clean(s){const u=new URL(s);u.hash="";u.search="";return u.href;}
self.addEventListener("install",e=>e.waitUntil(self.skipWaiting()));
self.addEventListener("activate",e=>e.waitUntil((async()=>{
 const keys=await caches.keys();
 await Promise.all(keys.filter(k=>k.startsWith(family)&&k!==version).map(k=>caches.delete(k)));
 await self.clients.claim();
})()));
async function put(url,response){
 if(!response.ok||response.redirected)return;
 try{const cache=await caches.open(version);await cache.put(clean(url),response);}catch{/* Si no queda espacio la página sigue funcionando en línea. */}
}
self.addEventListener("fetch",e=>{
 const req=e.request;
 if(req.method!=="GET"||!eligible(req.url))return;
 const fetching=fetch(req);
 e.respondWith(fetching.then(r=>r.clone()).catch(async()=>{
   const cache=await caches.open(version);
   return await cache.match(clean(req.url))||Response.error();
 }));
 e.waitUntil(fetching.then(r=>put(req.url,r)).catch(()=>{}));
});
// La primera visita puede preceder a la activación del worker.
self.addEventListener("message",e=>{
 if(!Array.isArray(e.data?.resources))return;
 e.waitUntil((async()=>{
   const cache=await caches.open(version);
   for(const s of e.data.resources.slice(0,55)){
     try{
       if(!eligible(s)||await cache.match(clean(s)))continue;
       await put(s,await fetch(clean(s),{cache:"force-cache",credentials:"omit"}));
     }catch{/* Los recursos inaccesibles se volverán a pedir al abrir la página. */}
   }
 })());
});
