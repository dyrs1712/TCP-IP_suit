"use strict";
AtlasSession.run(()=>{
 const {ic,esc,shuffle,record}=Aprender,C=Campos,host=$("#learning");
 const params=new URLSearchParams(location.search),attempt=C.parseId(params.get("error"));
 const stored=()=>get("practicas",{}).cabeceras;
 function start(protocol,index=0,mode="learn"){
   const queue=shuffle(C.data[protocol].fields.map((_,i)=>i).filter(i=>i!==index));
   queue.unshift(index);
   return {protocol,index,queue,mode,turn:0,score:0,choice:null,width:null};
 }
 let v=attempt?start(attempt.protocol,attempt.index,"test"):C.valid(stored())?stored():start("ipv4");
 function save(){
   v.updated=Date.now();
   if(Actividad.guardar("cabeceras",v)&&params.has("error")){params.delete("error");history.replaceState(null,"",location.pathname);}
 }
 function shuffleRound(){
   const proto=C.data[v.protocol];v=start(v.protocol,Math.floor(Math.random()*proto.fields.length),"test");save();show();
 }
 function show(){
   const proto=C.data[v.protocol],{fields,rows}=proto,f=fields[v.index],study=v.mode==="learn",checked=v.mode==="grade",hidden=v.mode==="test";
   const last=v.turn===fields.length-1;
   const word=i=>fields[i].name;
   const diagram=rows.map((row,k)=>`<div class="word-row"><span>${k*4}</span>${row.map(({i,len,continued})=>{
      const masked=hidden&&v.index===i,name=masked?"?":word(i);
      return `<button class="octets-${len}" data-cell="${i}" aria-pressed="${i===v.index}" title="${masked?"Campo oculto":esc(name)}" ${study?"":"disabled"}>${continued&&!masked?"↳ ":""}${esc(name)}</button>`;
   }).join("")}</div>`).join("");
   const status=checked?C.grade(v):null;
   host.innerHTML=`<div class="row-l"><nav class="casebar cidr-levels" aria-label="Protocolo">${Object.values(C.data).map(p=>`<button data-proto="${p.id}" aria-pressed="${p.id===v.protocol}">${p.name}</button>`).join("")}</nav>
      <button id="switch-mode" class="btn ${study?"primary":"ghost"}">${ic(study?"cards":"eye",16)} ${study?"Ocultar campos":"Volver a explorar"}</button></div>
    <div class="lab-grid hdr-grid">
     <section class="box pad-l hdr-board">
       <div class="row-l"><span class="mini-l">Cabecera · ${proto.name}</span><b>${proto.size} bytes</b></div>
       <p>${esc(proto.note)}</p>
       <div class="field-grid"><div class="word-row header-axis"><span>B</span><b>0–7</b><b>8–15</b><b>16–23</b><b>24–31</b></div>${diagram}</div>
       <small>La escala superior indica bits. A la izquierda se muestra el offset en bytes desde el inicio de la cabecera. ↳ indica que un campo continúa en la fila siguiente.</small>
       ${study?'<p class="notice-l">Elige un campo para explorar sus bytes o pulsa «Ocultar campos» para ponerte a prueba.</p>':""}
       <div class="row-l"><a class="link" href="${route(book.get(proto.chapter))}">Leer capítulo ${proto.chapter} ${ic("arrow",15)}</a>
       <a class="link" href="packet-analyzer.html?caso=${proto.scenario}&paso=${proto.index}">Ver la trama ${ic("scan",16)}</a></div>
     </section>
     <aside class="box pad-l hdr-panel">
      ${study?"":`<div class="row-l"><span class="mini-l">Campo ${v.turn+1} de ${fields.length}</span><small>${v.score} ${v.score===1?"acierto":"aciertos"}</small></div><progress class="meter-a" value="${v.turn+(checked?1:0)}" max="${fields.length}"></progress>`}
      ${hidden?`<h2>¿Qué campo falta?</h2><p>Identifica el campo resaltado en el diagrama e indica cuántos bytes ocupa en total.</p>
        <form class="s4-stack" id="header-quiz">
        <label>Nombre del campo<select id="which-field" required><option value="">Elige el campo</option>${fields.map((x,i)=>[x.name,i]).sort((a,b)=>a[0].localeCompare(b[0])).map(([n,i])=>`<option value="${i}" ${v.choice===i?"selected":""}>${esc(n)}</option>`).join("")}</select></label>
        <fieldset class="s4-radio"><legend>Tamaño en bytes</legend>${[1,2,4,6].map(n=>`<label><input type="radio" name="width" value="${n}" required ${v.width===n?"checked":""}>${n} B</label>`).join("")}</fieldset>
        <button class="btn primary">Comprobar ${ic("check",16)}</button>
        </form>`:`
        ${checked?`<div role="status" class="notice-l ${status.ok?"":"bad-l"}">${status.ok?"Correcto.":`Tu respuesta fue ${esc(word(v.choice))} · ${v.width} B. Revisa ${!status.name&&!status.width?"el nombre y el tamaño":!status.name?"el nombre":"el tamaño"}. Se añadió al repaso.`}</div>`:'<span class="mini-l">Campo seleccionado</span>'}
        <h2>${esc(f.name)}</h2><p>${esc(f.desc)}</p>
        <div class="binboard"><div><small>Valor interpretado</small><h3>${esc(f.value)}</h3></div><div><small>Bytes en hexadecimal</small><pre>${f.bytes}</pre></div></div>
        <div class="row-l"><b>Offset · ${f.offset} B</b><b>${f.size*8} bits · ${f.size} B</b></div>
        ${study?`<div class="row-l"><button id="prev-field" class="btn ghost">${ic("left",16)} Anterior</button><button id="next-field" class="btn primary">Siguiente ${ic("right",16)}</button></div>`:
        `<button class="btn primary" id="next-test">${last?"Nueva ronda":"Siguiente campo"} ${ic("arrow",16)}</button><a class="link" href="examenes.html#errores">Revisar errores</a>`}`}
     </aside></div>`;
   $$("[data-proto]").forEach(b=>b.onclick=()=>{v=start(b.dataset.proto);save();show();});
   $("#switch-mode").onclick=()=>{if(study)shuffleRound();else{v=start(v.protocol,v.index);save();show();}};
   if(study){
     const go=i=>{v.index=(i+fields.length)%fields.length;save();show();};
     $$("[data-cell]").forEach(b=>b.onclick=()=>go(+b.dataset.cell));
     $("#prev-field").onclick=()=>go(v.index-1);$("#next-field").onclick=()=>go(v.index+1);
   }else if(hidden){
     const read=()=>{v.choice=$("#which-field").value===""?null:+$("#which-field").value;v.width=Number($('input[name="width"]:checked')?.value)||null;};
     $("#header-quiz").oninput=()=>{read();save();};
     $("#header-quiz").onsubmit=e=>{
       e.preventDefault();read();
       const {ok}=C.grade(v);
       v.mode="grade";if(ok)v.score++;save();
       record([{id:f.id,ok,details:{kind:"Cabeceras · "+proto.name,prompt:`${proto.name} · ¿Qué campo empieza en el byte ${f.offset} y cuánto ocupa?`,answer:`${f.name} · ${f.size} B. ${f.desc}`}}]);
       show();$(".hdr-panel").scrollIntoView({block:"nearest"});
     };
   }else $("#next-test").onclick=()=>{
     if(last)shuffleRound();
     else{v.turn++;v.index=v.queue[v.turn];v.mode="test";v.choice=null;v.width=null;save();show();}
     $(".hdr-board").scrollIntoView({block:"start"});
   };
 }
 document.addEventListener("atlas:cambio",e=>{const x=stored();if(!params.has("error")&&e.detail.includes("practicas")&&C.valid(x)&&x.updated>(v.updated||0)){v=x;show();}});
 show();
});
