"use strict";
const CCUI=(()=>{
 const {pages,state,host,heading,link,button,box,bar,code,tag,sel,input,click,note,challenge,unitFor:id,val,e}=CC;
 const num=(min,max)=>min+Math.floor(Math.random()*(max-min+1));
 const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
 function table(head,body){return `<div class="cc-table"><table><thead><tr>${head.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${body.map(row=>`<tr>${row.map(x=>`<td>${x}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;}
 function diagram(labels,edges,notes=[],router=false){
   const pos=[[99,176],[320,50],[541,176]];
   return `<svg class="cc-topology" viewBox="0 0 640 245" role="img" aria-label="Topología de tres ${router?"routers":"switches"} y sus enlaces">
   ${CCNet.sides.map(([a,b],k)=>{
     const [x,y]=pos[a],[u,v]=pos[b],ed=edges[k],cl=ed.fwd?"pass":ed.up?"wait":"down";
     return `<path d="M${x} ${y}L${u} ${v}" class="${cl}"/><g transform="translate(${(x+u)/2},${(y+v)/2})"><rect x="-60" y="-14" width="120" height="28" rx="7"/><text y="5" class="${cl}">${e(ed.label)}</text></g>`;
   }).join("")}
   ${pos.map(([x,y],k)=>`<g transform="translate(${x},${y})"><rect class="cc-node" x="-61" y="-24" width="122" height="48" rx="${router?24:8}"/><text class="ntext" y="6">${e(labels[k])}</text><text y="46">${e(notes[k])}</text></g>`).join("")}</svg>`;
 }
 const mark=(id,checked,label)=>`<label class="cc-check"><input type="checkbox" id="${id}" ${checked?"checked":""}>${label}</label>`;
 pages.switch=()=>{
   const vlan=num(2,9)*10,alt=vlan+1,opts=[1,vlan,alt,99];
   const score=challenge(id("2.4","2.1"),2),stp=challenge(id("2.5","2.5"),2);
   const sw=i=>"SW"+(i+1),pr=[0,4096,8192,16384,24576,28672,32768,36864,40960,61440];
   let mac=[],hit=false;
   host.innerHTML=heading("Switching · Rapid PVST+",button("Nuevo escenario","another","ghost"))+
     box(`<h3>Conecta las dos PC y elige a SW2 como root</h3><p>PC-A y PC-B usan 192.168.${vlan}.10/24 y 192.168.${vlan}.20/24. Cada una se conecta por Fa0/1 a su switch. Ponlas en la VLAN ${vlan}, forma Po1 con dos miembros LACP y deja los tres enlaces en servicio. Prueba el ping.</p>`)+
     `<div class="cc-work"><div>${box(`<div id="diagram"></div><div class="cr">${button("Enviar ping","ping")}${button("Verificar reto","check","ghost")}</div><div id="status"></div>
     <small>Modelo por VLAN en estado estable. Costos de 4 por enlace y 3 para el canal doble. En empate gana la MAC menor, en orden SW1, SW2, SW3.</small>`)}
     ${box(`<div class="fields">${sel("device","Equipo",[[0,"SW1"],[1,"SW2"],[2,"SW3"]],0)}${sel("show","Comando",[["stp","show spanning-tree"],["channel","show etherchannel summary"],["trunk","show interfaces trunk"],["mac","show mac address-table"],["cdp","show cdp neighbors"],["lldp","show lldp neighbors"]],"stp")}</div><div id="output"></div><p>Desg indica puerto designado, Root conduce al root bridge y Altn queda en discarding. CDP y LLDP están activos.</p>`)}</div>
     ${box(`<h3>Enlaces y puertos</h3><div class="fields">${sel("a0","SW1 · PC-A",opts,vlan)}${sel("a1","SW3 · PC-B",opts,alt)}</div>
       ${mark("secure",false,"SW3 · Restringir a otra MAC segura")}
       <h3>Prioridad base</h3><div class="fields">${many(3,i=>sel("p"+i,sw(i),pr,32768))}</div>
       <h3>EtherChannel · Po1</h3><div class="fields">${many(2,i=>sel("mode"+i,sw(i),["active","passive"],"passive"))}${sel("members","Miembros",[0,1,2],2)}</div>
       ${many(3,i=>`<div class="cc-ports"><strong>${CCNet.sides[i].map(sw).join(" · ")}</strong><div class="cr">${mark("up"+i,true,"Enlace")}${mark("allow"+i,true,"VLAN "+vlan)}</div>
       <div class="fields">${many(2,j=>sel("nat"+i+j,"Native "+sw(CCNet.sides[i][j]),opts,1))}</div></div>`)}
       <a class="link" href="network-lab.html?caso=vlan">Practicar Inter-VLAN Routing →</a>`)}
     </div>`;
   function draw(action){
     if(action==="change"){hit=false;mac=[];$("#status").innerHTML="";}
     const get3=fn=>[0,1,2].map(fn);
     const t={vlan,priority:get3(i=>+val("p"+i)),lacp:[val("mode0"),val("mode1")],links:get3(i=>$("#up"+i).checked),members:+val("members"),allowed:get3(i=>$("#allow"+i).checked),native:get3(i=>[+val("nat"+i+0),+val("nat"+i+1)]),access:[+val("a0"),+val("a1")]};
     const net=CCNet.spanning(t),{edges,path}=net;
     const why=!t.access.every(x=>x===vlan)?"Los puertos de acceso deben pertenecer a la VLAN "+vlan+".":!path.length?"SW1 y SW3 no tienen camino activo en esta VLAN.":$("#secure").checked?"Port Security descarta los frames de PC-B porque esperaba otra MAC en SW3.":"";
     const mismatch=t.native.some(x=>x[0]!==x[1]);
     if(action==="ping"){
       mac=[];hit=!why;
       if(!why)for(const [i,n] of path.entries()){
         for(const [s,idx] of [["0a",i-1],["0b",i+1]]){
           const k=CCNet.sides.findIndex(pair=>pair.includes(n)&&pair.includes(path[idx]));
           mac.push({device:n,addr:"0200.0000.00"+s,port:k<0?"Fa0/1":CCNet.port(k,n)});
         }
       }
       $("#status").innerHTML=why?note(why,false):note(`Echo Reply · PC-A → ${path.map(sw).join(" → ")} → PC-B. Se aprendieron las MAC en ambos sentidos.`);
     }
     if(action==="check"){
       const a=net.aggregate&&t.links[0]&&t.members===2,b=net.roots.every(x=>x===1)&&edges.every(ed=>ed.usable)&&!mismatch;
       score(a);stp(a&&b&&hit);
       $("#status").innerHTML=!a?note("Comprueba los modos LACP y los miembros. Al menos un extremo debe iniciar la negociación.",false):!b?note("Revisa los trunks y baja la prioridad de SW2 para que gane la elección.",false):!hit?note(why||"Envía un ping con esta configuración.",false):note("Reto resuelto. Desconecta un enlace en forwarding y observa cómo cambia el camino.");
     }
     $("#diagram").innerHTML=diagram(get3(i=>sw(i)+(net.roots[i]===i?" · Root":"")),edges.map(ed=>({...ed,label:(ed.k===0?"Po1 ":"")+(ed.fwd?"FWD":ed.usable?"Alternate":ed.up?"Sin VLAN":"Down")})),["PC-A · "+t.access[0],"VLAN "+vlan,"PC-B · "+t.access[1]])+(mismatch?note("Native VLAN mismatch. Iguala los extremos. El modelo excluye la VLAN estudiada si llega sin etiqueta por un extremo distinto.",false):"");
     const active=+val("device"),show=val("show"),lines=[],ports=edges.filter(ed=>[ed.a,ed.b].includes(active));
     if(show==="stp"){
       lines.push(`VLAN ${vlan} · Rapid PVST+\nRoot ${sw(net.roots[active])} · Cost ${net.dist[active]} · Bridge priority ${t.priority[active]+vlan}\nInterface  Role  State`);
       for(const ed of ports)lines.push(`${CCNet.port(ed.k,active).padEnd(11)}${ed.roles[+(ed.b===active)].padEnd(6)}${ed.fwd?"FWD":ed.usable?"DISC":"—"}`);
     }else if(show==="channel")lines.push(active===2?"No hay grupos en SW3.":`Po1(${net.aggregate&&t.links[0]?"SU":"SD"})  LACP\n`+["Fa0/23","Fa0/24"].map((p,i)=>p+" ("+(!t.links[0]||i>=t.members?"D":net.aggregate?"P":"s")+")").join("  ")+"\nP = bundled · s = suspended · D = down");
     else if(show==="mac")lines.push("VLAN   MAC                 Port",...mac.filter(x=>x.device===active).map(x=>vlan+"     "+x.addr+"      "+x.port));
     else if(show==="trunk")lines.push("Port   Native   VLAN "+vlan,...ports.filter(ed=>ed.up).map(ed=>`${CCNet.port(ed.k,active).padEnd(7)}${String(t.native[ed.k][+(ed.b===active)]).padEnd(9)}${t.allowed[ed.k]?"allowed":"pruned"}`));
     else lines.push("Local       Neighbor    Remote",...ports.filter(ed=>t.links[ed.k]&&(ed.k||t.members)).flatMap(ed=>{
       const other=ed.a===active?ed.b:ed.a;
       return ed.k?[CCNet.port(ed.k,active).padEnd(12)+sw(other).padEnd(12)+CCNet.port(ed.k,other)]:["Fa0/23","Fa0/24"].slice(0,t.members).map(p=>p.padEnd(12)+sw(other).padEnd(12)+p);
     }));
     $("#output").innerHTML=code(lines.join("\n"));
   }
   click("another",()=>pages.switch());
   for(const k of ["check","ping"])click(k,()=>draw(k));
   $$("select,input",host).forEach(el=>el.onchange=()=>draw(["show","device"].includes(el.id)?"show":"change"));draw();
 };
 return {num,table,diagram,mark,many};
})();
(()=>{
 const {pages,state,host,heading,link,button,box,code,tag,sel,input,click,note,challenge,unitFor:id,val,e}=CC;
 const {num,mark,table,diagram}=CCUI;
 pages.routing=()=>{
  let v6=false;
  function build(){
   const n=num(10,99),z=num(2,59),root=v6?`2001:db8:${n}`:`10.${n}`,net=v6?`${root}:4::/64`:`${root}.4.0/24`,defaultNet=v6?"::/0":"0.0.0.0/0",dest=v6?`${root}:4::${z}`:`${root}.4.${z}`;
   const hops=v6?["fe80::2 Gi0/0","fe80::3 Gi0/1"]:["10.0.12.2","10.0.13.3"];
   const ospf=!v6||state.v===1,proto=v6?"OSPFv3":"OSPFv2";
   const fixed=[{net:defaultNet,via:1,ad:1},{net:v6?`${root}::/48`:`${root}.0.0/16`,via:1,ad:5},{net,via:1,ad:150}];
   const score=challenge(id("3.2","3.1"),1),configure=challenge(id("3.3","3.2"),2),adj=challenge(id("3.4","3.3"),3);
   host.innerHTML=heading("Routing · Tabla de R1",button("Nuevo escenario","another","ghost"))+
    box(`<div class="cr">${sel("family","Protocolo",["IPv4","IPv6"],v6?"IPv6":"IPv4")}<span>${tag(ospf?proto+" · Área única":"IPv6 · Rutas estáticas")}</span></div><p>R1 sale por Gi0/0 hacia R2 (${hops[0]}) y Gi0/1 hacia R3 (${hops[1]}). Ambos vecinos alcanzan ${net}. ${ospf?"R2 y R3 anuncian ese prefijo. Repara la vecindad con R2 y compara el costo de ambos caminos.":"Agrega una ruta más específica hacia R2."} Predice el next hop y prueba una caída.</p>`)+
    `<div class="cc-work"><div>${box(`<div id="r-topo"></div><h3>Rutas candidatas</h3><div id="rib"></div>
    <div class="fields">${input("dest","Destino",dest)}${sel("guess","Salida",[[0,"R2"],[1,"R3"],[2,"Ambos · ECMP"],[3,"Descartar"]],1)}</div>
    <div class="cr">${button("Reenviar paquete","send")}${button("Probar otra IP","other","ghost")}</div><div id="forward"></div>`)}
    ${box(`<h3>Rutas instaladas</h3><div id="r-show"></div><small>La AD compara fuentes para un prefijo idéntico. OSPF compara costos entre sus rutas. Al reenviar se elige la coincidencia más larga entre las rutas instaladas.</small>`)}</div>
    <div>${box(`<h3>Enlaces de R1</h3>${[0,1].map(i=>mark("edge"+i,true,"Gi0/"+i+" · R"+(i+2))).join("")}
    ${ospf?`<h3>${proto} · Point-to-point</h3><p>Los vecinos usan área 0 e IDs 2.2.2.2 y 3.3.3.3. Tiempos compatibles. La red remota añade costo 1.</p>
    ${input("rid","Router ID de R1","1.1.1.1")}<div class="fields">${[0,1].map(i=>sel("area"+i,"Área Gi0/"+i,[0,1,2,"Off"],i===0?1:0)+sel("cost"+i,"Costo",[5,10,20,40],i===0?5:20)).join("")}</div>
    ${button("Verificar vecinos","verify","ghost")}<div id="adj"></div>`:"<p>El temario v1.1 trabaja OSPFv2 en IPv4. Usa v2.0 para practicar OSPFv3.</p>"}`)}
    ${box(`<h3>Agregar ruta estática</h3><p>Crea una host route para ${dest} por R2 con AD 1.</p>${input("net","Prefijo CIDR",net)}
    <div class="fields">${sel("via","Next hop",hops.map((h,i)=>[i,h]),0)}${input("ad","AD","1",3)}</div>
    ${button("Agregar ruta","add")}<div id="add-msg"></div><p>Admite rutas de red, de host, de respaldo y por defecto. Desconecta un enlace para retirar sus rutas.</p>`)}</div></div>`;
   const up=i=>$("#edge"+i).checked;
   function ok(i){
     if(!ospf||!up(i)||val("area"+i)!=="0")return false;
     try{return CCNet.address(val("rid"))!==0n&&!["2.2.2.2","3.3.3.3"].includes(val("rid"));}catch{return false;}
   }
   function rows(){
    const routes=fixed.map((x,k)=>({...x,k,type:"S",cost:0,up:up(x.via)}));
    if(ospf)for(const i of [0,1])routes.push({net,via:i,type:"O",cost:+val("cost"+i)+1,ad:110,up:ok(i)});
    return routes;
   }
   function render(){
    const r=CCNet.lookup(rows(),dest,v6);
    $("#forward").innerHTML="";if($("#adj"))$("#adj").innerHTML="";
    const hop=i=>({up:up(i),fwd:ospf?ok(i):up(i),label:!up(i)?"Down":ospf?ok(i)?"FULL":"Sin vecino":"Up"});
    $("#r-topo").innerHTML=diagram(["R1","R2","R3"],[hop(0),{up:true,fwd:true,label:"Red remota"},hop(1)],["Origen",hops[0].split(" ")[0],hops[1].split(" ")[0]],true);
    $("#rib").innerHTML=table(["Origen","Prefijo","AD / Costo","Por","Estado",""],r.candidates.map(x=>[x.type,e(x.net),x.ad+" / "+x.cost,"R"+(x.via+2),x.status,x.type==="S"?`<button data-remove="${x.k}" aria-label="Quitar ruta ${e(x.net)} por R${x.via+2}" class="link">×</button>`:""]));
    $$("[data-remove]").forEach(b=>b.onclick=()=>{fixed.splice(+b.dataset.remove,1);render();});
    $("#r-show").innerHTML=code(`R1# show ${v6?"ipv6":"ip"} route\n`+r.candidates.filter(x=>x.status==="Instalada").map(x=>`${x.type} ${x.net} [${x.ad}/${x.cost}] via ${hops[x.via]}`).join("\n")+(ospf?`\nR1# show ${v6?"ipv6":"ip"} ospf neighbor\n`+[0,1].filter(ok).map(i=>`${Array(4).fill(i+2).join(".")}  FULL/-  Gi0/${i}`).join("\n"):""));
   }
   $("#family").onchange=()=>{v6=val("family")==="IPv6";build();};
   click("another",build);click("verify",()=>{const good=ok(0)&&ok(1);adj(good);$("#adj").innerHTML=note(good?"Dos vecinos FULL. Compara ahora los costos.":"Revisa enlace, área 0 y Router ID IPv4 único y distinto de cero.",good);});
   for(const el of $$('[id^="area"],[id^="edge"],[id^="cost"],#rid',host))el.onchange=render;
   click("other",()=>{$("#dest").value=v6?`${root}:${num(4,7)}::${num(1,99)}`:`${root}.${num(4,7)}.${num(1,254)}`;$("#forward").innerHTML="";});
   click("add",()=>{
     try{
       const x={net:val("net").trim(),via:+val("via"),ad:+val("ad")};
       const pr=CCNet.prefix(x.net,v6);
       if(!Number.isInteger(x.ad)||x.ad<1||x.ad>254)throw Error("AD válida entre 1 y 254.");
       if(fixed.length>=20)throw Error("Borra una ruta para continuar.");
       if(x.ad===110&&ospf&&x.net===net)throw Error("Para el ejercicio elige una AD distinta a la de OSPF.");
       if(fixed.some(row=>{const prev=CCNet.prefix(row.net,v6);return pr.n===prev.n&&pr.p===prev.p&&row.via===x.via&&row.ad===x.ad;}))throw Error("La ruta ya existe.");
       fixed.push(x);const solved=pr.n===CCNet.address(dest,v6)&&pr.p===(v6?128:32)&&x.via===0&&x.ad===1;
       if(solved)configure(true);
       $("#add-msg").innerHTML=note(solved?"Host route correcta. Comprueba el reenvío.":"Ruta agregada. La ruta de host necesita /"+(v6?128:32)+", R2 y AD 1.");render();
     }catch(err){$("#add-msg").innerHTML=note(e(err.message),false);}
   });
   click("send",()=>{
     try{
       const {best,candidates}=CCNet.lookup(rows(),val("dest").trim(),v6),via=[...new Set(best.map(x=>x.via))],expected=!via.length?3:via.length>1?2:via[0],pass=expected===+val("guess");
       score(pass);
       $("#forward").innerHTML=note(`${pass?"Correcto.":"Revisa la selección."} ${best.length?`Coinciden ${candidates.filter(x=>x.matches&&x.status==="Instalada").length} rutas instaladas. Gana ${e(best[0].net)} por su prefijo /${best[0].p}. Salida ${via.map(i=>"R"+(i+2)+" por Gi0/"+i).join(" o ")}${via.length>1?" con costos iguales":""}.`:"Ninguna ruta instalada cubre el destino. El router descarta el paquete."}`,pass);
     }catch(err){$("#forward").innerHTML=note(e(err.message),false);}
   });
   render();
  }
  build();
 };
})();
(()=>{
 const {pages,state,host,heading,link,button,box,code,tag,sel,input,click,note,challenge,unitFor:id,val,e}=CC;
 const {num,mark,table,diagram}=CCUI;
 pages.acl=()=>{
   const v=num(10,80),ip=`192.168.${v}`,srv="10.20.0.8",port=[80,443][num(0,1)],prefix=num(25,28),size=2**(32-prefix);
   const score=challenge(id("5.6","4.6"),2);
   const path=["R1 Gi0/0 in","R1 Gi0/1 out","R2 Gi0/0 in","R2 Gi0/1 out"];
   const dest="10.20.0.0/24";
   host.innerHTML=heading("ACL · IN y OUT",button("Otro caso","again","ghost"))+
    box(`<h3 id="goal"></h3><p>Los paquetes van desde la LAN de R1 hacia ${dest} en R2. La interfaz Gi0/0 de cada router mira hacia el origen y Gi0/1 hacia el destino. Hay rutas de ida y vuelta. Se evalúa el tráfico de ida.</p>
    <div class="cc-flow">${["PC-A",...path,"Servidor"].map((s,i)=>`<span id="step${i}">${s}</span>`).join("")}</div>`)+
    `<div class="cc-grid">${box(`<h3>Política IPv4</h3><div class="fields">${sel("type","Tipo",["Extended","Standard"])}${sel("router","Router",["R1","R2"])}${sel("iface","Interfaz",["Gi0/0","Gi0/1"])}${sel("dir","Dirección",["in","out"],"out")}</div>
    <label class="field">Reglas en orden de evaluación<textarea id="rules" rows="6" maxlength="3000" spellcheck="false"></textarea></label>
    <p>Escribe líneas permit o deny de una ACL nombrada, o usa access-list con un número. Admite host, any, wildcard, IP, ICMP, TCP, UDP y eq en destino.</p>
    <div class="cr">${button("Validar política","validate")}${button("Ver pista","hint","ghost")}</div><div id="policy"></div><div id="answer"></div>`)}
    ${box(`<h3>Recorrido del paquete</h3>${input("source","Origen",ip+".10")}${input("target","Destino",srv)}
    <div class="fields">${sel("proto","Protocolo",["tcp","udp","icmp"])}${input("dport","Puerto destino",port,5)}</div>
    ${button("Enviar paquete","trace")}<div id="trace-result"></div><div id="acl-ios"></div>`)}</div>`;
   const standard=()=>val("type")==="Standard",where=()=>val("router")+" "+val("iface")+" "+val("dir");
   const rule=()=>`deny ${standard()?"":"tcp "}${ip}.0 ${CCNet.wildcard(prefix)}${standard()?"":` host ${srv} eq ${port}`}\npermit ${standard()?"any":"ip any any"}`;
   function setup(){
     $("#goal").textContent=`${standard()?"Bloquea todo el tráfico":"Bloquea únicamente TCP al puerto "+port+" de "+srv} desde ${ip}.0/${prefix}. Permite el resto. Aplica la ACL ${standard()?"en la salida de R2, junto al destino":"en la entrada de R1, junto al origen"}.`;
     $("#rules").value=standard()?"permit any":"permit ip any any";$("#answer").innerHTML="";reset();
   }
   function reset(){$("#policy").innerHTML=$("#trace-result").innerHTML=$("#acl-ios").innerHTML="";$$(".cc-flow span").forEach(n=>n.className="");}
   function run(test){
     reset();
     try{
       const {rules,number}=CCNet.parseACL(val("rules"),standard()),name=number||"ATLAS";
       const applies=path.includes(where()),idx=path.indexOf(where());
       $("#acl-ios").innerHTML=code((number?"":"ip access-list "+val("type").toLowerCase()+" "+name+"\n")+val("rules")+(number?"":"\nexit")+`\ninterface ${val("iface")}\n ip access-group ${name} ${val("dir")}`);
       if(test){
         const target=$("#policy");
         if(where()!==(standard()?path[3]:path[0])){score(false);target.innerHTML=note(applies?"El tráfico cruza esa interfaz, pero la ubicación no cumple el requisito del reto.":"La dirección elegida no intercepta este recorrido. Comprueba desde qué lado entra el paquete.",false);return;}
         for(const host of [1,10,size-1,size,size+1,200,254])for(const dst of [srv,"10.20.0.9"])for(const proto of ["tcp","udp","icmp"])for(const p of [port,22,port===80?443:80]){
           const f={src:ip+"."+host,dst,proto,port:p},result=CCNet.evaluate(rules,f,true);
           const expect=host<size&&(standard()||proto==="tcp"&&p===port&&dst===srv)?"deny":"permit";
           if(result.action!==expect){score(false);target.innerHTML=note(`Caso fallido · ${f.src} → ${dst} · ${proto}${proto==="icmp"?"":" "+p}. Se esperaba ${expect} y obtuvimos ${result.action}${result.implicit?" implícito":""}.`,false);return;}
         }
         score(true);target.innerHTML=note("Ubicación correcta. Pasaste las pruebas de subred, protocolo, puerto y destino. Prueba invertir las reglas para observar la primera coincidencia.");return;
       }
       const f={src:val("source").trim(),dst:val("target").trim(),proto:val("proto"),port:+val("dport")};
       if(!f.src.startsWith(ip+".")||!f.dst.startsWith("10.20.0."))throw Error("Usa las LAN indicadas para conservar el recorrido.");
       if(f.proto!=="icmp"&&(!Number.isInteger(f.port)||f.port<1||f.port>65535))throw Error("Elige un puerto entre 1 y 65535.");
       const out=CCNet.evaluate(rules,f,applies),permit=out.action==="permit";
       $$(".cc-flow span").forEach((el,i)=>el.className=permit||i<idx+1?"pass":i===idx+1?"blocked":"");
       $("#trace-result").innerHTML=note(out.bypass?"El paquete pasa sin cruzar esta ACL.":out.implicit?"Bloqueado por el implicit deny.":(permit?"Permitido":"Bloqueado")+" en "+where()+" por la primera coincidencia.",permit)+out.checks.map(x=>`<p><code>${e(x.line)}</code> · ${x.reason?"No coincide el campo "+x.reason:"Coincide. Fin de la evaluación."}</p>`).join("");
     }catch(ex){$("#policy").innerHTML=note(e(ex.message),false);}
   }
   click("trace",()=>run(false));click("validate",()=>run(true));click("hint",()=>$("#answer").innerHTML=note(`La wildcard de /${prefix} es ${CCNet.wildcard(prefix)}. Un bit en 0 debe coincidir. Empieza con la excepción y permite el resto.`)+`<details><summary>Ver una solución</summary>${code(rule())}</details>`);
   $("#type").onchange=setup;$$("input,textarea,select:not(#type)",host).forEach(x=>x.oninput=reset);click("again",()=>pages.acl());setup();
 };
 pages.ios=()=>{
   const vlan=num(2,8)*10,ip=`192.168.${vlan}`,routerTasks=[2,3],tasks=[
     ["VLAN de acceso",`Crea la VLAN ${vlan}, llámala VENTAS y asigna Fa0/1 como puerto access en esa VLAN.`,[`vlan ${vlan}`,"name VENTAS","exit","interface fa0/1","switchport mode access",`switchport access vlan ${vlan}`],"show vlan brief",t=>t.vlans[vlan]==="VENTAS"&&t.ports["fa0/1"].mode==="access"&&t.ports["fa0/1"].access===vlan&&t.ports["fa0/1"].up,id("2.1","2.2")],
     ["Trunk 802.1Q",`Crea VLAN ${vlan} y VLAN 99. Configura G0/1 como trunk con nativa 99. Solo debe admitir esas dos VLAN.`,[`vlan ${vlan}`,"exit","vlan 99","exit","interface g0/1","switchport mode trunk","switchport trunk native vlan 99",`switchport trunk allowed vlan ${vlan},99`],"show interfaces trunk",t=>t.vlans[vlan]&&t.vlans[99]&&t.ports["g0/1"].mode==="trunk"&&t.ports["g0/1"].native===99&&t.ports["g0/1"].up&&t.ports["g0/1"].allowed===`${vlan},99`,id("2.2","2.1")],
     ["Ruta por defecto",`Activa G0/0 con ${ip}.1/24. Instala la ruta por defecto vía ${ip}.2 con AD 1.`,["interface g0/0",`ip address ${ip}.1 255.255.255.0`,"no shutdown","exit",`ip route 0.0.0.0 0.0.0.0 ${ip}.2`],"show ip route",t=>t.ports["g0/0"].ip===ip+".1"&&t.ports["g0/0"].mask==="255.255.255.0"&&t.ports["g0/0"].up&&t.routes.some(x=>x.replace(/ 1$/,"")===`0.0.0.0 0.0.0.0 ${ip}.2`),id("3.3","3.2")],
     ["OSPFv2 en interfaz",`Activa G0/0 con ${ip}.1/24 y habilita OSPFv2 en la interfaz con proceso 10, área 0.`,["interface g0/0",`ip address ${ip}.1 255.255.255.0`,"no shutdown","ip ospf 10 area 0"],"show ip ospf interface brief",t=>t.ports["g0/0"].ip===ip+".1"&&t.ports["g0/0"].up&&t.ports["g0/0"].mask==="255.255.255.0"&&t.ports["g0/0"].ospf==="10 area 0",id("3.4","3.3")]
   ];
   host.innerHTML=heading("Cisco IOS",button("Reiniciar equipo","restart","ghost"))+box(`<div class="fields">${sel("task","Misión",tasks.map((t,i)=>[i,t[0]]))}${sel("mode","Modalidad",["Guiado","Práctica","Examen"])}</div><h3 id="instructions"></h3><p>CLI didáctica con comandos limitados. Escribe ? para consultar la sintaxis o usa ↑ y ↓ para el historial. Cambiar la misión o modalidad reinicia el equipo.</p>`)+
   `<div class="cc-work"><div class="cc-term"><pre id="console" role="log" aria-live="polite"></pre><form id="terminal"><label for="command" id="prompt"></label><input id="command" autocomplete="off" autocapitalize="off" aria-label="Comando IOS" maxlength="150" spellcheck="false"><button type="submit" aria-label="Ejecutar">↵</button></form></div>
   ${box(`<div id="guide"></div><div class="cr">${button("Evaluar","grade")}${button("Pista","tip","ghost")}</div><div id="feedback-ios"></div>`)}</div>`;
   let t,task,score,history=[],pos;
   function setup(){
     const i=+val("task");task=tasks[i];score=challenge(task[5],2);t=CCIOS.fresh(routerTasks.includes(i));history=[];pos=0;
     $("#instructions").textContent=task[1]+" Verifica con "+task[3]+" y guarda en startup-config.";
     $("#console").textContent="Atlas · Cisco IOS Lab\n"+Object.keys(t.ports).join("   ")+"\n";$("#command").value="";
     $("#prompt").textContent=CCIOS.prompt(t);$("#feedback-ios").innerHTML="";
     $("#guide").innerHTML=val("mode")==="Guiado"?"<h3>Secuencia sugerida</h3>"+code(["enable","configure terminal",...task[2],"end",task[3],"copy running-config startup-config"].join("\n")):"<h3>"+val("mode")+"</h3><p>Completa la misión y comprueba la configuración guardada.</p>";
     $("#tip").hidden=val("mode")!=="Práctica";
   }
   function emit(line){
     const prompt=CCIOS.prompt(t),reply=CCIOS.execute(t,line);
     history.push(line);pos=history.length;
     const log=$("#console");log.textContent=(log.textContent+prompt+line+"\n"+(reply?reply+"\n":"")).slice(-20000);log.scrollTop=log.scrollHeight;
     $("#prompt").textContent=CCIOS.prompt(t);$("#command").value="";$("#feedback-ios").innerHTML="";
   }
   $("#terminal").onsubmit=ev=>{ev.preventDefault();emit(val("command"));$("#command").focus();};
   $("#command").onkeydown=ev=>{if(["ArrowUp","ArrowDown"].includes(ev.key)){ev.preventDefault();pos=Math.max(0,Math.min(history.length,pos+(ev.key==="ArrowUp"?-1:1)));$("#command").value=history[pos]||"";}};
   $("#command").onpaste=ev=>{const s=ev.clipboardData.getData("text");if(s.includes("\n")){ev.preventDefault();s.split(/\r?\n/).filter(Boolean).slice(0,40).forEach(x=>emit(x.slice(0,150)));}};
   click("tip",()=>$("#guide").innerHTML=note("Referencia para la misión")+code(task[2].join("\n")));
   click("grade",()=>{
     const saved=t.saved===CCIOS.running(t),seen=history.some(s=>CCModel.norm(s).replace(/^do /,"").replace(/^sh /,"show ").replace(" int "," interface ").replace(/ br$/," brief")===task[3]);
     const ok=!!task[4](t)&&saved&&seen;
     if(val("mode")!=="Guiado")score(ok);
     $("#feedback-ios").innerHTML=note(ok?"Configuración correcta y guardada."+(val("mode")==="Guiado"?" Inténtalo en Práctica para registrar el resultado.":""):val("mode")==="Examen"?"La misión no está completa.":!task[4](t)?"Revisa la interfaz y los parámetros con "+task[3]+".":!seen?"Ejecuta "+task[3]+" para comprobar el equipo.":"Falta guardar la configuración actual.",ok);
   });
   const preselect=tasks.findIndex(row=>row[5]===state.arg);if(preselect!==-1){$("#task").value=String(preselect);$("#mode").value="Práctica";}
   $("#task").onchange=$("#mode").onchange=setup;click("restart",setup);setup();
 };
})();
