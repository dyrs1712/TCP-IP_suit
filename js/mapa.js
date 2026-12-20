"use strict";
AtlasSession.run(()=>{
 const {key,ancestors,children,prerequisites,why}=RutaEstudio,{ic,esc}=Aprender;
 const chapter=n=>book.get(key(n)),done=n=>get("hecho:"+key(n),false);
 const defaultCap=()=>Number(chapters.find(x=>!done(+x.key))?.key||"01");
 const selected=()=>{const n=Number(new URLSearchParams(location.search).get("cap"));return Number.isInteger(n)&&n>0&&n<=30?n:defaultCap();};
 let focus=selected(),pendingOnly=false;
 const host=$("#learning");
 const short={1:"Internet",2:"OSI y TCP/IP",3:"Tecnologías de red",4:"Capa de red",5:"IPv4",6:"Forwarding",7:"Paquete IPv4",8:"ARP",9:"ICMPv4",10:"Mobile IP",11:"Routing unicast",12:"Multicast",13:"Transporte",14:"UDP",15:"TCP",16:"SCTP",17:"Aplicación",18:"DHCP",19:"DNS",20:"Acceso remoto",21:"FTP y TFTP",22:"Web y HTTP",23:"Correo",24:"SNMP",25:"Multimedia",26:"Direcciones IPv6",27:"Paquete IPv6",28:"ICMPv6",29:"Seguridad",30:"Seguridad en Internet"};
 const node=n=>`<button class="topic-node ${done(n)?"finished":""}" data-topic="${n}" title="${esc(chapter(n).title)}"><b>${key(n)}</b><span>${short[n]}</span>${ic(done(n)?"done":"right",16)}</button>`;
 function change(n){
   if(n===focus)return;
   focus=n;history.pushState(null,"","?cap="+key(n));show();
 }
 function show(){
   const doc=chapter(focus),prior=ancestors(focus),req=prerequisites[focus],next=children(focus),missing=prior.filter(n=>!done(n)),list=pendingOnly?missing:prior;
   host.innerHTML=`<div class="row-l map-select"><label>Explorar un capítulo<select id="which-node">${chapters.map(c=>`<option value="${c.key}" ${focus===+c.key?"selected":""}>${c.key} · ${esc(c.title)}</option>`).join("")}</select></label>
     <a class="link" href="plan.html">${ic("calendar")} Ver mi plan</a></div>
     <section class="box pad-l map-box"><div class="row-l"><h2>Relaciones entre capítulos</h2><small>Selecciona un tema para explorar sus conexiones.</small></div>
      <div class="topic-graph">
       <div class="map-edge"><span class="mini-l">Antes</span>${req.map(node).join("")||"<small>Puedes empezar aquí.</small>"}</div>
       <span class="edge-arrow">${ic("arrow",23)}</span>
       <div class="summary-l current-topic"><span class="eyebrow">${doc.label} · ${done(focus)?"Completado":"Pendiente"}</span><h2>${esc(doc.title)}</h2>
        <p>${esc(why[focus])}</p><a href="${route(doc)}" class="btn mint">${ic("book",16)} Abrir capítulo</a></div>
       <span class="edge-arrow">${ic("arrow",23)}</span>
       <div class="map-edge"><span class="mini-l">Después</span>${next.map(node).join("")||'<small>Fin de esta rama. Puedes practicar el capítulo o elegir otro tema.</small>'}</div>
      </div>
      <div class="row-l"><small>Los temas con ✓ ya están completados. Los requisitos son sugerencias de estudio y puedes leer en cualquier orden.</small><a class="link" href="examenes.html?lectura=${doc.key}">Practicar este tema ${ic("arrow",16)}</a></div>
     </section>
     <section class="box pad-l"><div class="row-l"><h2>Ruta previa completa</h2><span class="mini-l">${prior.length-missing.length} de ${prior.length} completados</span></div>
     ${prior.length?`<div class="row-l">${missing.length?`<a class="link" href="${route(chapter(missing[0]))}">Siguiente lectura · ${esc(short[missing[0]])} ${ic("arrow",16)}</a>`:'<span>Ya completaste los temas previos.</span>'}
      <button class="btn ghost" id="map-filter" aria-pressed="${pendingOnly}">Solo pendientes</button></div><div class="route-nodes">${list.map(node).join("")}</div>`:"<p>Este es el primer capítulo. No necesitas lecturas anteriores.</p>"}
     </section>`;
   $("#which-node").onchange=e=>change(+e.target.value);
   $$("[data-topic]").forEach(b=>b.onclick=()=>{change(+b.dataset.topic);$(".map-select").scrollIntoView({block:"start"});});
   if($("#map-filter"))$("#map-filter").onclick=()=>{pendingOnly=!pendingOnly;show();};
 }
 window.addEventListener("popstate",()=>{focus=selected();show();});
 document.addEventListener("atlas:cambio",e=>{if(e.detail.some(k=>k.startsWith("hecho:")))show();});
 window.addEventListener("storage",e=>{if(AtlasSession.isLocal()&&e.key?.startsWith(prefix+"hecho:"))show();});
 show();
});
