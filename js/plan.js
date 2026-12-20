"use strict";
AtlasSession.run(()=>{
 const host=$("#learning"),{ic,esc,day}=Aprender;
 const fullDate=i=>new Date(day(i)+"T12:00:00").toLocaleDateString("es-PE",{weekday:"long",day:"numeric",month:"short"});
 let currentDay=day(),expanded=false;
 function show(){
   currentDay=day();
   const done=new Set(chapters.filter(d=>get("hecho:"+d.key,false)).map(d=>d.key));
   const {now,days,pending,finished}=RutaEstudio.plan(chapters,done,get("actividad",{}),currentDay);
   const next=now.find(d=>!done.has(d.key)),left=now.filter(d=>!done.has(d.key)).reduce((a,d)=>a+d.minutes,0);
   const title=!pending.length?"Completaste los 30 capítulos":!next?"Meta diaria cumplida":"Tus lecturas de hoy";
   const due=Aprender.due(),selected=now.map(x=>x.key).join(",");
   host.innerHTML=`<section class="summary-l daily-summary"><div><span class="eyebrow">${ic("calendar")} ${fullDate(0)}</span><h2>${title}</h2>
   <p>${!pending.length?"Puedes volver a cualquier lectura o practicar lo que queda por reforzar.":!next?(pending.length===1?"Mañana te espera el último capítulo.":"Las próximas dos lecturas quedan para mañana."):"Un capítulo equivale a una lección. Tiempo de lectura pendiente para hoy · "+left+" min."}</p>
   <div class="s4-actions">${next?`<a class="btn mint" href="${route(next)}">Leer el capítulo ${next.num} ${ic("arrow",16)}</a>`:'<a class="btn mint" href="refuerzo.html">Ver temas por reforzar</a>'}
    ${selected?`<a class="link" href="descargas.html?cap=${selected}">${ic("download",16)} Guardar lecturas de hoy</a>`:""}</div></div>
    <div class="goal-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${done.size*100/30} 100"/></svg><strong>${done.size}/30</strong></div></section>
    ${now.length?`<div class="row-l"><h2>Hoy</h2><small>${finished.length} ${finished.length===1?"capítulo completado":"capítulos completados"}</small></div>
    <div class="today-pair">${now.map((d,i)=>`<article class="box pad-l lesson-day">
      <div class="row-l"><span class="mini-l">Lección ${i+1} · ${d.label}</span><small>${d.minutes} min</small></div>
      <h3><a href="${route(d)}">${esc(d.title)}</a></h3><p>${esc(d.desc)}</p>
      <div class="s4-actions"><a class="link" href="${route(d)}">${ic("book",16)} Leer</a><a class="link" href="mapa.html?cap=${d.key}">Ver requisitos</a>
      <button data-complete="${d.key}" class="btn ghost" aria-pressed="${done.has(d.key)}">${ic(done.has(d.key)?"done":"check",16)} ${done.has(d.key)?"Completado":"Completar"}</button></div>
      </article>`).join("")}</div>`:""}
    <div class="row-l"><a class="link" href="repaso.html">${ic("cards")} Repaso de hoy · ${due}</a><a class="link" href="temario.html">Ver temario completo ${ic("right",15)}</a></div>
    ${days.length?`<section class="box pad-l future-plan"><div class="row-l"><h2>Próximas lecturas</h2><small>Fin estimado · ${fullDate(days.length)}</small></div>
    <p>Si queda una lectura pendiente, mañana tendrá prioridad. El calendario se reajusta con tu avance y la fecha local del dispositivo.</p>
    <div>${days.slice(0,expanded?days.length:4).map((pair,i)=>`<div class="day-row">
      <b>${fullDate(i+1)}</b><div>${pair.map(d=>`<a href="${route(d)}"><span>${d.key}</span> ${esc(d.title)}</a>`).join("")}</div>
      <small>${pair.reduce((a,d)=>a+d.minutes,0)} min</small></div>`).join("")}</div>
     ${days.length>4?`<button class="link" id="more-days">${expanded?"Mostrar menos":"Ver los "+days.length+" días siguientes"} ${ic(expanded?"up":"down",15)}</button>`:""}</section>`:""}
    <small>El plan propone dos capítulos al día. La meta de actividades de Mi progreso también incluye ejercicios y repasos.</small>`;
   $$("[data-complete]").forEach(b=>b.onclick=()=>{
     const k=b.dataset.complete,doneNow=!get("hecho:"+k,false);
     if(set("hecho:"+k,doneNow)){
       if(doneNow)Actividad.evento("cap-"+k,"lectura");
       show();notify(doneNow?"Lectura completada":"Lectura pendiente");
     }
   });
   if($("#more-days"))$("#more-days").onclick=()=>{expanded=!expanded;show();};
 }
 document.addEventListener("atlas:cambio",e=>{if(e.detail.some(k=>k.startsWith("hecho:")||k==="actividad"||k==="agenda"))show();});
 window.addEventListener("storage",e=>{if(AtlasSession.isLocal()&&e.key?.startsWith(prefix))show();});
 document.addEventListener("visibilitychange",()=>{if(!document.hidden&&day()!==currentDay)show();});
 setInterval(()=>{if(!document.hidden&&day()!==currentDay)show();},45000);show();
});
