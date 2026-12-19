"use strict";
AtlasSession.run(()=>{
 const {ic,esc,record}=Aprender,{sets,hex}=Tramas,{scenarios}=Actividad;
 const host=$("#learning"),query=new URLSearchParams(location.search),ask=query.get("caso");
 const id=scenarios.includes(ask)?ask:Actividad.recent("pa-",scenarios)||"lan";
 const {name,frames,questions,tip}=sets[id],total=frames.length;
 const getRow=()=>get("practicas",{})["pa-"+id];
 const row=getRow(),target=Number(query.get("paso"));
 let pos=query.has("paso")&&frames[target]?target:row?.step||0,answers={...row?.answers},filter="",guided=true;
 if(query.has("reintento"))delete answers[pos];
 let chosen=null,reverse=false,stage=0;
 function save(){
   const saved=Actividad.guardar("pa-"+id,{step:pos,answers});
   // Un reintento dirige a una pregunta una sola vez. Recargar conserva el último paso guardado.
   if(saved&&(query.has("paso")||query.has("reintento"))){
     query.delete("paso");query.delete("reintento");query.set("caso",id);
     history.replaceState(null,"",location.pathname+"?"+query.toString()+location.hash);
   }
   return saved;
 }
 const available=()=>frames.map((f,i)=>i).filter(i=>!filter||frames[i].kind===filter);
 const revealed=()=>Math.max(pos,0,...Object.keys(answers).map(x=>+x+1));
 const protocols=[...new Set(frames.flatMap(f=>f.kind==="DNS"?["UDP","DNS"]:[f.kind]))];
 host.innerHTML=`<nav class="casebar" aria-label="Recorridos">${scenarios.map((k,i)=>`<a href="?caso=${k}" ${k===id?'aria-current="page"':""}><span>0${i+1}</span>${sets[k].name}</a>`).join("")}</nav>
 <section class="box frame-l">
  <div class="row-l capture-head"><div><h2>Tramas de ejemplo</h2><p class="sub-l">${esc(tip)}</p></div><div class="actions-l">
   <label class="toggle-l"><input type="checkbox" checked id="guided"> Predicciones</label>
   <select id="protocol" aria-label="Filtrar por protocolo"><option value="">Todos los protocolos</option>${protocols.map(p=>`<option>${p}</option>`).join("")}</select>
   ${id==="vlan"?'<button id="compare" class="btn ghost">'+ic("route",16)+' Comparar saltos</button>':""}
  </div></div>
  <div class="table-wrap" tabindex="0" aria-label="Captura de paquetes"><table class="frames"><thead><tr><th>N.º</th><th>Tiempo (s)</th><th>Origen</th><th>Destino</th><th>Protocolo</th><th>Bytes</th><th>Información</th></tr></thead><tbody id="frame-list"></tbody></table></div>
  <div class="mobile-info" id="mobile-info"></div><div class="frame-controls"><button class="btn ghost" id="prev">${ic("left",16)} Anterior</button><div id="frame-at"></div><button class="btn primary" id="next">Siguiente ${ic("right",16)}</button></div>
 </section>
 <div id="predict"></div>
 <div class="lab-grid bytes-layout">
  <section class="box pad-l"><div class="row-l"><h2>Capas y campos</h2><button class="link" id="flow-toggle"></button></div><div id="flow"></div><div id="tree"></div></section>
  <section class="box pad-l byte-panel"><div class="row-l"><h2>Bytes de la trama</h2><span class="mini-l" id="byte-size"></span></div><div id="hex" aria-label="Datos en hexadecimal"></div>
  <div id="explanation" aria-live="polite"></div>
  <div class="row-l"><small>Offset hexadecimal · Sin preámbulo ni FCS</small><button id="reset-frame" class="link">${ic("reset",15)} Reiniciar</button></div></section>
 </div><div class="row-l end-l"><a href="network-lab.html?caso=${id==="lan"?"lan":"vlan"}" class="link">${ic("lab")} Practicar en Network Lab ${ic("arrow",16)}</a><a href="examenes.html#errores" class="link">Banco de errores ${ic("right",15)}</a></div>`;
 function compare(){
   const a=frames[pos>=6?6:2],b=frames[pos>=6?7:5],rows=[["VLAN",a.vlan,b.vlan],["MAC origen",a.from,b.from],["MAC destino",a.to,b.to],["IP origen",a.src,b.src],["IP destino",a.dst,b.dst],["TTL",a.ttl,b.ttl],["Header checksum",...[a,b].map(f=>f.layers.find(l=>l.name==="IPv4").fields.find(x=>x.name==="Header checksum").value)]];
   const el=element("dialog",undefined,"comparison");
   el.setAttribute("aria-label","Comparación por salto");
   el.innerHTML=`<div class="row-l"><span class="mini-l">Tramas ${pos>=6?"7 y 8":"3 y 6"} · ${pos>=6?"Echo Reply":"Echo Request"}</span><button class="ico" aria-label="Cerrar">${ic("close")}</button></div><h2>El mismo paquete al cruzar R1</h2>
   <table><thead><tr><th>Campo</th><th>Entrada a R1</th><th>Salida de R1</th></tr></thead><tbody>${rows.map(([k,v,w])=>`<tr class="${v!==w?"different":""}"><th>${k}</th><td>${v}</td><td>${w}</td></tr>`).join("")}</tbody></table>
   <p>Los campos resaltados cambian. R1 coloca una nueva cabecera Ethernet, cambia la etiqueta de VLAN, reduce el TTL en uno y recalcula el checksum IPv4. Las IP de los extremos se mantienen porque este caso no usa NAT.</p>`;
   document.body.append(el);$("button",el).onclick=()=>el.close();el.onclose=()=>el.remove();el.showModal();
 }
 if($("#compare"))$("#compare").onclick=compare;
 function move(n){
   pos=n;chosen=null;reverse=false;stage=0;save();render();
 }
 function select(field){
   chosen=field;
   const f=frames[pos],l=f.layers.find(x=>x.fields.includes(field));
   const layers=f.layers.filter(x=>x.name!=="Padding");
   if(!reverse)layers.reverse();
   if(layers.includes(l)&&stage!==layers.indexOf(l)){stage=layers.indexOf(l);flow();}
   for(const b of $$("[data-offset]")){
     const match=+b.dataset.offset===field.start;
     b.setAttribute("aria-pressed",match);
     if(match)b.closest("details").open=true;
   }
   for(const b of $$("[data-byte]"))b.setAttribute("aria-pressed",+b.dataset.byte>=field.start&&+b.dataset.byte<field.start+field.size);
   $("#explanation").innerHTML=`<div class="row-l"><span class="mini-l">${esc(l.name)} · ${esc(field.name)}</span><small>Offset ${field.start} · ${field.size} ${field.size===1?"byte":"bytes"}</small></div><h3>${esc(field.value)}</h3><p>${esc(field.desc)}</p>`;
 }
 function flow(){
   const f=frames[pos],list=f.layers.filter(l=>l.name!=="Padding");
   if(!reverse)list.reverse();
   const l=list[stage],wrap=$("#flow");
   $("#flow-toggle").innerHTML=ic("flip",16)+(reverse?"Desencapsulación":"Encapsulación");
   wrap.innerHTML=`<div class="flow-track">${list.map((x,i)=>`<button data-stage="${i}" aria-pressed="${i===stage}">${i+1} · ${x.name}</button>`).join("")}</div>
    <p>${reverse?"Se interpreta y retira":"Se añade"} ${esc(l.name)} · ${l.end-l.start} B. ${esc(l.info)}</p>`;
   $$("[data-stage]").forEach(b=>b.onclick=()=>{stage=+b.dataset.stage;flow();select(list[stage].fields[0]);});
 }
 $("#flow-toggle").onclick=()=>{reverse=!reverse;stage=0;flow();$("[data-stage]").click();};
 function inspect(f){
   $("#tree").innerHTML=f.layers.map(l=>`<details><summary>${ic("down",16)}${l.name}<small>${l.end-l.start} B</small></summary>${l.fields.map(x=>`<button data-offset="${x.start}"><span>${esc(x.name)}</span><b>${esc(x.value)}</b></button>`).join("")}</details>`).join("");
   $("#byte-size").textContent=f.bytes.length+" bytes";
   const fields=f.layers.flatMap(l=>l.fields),byIndex=i=>fields.find(x=>x.start<=i&&i<x.start+x.size);
   $("#hex").innerHTML=f.bytes.map((b,i)=>(i%8===0?`<span>${i.toString(16).padStart(4,"0").toUpperCase()}</span>`:"")+`<button data-byte="${i}" title="${esc(byIndex(i).name)} · byte ${i}" aria-label="Byte ${i}, ${hex(b)}">${hex(b)}</button>`).join("");
   $$("[data-byte]").forEach(b=>b.onclick=()=>select(byIndex(+b.dataset.byte)));
   $$("[data-offset]").forEach(b=>b.onclick=()=>select(byIndex(+b.dataset.offset)));
   flow();
   select(chosen||fields.find(x=>x.name===({ICMP:"TTL",ARP:"Target IP",DNS:"Transaction ID",TCP:"Flags"})[f.kind])||fields[0]);
 }
 function question(){
   const area=$("#predict"),q=questions[pos],answered=Object.hasOwn(answers,pos);
   area.hidden=!guided;
   $("#next").disabled=available().at(-1)===pos||!!(guided&&q&&!answered);
   if(!guided)return;
   const score=questions.filter((q,i)=>q[2]===answers[i]).length;
   if(!q){
     area.innerHTML=`<div class="row-l"><div><span class="eyebrow">Fin del recorrido</span><h3>${questions.length===1?(score?"Predicción correcta":"Revisa tu predicción"):score+" de "+questions.length+" predicciones correctas"}</h3></div><button class="btn mint" id="again-pa">Volver a practicar ${ic("reset",16)}</button></div>`;
     $("#again-pa").onclick=()=>{answers={};move(0);};return;
   }
   const [title,opts,correct,why]=q;
   area.innerHTML=`<span class="eyebrow">Antes de avanzar · ${pos+1} de ${questions.length}</span><h3>${esc(title)}</h3>
     <div class="choices-l">${opts.map((text,i)=>`<button data-guess="${i}" ${answered?"disabled":""} class="${answered&&correct===i?"right-l":answers[pos]===i?"wrong-l":""}">${answered&&i===correct?ic("done",16):""}${esc(text)}</button>`).join("")}</div>
     ${answered?`<div class="row-l"><p><b>${correct===answers[pos]?"Correcto.":"Añadido al banco de errores."}</b> ${esc(why)}</p><button id="continue-pa" class="btn mint">Ver siguiente ${ic("arrow",16)}</button></div>`:""}`;
   $$("[data-guess]").forEach(b=>b.onclick=()=>{
     answers[pos]=+b.dataset.guess;
     record([{id:"pa:"+id+":"+pos,ok:answers[pos]===correct,details:{kind:"Packet Analyzer",prompt:name+" · "+title,answer:opts[correct]+". "+why}}]);
     save();question();table();
   });
   if($("#continue-pa"))$("#continue-pa").onclick=()=>move(pos+1);
 }
 function table(){
   const allowed=available();
   $("#frame-list").innerHTML=allowed.map(i=>{
     const f=frames[i];
     if(guided&&i>revealed())return "";
     return `<tr data-frame="${i}" ${pos===i?'aria-current="step"':""}><td><button aria-label="Trama ${i+1}">${i+1}</button></td><td>${f.time}</td><td>${f.source}</td><td>${f.dest}</td><td><span class="proto proto-${f.kind}">${f.kind==="DNS"?"DNS · UDP":f.kind}</span></td><td>${f.bytes.length}</td><td>${esc(f.summary)}</td></tr>`;
   }).join("");
   $$("[data-frame]").forEach(tr=>tr.onclick=()=>move(+tr.dataset.frame));
   const row=$('[data-frame][aria-current]');
   if(row){const wrapper=$(".table-wrap");wrapper.scrollTop=Math.max(0,row.offsetTop-wrapper.clientHeight+row.clientHeight);}
   const selected=frames[pos];
   $("#mobile-info").textContent=selected.time+" s · "+selected.bytes.length+" B · "+selected.summary;
   $("#frame-at").textContent="Trama "+(pos+1)+" de "+total;
   $("#prev").disabled=allowed[0]===pos;
 }
 function render(){table();question();inspect(frames[pos]);}
 $("#prev").onclick=()=>{const a=available();move(a[a.indexOf(pos)-1]);};
 $("#next").onclick=()=>{const a=available();move(a[a.indexOf(pos)+1]);};
 $("#guided").onchange=e=>{guided=e.target.checked;filter=$("#protocol").value="";render();};
 $("#protocol").onchange=e=>{filter=e.target.value==="UDP"?"DNS":e.target.value;guided=$("#guided").checked=false;move(available()[0]);};
 $("#reset-frame").onclick=()=>{answers={};guided=$("#guided").checked=true;filter=$("#protocol").value="";move(0);};
 document.addEventListener("atlas:cambio",e=>{
   const x=getRow();
   if(!e.detail.includes("practicas")||!x||!frames[x.step]||(pos===x.step&&JSON.stringify(answers)===JSON.stringify(x.answers)))return;
   pos=x.step;answers={...x.answers};chosen=null;stage=0;filter=$("#protocol").value="";render();
 });
 render();
});
