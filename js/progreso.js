"use strict";
AtlasSession.run(()=>{
 const {ic,esc,day,date}=Aprender,{status,guestData,snapshot,signed}=AtlasSession;
 const host=$("#learning"),profile=()=>get("perfil",{nombre:status().name||"",meta:2});
 host.innerHTML=`<div class="lab-grid profile-layout"><div class="column-l">
    <section class="summary-l" id="summary"></section>
    <section class="box pad-l" id="calendar"></section>
    <a class="study-call" href="refuerzo.html">${ic("target")}<b>Temas por reforzar</b><span>Elige qué practicar ahora</span>${ic("arrow",16)}</a>
    <section class="box pad-l" id="scores"></section>
   </div><aside class="column-l">
    <section class="box pad-l profile-l">
     <div class="row-l"><h2>Perfil de estudio</h2><button class="link" id="open-user">${signed()?"Mi cuenta":"Entrar con Google"} ${ic("right",15)}</button></div>
     <p class="sub-l">${esc(status().email||"Invitado · Los datos se guardan en este navegador.")}</p>
     <form id="edit-profile"><label>Nombre visible<input id="username" maxlength="42" required placeholder="Tu nombre" autocomplete="off"></label>
       <label>Meta diaria de actividades<input type="number" min="1" max="100" step="1" required id="goal"></label>
       <button class="btn primary">Guardar perfil</button>
     </form><div class="sync-l"><div id="sync-label" role="status"></div><button class="link" id="retry-sync">Reintentar</button></div>
    </section>
    <section class="box pad-l backups" id="backups"><h2>Respaldo y migración</h2><p>${signed()?"Puedes combinar el progreso de invitado de este navegador con tu cuenta.":"Puedes guardar una copia local o combinarla con otro respaldo. Entra con Google para importar este avance a tu cuenta."}</p>
      <button id="migrate" class="btn primary" ${signed()?"":"hidden"}>${ic("plus")} Importar progreso local</button>
      <button id="export-json" class="btn ghost">${ic("download")} Descargar respaldo JSON</button>
      <button id="import-json" class="btn ghost">${ic("folder")} Restaurar desde JSON</button>
      <input id="json-file" type="file" accept="application/json,.json" hidden>
      <small>El archivo contiene tus notas y resultados. Guárdalo en un lugar privado. Se excluyen la sesión y las credenciales.</small>
      <div id="backup-msg" role="status" hidden></div>
    </section>
   </aside></div>
   <dialog id="import-dialog" class="comparison" aria-labelledby="preview-title"></dialog>`;
 const fill=()=>{$("#username").value=profile().nombre.slice(0,42);$("#goal").value=profile().meta;};
 fill();
 $("#edit-profile").onsubmit=e=>{
   e.preventDefault();
   const nombre=$("#username").value.trim(),meta=Number($("#goal").value);
   if(!nombre){notify("Escribe un nombre visible.");return;}
   if(set("perfil",{nombre,meta})){notify("Perfil actualizado");render();fill();}
 };
 $("#open-user").onclick=()=>$("#auth-open").click();
 $("#retry-sync").onclick=AtlasSession.retry;
 function sync(){
   const s=status();
   $("#sync-label").innerHTML=`<b>${ic(s.failed?"flag":s.count?"clockback":"done",17)} ${esc(s.label)}</b><small>${s.count?s.count+" cambios pendientes · ":""}${s.detail?"Última confirmación "+esc(s.detail):s.uid?"Esperando confirmación":"Modo invitado"}</small>`;
   $("#retry-sync").hidden=!s.uid||(!s.failed&&!s.count&&navigator.onLine);
 }
 document.addEventListener("atlas:estado",sync);sync();
 function render(){
   const days=new Map(),scores=new Map(),log=get("actividad",{}),results=get("resultados",[]);
   const count=(d,id)=>{if(!days.has(d))days.set(d,new Set());days.get(d).add(id);};
   function score(name,ok){
     const s=scores.get(name)||[0,0];s[0]+=Number(ok);s[1]++;scores.set(name,s);
   }
   const registered=new Set(Object.keys(log).map(k=>k.split("|")[1]));
   for(const [key,v] of Object.entries(log)){
     const [d,k]=key.split("|");
     count(d,k);
     if(typeof v.ok==="boolean")score(v.tipo,v.ok);
     if(Number.isInteger(v.ccTotal)&&v.ccTotal<=40&&Number.isInteger(v.ccHits))
       for(let j=0;j<v.ccTotal;j++)score(v.tipo,j<v.ccHits);
   }
   for(const t of results){
     if(!registered.has("exam-"+t.start)){
       const d=new Date(t.start);
       count([d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"),"exam-"+t.start);
     }
     for(const a of t.list){
       const q=Aprender.questions.get(a.qid);
       if(q)score(book.get(q.code).title,a.choice===0);
     }
   }
   let streak=0;
   const offset=days.has(day())?0:-1;
   while(days.has(day(offset-streak)))streak++;
   const {nombre,meta}=profile(),today=days.get(day())?.size||0,pct=Math.min(100,100*today/meta);
   const done=chapters.filter(c=>get("hecho:"+c.key,false)).length;
   $("#summary").innerHTML=`<div class="row-l"><div><span class="eyebrow">${ic("target",17)} Meta de hoy</span><h2>${esc(nombre||"Estudiante")}</h2>
      <p>${today>=meta?"¡Cumpliste tu meta de hoy!":"Llevas "+today+" de "+meta+(meta===1?" actividad.":" actividades.")}</p></div>
      <div class="goal-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${pct} 100"/></svg><strong>${Math.round(pct)}%</strong></div></div>
     <div class="stat-l"><div><b>${streak}</b> ${streak===1?"Día de racha":"Días de racha"}</div><div><b>${days.size}</b>${days.size===1?"Día activo":"Días activos"}</div><div><b>${done}<small> / 30</small></b>Capítulos</div></div>`;
   const week=Array.from({length:7},(_,i)=>day(i-6)),max=Math.max(1,meta,...week.map(d=>days.get(d)?.size||0));
   $("#calendar").innerHTML=`<div class="row-l"><h2>Últimos 7 días</h2><span class="mini-l">${date(week[0])} – ${date(week[6])}</span></div>
   <div class="week-l">${week.map((d,i)=>{const n=days.get(d)?.size||0;return `<div class="${n>=meta?"reached":""}"><b>${n}</b><meter min="0" max="${max}" value="${n}" aria-label="${date(d)} · ${n} actividades"></meter><small>${i===6?"Hoy":new Date(d+"T12:00:00").toLocaleDateString("es-PE",{weekday:"short"}).replace(".","")}</small></div>`;}).join("")}</div>
   <small>Cuenta una vez al día cada capítulo completado, lectura con apuntes, tarjeta, ejercicio o examen. Los reintentos sí se incluyen en los porcentajes. Se usa la fecha local de tu dispositivo.</small>`;
   $("#scores").innerHTML=`<div class="row-l"><h2>Aciertos por tema</h2><a class="link" href="examenes.html#errores">Ver errores ${ic("right",15)}</a></div>
     ${[...scores].sort((a,b)=>a[1][0]/a[1][1]-b[1][0]/b[1][1]).map(([t,[ok,n]])=>`<div class="result-l"><p>${esc(t)}</p><b>${ok}/${n} · ${Math.round(100*ok/n)}%</b><progress max="${n}" value="${ok}"></progress></div>`).join("")||'<p class="sub-l">Al entregar un examen, resolver una subred o practicar en los laboratorios verás aquí tus resultados.</p>'}`;
 }
 const popup=$("#import-dialog"),msg=$("#backup-msg");
 function tell(text,bad=false){msg.hidden=false;msg.className="notice-l"+(bad?" bad-l":"");msg.textContent=text;}
 const desc=(k,v)=>k==="perfil"?v.nombre+" · "+v.meta+" actividades":k==="ultima"?book.get(v.key)?.label:k==="examen"?v.name+" · "+v.list.length+" preguntas":
   v?.exercise?(v.exercise.address||v.exercise.cidr)+" · "+v.values.filter(Boolean).length+" respuestas":String(v);
 const names={tema:"Tema",tamano:"Tamaño de letra",perfil:"Perfil",ultima:"Última lectura",examen:"Examen en curso",subred:"Ejercicio IPv4",vlsm:"Ejercicio VLSM"};
 function preview(data,source){
   const current=snapshot(),{data:merged,conflicts}=Respaldo.merge(current,data),before=Respaldo.count(current),incoming=Respaldo.count(data),after=Respaldo.count(merged);
   if(!Object.keys(data).length){tell("No hay registros para importar.");return;}
   popup.innerHTML=`<div class="row-l"><span class="mini-l">${esc(source)}</span><button id="close-preview" class="ico" aria-label="Cerrar vista previa">${ic("close")}</button></div>
    <h2 id="preview-title">Revisa antes de combinar</h2><p>Destino · ${esc(status().email||"Este navegador")}.</p>
    <table><thead><tr><th>Contenido</th><th>Actual</th><th>Origen</th><th>Final</th></tr></thead><tbody>
    ${Object.keys(before).map(k=>`<tr class="${before[k]!==after[k]?"different":""}"><th>${k}</th><td>${before[k]}</td><td>${incoming[k]}</td><td>${after[k]}</td></tr>`).join("")}</tbody></table>
    <p>Se unen los registros únicos. Se mantienen los capítulos completados, el repaso más próximo y la versión más reciente de cada error y laboratorio. La copia de origen se conserva.</p>
    ${conflicts.length?'<h3>Versiones distintas</h3>':""}
    ${conflicts.map(({k,a,b,canJoin},i)=>`<div class="conflict-l"><b>${esc(names[k]||book.get(k.split(":")[1])?.label+" · "+(k.startsWith("nota:")?"Notas":"Respuesta "+k.split(":")[2]))}</b>
     <small>Actual</small><p>${esc(desc(k,a))}</p><small>Origen</small><p>${esc(desc(k,b))}</p>
     <select data-choice="${i}" aria-label="Qué versión conservar ${i+1}">${canJoin?'<option value="both">Conservar ambas</option>':""}<option value="a">Mantener la actual</option><option value="b">Usar la de origen</option></select></div>`).join("")}
    <div class="actions-l"><button class="btn ghost" id="cancel-import">Cancelar</button><button class="btn primary" id="confirm-import">Combinar progreso</button></div>`;
   $("#close-preview").onclick=$("#cancel-import").onclick=()=>popup.close();
   $("#confirm-import").onclick=()=>{
     try{
       if(JSON.stringify(snapshot())!==JSON.stringify(current)){popup.close();preview(data,source);tell("El progreso cambió. Revisa el nuevo resumen antes de confirmar.");return;}
       conflicts.forEach(({k,a,b},i)=>{const c=$('[data-choice="'+i+'"]').value;merged[k]=c==="both"?a+"\n\n"+b:c==="b"?b:a;});
       if(merged.examen&&merged.resultados?.some(x=>x.start===merged.examen.start))merged.examen=null;
       Respaldo.validate(merged);
       const changed=Object.fromEntries(Object.entries(merged).filter(([k,v])=>JSON.stringify(current[k])!==JSON.stringify(v)));
       if(!AtlasSession.applyMany(changed))throw Error("No se pudo guardar. Revisa el espacio disponible y vuelve a intentarlo.");
       popup.close();fill();render();sync();tell(Object.keys(changed).length?"Progreso combinado. La copia de origen sigue disponible.":"Todo estaba actualizado. No se duplicaron registros.");
     }catch(e){popup.close();tell(e.message,true);}
   };
   popup.showModal();popup.scrollTop=0;
 }
 $("#export-json").onclick=()=>{
   try{
     const payload={app:"Atlas TCP/IP",version:1,exportedAt:new Date().toISOString(),data:Respaldo.validate(snapshot())};
     const file=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
     const a=element("a");a.href=URL.createObjectURL(file);a.download="Atlas_TCP_IP_"+day()+".json";a.click();
     setTimeout(()=>URL.revokeObjectURL(a.href),30000);tell("Respaldo preparado con los datos de este perfil.");
   }catch(e){tell(e.message,true);}
 };
 $("#migrate").onclick=()=>{try{preview(Respaldo.validate(guestData()),"Progreso de invitado");}catch(e){tell(e.message,true);}};
 $("#import-json").onclick=()=>$("#json-file").click();
 $("#json-file").onchange=async e=>{
   const f=e.target.files[0];e.target.value="";if(!f)return;
   try{
     if(f.size>20*1024*1024)throw Error("El respaldo supera los 20 MB.");
     preview(Respaldo.parse(await f.text()),"Respaldo JSON");
   }catch(err){tell(err.message,true);}
 };
 document.addEventListener("atlas:cambio",e=>{if(e.detail.includes("perfil")&&!$("#edit-profile").contains(document.activeElement))fill();render();});
 window.addEventListener("storage",e=>{if(!signed()&&e.key?.startsWith(prefix))render();});
 render();
});
