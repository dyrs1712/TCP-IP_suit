"use strict";
// IPv4 como enteros positivos. No se usan operaciones con signo de 32 bits.
const Subredes = (() => {
  const max = 2**32-1;
  const ip = n=>[24,16,8,0].map(k=>Math.floor(n/2**k)%256).join(".");
  function integer(s){
    const bytes=s.trim().split(".");
    if(bytes.length!==4 || bytes.some(b=>!(/^(0|[1-9]\d{0,2})$/.test(b)) || Number(b)>255))
      throw Error("Escribe cuatro octetos entre 0 y 255, sin ceros iniciales.");
    return bytes.reduce((n,b)=>n*256+Number(b),0);
  }
  function subnet(n,p){
    if(!Number.isSafeInteger(n)||n<0||n>max||!Number.isInteger(p)||p<0||p>30)
      throw Error("Usa una red IPv4 con prefijo de /0 a /30 para LAN con broadcast.");
    const size=2**(32-p),base=Math.floor(n/size)*size;
    return {base,p,size,network:ip(base),prefix:"/"+p,mask:ip(max-size+1),wild:ip(size-1),
      first:ip(base+1),last:ip(base+size-2),broadcast:ip(base+size-1),hosts:size-2};
  }
  function plan(cidr,needs){
    const m=cidr.trim().match(/^([.\d]+)\/(0|[1-9]\d?)$/);
    if(!m)throw Error("Escribe la dirección de red con su prefijo, por ejemplo 192.168.40.0/24.");
    const n=integer(m[1]),parent=subnet(n,Number(m[2]));
    if(n!==parent.base)throw Error(`La red para ese prefijo es ${parent.network}${parent.prefix}. Usa esa dirección como base.`);
    if(needs.length<1||needs.length>20||needs.some(v=>!Number.isSafeInteger(v)||v<1||v>max-1))throw Error("Escribe de 1 a 20 cantidades de hosts, todas enteras y positivas.");
    const jobs=needs.map((need,i)=>({need,name:String.fromCharCode(65+i),bits:Math.max(2,Math.ceil(Math.log2(need+2)))})).sort((a,b)=>b.need-a.need);
    const used=jobs.reduce((n,j)=>n+2**j.bits,0);
    if(used>parent.size)throw Error(`Necesitas ${used} direcciones contando cada bloque completo y solo caben ${parent.size}. Amplía la red base o reduce los requisitos.`);
    let next=parent.base;
    const rows=jobs.map(j=>{
      const net=subnet(next,32-j.bits);
      next+=net.size;
      return {...j,...net};
    });
    return {parent,rows,used,free:parent.size-used};
  }
  const rand=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
  function make(mode,level){
    const n=integer(`10.${rand(0,255)}.${rand(0,255)}.0`);
    if(mode==="ip"){
      const p=[rand(25,30),rand(17,24),rand(9,16)][level];
      const net=subnet(n+rand(0,255),p);
      return {mode,level,address:ip(net.base+rand(1,net.hosts)),p};
    }
    const p=[24,22,19][level],base=subnet(n,p),needs=[];
    for(let k=1;k<=level+3;k++){
      const size=base.size/2**k;
      needs.push(rand(size/2-1,size-2));
    }
    // Presentar las LAN sin ordenar para que el alumno determine la prioridad.
    needs.unshift(needs.pop());
    if(level>0) [needs[1],needs[2]]=[needs[2],needs[1]];
    return {mode:"vlsm",level,cidr:base.network+base.prefix,needs};
  }
  return {ip,integer,subnet,plan,make};
})();
if(typeof module!=="undefined") module.exports=Subredes;

