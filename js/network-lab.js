"use strict";
AtlasSession.run(()=>{
 const {ic,esc,record}=Aprender,{labs}=Actividad,{devices,targets,labels,checks,run,commands,prompt,fresh,valid,ping}=RedLab;
 const host=$("#learning"),url=new URLSearchParams(location.search);
 let id=labs.includes(url.get("caso"))?url.get("caso"):Actividad.recent("net-",labs)||"lan";
 const saved=()=>get("practicas",{})["net-"+id];
 let state,log,history=[],step=0;
 const intro={
  lan:"Configura la IPv4 de PC-B y prueba la comunicación con PC-A dentro de la VLAN 20.",
  vlan:"Crea las VLAN en SW1 y configura router-on-a-stick en R1 para comunicar ambas redes.",
  access:"PC-A perdió la conexión tras un cambio de puerto. Encuentra el error en SW1.",
  trunk:"Las dos VLAN existen. Revisa qué tráfico admite el enlace entre SW1 y R1.",
  gateway:"R1 responde desde su red, pero el ping entre PCs falla. Comprueba el camino de vuelta."
 };
 const fix={
  lan:"PC-B · ip 192.168.20.11 255.255.255.0",
  access:"SW1 · enable → configure terminal → interface fa0/1 → switchport access vlan 20 → end",
  trunk:"SW1 · enable → configure terminal → interface gi0/1 → switchport trunk allowed vlan 20,30 → end",
  gateway:"PC-B · ip 192.168.30.10 255.255.255.0 192.168.30.1",
  vlan:"En SW1 crea las VLAN 20 y 30. Asigna Fa0/1 y Fa0/2 en modo access, luego configura Gi0/1 en modo trunk. En R1 activa Gi0/0 y crea una subinterfaz por VLAN con encapsulation dot1Q e ip address."
 };
 const blank=()=>({net:fresh(id),device:id==="lan"?"b":id==="gateway"?"a":"sw",attempts:0,complete:false,hints:0});
 const save=()=>{state.updated=Date.now();Actividad.guardar("net-"+id,state);};
 const glyph=d=>d==="sw"?'<rect x="6" y="13" width="52" height="24" rx="5"/><path d="M13 22h38M15 29h3m5 0h3m5 0h3m5 0h3m5 0h3"/>':d==="r"?'<ellipse cx="32" cy="14" rx="23" ry="9"/><path d="M9 14v19c0 12 46 12 46 0V14M21 15l21-3m-17-1 14 6m-3-6 6 1-3 3"/>':'<rect x="10" y="5" width="44" height="29" rx="3"/><path d="M32 34v7m-11 1h22M15 28h34"/>';
 const node=d=>`<button type="button" data-device="${d}" class="node node-${d}" aria-label="Abrir terminal de ${devices[d]}"><svg viewBox="0 0 64 48" aria-hidden="true">${glyph(d)}</svg><b>${devices[d]}</b><small></small></button>`;
 function boot(row){
   state=row&&valid(row.net)?row:blank();
   log={a:[],b:[],sw:[],r:[]};history=[];step=0;
   const t=targets(id),lan=id==="lan";
   host.innerHTML=`<nav class="casebar" aria-label="Escenarios">${labs.map((v,i)=>`<a href="?caso=${v}" ${v===id?'aria-current="page"':""}><span>0${i+1}</span>${labels[v]}${get("practicas",{})["net-"+v]?.complete?ic("check",15):""}</a>`).join("")}</nav>
   <div class="lab-grid net-layout"><div class="column-l">
     <section class="box map-l"><div class="row-l"><h2>Topología</h2><span class="sub-l">Elige un equipo</span></div>
       <div class="canvas-l ${lan?"lan-only":""}">${lan?"":node("r")+'<div class="cable cg"><span>Gi0/1</span><span>Gi0/0</span></div>'}
       ${node("a")}${node("b")}${node("sw")}<div class="cable c1"><span>Fa0/1</span></div><div class="cable c2"><span>Fa0/2</span></div></div>
     </section>
     <section class="cli-l"><div class="row-l"><h2 id="term-title"></h2><button class="chip-l" id="clear">Limpiar</button></div>
       <div tabindex="0" role="log" aria-label="Salida de la terminal" id="console"></div>
       <form id="shell"><label for="command" id="prompt"></label><input id="command" aria-label="Comando" placeholder="Escribe un comando o ?" maxlength="160" autocomplete="off" autocapitalize="none" spellcheck="false"><button class="enter-l" aria-label="Ejecutar comando">${ic("arrow")}</button></form>
       <div id="suggest" aria-label="Comandos rápidos"></div>
     </section></div>
     <aside class="column-l">
       <section class="box pad-l challenge"><div class="row-l"><span class="mini-l">Reto 0${labs.indexOf(id)+1} / 05</span><button class="link" id="reset-lab">${ic("reset",16)} Reiniciar</button></div>
       <h2>${labels[id]}</h2><p>${intro[id]}</p>
       <table class="goal-table"><caption>Configuración objetivo · /24</caption><thead><tr><th>PC</th><th>IPv4</th><th>Gateway</th></tr></thead><tbody>${["a","b"].map(d=>`<tr><th>${d.toUpperCase()}</th><td>${t[d].ip}</td><td>${t[d].gw||"—"}</td></tr>`).join("")}</tbody></table>
       <div class="row-l"><h3>Comprobaciones</h3><small id="count-l"></small></div>
       <div id="checks"></div><div id="outcome" role="status"></div>
       <div class="actions-l"><button class="btn primary" id="verify">${ic("play",16)} Probar ping</button><button class="btn ghost" id="hint">${ic("bulb",16)} Pista</button></div>
       <div id="clue" class="notice-l" hidden></div>
       <a class="link" href="packet-analyzer.html?caso=${lan?"lan":"vlan"}&paso=0">${ic("scan")} Ver las tramas de ejemplo ${ic("right",15)}</a>
       </section><details class="box pad-l guide"><summary>Guía de comandos ${ic("down",16)}</summary>
       <p>Selecciona el equipo en el diagrama. Puedes escribir, pegar varias líneas o pulsar una sugerencia para ejecutarla. Recupera comandos con ↑ y ↓.</p>
       <p>En una PC, usa <code>ip DIRECCIÓN MÁSCARA GATEWAY</code>. Dentro de una sola LAN omite el gateway.</p>
       <p>En Cisco, entra con <code>enable</code> y <code>configure terminal</code>. Usa <code>exit</code> para subir un nivel y <code>end</code> para volver al modo privilegiado.</p>
       <p>${esc(fix[id])}</p>${lan?"":'<p>Por ejemplo, en R1 puedes usar <code>interface gi0/0.40</code>, <code>encapsulation dot1Q 20</code> e <code>ip address 192.168.20.1 255.255.255.0</code>. La etiqueta determina la VLAN.</p>'}
       <p>Se guardan las configuraciones y los intentos. El historial de la terminal se conserva solo mientras la página está abierta.</p></details></aside></div>`;
   $$("[data-device]").forEach(b=>b.onclick=()=>{state.device=b.dataset.device;history=[];step=0;update();save();$("#command").value="";if(innerWidth>=750)$("#command").focus({preventScroll:true});});
   const input=$("#command");
   $("#shell").onsubmit=e=>{e.preventDefault();exec(input.value.trim());input.value="";};
   input.onkeydown=e=>{if(!["ArrowUp","ArrowDown"].includes(e.key))return;e.preventDefault();step=Math.min(history.length,Math.max(0,step+(e.key==="ArrowUp"?1:-1)));input.value=history.at(-step)||"";if(!step)input.value="";};
   input.onpaste=e=>{const txt=e.clipboardData.getData("text");if(!/[\r\n]/.test(txt))return;e.preventDefault();txt.split(/\r?\n/).slice(0,80).forEach(s=>exec(s.trim()));input.value="";};
   $("#clear").onclick=()=>{log[state.device]=[];terminal();};
   $("#hint").onclick=()=>{state.hints++;update();save();};
   $("#verify").onclick=()=>verify(true);
   $("#reset-lab").onclick=()=>{if(confirm("¿Reiniciar la configuración de este escenario? Se conservarán tus resultados anteriores.")){const prev=state.attempts;boot({...blank(),attempts:prev});save();}};
   update();
   if(state.complete)outcome(true);
 }
 function terminal(){
   const d=state.device,el=$("#console");
   $("#term-title").textContent=devices[d]+" · Terminal simulada";
   el.textContent=log[d].join("\n")||"Selecciona un comando rápido o escribe ? para ver la ayuda.";
   el.scrollTop=el.scrollHeight;
   $("#prompt").textContent=prompt(state.net,d);
   $("#suggest").replaceChildren(...commands(state.net,id,d).map(c=>{const btn=element("button",c);btn.onclick=()=>exec(c);return btn;}));
 }
 function status(){
   const n=state.net,t=targets(id);
   const pings=["a","b"].map(d=>ping(n,id,d,t[d==="a"?"b":"a"].ip));
   return [...checks(n,id),["Ping en ambos sentidos",pings.every(p=>p[0]),pings.find(p=>!p[0])?.[1]||"Comunicación verificada."]];
 }
 function update(){
   const n=state.net;
   $$("[data-device]").forEach(b=>{
     const d=b.dataset.device;
     b.setAttribute("aria-pressed",d===state.device);
     $("small",b).textContent=d==="sw"?(id==="lan"?"Switch":"Switch L2"):d==="r"?(n.r.up?"Gi0/0 up":"Gi0/0 down"):n[d].ip||"Sin IPv4";
   });
   const checks=status(),passed=checks.filter(x=>x[1]).length;
   const link=$('.casebar [aria-current]');
   link.innerHTML='<span>0'+(labs.indexOf(id)+1)+'</span>'+labels[id]+(state.complete?ic("check",15):"");
   $("#checks").innerHTML=checks.map(([title,pass])=>`<p class="${pass?"met":""}">${ic(pass?"done":"minus",16)}${esc(title)}<span class="sr-only">${pass?" · Listo":" · Pendiente"}</span></p>`).join("");
   $("#count-l").textContent=passed+"/"+checks.length+" · "+state.attempts+(state.attempts===1?" intento":" intentos");
   const hint=$("#clue"),missing=checks.find(x=>!x[1]);
   hint.hidden=!state.hints;
   hint.textContent=missing?(state.hints===1?missing[2]:missing[2]+" "+fix[id]):"Pulsa Probar ping para registrar la solución.";
   terminal();
 }
 function outcome(pass){
   const next=labs[labs.indexOf(id)+1];
   $("#outcome").innerHTML=pass?`<div class="notice-l">Ping correcto de A a B y de B a A. <a class="link" href="${next?"?caso="+next:"progreso.html"}">${next?"Siguiente reto":"Ver progreso"} ${ic("arrow",15)}</a></div>`:`<div class="notice-l bad-l">Queda pendiente «${esc(status().find(x=>!x[1])?.[0])}». <a class="link" href="examenes.html#errores">Banco de errores</a></div>`;
 }
 function verify(print){
   const pass=status().every(x=>x[1]),d=state.device,t=targets(id);
   if(print)for(const src of ["a","b"]){
     const ip=t[src==="a"?"b":"a"].ip;
     log[d].push(devices[src]+"> ping "+ip+"\n"+run(state.net,id,src,"ping "+ip).text);
   }
   state.attempts++;state.complete=pass;
   record([{id:"lab:"+id,ok:pass,details:{kind:"Network Lab",prompt:intro[id],answer:fix[id]}}]);
   update();outcome(pass);save();
 }
 function exec(c){
   if(!c||c.length>160)return;
   const d=state.device,n=state.net,pr=prompt(n,d),r=run(n,id,d,c);
   log[d].push(pr+" "+c+(r.text?"\n"+r.text:""));log[d]=log[d].slice(-60);history.push(c);step=0;
   if(r.dst&&r.dst===targets(id)[d==="a"?"b":"a"].ip){verify(false);return;}
   if(!status().every(x=>x[1])){state.complete=false;$("#outcome").replaceChildren();}
   update();save();
 }
 boot(saved());
 document.addEventListener("atlas:cambio",e=>{if(e.detail.includes("practicas")&&saved()?.updated>=(state.updated||0)&&JSON.stringify({...saved(),updated:0})!==JSON.stringify({...state,updated:0})){boot(saved());notify("Configuración actualizada desde tu cuenta");}});
});
