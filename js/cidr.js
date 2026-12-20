"use strict";
AtlasSession.run(()=>{
 const {ic,esc,record}=Aprender,C=ResumenCIDR,{ip}=Subredes,host=$("#learning");
 const levels=["Básico","Intermedio","Avanzado","Mis redes"],fmt=n=>n.toLocaleString("es-PE");
 const url=new URLSearchParams(location.search),retry=C.fromId(url.get("error"));
 const stored=()=>get("practicas",{}).cidr;
 const clean=(list,level)=>({level,list:[...list],mode:"working",input:"",choice:"",hints:0});
 let state=retry?clean(retry,3):C.valid(stored())?stored():clean(C.samples[0],0),result,remote=false;
 function save(){
   state.updated=Date.now();
   if(Actividad.guardar("cidr",state)&&url.has("error")){
     url.delete("error");history.replaceState(null,"",location.pathname);
   }
 }
 function use(next){
   state=next;save();render();
 }
 function tags(items){return items.map(n=>`<code>${esc(n.cidr||n)}</code>`).join("");}
 function ranges(s){
   return `<div class="s4-code-list">${tags(s)}</div>`;
 }
 function solution(){
   const s=result,summary=s.summary,report=state.mode==="checked"?C.grade(s,state.input,state.choice):null;
   const prefix=summary.p,exact=!s.extras.length;
   function bits(data){
     return [0,8,16,24].map(start=>{
       const cut=Math.max(0,Math.min(8,prefix-start)),v=data.slice(start,start+8);
       return `<span><b>${v.slice(0,cut)}</b>${v.slice(cut)}</span>`;
     }).join("");
   }
   const addr=(label,n,b)=>`<div class="binrow"><span>${label} · ${ip(n)}</span><div>${bits(b)}</div></div>`;
   return `<section class="box pad-l cidr-solution" tabindex="-1" id="worked">
      <div class="row-l"><span class="s4-badge level-${report?report.ok?3:0:1}">${report?report.ok?"Correcto":"Revisa tu respuesta":"Ejemplo resuelto"}</span>
      <a class="link" href="examenes.html#errores">Banco de errores ${ic("right",15)}</a></div>
      ${report?`<p role="status">${esc(report.message)} ${report.classification?"Identificaste bien la cobertura.":exact?"Esta agrupación es exacta.":"Fíjate en los huecos del bloque."} ${!report.ok?"Tu intento quedó en el repaso.":""}</p>`:'<p>Consulta guiada. No cuenta como intento.</p>'}
      <div class="s4-stack"><h3>1. Compara los extremos</h3>
      <p>Usa la primera dirección y la última de todas las redes, incluida la dirección final del bloque más alto.</p>
      <div class="binboard">${addr("Primera",s.lo,s.left)}${addr("Última",s.hi,s.right)}
       <small>${prefix?"Los primeros "+prefix+" bits coinciden y aparecen en verde. Pon en cero los bits restantes.":"Las direcciones difieren desde el primer bit. Solo la ruta /0 cubre ambos extremos."}</small></div></div>
      <div class="s4-stack"><h3>2. Forma el resumen único</h3><div class="answer-cidr"><strong>${summary.cidr}</strong><span>Máscara · ${ip(2**32-s.size)}</span></div>
      <p>Desde ${ip(summary.base)} hasta ${ip(summary.end)}. El bloque contiene 2<sup>32 − ${prefix}</sup> = ${fmt(s.size)} direcciones.</p></div>
      <div class="s4-stack"><h3>3. Comprueba la cobertura</h3>
      <div class="coverage" aria-label="Distribución de direcciones dentro del resumen">${s.parts.map((x,i)=>`<button data-part="${i}" class="${x.extra?"gap":""}" aria-label="${x.extra?"Adicional":"Solicitado"} · ${ip(x.start)} a ${ip(x.end)}"></button>`).join("")}</div>
      <div class="cidr-key"><span>${fmt(s.used)} solicitadas</span><span>${fmt(s.size-s.used)} adicionales</span></div>
      <div id="show-range" class="notice-l"></div>
      <p>${exact?"El resumen coincide exactamente con las redes de origen.":"Anunciar solo el resumen también dirigiría tráfico de estos bloques adicionales hacia la misma ruta."}</p>
      ${exact?"":'<div class="s4-code-list extra">'+tags(s.extras)+'</div><h3>Rutas exactas sin incluir los huecos</h3>'+ranges(s.exact)}
      ${s.overlap?'<small>Hay redes contenidas en otras. Sus direcciones se cuentan una sola vez.</small>':""}</div>
      <div class="s4-actions"><button class="btn primary" id="new-bottom">Otro ejercicio ${ic("arrow",16)}</button><button class="btn ghost" id="repeat-net">Reintentar este</button></div>
    </section>`;
 }
 function hints(){
   const s=result;
   $("#tip-cidr").innerHTML=[`Compara ${ip(s.lo)} con ${ip(s.hi)} en binario. Detente en el primer bit diferente.`,
    `Las dos direcciones coinciden en ${s.summary.p} bits iniciales. El prefijo es /${s.summary.p}.`,
    `El resumen cubre ${fmt(s.size)} direcciones. Las redes dadas abarcan ${fmt(s.used)}. Compara ambos valores.`].slice(0,state.hints).map((v,i)=>`<p><b>${i+1}.</b> ${v}</p>`).join("");
   $("#tip-cidr").hidden=!state.hints;
   $("#hint-cidr").disabled=state.hints===3;
   $("#hint-cidr").textContent="Pista "+state.hints+"/3";
 }
 function newTask(){
   let next;
   const level=state.level===3?2:state.level;
   do{next=C.generate(level);}while(C.solve(next).id===result.id);
   use(clean(next,level));host.scrollIntoView({block:"start"});
 }
 function render(){
   result=C.solve(state.list);
   const active=state.mode==="working";
   host.innerHTML=`<div class="row-l cidr-levels">
     <nav class="casebar" aria-label="Dificultad">${levels.map((l,i)=>`<button data-level="${i}" aria-pressed="${state.level===i}">${l}</button>`).join("")}</nav>
     <a class="link" href="subnetting.html">Subnetting y VLSM ${ic("arrow",15)}</a>
   </div>
   <form class="box pad-l custom-net" id="custom-net" hidden>
     <label>Tus redes IPv4<textarea rows="4" id="custom-list" maxlength="500" placeholder="10.145.10.0/24&#10;10.145.11.0/24"></textarea></label>
     <small>Escribe de 2 a 12 direcciones de red con su prefijo. Sepáralas con comas o saltos de línea.</small>
     <div class="s4-actions"><button class="btn primary" value="working">Practicar</button><button class="btn ghost" value="shown">Calcular y explicar</button><button class="link" type="button" id="close-custom">Cerrar</button></div>
     <p class="wrong-a" role="alert" id="custom-warn" hidden></p>
   </form>
   <div class="lab-grid cidr-grid">
     <section class="box pad-l cidr-question"><div class="row-l"><span class="mini-l">IPv4 · ${levels[state.level]}</span><button class="link" id="new-net">${ic("shuffle",16)} Otro ejercicio</button></div>
     <h2>¿Qué ruta cubre todas las redes?</h2>
     <p>Busca el prefijo más específico que permita anunciarlas con una sola ruta.</p>
     <div class="source-nets">${state.list.map((s,i)=>`<div><small>Red ${i+1}</small><code>${esc(s)}</code></div>`).join("")}</div>
     ${state.mode==="shown"?"":`<form class="s4-stack" id="cidr-form"><label>Ruta resumen<input value="${esc(state.input)}" id="summary-input" maxlength="19" required placeholder="Red/prefijo" spellcheck="false" autocomplete="off" ${!active?"readonly":""}></label>
       <fieldset class="s4-radio"><legend>Cobertura del resumen</legend>${[["exact","Exacta"],["extra","Incluye redes adicionales"]].map(([id,label])=>`<label><input type="radio" name="coverage" value="${id}" ${state.choice===id?"checked":""} ${!active?"disabled":""} required>${label}</label>`).join("")}</fieldset>
       <p role="alert" id="invalid-net" class="wrong-a" hidden></p>
       ${active?`<div class="s4-actions"><button class="btn primary" id="verify-cidr">${ic("check",16)} Comprobar</button><button type="button" class="btn ghost" id="hint-cidr"></button></div>`:'<button class="btn ghost" type="button" id="reset-cidr">Volver a intentar</button>'}
     </form>`}
     ${active?'<div id="tip-cidr" class="notice-l" hidden></div><button class="link" id="reveal-cidr">Ver solución sin puntuar</button>':""}
     </section>
     ${active?`<aside class="summary-l method-l"><span class="eyebrow">${ic("bulb")} Método</span><h2>Encuentra los bits comunes</h2>
       <ol><li>Ordena las redes y localiza la dirección más baja y la más alta de todos los bloques.</li><li>Cuenta los bits iguales desde la izquierda. Esa cantidad determina el prefijo.</li><li>Pon los bits restantes a cero y comprueba si el rango incluye direcciones adicionales.</li></ol>
       <p>Dos redes contiguas solo forman un resumen exacto si juntas completan un bloque alineado.</p>
       <a class="link" href="${route(book.get("06"))}">Repasar forwarding ${ic("arrow",16)}</a></aside>`:solution()}
   </div>`;
   const custom=$("#custom-net");
   $$("[data-level]").forEach(b=>b.onclick=()=>{
     const level=+b.dataset.level;
     if(level===3){custom.hidden=false;$("#custom-list").value=state.list.join("\n");$("#custom-list").focus();return;}
     if(level===state.level&&active){custom.hidden=true;return;}
     use(clean(C.samples[level],level));
   });
   $("#close-custom").onclick=()=>{custom.hidden=true;};
   custom.onsubmit=e=>{
     e.preventDefault();
     try{
       const list=$("#custom-list").value.split(/[\s,;]+/).filter(Boolean);
       const s=C.solve(list),next=clean(s.rows.map(r=>r.cidr),3);next.mode=e.submitter?.value||"working";use(next);
       if(next.mode==="shown")showWorked();
     }catch(err){$("#custom-warn").hidden=false;$("#custom-warn").textContent=err.message;}
   };
   $("#new-net").onclick=newTask;
   if(active){
     hints();
     $("#cidr-form").oninput=()=>{
       state.input=$("#summary-input").value;
       state.choice=$('input[name="coverage"]:checked')?.value||"";
       $("#invalid-net").hidden=true;save();
     };
     $("#hint-cidr").onclick=()=>{state.hints=Math.min(3,state.hints+1);hints();save();};
     $("#reveal-cidr").onclick=()=>{state.mode="shown";save();render();showWorked();};
     $("#cidr-form").onsubmit=e=>{
       e.preventDefault();
       let mark;
       try{mark=C.grade(result,state.input,state.choice);}
       catch(err){$("#invalid-net").textContent=err.message;$("#invalid-net").hidden=false;return;}
       state.mode="checked";save();
       const answer=result.summary.cidr+(result.extras.length?". Bloques adicionales · "+result.extras.map(r=>r.cidr).join(", "):". Cobertura exacta.");
       record([{id:result.id,ok:mark.ok,details:{kind:"Sumarización CIDR",prompt:"Resume en una sola ruta "+state.list.join(", ")+". ¿Es exacta?",answer}}]);
       render();showWorked();
     };
   }else{
     $("#new-bottom").onclick=newTask;
     const reset=()=>{use(clean(state.list,state.level));$("#summary-input").focus();};
     if($("#reset-cidr"))$("#reset-cidr").onclick=reset;
     $("#repeat-net").onclick=reset;
     const cells=$$("[data-part]");
     cells.forEach((b,i)=>{
       const x=result.parts[i];
       b.style.flexGrow=x.count;
       b.onclick=()=>{
         cells.forEach(el=>el.setAttribute("aria-pressed",el===b));
         $("#show-range").textContent=(x.extra?"Bloque adicional":"Bloque solicitado")+" · "+ip(x.start)+" – "+ip(x.end)+" · "+fmt(x.count)+(x.count===1?" dirección.":" direcciones.");
       };
     });
     cells[Math.max(0,result.parts.findIndex(x=>x.extra))].click();
   }
 }
 function showWorked(){const panel=$("#worked");panel.focus({preventScroll:true});panel.scrollIntoView({block:"nearest"});}
 function restore(){
   const row=stored();
   if(!C.valid(row)||row.updated<=(state.updated||0)||url.has("error"))return;
   if(["summary-input","custom-list"].includes(document.activeElement?.id)){
     if(!remote){remote=true;document.activeElement.addEventListener("blur",()=>{remote=false;restore();},{once:true});}
     return;
   }
   state=row;render();
 }
 document.addEventListener("atlas:cambio",e=>{if(e.detail.includes("practicas"))restore();});
 render();
});
