"use strict";
// Solo recursos estáticos ya utilizados, dentro de esta subruta de GitHub Pages.
// El progreso, la autenticación y las peticiones de Firestore quedan fuera de Cache Storage.
const base=new URL(self.registration.scope),family="atlas-assets-"+base.pathname+"-",version=family+"v6.0",manual="atlas-lecturas-"+base.pathname;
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
 // Una actualización explícita tiene que obtener la versión remota. La copia anterior
 // se conserva si falla la red y la página de descargas se encarga de informar del error.
 if(req.method!=="GET"||req.headers?.get("X-Atlas-Descarga")==="1"||!eligible(req.url))return;
 const dest=clean(req.url),isShell=dest===base.href;
 const fetching=fetch(req);
 async function fallback(){
   const saved=await caches.open(manual);
   const pinned=await saved.match(isShell?new URL("index.html",base).href:dest);
   if(pinned)return pinned;
   const cache=await caches.open(version);
   const visited=await cache.match(dest);
   if(visited)return visited;
   if(req.mode==="navigate"&&dest.includes("/lecturas/")){
     return new Response('<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Lectura sin descargar</title><link rel="stylesheet" href="../css/style.css"><main class="container"><h1>Falta descargar esta lectura</h1><p>Cuando vuelvas a tener conexión, guárdala desde Descargas.</p><a class="btn primary" href="../descargas.html">Ver lecturas disponibles</a></main></html>',{headers:{"Content-Type":"text/html; charset=utf-8"}});
   }
   return Response.error();
 }
 e.respondWith(fetching.then(r=>r.status>=500?fallback():r.clone()).catch(fallback));
 e.waitUntil(fetching.then(async r=>{
    if(!r.ok||r.redirected)return;
    const saved=await caches.open(manual);
    if(await saved.match(dest)){
      // Las lecturas guardadas se actualizan de forma explícita. El código compartido
      // debe acompañar la versión en línea para evitar desajustes al volver sin red.
      if(dest.startsWith(base.href)&&!dest.startsWith(base.href+"lecturas/"))await saved.put(dest,r);
      return;
    }
    await put(dest,r);
 }).catch(()=>{}));
});
// La primera visita puede preceder a la activación del worker.
self.addEventListener("message",e=>{
 if(!Array.isArray(e.data?.resources))return;
 e.waitUntil((async()=>{
   const cache=await caches.open(version),saved=await caches.open(manual);
   for(const s of e.data.resources.slice(0,55)){
     try{
       if(!eligible(s)||await cache.match(clean(s))||await saved.match(clean(s)))continue;
       await put(s,await fetch(clean(s),{cache:"force-cache",credentials:"omit"}));
     }catch{/* Los recursos inaccesibles se volverán a pedir al abrir la página. */}
   }
 })());
});