if(typeof document!=="undefined") AtlasSession.run(() => {
  const {esc,ic,record,errors,move}=Aprender, {integer,subnet,plan,make}=Subredes;
  const host=$("#learning"),levels=["Básico","Intermedio","Avanzado"];
  const errorId=new URLSearchParams(location.search).get("error");
  const original=errors()[errorId]?.exercise;
  const modes={ip:"Subnetting",vlsm:"VLSM",plan:"Planificador VLSM"};
  let mode=original?.mode || (Object.hasOwn(modes,location.hash.slice(1))?location.hash.slice(1):"ip");
  let level=original?.level??0,task=original||null;
  const tabbar=()=>`<nav class="tabs-a" aria-label="Modos de subnetting">${Object.entries(modes).map(([id,name],k)=>`<a href="#${id}" ${mode===id?'aria-current="page"':""}>${ic(["net","route","calc"][k])}${name}</a>`).join("")}</nav>`;
  const idOf=t=>t.mode==="ip"?`n:${t.address}/${t.p}`:`n:${t.cidr}-${t.needs.join("-")}`;
  const lanInfo=t=>t.needs.map((n,i)=>`LAN ${String.fromCharCode(65+i)} · ${n} hosts`).join("  /  ");
  const prompt=t=>t.mode==="ip"?`Calcula red, broadcast, hosts, máscara y wildcard para ${t.address}/${t.p}.`:`Distribuye ${t.cidr} sin huecos. ${lanInfo(t)}.`;
  const ipFields=[["network","Network address"],["broadcast","Broadcast address"],["first","Primer host"],["last","Último host"],["mask","Subnet mask"],["wild","Wildcard mask"],["hosts","Hosts utilizables"]];
  function table(plan){
    return `<div class="scroll-a" tabindex="0" role="region" aria-label="Distribución VLSM"><table class="net-table">
       <thead><tr><th>LAN</th><th>Hosts</th><th>Red y prefijo</th><th>Subnet mask</th><th>Primer host</th><th>Último host</th><th>Broadcast</th><th>Capacidad</th></tr></thead>
       <tbody>${plan.rows.map(r=>`<tr><th>${r.name}</th><td>${r.need}</td><td><b>${r.network}${r.prefix}</b></td><td>${r.mask}</td><td>${r.first}</td><td>${r.last}</td><td>${r.broadcast}</td><td>${r.hosts}</td></tr>`).join("")}</tbody></table></div>`;
  }
  function solution(plan){
    const {rows,used,free,parent}=plan;
    return `<div class="stack-a compact-a"><h3>Distribución de direcciones</h3>
    <div class="lan-bars" aria-label="Bloques asignados">${rows.map((r,i)=>`<div class="tone${i%6+1}" style="flex-grow:${r.size}" title="LAN ${r.name} · ${r.size} direcciones"><b>${r.name}</b></div>`).join("")}${free?`<div style="flex-grow:${free}" title="${free} libres"><span>${free/parent.size>.16?"Libre":""}</span></div>`:""}</div>
    <p>${used} de ${parent.size} direcciones asignadas · ${free} libres en ${parent.network}${parent.prefix}.</p>
    ${table(plan)}<h3>Cálculo paso a paso</h3>
    <ol class="steps-a">${rows.map((r,i)=>`<li><b>LAN ${r.name}</b> necesita ${r.need} + 2 = ${r.need+2} direcciones. Se reservan 2<sup>${r.bits}</sup> = ${r.size}, con prefijo /${r.p}. ${i?`Después de ${rows[i-1].broadcast} se inicia`:"La primera subred se inicia"} en <b>${r.network}</b>.</li>`).join("")}</ol></div>`;
  }
  function ipSteps(t,n){
    const index=Math.ceil(t.p/8)-1,oct=t.address.split(".")[index],jump=256-Number(n.mask.split(".")[index]);
    const base=Math.floor(Number(oct)/jump)*jump;
    return `<h3>Cálculo paso a paso</h3><ol class="steps-a"><li>Con <b>/${t.p}</b> quedan 32 − ${t.p} = ${32-t.p} bits de host. Cada bloque tiene 2<sup>${32-t.p}</sup> = ${n.size} direcciones y ${n.hosts} hosts utilizables.</li>
      <li>La máscara es <b>${n.mask}</b>. Resta cada octeto a 255 para obtener la wildcard <b>${n.wild}</b>.</li>
      <li>En el octeto ${index+1}, el salto es 256 − ${n.mask.split(".")[index]} = ${jump}. El valor ${oct} cae entre ${base} y ${base+jump-1}. ${index<3?"Los octetos que siguen valen 0 para la red y 255 para el broadcast.":""}</li>
      <li>La red es <b>${n.network}</b> y el broadcast es <b>${n.broadcast}</b>. Al excluir ambos extremos, el rango va de ${n.first} a ${n.last}.</li></ol>`;
  }
  function planner(){
    host.innerHTML=tabbar()+`<form id="design" class="box pane-a stack-a">
      <div><span class="tag">Tus propios datos</span><h2>Distribuye una red IPv4</h2><p>Indica los hosts necesarios en cada LAN, incluido su gateway. El cálculo reserva una dirección de red y otra de broadcast por LAN.</p></div>
      <div class="pair-a"><label>Red base con prefijo CIDR<input autocomplete="off" id="base-net" value="192.168.40.0/24" maxlength="18" required></label>
      <label>Hosts por LAN, separados por comas<input autocomplete="off" id="needs" value="25, 100, 12, 50" maxlength="230" required></label></div>
      <div class="row-a"><button class="btn primary">${ic("calc")} Calcular VLSM</button><button id="as-task" class="btn ghost" type="button">Practicar con estos datos</button></div>
      <p class="wrong-a" role="alert" id="warning" hidden></p></form><section id="solution" aria-live="polite"></section>`;
    const box=$("#solution"),hint=$("#warning");
    function calculate(practice=false){
      hint.hidden=true;box.replaceChildren();
      try{
        const cidr=$("#base-net").value.trim(),parts=$("#needs").value.split(",").map(v=>v.trim());
        if(parts.some(p=>!/^\d+$/.test(p)))throw Error("Separa las cantidades enteras con comas. Por ejemplo, 50, 25, 10.");
        const needs=parts.map(Number),layout=plan(cidr,needs);
        if(practice){
          mode="vlsm";task={mode,cidr,needs,level,custom:true};
          history.replaceState(null,"",location.pathname+"#vlsm");exercise();move();
        }else box.innerHTML=`<article class="box pane-a">${solution(layout)}</article>`;
      }catch(e){hint.textContent=e.message;hint.hidden=false;}
    }
    $("#design").onsubmit=e=>{e.preventDefault();calculate();};
    $("#as-task").onclick=()=>calculate(true);
    $("#design").oninput=()=>{box.replaceChildren();hint.hidden=true;};
    calculate();
  }
  function exercise(resume=null){
    const t=task || make(mode,level);task=t;
    const single=mode==="ip",id=idOf(t);
    const n=single?subnet(integer(t.address),t.p):plan(t.cidr,t.needs);
    const fields=single?ipFields.map(([key,label])=>[key,label,String(n[key])]):
      n.rows.flatMap((r,i)=>[[`network${i}`,`LAN ${r.name} · ${r.need} hosts`,r.network],[`prefix${i}`,"Prefijo",r.prefix]]);
    // La interfaz presenta las LAN en el orden original. El cálculo las ordena por tamaño.
    if(!single)fields.sort((a,b)=>n.rows[Number(a[0].match(/\d+/)[0])].name.localeCompare(n.rows[Number(b[0].match(/\d+/)[0])].name));
    const answer=single?fields.map(f=>f[1]+" · "+f[2]).join("\n"):n.rows.map(r=>`LAN ${r.name} · ${r.network}${r.prefix} · Broadcast ${r.broadcast}`).join("\n");
    const assisted=errors()[id];
    host.innerHTML=tabbar()+`<div class="cols-a trainer-a"><form class="box pane-a stack-a" id="solve">
      <div class="network-a"><div class="row-a between-a"><span class="eyebrow">${ic("net",17)} ${assisted?"Reintento":single?"Dirección del host":"Red base"}</span><span>${t.custom?"Personalizado":levels[level]}</span></div>
      <strong>${single?t.address+"/"+t.p:esc(t.cidr)}</strong>
      <p>${single?"Completa los siete campos de esta subred.":"Asigna el bloque mínimo a cada LAN. Empieza por la más grande y continúa sin dejar huecos. En empates sigue el orden alfabético."}</p></div>
      <div class="pair-a net-inputs ${single?"":"vlsm-inputs"}">${fields.map(([k,label])=>`<label>${label}
        <input id="net-${k}" placeholder="${k==="hosts"?"Cantidad":k.startsWith("prefix")?"/xx":"x.x.x.x"}" autocomplete="off" autocapitalize="off" maxlength="${k==="hosts"?10:15}" spellcheck="false" inputmode="${k.startsWith("prefix")||k==="hosts"?"numeric":"text"}" aria-describedby="check-${k}">
        <small id="check-${k}" hidden></small></label>`).join("")}</div>
      <div class="row-a" id="controls"><button class="btn primary">${ic("check",18)} Comprobar</button><button id="another" type="button" class="btn ghost">Otro ejercicio ${ic("shuffle",16)}</button></div>
      <div id="grade" role="status" hidden></div></form>
      <aside class="box pane-a stack-a compact-a">
        <h3>${ic("target")} Entrenamiento</h3>
        <label>Dificultad<select id="level">${levels.map((l,i)=>`<option value="${i}" ${i===level?"selected":""}>${l} · ${single?["/25 a /30","/17 a /24","/9 a /16"][i]:(i+3)+" LAN"}</option>`).join("")}</select></label>
        <details class="rationale"><summary>${ic("bulb")} Pedir una pista</summary><p>${single?`Empieza por calcular 32 − ${t.p}. Usa ese número como exponente de 2 y resta dos direcciones para obtener los hosts.`:"Suma 2 a los hosts de cada LAN y redondea a la siguiente potencia de 2. Resta el exponente a 32. La red siguiente comienza después del broadcast."}</p></details>
        <a class="link" href="calculadora.html">${ic("calc",16)} Calculadora IPv4</a><a class="link" href="${route(book.get("05"))}">${ic("book",16)} Repasar capítulo 5</a>
        <a class="link" href="examenes.html#errores">${ic("flag",16)} Banco de errores</a>
        <small>Al comprobar, los campos vacíos cuentan como errores.</small></aside></div>
        <div id="solution"></div>`;
    const name=single?"subred":"vlsm",form=$("#solve");
    const values=()=>fields.map(([k])=>$("#net-"+k).value);
    const saveDraft=done=>{
      if(AtlasSession.signed())set(name,{exercise:t,values:values(),done});
    };
    if(resume?.values)fields.forEach(([k],i)=>{$("#net-"+k).value=resume.values[i]??"";});
    form.oninput=()=>saveDraft(false);
    function next(){
      task=null;
      history.replaceState(null,"",location.pathname+"#"+mode);
      exercise();move();
    }
    $("#level").onchange=ev=>{level=Number(ev.target.value);next();};
    $("#another").onclick=next;
    function grade(restoring=false){
      let count=0;
      fields.forEach(([k,label,want])=>{
        const el=$("#net-"+k),out=$("#check-"+k);
        const given=el.value.trim();
        const ok=given===want || (k.startsWith("prefix") && "/"+given===want);
        if(ok)count++;
        el.readOnly=true;el.setAttribute("aria-invalid",String(!ok));
        out.hidden=false;out.textContent=ok?"✓ Correcto":"Respuesta · "+want;
        out.className=ok?"ok-a":"wrong-a";
      });
      const ok=count===fields.length;
      if(!restoring)saveDraft(true);
      if(!restoring)record([{id,ok,details:{kind:single?"Subnetting":"VLSM",exercise:t,prompt:prompt(t),answer}}]);
      $("#controls").remove();
      const g=$("#grade");g.hidden=false;
      g.innerHTML=`<div class="note-a ${ok?"":"warning-a"}">${ic(ok?"done":"flag",22)}<p><b>${count} de ${fields.length} campos correctos.</b> ${ok?assisted?"Ejercicio resuelto en tu banco de errores.":"Bien hecho. Puedes continuar con otro ejercicio.":"El ejercicio se guardó en el banco de errores y en el repaso de hoy."}</p></div>
      <div class="row-a"><button type="button" class="btn primary" id="next-net">Otro ejercicio ${ic("arrow")}</button><button type="button" class="btn ghost" id="same-net">Volver a intentar</button></div>`;
      $("#solution").innerHTML=`<article class="box pane-a stack-a">${single?ipSteps(t,n):solution(n)}</article>`;
      $("#same-net").onclick=()=>{exercise();move();};
      $("#next-net").onclick=next;
      $("#solve").onsubmit=e=>e.preventDefault();
      if(!restoring)g.scrollIntoView({block:"nearest"});
    };
    form.onsubmit=e=>{e.preventDefault();grade();};
    if(resume?.done)grade(true);
    else if(!resume && !original)saveDraft(false);
  }
  function draw(){
    if(mode==="plan"){planner();return;}
    const row=AtlasSession.signed()&&!task?get(mode==="ip"?"subred":"vlsm",null):null;
    if(row?.exercise?.mode===mode){
      task=row.exercise;level=task.level;exercise(row);
    }else exercise();
  }
  document.addEventListener("atlas:cambio",e=>{
    if(mode==="plan" || original || !e.detail.includes(mode==="ip"?"subred":"vlsm"))return;
    const active=document.activeElement,focused=active?.closest("#solve") && active.tagName==="INPUT";
    if(focused){active.addEventListener("blur",()=>{task=null;draw();},{once:true});return;}
    task=null;draw();
  });
  window.addEventListener("hashchange",()=>{
    const next=location.hash.slice(1);
    if(!next && original){mode=original.mode;level=original.level;task=original;draw();return;}
    if(errorId && location.search)history.replaceState(null,"",location.pathname+location.hash);
    mode=Object.hasOwn(modes,next)?next:"ip";task=null;draw();
  });
  draw();
});
