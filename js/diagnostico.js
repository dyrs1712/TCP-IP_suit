"use strict";
AtlasSession.run(()=>{
 const {ic,esc,record}=Aprender,C=Casos,R=RedLab,ids=Object.keys(C.missions),host=$("#learning");
 const query=new URLSearchParams(location.search),ask=query.get("caso"),id=ids.includes(ask)?ask:Actividad.recent("ts-",ids)||ids[0];
 const mission=C.missions[id],index=ids.indexOf(id);
 const stored=()=>get("practicas",{})["ts-"+id];
 const initial=stored();
 let state=C.valid(id,initial)?initial:C.fresh(id),after=false,postProbe="",report=null;
 if(query.has("reintento")&&state.graded){
   state.graded=false;state.hint=false;
   if(C.grade(id,state).ok)state={...C.fresh(id),attempts:state.attempts};
 }
 function save(){
   state.updated=Date.now();
   if(Actividad.guardar("ts-"+id,state)&&query.has("reintento")){
     query.delete("reintento");history.replaceState(null,"",location.pathname+"?"+query.toString());
   }
 }
 const paired=(k,label)=>`<div><span>${k}</span><b>${label}</b></div>`;
 const sorted=func=>(a,b)=>func(a).localeCompare(func(b),"es");
 function options(keys,desc,current,placeholder){
   return '<option value="">'+placeholder+'</option>'+keys.map(k=>`<option value="${k}" ${k===current?"selected":""}>${esc(desc(k))}</option>`).join("");
 }
 const label=key=>C.probe(id,key).cmd;
 const dNames={a:"PC-A",b:"PC-B",r:"R1",sw:"SW1"};
 const cause=k=>C.faults[k].name;
 function display(){
   report=state.graded?C.grade(id,state):null;
   host.innerHTML=`<nav class="casebar incident-nav" aria-label="Incidentes">${ids.map((k,i)=>{
     const row=k===id?state:get("practicas",{})["ts-"+k];
     const done=row?.graded&&C.valid(k,row)&&!C.ready(k,row)&&C.grade(k,row).ok;
     return `<a href="?caso=${k}" ${k===id?'aria-current="page"':""}><span>0${i+1}</span>${C.missions[k].name}${done?ic("check",16):""}</a>`;
   }).join("")}</nav>
    <section class="box pad-l case-brief"><div class="row-l">
     <span class="mini-l">${ic("flag",16)} Incidente 0${index+1} · ${state.rows.length} fallas</span>
     <div class="s4-actions"><button class="link" id="hint-ts">${ic("bulb",16)} ${state.hint?"Ocultar pista":"Pedir pista"}</button><button class="link" id="reset-ts">${ic("reset",15)} Reiniciar</button></div>
     </div><h2>${mission.name}</h2><p>${mission.story}</p>
     <div class="plan-net">${paired("PC-A · Fa0/1 · VLAN 20","192.168.20.10/24")}${paired("SW1 → R1 · Trunk","Gi0/1 → Gi0/0")}${paired("PC-B · Fa0/2 · VLAN 30","192.168.30.10/24")}</div>
     <small>Plan esperado · El gateway de cada PC es la dirección .1 de su subred. El trunk debe transportar ambas VLAN.</small>
     <div class="notice-l" id="hint-ts-text" ${state.hint?"":"hidden"}>${mission.hint}</div>
    </section>
    <div class="lab-grid ts-grid"><div class="column-l">
      <section class="box pad-l inspection"><div class="row-l"><h2>1. Investiga la red</h2><small id="probe-count"></small></div>
       <p>Selecciona un equipo y ejecuta un comando. Sus resultados quedarán disponibles como evidencia.</p>
       ${report?'<div class="s4-actions ts-phase"><button class="btn ghost" id="pre-net">Estado inicial</button><button class="btn ghost" id="post-net">Tras los cambios</button></div>':""}
       <div class="ts-device">${["a","sw","r","b"].map(k=>`<button data-dev="${k}">${ic(k==="sw"?"net":k==="r"?"route":"screen",21)}${R.devices[k]}</button>`).join("")}</div>
       <div class="cli-l ts-term"><div id="commands"></div><pre id="probe-out" tabindex="0" role="log"></pre></div>
       <div class="evidence-l"><h3>Evidencia inicial</h3><div id="evidence"></div></div>
      </section>
      <div class="row-l"><a class="link" href="network-lab.html?caso=vlan">${ic("route")} Practicar en Network Lab</a><a class="link" href="refuerzo.html">Ver refuerzo ${ic("arrow",15)}</a></div>
     </div>
     <div class="column-l">
      <form class="box pad-l diagnosis" id="diagnosis">
      <div class="row-l"><h2>2. Propón la solución</h2><small>${state.attempts} ${state.attempts===1?"intento":"intentos"}</small></div>
      <p>Asocia cada causa con un comando que la demuestre y el cambio que la corrige.</p>
      ${state.rows.map((r,i)=>`<fieldset ${report?"disabled":""}><legend>Falla ${i+1}</legend>
       <label>Causa<select data-row="${i}" data-field="cause">${options(Object.keys(C.faults).sort(sorted(cause)),cause,r.cause,"Selecciona la causa")}</select></label>
       <label>Evidencia<select data-row="${i}" data-field="proof"></select></label>
       <label>Corrección<select data-row="${i}" data-field="fix">${options(Object.keys(C.fixes).sort(sorted(C.action)),C.action,r.fix,"Selecciona un cambio")}</select></label>
       <div class="fix-preview" id="preview-${i}"></div>
       ${report?`<div class="checkparts">${[["cause","Causa"],["proof","Evidencia"],["fix","Corrección"]].map(([k,name])=>`<span class="${report.rows[i][k]?"ok-a":"wrong-a"}">${ic(report.rows[i][k]?"check":"close",16)} ${name}</span>`).join("")}</div>`:""}
      </fieldset>`).join("")}
      <p class="wrong-a" id="ts-warning" hidden role="alert"></p>
      ${report?"":'<button class="btn primary" id="verify-ts">'+ic("play",16)+' Aplicar y verificar</button><small>Los comandos se ejecutan en la red simulada. Cada intento parte de la configuración inicial.</small>'}
      </form>
      ${report?results():""}
     </div></div>`;
   $("#hint-ts").onclick=()=>{state.hint=!state.hint;$("#hint-ts-text").hidden=!state.hint;$("#hint-ts").innerHTML=ic("bulb",16)+(state.hint?"Ocultar pista":"Pedir pista");save();};
   $("#reset-ts").onclick=()=>{if(confirm("¿Reiniciar esta investigación? Se conservan los intentos y el historial.")){state={...C.fresh(id),attempts:state.attempts};after=false;postProbe="";save();display();}};
   $$("[data-dev]").forEach(b=>b.onclick=()=>{state.device=b.dataset.dev;postProbe="";if(!after)state.active=state.observed.slice().reverse().find(k=>C.probes[k][0]===state.device)||"";save();inspect();});
   $$("[data-field]").forEach(s=>s.onchange=()=>{
     state.rows[+s.dataset.row][s.dataset.field]=s.value;
     $("#ts-warning").hidden=true;preview();save();
   });
   $("#diagnosis").onsubmit=e=>{
     e.preventDefault();if(state.graded)return;
     const message=C.ready(id,state);
     if(message){$("#ts-warning").textContent=message;$("#ts-warning").hidden=false;return;}
     const evaluation=C.grade(id,state);
     state.graded=true;state.attempts++;save();
     record([{id:"ts:"+id,ok:evaluation.ok,details:{kind:"Troubleshooting",prompt:mission.name+" · "+mission.story,answer:C.answers(id).map(x=>x.cause+". "+x.proof+" → "+x.fix).join("\n")}}]);
     after=true;postProbe="ab";state.device="a";display();
     $("#ts-result").focus({preventScroll:true});$("#ts-result").scrollIntoView({block:"nearest"});
   };
   if(report){
     $("#pre-net").onclick=()=>{after=false;if(state.active)state.device=C.probes[state.active][0];inspect();};
     $("#post-net").onclick=()=>{after=true;postProbe="ab";state.device="a";inspect();};
     $("#again-ts").onclick=()=>{
       state.graded=false;
       if(report.ok)state={...C.fresh(id),attempts:state.attempts};
       after=false;postProbe="";save();display();$(".ts-grid").scrollIntoView({block:"start"});
     };
   }
   inspect();preview();
 }
 function preview(){
   state.rows.forEach((r,i)=>{
     const dest=$("#preview-"+i);dest.textContent="";
     if(r.fix){
       const [d,commands]=C.fixes[r.fix];
       dest.append(element("b","Comandos en "+R.devices[d]),element("pre",commands.join("\n")));
     }
     dest.hidden=!r.fix;
   });
 }
 function inspect(){
   const d=state.device,k=after?postProbe:state.active;
   if(report){$("#pre-net").setAttribute("aria-pressed",!after);$("#post-net").setAttribute("aria-pressed",after);}
   $("#probe-count").textContent=state.observed.length+(state.observed.length===1?" consulta única":" consultas únicas");
   $$("[data-dev]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.dev===d));
   const out=$("#probe-out");
   $("#commands").innerHTML=Object.entries(C.probes).filter(([,p])=>p[0]===d).map(([name,p])=>`<button data-probe="${name}" aria-pressed="${k===name}">${p[1]}</button>`).join("");
   $$("[data-probe]").forEach(b=>b.onclick=()=>{
     const key=b.dataset.probe;
     if(after)postProbe=key;
     else{state.active=key;if(!state.observed.includes(key))state.observed.push(key);save();}
     inspect();
   });
   if(k){const x=C.probe(id,k,after?report.net:undefined);out.textContent=x.cmd+"\n\n"+x.output;}
   else out.textContent=dNames[d]+"  ·  "+(after?"Tras los cambios":"Estado inicial")+"\n\nSelecciona arriba una consulta para ver su salida.";
   $("#evidence").innerHTML=state.observed.map(key=>`<button data-proof="${key}" aria-pressed="${!after&&key===k}">${ic("eye",15)} ${label(key)}</button>`).join("")||"<small>Tus consultas se guardarán aquí.</small>";
   $$("[data-proof]").forEach(b=>b.onclick=()=>{after=false;state.active=b.dataset.proof;state.device=C.probes[state.active][0];save();inspect();});
   $$('[data-field="proof"]').forEach(s=>{
     s.innerHTML=options(state.observed,label,state.rows[+s.dataset.row].proof,state.observed.length?"Elige un comando consultado":"Ejecuta una consulta primero");
   });
 }
 function results(){
   const next=ids[index+1];
   return `<section id="ts-result" class="box pad-l" tabindex="-1">
     <span class="s4-badge level-${report.ok?3:0}">${report.ok?"Incidente resuelto":"Diagnóstico pendiente"}</span>
     <h2>3. Verifica el resultado</h2>
     <p role="status">${report.ok?"Tus evidencias explican todas las fallas. La configuración coincide con el plan y hay conectividad en ambos sentidos.":report.network?"La red funciona. Revisa qué evidencia demuestra cada causa antes de cerrar el incidente.":"La configuración aún no coincide con el plan. Revisa los comandos y compara las salidas antes y después del cambio."}</p>
     <div class="ts-pings">${report.paths.map(([ok,text,ttl],i)=>`<div><b class="${ok?"ok-a":"wrong-a"}">${ic(ok?"check":"close",16)} ${i?"PC-B → PC-A":"PC-A → PC-B"}</b><small>${esc(text)} ${ok?"TTL "+ttl:""}</small></div>`).join("")}</div>
     <details class="s4-help"><summary>Comandos ejecutados ${ic("down",16)}</summary><pre>${esc(report.trace.join("\n"))}</pre></details>
     <details class="s4-help"><summary>Solución razonada ${ic("down",16)}</summary>${C.answers(id).map(x=>`<div class="ts-explain"><b>${esc(x.cause)}</b><small>${esc(x.proof)}</small><p>${esc(x.reason)}</p><code>${esc(x.fix)}</code></div>`).join("")}</details>
     <div class="s4-actions"><button class="btn ${report.ok?"ghost":"primary"}" id="again-ts">Reintentar</button>${report.ok?`<a class="btn primary" href="${next?"?caso="+next:"refuerzo.html"}">${next?"Siguiente incidente":"Ver resultados"} ${ic("arrow",15)}</a>`:'<a class="link" href="examenes.html#errores">Banco de errores</a>'}</div>
   </section>`;
 }
 document.addEventListener("atlas:cambio",e=>{
   if(!e.detail.includes("practicas")||query.has("reintento"))return;
   const row=stored();if(!C.valid(id,row)||row.updated<=(state.updated||0))return;
   state=row;after=false;postProbe="";display();
 });
 display();
});
