"use strict";
(()=>{
 const {pages,state,host,heading,link,button,box,code,tag,sel,input,click,note,challenge,unitFor:id,val,e,download}=CC;
 const {num,mark,table}=CCUI;
 pages.wifi=()=>{
   const vl=num(2,8)*10,name="Atlas-"+vl,pass="Aula-"+vl+"-demo",score=challenge(id("5.10","1.6"),2);
   host.innerHTML=heading("Wireless · Controlador WLC",button("Nuevo perfil","new-wifi","ghost"))+
    box(`<h3>Conecta un portátil de la sede</h3><p>La red debe anunciar <b>${name}</b> en la VLAN ${vl} con WPA2 Personal, AES y la clave ficticia <b>${pass}</b>. El AP se gestiona desde el WLC y los canales 1 y 6 están ocupados. Usa un canal libre en el plan 1/6/11 de 2,4 GHz y un perfil de datos Silver. Hay DHCP en la VLAN ${vl}.</p><small>Utiliza solo los datos del ejercicio. Las claves del laboratorio no se almacenan.</small>`)+
    `<div class="cc-grid">${box(`<h3>WLC · Crear WLAN</h3>${mark("broadcast",false,"Habilitar WLAN")}${input("ssid","SSID","Atlas-Lab")}
     <div class="fields">${sel("vlan","VLAN",[1,vl,90],1)}${sel("channel","Canal",[1,6,11],6)}${sel("qos","QoS",["Gold","Silver","Bronze"])}</div>
     ${sel("auth","Security",["Open","WPA2 Personal · AES","WPA2 Enterprise"])}${input("psk","PSK de práctica","",63)}
     ${button("Aplicar perfil","apply")}<div id="applied"></div>`)}
     ${box(`<h3>Cliente · Laptop</h3>${input("client-ssid","SSID del cliente",name)}${input("client-psk","Clave de práctica","",63)}
      ${button("Conectar y verificar","connect")}<div id="wifi-result"></div>`)}</div>`;
   let cfg;
   click("apply",()=>{
     cfg={enabled:$("#broadcast").checked,ssid:val("ssid"),vlan:+val("vlan"),ch:+val("channel"),auth:val("auth"),key:val("psk"),qos:val("qos")};
     $("#applied").innerHTML=note("Perfil aplicado. Prueba la conexión desde el cliente.");$("#wifi-result").innerHTML="";
   });
   click("connect",()=>{
     if(!cfg){$("#wifi-result").innerHTML=note("Aplica primero el perfil del WLC.",false);return;}
     const bad=!cfg.enabled?"La WLAN está deshabilitada.":cfg.ssid!==name||cfg.ssid!==val("client-ssid")?"Comprueba el SSID en ambos extremos.":!cfg.auth.startsWith("WPA2 Personal")?"El perfil debe usar una PSK y AES.":cfg.key!==pass||cfg.key!==val("client-psk")?"Autenticación fallida. Revisa la clave de práctica.":cfg.vlan!==vl?"Asociación correcta, pero no llega ninguna oferta DHCP en esa VLAN.":cfg.ch!==11?"El cliente se conecta, pero el canal está ocupado.":cfg.qos!=="Silver"?"Hay conectividad. Ajusta el perfil QoS del diseño.":"";
     score(!bad);$("#wifi-result").innerHTML=note(bad||`Asociación y autenticación correctas. DHCP entregó 192.168.${vl}.15/24 con gateway 192.168.${vl}.1.`,!bad);
   });
   click("new-wifi",pages.wifi);
 };
 pages.services=()=>{
   const n=num(2,90),addr=`192.168.${n}`,srv=`10.0.${n}.8`;
   const tasks=[
    ["DHCP",id("4.6","1.7"),`R1 conecta ${addr}.0/24 por Gi0/0. El servidor ${srv} está detrás de Gi0/1. Completa la configuración de relay en la interfaz que recibe DHCP Discover.`,["interface","ip helper-address"],["Gi0/0",srv],["Gi0/1",""],`DHCP Discover en Gi0/0 → relay ${addr}.1 → ${srv}\nDHCP Offer · ${addr}.10/24\nDHCP Request → DHCP ACK`,"Los broadcasts del cliente llegan por Gi0/0. Indica la IP del servidor remoto en el helper."],
    ["DNS",id("4.3","4.4"),`El registro de intranet.example debe apuntar directamente a la IPv4 ${srv}. La resolución devuelve una dirección antigua. Elige el tipo y el valor.`,["Tipo de registro","Valor"],["A",srv],["AAAA","192.0.2.9"],`intranet.example. 300 IN A ${srv}`,"Un registro A entrega IPv4. AAAA contiene una IPv6."],
    ["NAT estática",id("4.1","4.3"),`Publica el servidor interno ${addr}.20 como 203.0.113.9 usando inside source static. Inside y outside ya están definidos.`,["Inside local","Inside global"],[`${addr}.20`,"203.0.113.9"],["",""],`ip nat inside source static ${addr}.20 203.0.113.9\nshow ip nat translations\nInside global      Inside local\n203.0.113.9        ${addr}.20`,"El host original es inside local. Su representación externa es inside global."],
    ["PAT",id("4.1","4.3"),`La ACL 1 identifica ${addr}.0/24. Todos los clientes deben compartir la IP de la WAN Gi0/1 por puerto. Completa ip nat inside source list 1 interface …`,["Interfaz exterior","Palabra clave"],["Gi0/1","overload"],["Gi0/0",""],`ip nat inside source list 1 interface Gi0/1 overload\nInside global         Inside local\n203.0.113.7:5001      ${addr}.10:5100\n203.0.113.7:5002      ${addr}.20:5100`,"overload permite distinguir por puertos flujos que comparten la dirección exterior."],
    ["SSH",id("4.8","4.1"),"Un router tiene usuario local, claves SSH y VTY habilitadas, sin AAA new-model. Limita las conexiones entrantes a SSH y autentica con cuentas locales.",["Comando de transporte VTY","Comando de autenticación"],["transport input ssh","login local"],["transport input all","login"],"line vty 0 4\n transport input ssh\n login local\nSesión de prueba SSH aceptada.","Separa el transporte permitido de la base de cuentas empleada para autenticar."],
    ["NTP",state.v?null:"4.2",`R1 debe sincronizar su reloj como cliente de ${srv}. Completa el parámetro de ntp server y el comando show que lista las asociaciones NTP.`,["Servidor","Comando show"],[srv,"show ntp associations"],["",""],`ntp server ${srv}\nR1# show ntp associations\n*~${srv}    stratum 2    reach 377`,"Usa la dirección del servidor y show ntp associations para consultar sus asociaciones."]
   ];
   host.innerHTML=heading("Servicios IP",button("Nuevos datos","service-new","ghost"))+box(`${sel("svc","Servicio",tasks.map((t,i)=>[i,t[0]]))}<div id="lab-svc"></div>`);
   function setup(){
     const [title,objective,desc,keys,expected,values,out,help]=tasks[+val("svc")];
     const score=objective?challenge(objective,2):()=>{};
     $("#lab-svc").innerHTML=`<h3>${title} · ${objective?"Objetivo "+objective:"Práctica complementaria"}</h3><p>${desc}</p><div class="fields">${keys.map((k,i)=>input("field"+i,k,values[i])).join("")}</div><div class="cr">${button("Probar configuración","test-service")}${button("Pista","help-service","ghost")}</div><div id="result-svc"></div>`;
     click("help-service",()=>$("#result-svc").innerHTML=note(help));
     click("test-service",()=>{
       const wrong=expected.findIndex((x,i)=>CCModel.norm(val("field"+i)).replace("gigabitethernet","gi")!==CCModel.norm(x));
       score(wrong<0);$("#result-svc").innerHTML=wrong<0?note("Configuración correcta. "+help)+code(out):note("Revisa «"+keys[wrong]+"». "+help,false);
     });
   }
   const preselect=tasks.findIndex(row=>row[1]===state.arg);if(preselect!==-1)$("#svc").value=String(preselect);
   $("#svc").onchange=setup;click("service-new",pages.services);setup();
 };
 pages.automation=()=>{
   const v=num(3,9)*10,down=num(0,1)?"SW1":"SW2";
   const json={interfaces:[{name:"Gi0/1",status:"up",vlan:10},{name:"Gi0/2",status:"down",vlan:v}]};
   const scoreA=challenge(id("6.5","5.3"),1),scoreB=challenge(id("6.6","5.5"),2),scoreC=challenge(id("6.4","5.1"),3);
   host.innerHTML=heading("Automatización e IA")+box(`<h3>1 · REST y JSON</h3><p>Consulta /interfaces sin modificar los datos e identifica la VLAN de la interfaz caída. La API y el inventario son locales y simulados.</p>
   <div class="fields">${sel("verb","HTTP",["PATCH","POST","GET","DELETE"])}${button("Enviar solicitud","get-json")}</div><div id="response"></div><div class="fields">${input("json-vlan","VLAN de la interfaz down","",4)}${button("Comprobar","read-json")}</div><div id="api-result"></div>`)+
   box(`<h3>2 · Ansible</h3><p>El inventario contiene switches (SW1, SW2) y routers (R1). Consulta el estado de las interfaces de todos los switches para encontrar el que tiene Gi0/2 down.</p>
   <div class="fields">${sel("group","hosts",["routers","switches","all"])}${sel("op","ios_command",["show clock","show ip interface brief","show vlan brief"])}</div><div id="play"></div>
   ${button("Ejecutar en simulación","play-run")}<div id="play-log"></div><div class="fields">${sel("failed","Equipo afectado",["R1","SW1","SW2"])}${button("Verificar diagnóstico","play-grade")}</div><div id="play-result"></div>`)+
   box(`<h3>3 · Revisión de una recomendación de IA</h3><p>Un trunk transporta las VLAN 10 y 20. Se debe habilitar también la ${v}, manteniendo las dos anteriores. Un asistente propuso la siguiente orden en la interfaz.</p>${code("switchport trunk allowed vlan "+v)}
   ${sel("ai","Decisión",["Aprobar sin cambios","Pedir evidencia y añadir sin reemplazar","Desactivar el trunk"])}
   ${input("ai-cmd","Orden segura para cumplir el cambio")}
   ${button("Evaluar","ai-check")}<div id="ai-result"></div><small>Caso simulado. El navegador no envía información a servicios de IA.</small>`);
   let fetched=false,ran=false;
   click("get-json",()=>{fetched=val("verb")==="GET";$("#response").innerHTML=fetched?code("200 OK\n"+JSON.stringify(json,null,2)):note("El método seleccionado solicita una operación de escritura. La tarea solo autoriza consultar.",false);});
   click("read-json",()=>{const ok=fetched&&val("json-vlan").trim()===String(v);scoreA(ok);$("#api-result").innerHTML=note(ok?"Correcto. interfaces[1].vlan contiene el valor.":"Solicita una lectura y localiza el objeto con status down.",ok);});
   function play(){
     ran=false;$("#play-log").innerHTML=$("#play-result").innerHTML="";
     $("#play").innerHTML=code(`- hosts: ${val("group")}\n  gather_facts: false\n  tasks:\n    - cisco.ios.ios_command:\n        commands:\n          - ${val("op")}`);
   }
   $("#group").onchange=$("#op").onchange=play;play();
   click("play-run",()=>{
     const nodes=val("group")==="all"?["R1","SW1","SW2"]:val("group")==="routers"?["R1"]:["SW1","SW2"];
     ran=val("group")==="switches"&&val("op")==="show ip interface brief";
     $("#play-log").innerHTML=code(nodes.map(n=>`${n} | OK\n`+(val("op")==="show clock"?"14:30:00 UTC":val("op")==="show vlan brief"?n==="R1"?"No disponible":`10 active\n${v} active`:`Gi0/1   up    up\nGi0/2   ${n===down?"down  down":"up    up"}`)).join("\n"));
   });
   click("play-grade",()=>{const ok=ran&&val("failed")===down;scoreB(ok);$("#play-result").innerHTML=note(ok?"Correcto. El playbook consultó solo switches y encontró la interfaz caída.":"Ejecuta el playbook en el grupo exacto y compara el estado de Gi0/2.",ok);});
   click("ai-check",()=>{const ok=$("#ai").selectedIndex===1&&CCModel.norm(val("ai-cmd"))===`switchport trunk allowed vlan add ${v}`;scoreC(ok);$("#ai-result").innerHTML=note(ok?"Correcto. Comprueba después la lista con show interfaces trunk y valida el tráfico de las tres VLAN.":"La orden propuesta reemplazaría la lista de VLAN. Emplea el modificador add para conservar las actuales.",ok);});
 };
})();
(()=>{
 const {pages,state,host,heading,link,button,box,code,tag,sel,input,click,note,challenge,unitFor:id,val,e,download}=CC;
 const {num,mark,table,diagram}=CCUI;
 // PCAP Ethernet II en little endian. Se generan peticiones y respuestas ARP e ICMP con direcciones de laboratorio.
 function capture(n,ttl,remote){
   const A=[2,0,0,0,0,10],B=[2,0,0,0,0,11],F=Array(6).fill(255),Z=Array(6).fill(0);
   const src=[192,168,n,10],next=[192,168,n,remote?1:11],dst=remote?[198,51,100,20]:next;
   const word=x=>[(x>>>8)&255,x&255],le=x=>[x&255,(x>>>8)&255,(x>>>16)&255,(x>>>24)&255];
   function checksum(bytes){
     let sum=0;for(let i=0;i<bytes.length;i+=2)sum+=bytes[i]*256+(bytes[i+1]||0);
     while(sum>65535)sum=(sum>>>16)+(sum&65535);
     return word(~sum);
   }
   function echo(reply){
     const body=[reply?0:8,0,0,0,0,4,0,1,...Array.from({length:18},(_,i)=>65+i)];
     body.splice(2,2,...checksum(body));
     const ip=[69,0,...word(20+body.length),0,11,64,0,reply?remote?63:64:ttl,1,0,0,...(reply?dst:src),...(reply?src:dst)];
     ip.splice(10,2,...checksum(ip));
     return [...(reply?A:B),...(reply?B:A),8,0,...ip,...body];
   }
   const frames=[
     [...F,...A,8,6,0,1,8,0,6,4,0,1,...A,...src,...Z,...next,...Array(18).fill(0)],
     [...A,...B,8,6,0,1,8,0,6,4,0,2,...B,...next,...A,...src,...Array(18).fill(0)],
     echo(false),echo(true)];
   const file=[212,195,178,161,2,0,4,0,...le(0),...le(0),...le(65535),...le(1)];
   frames.forEach((f,i)=>file.push(...le(1770000000),...le(i*4000),...le(f.length),...le(f.length),...f));
   const hex=n=>n.toString(16).padStart(2,"0"),mac=a=>a.map(hex).join(":");
   const packets=frames.map((f,i)=>{
     const arp=f[13]===6,src=f.slice(arp?28:26,arp?32:30).join("."),dst=f.slice(arp?38:30,arp?42:34).join(".");
     return {i,proto:arp?"ARP":"ICMP",src,dst,bytes:f.map(hex).join(" "),len:f.length,summary:["Who has "+dst+"?","Reply · "+src,"Echo Request","Echo Reply"][i],
       fields:`Ethernet II · ${mac(f.slice(6,12))} → ${mac(f.slice(0,6))}\nEtherType 0x${hex(f[12])}${hex(f[13])}\n${arp?"ARP opcode "+f[21]:`IPv4 TTL ${f[22]} · Protocol ${f[23]} · ICMP Type ${f[34]}`}\n${src} → ${dst}`};
   });
   return {packets,file:new Uint8Array(file),src:src.join("."),next:next.join("."),dst:dst.join(".")};
 }
 pages.capture=()=>{
   const n=num(10,90),ttl=num(48,64),remote=Math.random()<.6,c=capture(n,ttl,remote),score=challenge(id("1.10","2.4"),1);
   host.innerHTML=heading("Wireshark · Captura de un ping",button("Nueva captura","newcap","ghost"))+
    box(`<div class="cr"><h3>Vista desde PC-A</h3>${button("Descargar .pcap","download","ghost")}</div><p>PC-A tiene ${c.src}/24 y gateway 192.168.${n}.1. Su caché ARP está vacía. Observa el ping a ${c.dst}. Selecciona una fila para ver sus bytes y cabeceras.</p>
    <div class="fields">${input("filter","Filtro de visualización simplificado","")}${button("Filtrar","apply-filter")}</div>
    <small>Prueba arp, icmp, icmp.type == 8, ip.addr == ${c.src} o arp.opcode == 2.</small><div id="packets"></div><div id="packet"></div>`)+
    box(`<h3>Identifica el primer salto</h3><p>¿Por qué IPv4 pregunta el ARP Request y qué TTL tiene el Echo Request al salir de PC-A?</p>
    <div class="fields">${input("arp-target","IP consultada")}${input("ttl","TTL inicial","",3)}${button("Comprobar","check-cap")}</div><div id="pcap-result"></div><a class="link" href="packet-analyzer.html">Más tramas de DNS, TCP y VLAN →</a>`);
   function filter(){
     const q=CCModel.norm(val("filter")).replaceAll(" ","");
     const matched=c.packets.filter(p=>!q||q===p.proto.toLowerCase()||p.i<2&&q==="arp.opcode=="+(p.i+1)||p.i>=2&&["ip","icmp.type=="+(p.i===2?8:0),"ip.addr=="+p.src,"ip.addr=="+p.dst].includes(q));
     $("#packets").innerHTML=matched.length?table(["N.º","Tiempo","Origen","Destino","Protocolo","Bytes","Detalle"],matched.map(p=>[p.i+1,(p.i*.004).toFixed(3),p.src,p.dst,p.proto,p.len,`<button class="link" data-frame="${p.i}">${p.summary}</button>`])):note("Sin coincidencias. Revisa el filtro o bórralo para ver las cuatro tramas.",false);
     function select(p){
       $("#packet").innerHTML=!p?"":code("Frame "+(p.i+1)+" · "+p.len+" bytes\n"+p.fields+"\n\n"+p.bytes.match(/.{1,48}/g).join("\n"));
       $$("[data-frame]").forEach(b=>b.closest("tr").classList.toggle("chosen",+b.dataset.frame===p?.i));
     }
     $$("[data-frame]").forEach(b=>b.closest("tr").onclick=()=>select(c.packets[+b.dataset.frame]));
     select(matched[0]);
   }
   click("apply-filter",filter);click("newcap",pages.capture);click("download",()=>download("Atlas-ARP-ICMP.pcap",c.file,"application/vnd.tcpdump.pcap"));
   click("check-cap",()=>{
     const ok=val("arp-target").trim()===c.next&&+val("ttl")===ttl;score(ok);
     $("#pcap-result").innerHTML=note(ok?(remote?"El destino está fuera del /24. La MAC del gateway permite enviar el primer frame.":"Es un destino local. ARP consulta directamente la IP del host de destino.")+" TTL de salida "+ttl+".":"Revisa el campo target del primer ARP y la cabecera IPv4 de la solicitud ICMP.",ok);
   });
   filter();
 };
 pages.fault=()=>{
   const targets=state.v?["2.2","2.1","1.6","1.1"]:["2.1","2.2","1.10","1.4"];
   const v=num(2,8)*10,error=targets.includes(state.arg)?targets.indexOf(state.arg):num(0,3),addr=`192.168.${v}`,mode=["VLAN de acceso","Lista del trunk","Gateway de PC-B","Puerto apagado"];
   const solutions=[`switchport access vlan ${v}`,`switchport trunk allowed vlan add ${v}`,addr+".1","no shutdown"];
   const score=challenge(id(["2.1","2.2","1.10","1.4"][error],["2.2","2.1","1.6","1.1"][error]),3);
   const outputs=[
     ["PC-B · ipconfig",`IPv4 ${addr}.12/24\nGateway ${addr}.${error===2?254:1}`],
     ["SW2 · show vlan brief",`${v}   USERS   active   ${error===0?"":"Fa0/1"}\n${v+1}   DATA    active   ${error===0?"Fa0/1":""}`],
     ["SW2 · show interfaces trunk",`Gi0/1  on    802.1q    trunking\nVlans allowed: ${error===1?"10":"10,"+v}`],
     ["SW2 · show ip interface brief",`Fa0/1   unassigned   ${error===3?"administratively down   down":"up    up"}\nGi0/1   unassigned   up    up`],
     ["PC-B · ping "+addr+".1",error===2?"Reply from "+addr+".1":"Request timed out"],
     ["SW2 · show logging",error===3?"%LINK-5-CHANGED: Interface FastEthernet0/1, changed state to administratively down":"Sin cambios de enlace recientes."]
   ];
   host.innerHTML=heading("Troubleshooting",button("Nuevo incidente","fault-new","ghost"))+
     box(`<h3>La sucursal perdió acceso al servidor</h3><p>PC-B se conecta a Fa0/1 de SW2 en la VLAN ${v}. El trunk Gi0/1 debe transportar las VLAN 10 y ${v} hacia SW1. R1 es el gateway ${addr}.1/24. El servidor 10.20.0.8 y el resto de la red funcionan. Hay una sola falla. Revisa las evidencias y aplica la reparación.</p>
     <div class="cc-flow"><span>PC-B</span><span>SW2</span><span>SW1</span><span>R1</span><span>Servidor</span></div>`)+
     `<div class="cc-grid">${box(`<h3>Recoge evidencias</h3>${sel("evidence","Prueba",outputs.map(([k],i)=>[i,k]))}${button("Ejecutar","test-fault")}<div id="log"></div>`)}
     ${box(`<h3>Repara la red</h3>${sel("why","Causa probable",mode.map((k,i)=>[i,k]))}${input("fix","Comando completo en la interfaz afectada o IP correcta del gateway")}
     <div class="cr">${button("Aplicar y probar ping","repair")}${button("Pista","clue","ghost")}</div><div id="repaired"></div>`)}</div>
     <a class="link" href="diagnostico.html">Practicar con fallas combinadas →</a>`;
   let tried=0;
   click("test-fault",()=>{tried++;$("#log").innerHTML=code(outputs[+val("evidence")].join("\n"));});
   click("fault-new",pages.fault);
   click("clue",()=>$("#repaired").innerHTML=note("Distingue una falla de acceso local de una de gateway. Conserva las demás VLAN si necesitas usar add en el trunk."));
   click("repair",()=>{
     if(!tried){notify("Recoge primero una evidencia.");return;}
     const ok=+val("why")===error&&CCModel.norm(val("fix"))===solutions[error];score(ok);
     $("#repaired").innerHTML=note(ok?"Reply from 10.20.0.8 · Restableciste la conexión. La causa era "+mode[error]+".":"Request timed out. Comprueba la causa y el valor exacto de la corrección.",ok);if(ok)$("#repair").disabled=true;
   });
 };
})();
(()=>{
 const {pages,state,host,heading,link,button,box,code,tag,sel,input,click,note,challenge,unitFor:id,val,e,download}=CC;
 const {num,mark,table}=CCUI;
 pages.pt=()=>{
   const n=CCUI.num(2,8)*10,net=`192.168.${n}`,lan=`192.168.${n+1}`;
   const peers=(a,b)=>`En PC-A configura ${net}.10/24 y gateway ${net}.1. En PC-B configura ${lan}.10/24 y gateway ${lan}.1. Usa la máscara 255.255.255.0 en ambas PC.`;
   const base=`enable\nconfigure terminal\n`,access=`vlan ${n}\n name VENTAS\nexit\ninterface fa0/1\n switchport mode access\n switchport access vlan ${n}\n no shutdown\nexit\n`;
   const trunk=`interface gi0/1\n switchport mode trunk\n switchport trunk allowed vlan ${n}\n no shutdown\nend`;
   const router=(i,ospf=false)=>base+`interface gi0/0\n ip address ${i===1?net:lan}.1 255.255.255.0\n no shutdown\nexit\ninterface gi0/1\n ip address 10.0.0.${i} 255.255.255.252\n no shutdown\nexit\n`+(ospf?`router ospf 10\n router-id ${Array(4).fill(i).join(".")}\n network 10.0.0.0 0.0.0.3 area 0\n network ${i===1?net:lan}.0 0.0.0.255 area 0\n passive-interface gi0/0\nend`:`ip route ${i===1?lan:net}.0 255.255.255.0 10.0.0.${3-i}\nend`);
   const cable=`Coloca dos routers 2911. Interconecta sus Gi0/1. Conecta PC-A a Gi0/0 de R1 y PC-B a Gi0/0 de R2. Usa conexión automática para los cables.`;
   const pt=[
    ["Trunk entre dos switches",`Transporta la VLAN ${n} entre dos switches 2960.`,[`Conecta PC-A a Fa0/1 de SW1 y PC-B a Fa0/1 de SW2. Une Gi0/1 de ambos switches.`,`Configura ${net}.10/24 en PC-A y ${net}.20/24 en PC-B. Ambos hosts están en la misma VLAN y no requieren gateway.`,`Crea VENTAS en ambos equipos, configura los accesos y permite solo la VLAN ${n} en el trunk.`],{"SW1 y SW2":base+access+trunk},["show interfaces trunk","show vlan brief"],`ping ${net}.20`,[/Gi(?:gabitEthernet)?0\/1[^\n]*trunking/i,new RegExp(`\\b${n}\\s+VENTAS\\s+active\\s+Fa(?:stEthernet)?0/1`,"i")],"Cambia temporalmente la VLAN permitida en un solo extremo del trunk. Comprueba el efecto y restáurala."],
    ["Router-on-a-stick",`Comunica VLAN ${n} y ${n+1} con subinterfaces.`,["Conecta PC-A a Fa0/1 y PC-B a Fa0/2 de un 2960. Enlaza Gi0/1 del switch con Gi0/0 de un router 2911.",peers(),`Configura accesos, un trunk y las dos subinterfaces con dot1Q. `],{SW1:base+access+`vlan ${n+1}\nexit\ninterface fa0/2\n switchport mode access\n switchport access vlan ${n+1}\nexit\ninterface gi0/1\n switchport mode trunk\n switchport trunk allowed vlan ${n},${n+1}\nend`,R1:base+`interface gi0/0\n no shutdown\nexit\n`+[n,n+1].map(v=>`interface gi0/0.${v}\n encapsulation dot1Q ${v}\n ip address 192.168.${v}.1 255.255.255.0\nexit`).join("\n")+"\nend"},["show ip interface brief"],`ping ${lan}.10`,[n,n+1].map(x=>new RegExp(`0/0\\.${x}\\s+192\\.168\\.${x}\\.1[^\\n]*up\\s+up`,"i")),"Modifica el encapsulation dot1Q de una sola subinterfaz y analiza por qué deja de responder su gateway."],
    ...[false,true].map(ospf=>[ospf?"OSPFv2 en área 0":"Rutas estáticas simétricas",ospf?"Forma una adyacencia y aprende la LAN remota.":"Instala una ruta de ida y otra de retorno.",[cable,peers(),`Usa 10.0.0.0/30 entre R1 (.1) y R2 (.2). ${ospf?"Anuncia ambas LAN por OSPF en área 0.":"Configura en cada router el next hop del otro extremo."}`],{R1:router(1,ospf),R2:router(2,ospf)},ospf?["show ip ospf neighbor","show ip route"]:["show ip route"],`ping ${lan}.10`,[new RegExp(`(?:^|\\n)\\s*${ospf?"O":"S"}\\s+192\\.168\\.${n+1}\\.0(?:/24)?[^\\n]*via 10\\.0\\.0\\.2`,"i"),...(ospf?[/2\.2\.2\.2[^\n]*FULL/i]:[])],ospf?"Cambia el área del enlace en R2, espera la convergencia y comprueba el estado de los vecinos.":"Retira la ruta de retorno en R2. Comprueba por qué se necesita una ruta en ambos sentidos."])
   ];
   host.innerHTML=heading("Packet Tracer · Guías de laboratorio",button("Variar direcciones","new-pt","ghost"))+
    box(`${sel("pt-case","Práctica",pt.map((p,i)=>[i,p[0]]))}<div id="pt-guide"></div>`)+
    box(`<h3>Comprobar evidencias</h3><p>Pega únicamente las salidas solicitadas del laboratorio. La revisión busca interfaces, rutas o vecinos y una respuesta del ping. El contenido se procesa en esta página y no se guarda.</p>
    <label class="field">Salidas de Packet Tracer<textarea id="pt-out" maxlength="24000" rows="6" spellcheck="false"></textarea></label>${button("Revisar evidencias","pt-check")}<div id="pt-result"></div>`);
   function setup(){
     const j=+val("pt-case"),[name,goal,steps,devices,shows,ping,checks,fault]=pt[j];
     const instructions=`En ${j===0?"SW1":"R1"} ejecuta ${shows.join(" y ")}. Desde PC-A ejecuta ${ping}. Espera a que los puertos estén activos y repite el ping si se estaba resolviendo ARP.`;
     const codeBlocks=Object.entries(devices);
     $("#pt-out").value="";$("#pt-result").innerHTML="";
     $("#pt-guide").innerHTML=`<h2>${name}</h2><p>${goal}</p><ol>${steps.map(x=>`<li>${x}</li>`).join("")}</ol><p>${instructions}</p>
       <details class="cc-detail"><summary>Configuración de referencia</summary>${codeBlocks.map(([k,s])=>`<h3>${k}</h3>${code(s)}`).join("")}</details>
       ${note("Falla propuesta · "+fault)}<div class="cc-actions">${button("Descargar guía .txt","dl-guide")} ${button("Descargar comandos .txt","dl-config","ghost")}</div>
       <small>Construye la topología en Packet Tracer y guarda tu propio archivo .pkt. Las guías incluyen comandos para introducir en cada equipo.</small>`;
     const txt=codeBlocks.map(([k,s])=>"! "+k+"\n"+s).join("\n\n"),filename="Atlas-PT-0"+(j+1);
     click("dl-guide",()=>download(filename+".txt",[name,goal,...steps.map((s,i)=>`${i+1}. ${s}`),instructions,fault,"Configuración de referencia",txt].join("\n\n")));
     click("dl-config",()=>download(filename+"-IOS.txt",txt));
     click("pt-check",()=>{
       const s=val("pt-out"),ok=checks.every(re=>re.test(s)),ip=ping.split(" ")[1].replaceAll(".","\\.");
       const reply=new RegExp(`(?:reply from|respuesta desde)\\s+${ip}[^\\n]*ttl\\s*[=:]\\s*\\d+`,"i").test(s);
       $("#pt-result").innerHTML=note(!ok?"No se reconocen todas las evidencias de "+shows.join(" y ")+". Comprueba la configuración y los nombres de puerto.":!reply?"Se reconocen los comandos show. Falta una respuesta del destino con TTL.":"Se reconocen las evidencias y el ping. Guarda el .pkt y ensaya la falla propuesta.",ok&&reply);
       if(ok&&reply){CC.save("pt"+j,{date:CC.day()});Actividad.evento("ccna-pt-"+j,"Packet Tracer");}
     });
   }
   $("#pt-case").onchange=setup;click("new-pt",pages.pt);setup();
 };
})();
