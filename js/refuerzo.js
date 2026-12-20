"use strict";
AtlasSession.run(()=>{
 const {esc,ic,day,questions}=Aprender,host=$("#learning");
 const titles={
   subred:["Subnetting IPv4","05","subnetting.html#ip","Calcular subredes"],
   vlsm:["VLSM","05","subnetting.html#vlsm","Distribuir subredes"],
   cidr:["Sumarización CIDR","06","cidr.html","Practicar CIDR"],
   lan:["Conectividad en la LAN","03","network-lab.html?caso=lan","Configurar la LAN"],
   vlan:["VLAN y trunk","03","network-lab.html?caso=vlan","Abrir Network Lab"],
   gateway:["Default gateway","06","network-lab.html?caso=gateway","Revisar el gateway"],
   ts:["Troubleshooting","06","diagnostico.html","Diagnosticar una red"]
 };
 const tools={
   "02":["simuladores.html","Ver encapsulación"],"03":["network-lab.html?caso=vlan","Practicar VLAN"],
   "05":["subnetting.html","Calcular subredes"],"06":["cidr.html","Practicar CIDR"],
   "07":["packet-analyzer.html?caso=vlan","Comparar el TTL"],"08":["arp.html","Simular ARP"],
   "09":["packet-analyzer.html?caso=lan","Analizar un ping"],"14":["packet-analyzer.html?caso=dns","Analizar UDP"],
   "15":["packet-analyzer.html?caso=tcp","Ver el handshake"],"19":["packet-analyzer.html?caso=dns","Analizar DNS"]
 };
 const levels=["Reforzar","Pocos datos","En práctica","Buen dominio"];
 const unit=(n,one,many)=>n+" "+(n===1?one:many);
 const localDate=ms=>{const d=new Date(ms);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");};
 function info(g){
   const x=titles[g.key],doc=book.get(x?.[1]||g.key),tool=x?x.slice(2):tools[g.key];
   const mistakes=g.pending.filter(e=>e.id.startsWith("q:"));
   const target=g.pending[0],retry=target?.id.startsWith("q:")?"examenes.html?reforzar="+encodeURIComponent(g.key)+"#errores":target?Actividad.ruta(target.id):"";
   const main=retry||tool?.[0]||"examenes.html?lectura="+encodeURIComponent(doc.key);
   const label=retry?(target.id.startsWith("q:")?"Reintentar "+unit(mistakes.length,"pregunta","preguntas"):"Reintentar ejercicio"):tool?.[1]||"Practicar preguntas";
   return {doc,title:x?.[0]||doc.title,main,label,tool};
 }
 function links(g,first=false){
   const {doc,main,label,tool}=info(g);
   return `<div class="s4-actions"><a class="btn ${first?"mint":"primary"}" href="${esc(main)}">${esc(label)} ${ic("arrow",16)}</a>
   <a class="link" href="${route(doc)}">${ic("book",16)} ${esc(doc.label)}</a>
   ${tool&&tool[0]!==main?`<a class="link" href="${tool[0]}">${ic("play",14)} ${esc(tool[1])}</a>`:""}</div>`;
 }
 function path(g){
   const recent=g.history.slice(-10);
   return `<div class="s4-history" aria-label="Últimos intentos, primero el más antiguo">${recent.map(({ok,date})=>`<span class="${ok?"hit":"miss"}" title="${date} · ${ok?"Acierto":"Error"}">${ic(ok?"check":"close",13)}</span>`).join("")}</div>`;
 }
 host.innerHTML=`<div class="s4-filters"><label>Periodo<select id="period"><option value="0">Todo el historial</option><option value="7">Últimos 7 días</option><option value="30">Últimos 30 días</option></select></label>
   <label>Origen<select id="origin"><option value="">Exámenes y prácticas</option><option value="quiz">Solo exámenes</option><option value="practice">Solo prácticas</option></select></label>
   <label>Mostrar<select id="visibility"><option value="all">Todos los temas</option><option value="weak">Por reforzar</option><option value="open">Con errores pendientes</option></select></label>
   <a class="link" href="progreso.html">Mi progreso ${ic("arrow",16)}</a></div>
   <div id="focus-results" class="s4-stack" aria-live="polite"></div>
   <details class="box pad-l s4-help"><summary>Cómo se priorizan los temas ${ic("down",16)}</summary>
   <p>Se cuentan las preguntas entregadas y los intentos de práctica registrados. Cada pregunta en blanco cuenta como error. Una tarjeta de repaso no vuelve a sumar el mismo fallo.</p>
   <p>Un error pendiente o menos del 70 % con al menos tres intentos pone el tema en «Reforzar». Sin errores pendientes, con uno o dos intentos verás «Pocos datos». A partir de tres, el 85 % marca «Buen dominio».</p>
   <p>Primero aparecen los temas con más errores pendientes y luego los que acumulan más fallos en el periodo. Los intentos de Packet Analyzer se asignan al protocolo de la pregunta. Los pendientes se filtran por su última fecha y solo desaparecen al resolver el ejercicio.</p></details>`;
 function render(){
   const days=+$("#period").value,visibility=$("#visibility").value,origin=$("#origin").value;
   const all=Metricas.analyze({results:get("resultados",[]),log:get("actividad",{}),bank:Aprender.errors(),questions,origin,from:days?day(1-days):"",localDate});
   const rows=all.filter(g=>visibility==="all"||(visibility==="weak"?g.level===0:g.pending.length));
   const total=rows.reduce((n,g)=>n+g.tries,0),hits=rows.reduce((n,g)=>n+g.hits,0),open=rows.reduce((n,g)=>n+g.pending.length,0);
   const top=rows[0];
   if(!top){
     const filtered=days||origin||visibility!=="all";
     $("#focus-results").innerHTML=`<section class="summary-l focus-s4"><div><span class="eyebrow">${ic("target")} ${filtered?"Selección actual":"Tu primer diagnóstico"}</span>
      <h2>${filtered?"Sin temas para esta selección":"Descubre qué conviene repasar"}</h2>
      <p>${filtered?"Prueba con todo el historial o elige otro origen.":"Resuelve un examen o un ejercicio. Aquí verás tus aciertos, pendientes y la próxima práctica recomendada."}</p>
      <div class="s4-actions">${filtered?'<button class="btn mint" id="clear-filters">Quitar filtros</button>':'<a class="btn mint" href="examenes.html">Empezar examen '+ic("arrow",16)+'</a>'}<a class="link" href="cidr.html">Practicar CIDR</a><a class="link" href="diagnostico.html">Resolver un incidente</a></div></div></section>`;
     if(filtered)$("#clear-filters").onclick=()=>{$$(".s4-filters select").forEach(s=>s.selectedIndex=0);render();};
     return;
   }
   const rec=info(top),explain=top.pending.length?unit(top.pending.length,"ejercicio pendiente","ejercicios pendientes")+" de corregir.":top.tries<3?"Completa tres intentos para medir mejor tu dominio.":top.level===3?"Mantén lo aprendido con otra práctica.":"Revisa los conceptos y haz otro intento.";
   $("#focus-results").innerHTML=`<section class="summary-l focus-s4"><div><span class="eyebrow">${ic("target")} ${top.level===0?"Empieza por aquí":"Próxima práctica"}</span>
    <h2>${esc(rec.title)}</h2><p>${top.tries?"Acertaste "+top.hits+" de "+unit(top.tries,"intento","intentos")+". ":""}${explain}</p>${links(top,true)}</div>
    <div class="goal-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${top.pct||0} 100"/></svg><strong>${top.tries?top.pct+"%":"—"}</strong></div></section>
    <div class="s4-totals">${[[rows.length,"Temas"],[total,"Intentos"],[total?Math.round(100*hits/total)+"%":"—","Aciertos"],[open,"Pendientes"]].map(([n,k])=>`<div class="box"><b>${n}</b><small>${k}</small></div>`).join("")}</div>
    <div class="row-l"><h2>Resultados por tema</h2><a class="link" href="examenes.html#errores">Banco de errores ${ic("right",15)}</a></div>
    <section class="box topic-list">${rows.map(g=>`<details class="topic-row"><summary>
       <div><span class="s4-badge level-${g.level}">${levels[g.level]}</span><h3>${esc(info(g).title)}</h3><small>${unit(g.tries,"intento","intentos")} · ${unit(g.pending.length,"pendiente","pendientes")}</small></div>
       <div class="result-l"><b>${g.tries?g.pct+"%":"—"}</b><small>${g.hits}/${g.tries} aciertos</small><progress value="${g.hits}" max="${g.tries||1}"></progress></div>${ic("down",18)}</summary>
       <div class="topic-more">${g.tries?`<small>${g.tries===1?"Último intento":"Últimos "+Math.min(10,g.tries)+" intentos"} · ${esc([...g.origins].join(" / "))}</small>${path(g)}`:""}${links(g)}</div>
    </details>`).join("")}</section>`;
 }
 $$(".s4-filters select").forEach(el=>el.onchange=render);
 document.addEventListener("atlas:cambio",e=>{if(e.detail.some(k=>["actividad","resultados","fallos"].includes(k)))render();});
 window.addEventListener("storage",e=>{if(AtlasSession.isLocal()&&e.key?.startsWith(prefix))render();});
 render();
});
