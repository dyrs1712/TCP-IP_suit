"use strict";
AtlasSession.run(()=>{
 const {state,pages,course,units,unit,evidence,priority,read,save,go,metric,labNames,host,tag,link,button,click,bar,box,note,e,day,ic}=CC;
 const {resume,start,actions}=CCTest;
 const date=d=>new Date(d+"T12:00:00").toLocaleDateString("es-PE",{day:"numeric",month:"short"});
 const labs={
   switch:["stack","Elige el root bridge, forma un EtherChannel y prueba enlaces de respaldo."],
   routing:["route","Compara prefijos y distancias. Configura rutas IPv4, IPv6 y vecinos OSPF."],
   acl:["shield","Escribe reglas y sigue cada paquete desde el origen hasta el destino."],
   ios:["screen","Configura un switch o router en modo guiado, práctica o examen."],
   fault:["search","Investiga una falla con comandos show y prueba una reparación."],
   pt:["lab","Descarga guías, arma topologías y verifica los resultados en Packet Tracer."],
   wifi:["globe","Crea una WLAN, conecta un cliente y revisa los parámetros del WLC."],
   services:["net","Resuelve incidentes de DHCP, DNS, NAT, PAT, SSH y NTP."],
   automation:["files","Interpreta JSON, ejecuta un playbook simulado y evalúa una propuesta de IA."],
   capture:["scan","Filtra una traza, interpreta los bytes y descarga una captura PCAP."]
 };
 function cards(list){return `<div class="cc-cards">${list.map(k=>`<a class="box panel cc-card" href="#${k}"><div class="cr"><span class="cc-symbol">${ic(labs[k][0],24)}</span>${ic("arrow",19)}</div><h3>${labNames[k]}</h3><p>${labs[k][1]}</p></a>`).join("")}</div>`;}
 function levels(u){
  return `<div class="cc-levels">${CCModel.levels.map((name,i)=>`<span class="${u.levels[i]===1?"cc-good":u.levels[i]===-1?"cc-bad":""}">${u.levels[i]===1?"✓":u.levels[i]===-1?"×":"○"} ${name}</span>`).join("")}</div>`;
 }
 function unitRow(t){
   const u=evidence(t.id);
   return `<a class="cc-line unit" href="#tema/${t.id}"><span><b>${t.id} · ${e(t.name)}</b>${levels(u)}</span><span>${u.pending?tag("Reforzar"):u.count?tag(u.recent.reduce((x,y)=>x+y,0)+"/"+u.recent.length+" recientes"):""} ${ic("right")}</span></a>`;
 }
 const ongoing=()=>read("run").live;
 pages.mapa=()=>{
   const list=course(),overall=metric(units()),index=Math.round(list.reduce((sum,d)=>sum+metric(d.units).weighted*d.weight,0));
   const next=priority()[0],version=CCModel.versions[state.v],diagnosed=read("history",{list:[]}).list.some(x=>x.mode==="diagnostic");
   const heroButton=ongoing()?link("Continuar sesión","quiz","mint"):diagnosed?link("Ver mi plan","hoy","mint"):button("Iniciar diagnóstico "+ic("arrow",17),"cc-diagnose","mint");
   const suggested=day()>="2027-02-03"?1:0;
   host.innerHTML=`<section class="cc-hero"><div><span class="cc-kicker">Preparación · v${version.label}</span>
     <h2>${ongoing()?"Retoma tu práctica":diagnosed?"Tu próxima meta": "Encuentra tu punto de partida"}</h2>
     <p>${ongoing()?"Tienes un intento sin terminar. Continúa desde la última pregunta guardada.":diagnosed?`${next.id} · ${e(next.name)}. Revisa el concepto y ponlo a prueba en un caso práctico.`:`Resuelve 20 preguntas de los ${list.length} dominios. Al terminar, verás tus aciertos por tema y qué practicar primero.`}</p>
     <div class="cc-actions">${heroButton}<a href="#labs">Explorar laboratorios ${ic("lab",18)}</a></div></div>
     <div class="cc-dial"><svg viewBox="0 0 112 112" aria-hidden="true"><circle cx="56" cy="56" r="48"/><circle cx="56" cy="56" r="48" pathLength="100" stroke-dasharray="${index} 100"/></svg><b>${overall.coverage?index+" %":"—"}</b><span>Preparación</span></div></section>
     <div class="cc-summary">${box(`<span>Objetivos evaluados</span><strong>${overall.coverage} / ${overall.total}</strong>`)}${box(`<span>Aciertos recientes</span><strong>${overall.score===null?"Sin evaluar":overall.score+" %"}</strong>`)}<a class="box panel" href="#repaso"><span>Por reforzar ${ic("right",15)}</span><strong>${overall.missed}</strong></a></div>
     <div class="cc-work"><div>${bar("Roadmap por dominio",tag(list.length+" dominios"))}
     <div class="cc-domains">${list.map((d,i)=>{
       const m=metric(d.units);
       return `<details class="box domain"><summary><span class="cc-num">0${i+1}</span><span><b>${d.name}</b><small>${d.weight} % del temario · ${m.coverage}/${m.total} evaluados</small><progress value="${m.weighted}" max="1" aria-label="Preparación de ${d.name}"></progress></span><span class="cc-pct">${m.score===null?"—":m.score+" %"}</span>${ic("down",16)}</summary>${d.units.map(unitRow).join("")}</details>`;
     }).join("")}</div></div><div>
     ${box(`<div class="cr">${tag("Hoy · 1 h 45 min")}${ic("calendar",22)}</div><h3>Teoría y laboratorio</h3><p>Empieza con ${next.id} · ${e(next.name)} y practica con ${labNames[next.lab]}. Termina con cinco desafíos.</p>${link("Abrir plan diario","hoy","primary")}`)}
     ${box(`<h3>Fecha del examen</h3><p>Selecciona v1.1 hasta el 2 de febrero de 2027 o v2.0 desde el 3 de febrero. Cada versión conserva su avance.</p><label class="field">Fecha prevista<input type="date" id="test-date" value="${e(read("date").value||"")}"></label><div id="suggest"></div>`)}
     ${box(`<details class="cc-detail"><summary>Cómo se mide tu preparación</summary><p>Los aciertos son la media de los últimos cinco intentos de cada objetivo evaluado. La preparación pondera cada dominio según el temario y da cero a los objetivos pendientes. Es un indicador de estudio, no una predicción del resultado oficial.</p><p>Los cuatro niveles muestran el último resultado de cada tipo de práctica. Los círculos vacíos indican que aún no hay evidencia. Algunos objetivos son conceptuales. La entrevista y las listas de verificación personales quedan fuera del cálculo.</p></details>`)}</div></div>
     ${bar("Práctica recomendada",`<a class="link" href="#labs">Ver los 10 laboratorios →</a>`)}${cards(["switch","routing","acl"])}`;
   function suggest(){
     const d=$("#test-date").value,n=d?+(d>="2027-02-03"):suggested;
     $("#suggest").innerHTML=d?note("Para esa fecha corresponde v"+CCModel.versions[n].label+". "+(n===state.v?"Ya la tienes activa.":button("Cambiar a v"+CCModel.versions[n].label,"apply-version","ghost"))):"";
     click("apply-version",()=>{$("#cc-version").value=String(n);$("#cc-version").dispatchEvent(new Event("change"));save("date",{value:d});pages.mapa();});
   }
   $("#test-date").onchange=()=>{save("date",{value:$("#test-date").value});suggest();};suggest();actions();
 };
 pages.labs=()=>{
   host.innerHTML=bar("Laboratorios",tag("10 entornos de práctica"))+cards(Object.keys(labs))+
     box(`<h3>Más herramientas del Atlas</h3><div class="cc-actions">${[["network-lab","Inter-VLAN"],["subnetting","Subnetting y VLSM"],["cidr","CIDR"],["packet-analyzer","Packet Analyzer"],["diagnostico","Casos combinados"],["arp","ARP y ping"]].map(([url,n])=>`<a class="btn ghost" href="${url}.html">${n}</a>`).join("")}</div><p>Los laboratorios simulan escenarios concretos. Se guardan los resultados evaluados. Las configuraciones temporales se reinician al salir de cada laboratorio.</p>`);
 };
 pages.tema=k=>{
   const u=unit(k);if(!u){go("mapa");return;}
   const ev=evidence(k);
   host.innerHTML=`<a href="#mapa" class="link">← Roadmap</a>${bar(k+" · "+e(u.name),tag("v"+CCModel.versions[state.v].label))}
   <div class="cc-work"><div>${CCLesson(u)}${u.rows.map((r,i)=>box(`<h3>${e(r[2])}</h3><p>${e(state.en?r[4]:r[5])}</p>
     <details class="cc-detail"><summary>Ver razonamiento y alternativas</summary>${note(`<b>${e(r[6])}</b> · ${e(r[7])}`)}<p>${e(r[8])} · ${e(r[9])}</p><p>${e(r[10])} · ${e(r[11])}</p></details>
     <div class="cc-actions"><button class="btn primary" data-practice="${i}">Resolver ejercicio</button>${link("Explicarlo","entrevista/"+k+"-"+i)}</div>`)).join("")}</div><div>
     ${box(`<h3>Tu evidencia</h3>${levels(ev)}<p>Intentos · ${ev.count}<br>Errores · ${ev.mistakes}<br>Próximo repaso · ${ev.due?date(ev.due):"Por programar"}</p>${link("Volver al plan","hoy")}`)}
     ${box(`<h3>Práctica relacionada</h3><p>Los laboratorios puntúan sus propios objetivos.</p><div class="cc-actions">${[...new Set(u.rows.map(r=>r[3]))].map(l=>link(labNames[l],l)).join("")}</div>`)}
     </div></div>`;
   $$("[data-practice]").forEach(b=>b.onclick=()=>start("single",k,[CCItems.indexOf(u.rows[+b.dataset.practice]),Math.floor(Math.random()*1e9)]));
 };
 pages.hoy=()=>{
   const today=day(),prev=read("plan"),t=prev.date===today&&unit(prev.id)?prev:{date:today,id:priority()[0].id,checks:[false,false,false,false,false]};
   const current=unit(t.id),done=read("history",{list:[]}).list.find(t=>t.mode==="daily"&&t.date===today);
   const syncPlan=prev.date!==today||done&&!t.checks[3];
   if(done)t.checks[3]=true;
   if(syncPlan)save("plan",t);
   const blocks=[
    ["Repaso espaciado","Vuelve a los conceptos que te toca recordar.",10,"repaso","Repasar"],
    ["Lección 1 · "+current.name,"Estudia el concepto y resuelve un ejemplo.",30,"tema/"+current.id,"Estudiar"],
    ["Lección 2 · "+labNames[current.lab],"Realiza una práctica y comprueba el resultado.",35,current.lab,"Practicar"],
    ["Cinco desafíos",done?`${done.score} de 5 aciertos. Revisa tus respuestas.`:"Una combinación nueva cada día.",20,done?"resultado/"+done.start:"","Resultados"],
    ["Corrección de errores","Explica el razonamiento sin mirar la solución.",10,"repaso","Corregir"]];
   host.innerHTML=resume()+bar("Plan de hoy",tag(date(today)+" · 105 min"))+box(`<div class="cr"><h3 id="plan-time"></h3><a class="link" href="plan.html">Plan del libro →</a></div>
   <progress value="0" id="plan-progress" max="105"></progress>${blocks.map(([title,txt,min,to,label],i)=>`<div class="cc-line step"><input type="checkbox" aria-label="Completar ${e(title)}" data-block="${i}" ${i===3&&done?"disabled":""} ${t.checks[i]?"checked":""}><div><b>${e(title)} · ${min} min</b><small>${txt}</small></div>${to?link(label,to):button("Empezar reto","cc-daily")}</div>`).join("")}<p>Marca lo que termines. El plan se renueva cada día según tus errores, repasos y objetivos pendientes.</p>`)+bar("Explora otra práctica")+cards(["fault","ios","pt"]);
   function update(){const n=blocks.reduce((sum,b,i)=>sum+(t.checks[i]?b[2]:0),0);$("#plan-time").textContent=n+" de 105 minutos completados";$("#plan-progress").value=n;}
   $$("[data-block]").forEach(c=>c.onchange=()=>{t.checks[+c.dataset.block]=c.checked;save("plan",t);update();});update();actions();
 };
 pages.repaso=()=>{
   const pending=priority().filter(t=>t.ev.pending||t.ev.due<=day()),upcoming=priority().filter(t=>t.ev.due>day()&&!t.ev.pending);
   host.innerHTML=resume()+bar("Refuerzo adaptativo",tag(pending.length+" pendientes"))+
    box(`<h3>Errores y repasos de hoy</h3><p>Cada acierto amplía el intervalo de repaso a 1, 3, 7, 14 o 30 días. Un fallo devuelve el objetivo al repaso de hoy. Corrige el ejercicio o el laboratorio donde se produjo.</p>
     <div class="cc-actions">${pending.some(t=>!t.ev.lab)?button("Repasar preguntas","cc-review"):link("Ver mi plan","hoy","primary")}<a class="btn ghost" href="repaso.html">Tarjetas del libro</a></div>
     ${pending.map(t=>`<div class="cc-line"><a href="#tema/${t.id}"><b>${t.id} · ${e(t.name)}</b><small>${t.ev.pending?"Error pendiente":"Repaso programado"} · ${e(t.ev.source)}</small></a>${t.ev.lab?link("Reintentar",t.ev.lab+"/"+t.id):`<button class="btn ghost" data-repeat="${t.id}">Resolver</button>`}</div>`).join("")||note("Estás al día. Prueba un escenario nuevo para comprobar lo que recuerdas.")}`)+
    (upcoming.length?box("<h3>Próximos repasos</h3>"+upcoming.map(t=>`<a class="cc-line" href="#tema/${t.id}"><span>${e(t.name)}</span><b>${date(t.ev.due)}</b></a>`).join("")):"");
   $$("[data-repeat]").forEach(b=>b.onclick=()=>start("single",b.dataset.repeat,evidence(b.dataset.repeat).ref||undefined));
   click("cc-review",()=>start("review"));
 };
 pages.entrevista=k=>{
   const [target,number]=String(k||"").split("-"),list=priority(),t=unit(target)||list[0],index=t.rows[+number]?+number:0,r=t.rows[index],key="oral"+t.id+(index?"-"+index:""),old=read(key);
   host.innerHTML=bar("Entrevista técnica",button("Otra pregunta","different","ghost"))+
    box(`<label class="field">Objetivo<select id="interview-topic">${list.map(u=>`<option value="${u.id}" ${u.id===t.id?"selected":""}>${u.id} · ${e(u.name)}</option>`).join("")}</select></label>
    <h2 class="cc-question">${e(state.en?r[4]:r[5])}</h2><p>Responde como si se lo explicaras a un compañero. Incluye el motivo, una alternativa que descartarías y cómo lo verificarías.</p>
    <label class="field">Tu explicación<textarea id="oral" rows="5" maxlength="1200" placeholder="Escribe tu respuesta antes de ver el ejemplo…">${e(old.text||"")}</textarea></label>
    <div class="cr">${button("Comparar respuesta","reveal")}${button("Guardar borrador","draft","ghost")}</div>
    <div id="rubric" hidden>${note(`<b>${e(r[6])}</b> · ${e(r[7])}`)}<p>${e(r[8])} · ${e(r[9])}</p><p>${e(r[10])} · ${e(r[11])}</p>
     <h3>Autoevaluación</h3>${["Expliqué el principio técnico","Justifiqué mi decisión","Propuse una comprobación concreta"].map((s,i)=>CCUI.mark("rub"+i,old.rub?.[i],s)).join("")}
     ${button("Guardar reflexión","save-oral")}<small>Tu autoevaluación queda separada del índice de preparación.</small></div>`);
   $("#interview-topic").onchange=()=>go("entrevista/"+$("#interview-topic").value);
   click("reveal",()=>{if(!$("#oral").value.trim())return notify("Escribe primero tu explicación.");$("#rubric").hidden=false;});
   const persist=()=>{if(save(key,{text:$("#oral").value,rub:[0,1,2].map(i=>$("#rub"+i).checked)}))notify("Respuesta guardada");};
   click("draft",persist);click("save-oral",persist);click("different",()=>go("entrevista/"+list.filter(x=>x.id!==t.id)[CCUI.num(0,list.length-2)].id));
 };
 CC.init();
});
