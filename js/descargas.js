"use strict";
AtlasSession.run(async()=>{
 const host=$("#learning"),{ic,esc}=Aprender;
 const scope=new URL(root,location.href),cacheName="atlas-lecturas-"+scope.pathname;
 const abs=path=>new URL(path,scope).href;
 const docs=chapters,byId=new Map(docs.map(d=>[d.key,d]));
 const requested=(new URLSearchParams(location.search).get("cap")||"").split(",").filter(s=>byId.has(s));
 const picked=new Set(requested);
 const bytes=keys=>[...keys].reduce((n,k)=>n+(OfflineFiles.sizes[k]||0),0);
 const quantity=(n,one,many)=>n+" "+(n===1?one:many);
 const units=n=>n<1048576?Math.ceil(n/1024)+" KB":(n/1048576).toFixed(1)+" MB";
 let cache,available=new Set(),running=false,controller,part="",filter="all",worker=false,prepared=false;
 host.innerHTML=`<div class="summary-l dl-intro">
   <div><span class="eyebrow">${ic("download")} Biblioteca de este dispositivo</span><h2 id="dl-saved">Revisando las descargas…</h2>
   <p>Guarda capítulos con sus figuras en este navegador. Para leer en modo avión, abre esta misma página o el enlace de una lectura guardada.</p></div>
   <div class="dl-status" id="connection" role="status"></div></div>
   <div id="dl-alert" class="notice-l" hidden role="status"></div>
   <div class="lab-grid dl-grid"><div class="box pad-l">
     <div class="s4-filters dl-filters">
       <label>Parte<select id="dl-part"><option value="">Todas las partes</option>${[...new Set(docs.map(d=>d.part))].map(i=>`<option value="${i}">Parte ${i} · ${esc(ATLAS_DATA.topics[i])}</option>`).join("")}</select></label>
       <label>Estado<select id="dl-filter"><option value="all">Todos</option><option value="saved">Guardados offline</option><option value="missing">Sin descargar</option></select></label>
     </div>
     <div class="row-l"><button class="link" id="pick-all">Seleccionar visibles</button><button class="link" id="pick-none">Limpiar selección</button></div>
     <div id="dl-list"></div>
    </div><aside class="column-l dl-side"><section class="box pad-l">
     <div class="row-l"><h2>Selección</h2><b id="dl-size"></b></div>
     <p id="dl-count"></p><progress class="meter-a" id="dl-progress" hidden></progress>
     <button class="btn primary" id="dl-get">${ic("download")} Guardar sin conexión</button>
     <button class="btn ghost" id="dl-stop" hidden>Cancelar descarga</button>
     <button class="btn ghost" id="dl-delete">${ic("trash",16)} Quitar copias locales</button>
     <small>El tamaño indicado corresponde a las lecturas. Los recursos comunes ocupan aproximadamente ${units(OfflineFiles.sharedBytes)} y se comparten entre capítulos.</small>
    </section><section class="box pad-l"><h3>Antes de desconectarte</h3><p>Espera la confirmación y prueba abrir una lectura desde esta lista. El navegador puede liberar las copias si falta espacio o si borras los datos del sitio.</p>
    <p>Las descargas son propias de cada dispositivo. Al quitarlas se conservan tus notas, historial y progreso.</p></section></aside></div>`;
 const visible=()=>docs.filter(d=>(!part||String(d.part)===part)&&(filter==="all"||available.has(d.key)===(filter==="saved")));
 function tell(text,bad=false){const el=$("#dl-alert");el.textContent=text;el.classList.toggle("bad-l",bad);el.hidden=false;}
 function stats(){
   const has=[...picked].filter(k=>available.has(k)).length,n=picked.size;
   $("#dl-saved").textContent=available.size+" de 30 capítulos · "+units(bytes(available));
   $("#connection").textContent=navigator.onLine?"En línea":"Sin conexión";
   $("#dl-size").textContent=units(bytes(picked));
   $("#dl-count").textContent=n?quantity(n,"seleccionado","seleccionados")+" · "+quantity(n-has,"nuevo","nuevos")+" · "+quantity(has,"guardado","guardados")+".":"Elige capítulos o selecciona una parte completa.";
   $("#dl-get").disabled=!worker||!cache||!navigator.onLine||running||!n;
   $("#dl-get").innerHTML=ic("download")+(n&&has===n?"Actualizar selección":"Guardar sin conexión");
   $("#dl-stop").hidden=!running;
   $("#dl-delete").disabled=!cache||running||!has;
   for(const b of $$("#dl-part,#dl-filter,#pick-all,#pick-none,[data-pick]"))b.disabled=running||!cache;
 }
 function list(){
   $("#dl-list").innerHTML=visible().map(d=>`<div class="dl-row ${available.has(d.key)?"in-cache":""}">
    <label><input type="checkbox" data-pick="${d.key}" ${picked.has(d.key)?"checked":""}><span><b>${d.key} · ${esc(d.title)}</b>
    <small>${units(OfflineFiles.sizes[d.key])} · ${quantity(d.images,"figura","figuras")}${available.has(d.key)?" · Guardado":""}</small></span></label>
    ${available.has(d.key)?`<a class="link" href="${route(d)}">Leer ${ic("arrow",15)}</a>`:""}</div>`).join("")||'<p class="notice-l">No hay capítulos con este filtro.</p>';
   $$("[data-pick]").forEach(el=>el.onchange=()=>{if(el.checked)picked.add(el.dataset.pick);else picked.delete(el.dataset.pick);stats();});
   stats();
 }
 async function refresh(){
   const keys=new Set((await cache.keys()).map(req=>req.url));
   available=new Set(docs.filter(d=>keys.has(abs(d.href))).map(d=>d.key));
   prepared=OfflineFiles.shared.every(path=>keys.has(abs(path)));list();
   if(!prepared&&available.size)tell("Faltan recursos comunes para abrir las copias. Actualiza la selección cuando tengas conexión.",true);
 }
 $("#dl-part").onchange=e=>{part=e.target.value;list();};
 $("#dl-filter").onchange=e=>{filter=e.target.value;list();};
 $("#pick-all").onclick=()=>{for(const d of visible())picked.add(d.key);list();};
 $("#pick-none").onclick=()=>{picked.clear();list();};
 $("#dl-stop").onclick=()=>controller?.abort();
 const progress=$("#dl-progress");
 async function fetchOne(path,signal){
   const url=abs(path);
   const response=await fetch(url,{cache:"reload",credentials:"omit",headers:{"X-Atlas-Descarga":"1"},signal});
   if(!response.ok||response.redirected)throw Error("No se pudo descargar "+path+".");
   if(path.endsWith(".html")){
     const content=await response.clone().text();
     if(!content.includes('id="principal"')||!content.includes("</html>"))throw Error("La lectura recibida está incompleta.");
   }
   await cache.put(url,response);
 }
 $("#dl-get").onclick=async()=>{
   if(!worker||!cache||running||!picked.size||!navigator.onLine)return;
   const items=[...picked].map(k=>byId.get(k));
   running=true;controller=new AbortController();stats();progress.hidden=false;
   progress.max=items.length+1;progress.value=0;
   try{
     tell("Preparando la biblioteca local…");
     $("#dl-alert").scrollIntoView({block:"nearest"});
     const signal=controller.signal;
     const files=OfflineFiles.shared;
     for(let i=0;i<files.length;i+=5)await Promise.all(files.slice(i,i+5).map(path=>fetchOne(path,signal)));
     progress.value=1;
     for(const [i,d] of items.entries()){
       tell("Guardando "+(i+1)+" de "+items.length+" · "+d.title);
       await fetchOne(d.href,signal);
       if(signal.aborted)throw new DOMException("Cancelado","AbortError");
       progress.value=i+2;
     }
     await refresh();
     if(!prepared||items.some(d=>!available.has(d.key)))throw Error("No se pudo verificar la copia local.");
     tell("Descarga verificada. Puedes abrir las lecturas guardadas en este navegador sin Internet.");
     filter="saved";$("#dl-filter").value=filter;picked.clear();
   }catch(err){
     controller.abort();
     tell(err.name==="AbortError"?"Descarga cancelada. Se conservan las lecturas ya guardadas.":err.name==="QuotaExceededError"?"Falta espacio local. Quita alguna copia o descarga menos capítulos.":"No se completó la descarga. Revisa la conexión y el espacio disponible.",true);
   }finally{
     running=false;progress.hidden=true;await refresh();
     $("#dl-alert").scrollIntoView({block:"center"});
   }
 };
 $("#dl-delete").onclick=async()=>{
   const keys=[...picked].filter(k=>available.has(k));
   if(!keys.length||!confirm("¿Quitar "+quantity(keys.length,"copia","copias")+" de este dispositivo? Las notas y el progreso se conservarán."))return;
   try{
     const names=(await caches.keys()).filter(k=>k.startsWith("atlas-assets-"+scope.pathname+"-")||k===cacheName);
     for(const name of names){
       const storage=await caches.open(name);
       await Promise.all(keys.map(key=>storage.delete(abs(byId.get(key).href))));
     }
     keys.forEach(k=>picked.delete(k));tell("Copias locales retiradas. Tu progreso se conserva.");
   }catch{tell("No se pudieron retirar todas las copias.",true);}
   await refresh();
 };
 window.addEventListener("online",stats);window.addEventListener("offline",stats);list();
 if(!isSecureContext||!("serviceWorker" in navigator)||!("caches" in window)||location.protocol==="file:"){
   tell("Para descargar, abre Atlas desde GitHub Pages con HTTPS en un navegador compatible.",true);return;
 }
 try{
   cache=await caches.open(cacheName);
   await refresh();
   const reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error("Timeout")),10000))]);
   if(reg.scope!==scope.href||!reg.active)throw Error("Ámbito incorrecto");
   worker=true;stats();
 }catch{tell("El navegador no pudo activar el modo sin conexión. Revisa los permisos de almacenamiento y recarga la página.",true);}
});
