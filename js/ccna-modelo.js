"use strict";
// Escenarios reproducibles. La sesión guarda semillas y respuestas en vez de copiar enunciados.
const CCModel=(()=>{
 const versions=[
  {label:"1.1",limits:[13,9,5,9,10,7],weights:[20,20,25,10,15,10],names:["Network Fundamentals","Network Access","IP Connectivity","IP Services","Security Fundamentals","Automation and Programmability"]},
  {label:"2.0",limits:[7,5,4,7,6],weights:[25,25,20,20,10],names:["Network Infrastructure and Connectivity","Switching and Network Access","IP Routing","Network Services and Security","AI, Network Operations and Management"]}
 ];
 const titles=[
  [],[
  ["Interfaces y cableado","VM, hypervisors y contenedores","Diagnóstico de IPv4","Diagnóstico de IPv6","Radio, bandas y seguridad","Cliente LAN y WLAN","DHCPv4 y relay"],
  ["Trunks, SVI y EtherChannel","Puertos de acceso y PoE","Validación con CDP y LLDP","Diagnóstico de conectividad","Rapid PVST+ y protección"],
  ["Routing table y decisión de salida","Rutas estáticas IPv4 e IPv6","OSPFv2 y OSPFv3","Estado de HSRP y VRRP"],
  ["Usuarios locales y AAA","SCP y SFTP","NAT y PAT","Registros DNS","VPN IPsec","Listas de acceso IPv4","Seguridad de capa 2"],
  ["IA en operaciones","Instrucciones para IA","Modelos de gestión","SNMP","Ansible","Eventos syslog"]]];
 const levels=["Comprender","Interpretar","Configurar","Diagnosticar"];
 function rng(seed){let x=seed>>>0;return n=>{x=(Math.imul(1664525,x)+1013904223)>>>0;return Math.floor(n*x/4294967296);};}
 function mix(a,r){a=[...a];for(let i=a.length-1;i>0;i--){const j=r(i+1);[a[i],a[j]]=[a[j],a[i]];}return a;}
 function course(v){
   return versions[v].names.map((name,i)=>({name,weight:versions[v].weights[i],units:Array.from({length:versions[v].limits[i]},(_,j)=>{
     const id=`${i+1}.${j+1}`,rows=CCItems.filter(t=>t[v]===id);
     return {id,name:titles[v][i]?.[j]||rows[0][2],rows,lab:rows[0][3]};
   })}));
 }
 function item(v,index,seed){
   const row=CCItems[index],r=rng(seed);
   const [one,two,title,lab,en,es,a,x,b,y,c,z]=row;
   const base={id:row[v],title,lab,index,seed};
   function make(type,en,es,choices,why,level=1,extra=""){
     const order=mix(choices.map((_,i)=>i),r);
     if(type==="match"&&order.every((x,i)=>i===x))order.push(order.shift());
     return {...base,type,en,es,choices,why,level,extra,order};
   }
   const n=10+r(180),vl=20+r(50),host=2+r(60),ip=`10.${n}.4`,p=26+r(4),block=2**(32-p),lo=(1+r(256/block-1))*block;
   const cli=(en,es,cmd,ex,extra)=>make("cli",en,es,[cmd],[ex],2,extra);
   const match=(en,es,terms,choices,why)=>make("match",en,es,choices,why,1,terms);
   const multi=(en,es,opts,why)=>make("multi",en,es,opts,why,1);
   if(index>=63)return make("one",en,es,[a,b,c],[x,y,z],/diagnóstico|falla|caída|incorrecta|antes de|propuesta/i.test(es)?3:1);
   if(one==="1.6"){
     const addr=`${ip}.${lo+1+r(block-2)}/${p}`;
     return make("one",`Which subnet contains host ${addr}?`,`¿A qué subred pertenece el host ${addr}?`,
       [lo,lo-block,(lo+block)%256].map(q=>`${ip}.${q}/${p}`),
       [`El salto es ${block}. El bloque va de ${lo} a ${lo+block-1}.`,`El bloque anterior termina en ${lo-1}.`,`Ese bloque empieza en ${(lo+block)%256} y no contiene el host.`]);
   }
   if(one==="1.8"){
     const pref=`2001:db8:${n}:${vl}`;
     return make("one",`Which address shares the /64 of ${pref}::${host}?`,`¿Qué dirección comparte el /64 de ${pref}::${host}?`,
       [`${pref}::99`,`2001:db8:${n}:${vl+1}::1`,`2001:db8:${n+1}:${vl}::1`],[x,"El cuarto hexteto cambia, así que pertenece a otro /64.",z]);
   }
   if(one==="1.5")return multi("Select two services provided by TCP.","Elige dos servicios de TCP.",["In-order delivery","Retransmission","Message boundary preservation","Layer 2 switching"],[x,"La pérdida puede provocar el reenvío de bytes.","TCP presenta un flujo continuo y no conserva los límites de cada escritura.","Es una función de enlace."]);
   if(one==="2.1"&&seed%2===0)return cli(`Fa0/1 is already in access mode. Assign it to existing VLAN ${vl} in one command.`,`Fa0/1 ya es de tipo access. Asígnalo a la VLAN ${vl}, que ya existe, con un comando.`,`switchport access vlan ${vl}`,"El comando asigna la VLAN de datos a la interfaz seleccionada.","SW1(config-if)#");
   if(one==="2.2"&&seed%2===0)return cli(`A trunk only allows VLANs 10 and 15. Add VLAN ${vl} without replacing its current list.`,`Un trunk solo permite las VLAN 10 y 15. Agrega la VLAN ${vl} sin reemplazar la lista actual.`,`switchport trunk allowed vlan add ${vl}`,"El modificador add conserva las VLAN ya permitidas.","SW1(config-if)#");
   if(one==="2.5"){
     const sw=mix(["SW1","SW2","SW3"],r);
     const t=`${sw[1]} 32768 · ${sw[2]} 40960 · ${sw[0]} 8192`;
     return make("one",`All switches share VLAN ${vl}. Given these priorities, which becomes root? ${t}`,`Los switches comparten la VLAN ${vl}. Con estas prioridades, ¿cuál es el root? ${t}`,sw,[x,y,z]);
   }
   if(one==="2.4"&&seed%2===0)return multi("Select the two LACP combinations that negotiate a channel on compatible links.","Elige las dos combinaciones LACP que negocian un canal con enlaces compatibles.",["active / passive","active / active","passive / passive","active / on"],[x,"Ambos extremos inician negociación.",y,z]);
   if(one==="3.1"){
     const cost=25+r(60);
     return make("one",`R1 shows O ${ip}.0/24 [110/${cost}] via 10.0.0.2. What is the route metric?`,`R1 muestra O ${ip}.0/24 [110/${cost}] via 10.0.0.2. ¿Cuál es la métrica?`,[cost,110,24].map(String),["El segundo valor es el costo de OSPF.",y,z]);
   }
   if(one==="3.2"){
     const d=[host,host+64,host+128,host+192][r(4)],addr=ip+"."+d;
     return make("one",`Which next hop does R1 use for ${addr}?`,`¿Qué next hop usará R1 para ${addr}?`,
       [d<64?"R3":"R2",d<64?"R2":"R3","R4"],[d<64?"El /26 cubre 0–63 y es la coincidencia más larga.":"El /24 coincide y el /26 solo incluye 0–63.",d<64?"El /24 es menos específico.":"El /26 no contiene el destino.","La ruta por defecto se usa cuando no existe una coincidencia más larga."],1,
       `S* 0.0.0.0/0 via R4\nS  ${ip}.0/24 [1/0] via R2\nO  ${ip}.0/26 [110/20] via R3`);
   }
   if(one==="3.3"&&seed%2===0)return cli(`Configure a floating static route for ${ip}.0/24 via 10.0.0.2 with AD 150.`,`Configura una ruta estática de respaldo a ${ip}.0/24 vía 10.0.0.2 con AD 150.`,`ip route ${ip}.0 255.255.255.0 10.0.0.2 150`,x,"R1(config)#");
   if(one==="3.4"&&seed%2===0)return multi(`Select two OSPF settings that must match for neighbors on the same Ethernet link.`,`Elige dos parámetros que deben coincidir para ser vecinos OSPF en el mismo segmento Ethernet.`,["Area ID","Hello and dead intervals","Process ID","Router ID"],[x,"Los intervalos de hello y dead deben ser compatibles.",z,y]);
   if(one==="4.6")return cli(`The DHCP server is ${ip}.8. Configure its relay on the client interface.`,`El servidor DHCP está en ${ip}.8. Configura el relay en la interfaz de los clientes.`,`ip helper-address ${ip}.8`,x,"R1(config-if)#");
   if(one==="4.3")return match("Match each DNS record to its function.","Asocia el registro DNS con su función.",["A","AAAA","MX"],["IPv4 address","IPv6 address","Mail exchanger"],["A devuelve una IPv4.","AAAA devuelve una IPv6.","MX identifica el servidor de correo."]);
   if(one==="5.8")return match("Match the AAA functions.","Relaciona las funciones de AAA.",["Authentication","Authorization","Accounting"],["Identity","Permissions","Activity log"],[y,x,z]);
   if(one==="5.7")return match("Match the Layer 2 controls.","Relaciona cada control con lo que verifica.",["DHCP snooping","DAI","Port Security"],["DHCP offers","ARP bindings","Allowed MACs"],[x,y,z]);
   if(one==="5.6"){
     const port=r(2)?443:80,t=r(2)?port:22,order=r(2);
     const extra=(order?`deny tcp any host ${ip}.9 eq ${port}\npermit ip any any`:`permit ip any any\ndeny tcp any host ${ip}.9 eq ${port}`);
     const verdict=order&&t===port?"Deny":"Permit";
     return make("one",`An inbound ACL is shown. What happens to TCP traffic to ${ip}.9 port ${t}?`,`Una ACL de entrada recibe TCP para ${ip}.9 al puerto ${t}. ¿Qué acción toma?`,[verdict,verdict==="Deny"?"Permit":"Deny","Implicit deny"],[`Coincide la línea ${order&&t!==port?2:1}. Se aplica ${verdict} y se deja de buscar.`,x,z],3,extra);
   }
   if(one==="6.5")return match("Match each HTTP method to its purpose.","Asocia cada método HTTP con su finalidad.",["GET","PATCH","DELETE"],["Read","Partial update","Delete"],[x,z,y]);
   if(one==="6.6"&&seed%2===0)return multi("Select two configuration management or infrastructure as code tools.","Selecciona dos herramientas de gestión de configuración o infraestructura como código.",["Ansible","Terraform","SNMP","Syslog"],[x,y,z,"Syslog distribuye mensajes de eventos."]);
   return make("one",en,es,[a,b,c],[x,y,z],/falla|primero|revisa|problema|adyacencia|errores|antigua|aún|colisiones|corregir|exced|incorrect|distint|desviaciones/.test(es)?3:0);
 }
 const norm=s=>String(s??"").trim().toLowerCase().replace(/\s+/g," ");
 function correct(q,a){
   if(q.type==="cli")return norm(a)===norm(q.choices[0]);
   if(q.type==="one")return a===0;
   if(!Array.isArray(a))return false;
   return q.type==="multi"?a.length===2&&a.includes(0)&&a.includes(1):a.length===q.choices.length&&a.every((x,i)=>x===i);
 }
 function generate(v,mode,seed,priority=[]){
   const r=rng(seed),all=CCItems.map((_,i)=>i).filter(i=>CCItems[i][v]!=="-"),version=versions[v];
   const pool=mix(all,r).sort((a,b)=>{
     const rank=i=>{const j=priority.indexOf(CCItems[i][v]);return j===-1?999:j;};
     return rank(a)-rank(b);
   });
   let chosen=[];
   if(["mock","diagnostic"].includes(mode)){
     const slots=mode==="mock"?40:20;
     version.weights.forEach((w,d)=>{
       const list=pool.filter(i=>+CCItems[i][v].split(".")[0]===d+1);
       const unique=[...new Set(list.map(i=>CCItems[i][v]))].map(id=>list.find(i=>CCItems[i][v]===id));
       const rows=[...unique,...list.filter(i=>!unique.includes(i))];
       if(mode==="mock"){
         // Forzar al menos una tarea de cada formato sin alterar los pesos del dominio.
         const needed=i=>i<63&&["5.7","3.4","3.3"].includes(CCItems[i][0]);
         rows.sort((a,b)=>+needed(b)-+needed(a));
       }
       const variants=rows.filter(i=>i<63&&["1.6","1.8","2.1","2.2","2.5","3.1","3.2","3.3","4.6","5.6"].includes(CCItems[i][0]));
       for(let j=0;j<w*slots/100;j++)chosen.push(rows[j]??variants[(j-rows.length)%variants.length]);
     });
   }else if(mode==="daily"){
     const ids=new Set();
     for(const i of pool)if(!ids.has(CCItems[i][v])&&ids.size<5){ids.add(CCItems[i][v]);chosen.push(i);}
   }else if(mode==="review"){
     chosen=priority.map(id=>pool.find(i=>CCItems[i][v]===id)).filter(i=>i!==undefined).slice(0,20);
   }else chosen=[pool[0]];
   const used=new Set();
   return mix(chosen,r).map(i=>{
     let s,q;
     for(let k=0;k<40;k++){s=r(1e9);if(mode==="mock"&&["3.4","3.3"].includes(CCItems[i][0]))s-=s%2;q=item(v,i,s);if(!used.has(q.en+q.extra))break;}
     used.add(q.en+q.extra);return [i,s];
   });
 }
 return {versions,levels,course,item,generate,correct,mix,rng,norm};
})();
