"use strict";
// Red de práctica cerrada. Los comandos operan sobre una copia de la topología de Network Lab.
const Casos=(()=>{
 const R=typeof module!=="undefined"?require("./net-core.js"):RedLab;
 const probes={
   pcA:["a","ipconfig"],pcB:["b","ipconfig"],lan:["sw","show vlan brief"],trunk:["sw","show interfaces trunk"],
   ports:["sw","show ip interface brief"],swcfg:["sw","show running-config"],
   ip:["r","show ip interface brief"],config:["r","show running-config"],routes:["r","show ip route"],
   ga:["a","ping 192.168.20.1"],gb:["b","ping 192.168.30.1"],ab:["a","ping 192.168.30.10"],ba:["b","ping 192.168.20.10"]
 };
 const ios=(port,...commands)=>["enable","configure terminal","interface "+port,...commands,"end"];
 const pc=(v)=>["ip 192.168."+v+".10 255.255.255.0 192.168."+v+".1"];
 const fixes={
   access:["sw",ios("fa0/1","switchport mode access","switchport access vlan 20")],
   gateway:["b",pc(30)],mask:["a",pc(20)],trunk:["sw",ios("gi0/1","switchport trunk allowed vlan add 30")],
   dot:["r",ios("gi0/0.30","encapsulation dot1Q 30")],link:["r",ios("gi0/0","no shutdown")],
   port:["sw",ios("fa0/2","no shutdown")],vlan:["sw",["enable","configure terminal","vlan 20","end"]],
   ip:["r",ios("gi0/0.20","ip address 192.168.20.1 255.255.255.0")],
   wrongA:["sw",ios("fa0/1","switchport access vlan 30")],
   wrongB:["sw",ios("gi0/1","switchport trunk allowed vlan 20")],
   wrongC:["r",ios("gi0/0.30","encapsulation dot1Q 40")]
 };
 const faults={
   access:{name:"Fa0/1 pertenece a otra VLAN",evidence:["lan","swcfg"],reason:"Fa0/1 aparece en la VLAN 30. PC-A debe enviar sus tramas por la VLAN 20 para alcanzar su gateway.",set:n=>n.sw.ports.f1.vlan=30},
   gateway:{name:"Gateway incorrecto en PC-B",evidence:["pcB"],reason:"PC-B usa 192.168.30.254. R1 tiene 192.168.30.1 y debe recibir el tráfico de retorno.",set:n=>n.b.gw="192.168.30.254"},
   trunk:{name:"El trunk excluye la VLAN 30",evidence:["trunk","swcfg"],reason:"La lista permitida de Gi0/1 contiene solo la VLAN 20. El tráfico de la VLAN 30 no puede cruzar hacia R1.",set:n=>n.sw.ports.g.allowed=[20]},
   dot:{name:"Etiqueta 802.1Q incorrecta en R1",evidence:["config"],reason:"Gi0/0.30 etiqueta con 40. El número después del punto es local. Es encapsulation dot1Q lo que debe coincidir con la VLAN 30.",set:n=>n.r.subs[30].vlan=40},
   mask:{name:"Máscara demasiado amplia en PC-A",evidence:["pcA"],reason:"Con /16, PC-A interpreta 192.168.30.10 como vecino local y busca su MAC. Con /24 envía el paquete al gateway.",set:n=>n.a.mask="255.255.0.0"},
   link:{name:"Gi0/0 de R1 está apagada",evidence:["ip","config"],reason:"La interfaz física figura en shutdown. Sus subinterfaces también quedan fuera de servicio aunque las etiquetas sean correctas.",set:n=>n.r.up=false},
   port:{name:"Fa0/2 de SW1 está apagado",evidence:["ports","swcfg"],reason:"El puerto que conecta PC-B está administratively down. Restablecerlo permite que PC-B participe en la VLAN 30.",set:n=>n.sw.ports.f2.up=false},
   vlan:{name:"La VLAN 20 no existe en SW1",evidence:["lan","swcfg"],reason:"Fa0/1 tiene asignada la VLAN 20, pero esta VLAN falta en la base de SW1. Hay que crearla de nuevo.",set:n=>n.sw.vlans=[1,30]},
   ip:{name:"Dirección incorrecta en Gi0/0.20",evidence:["ip","config"],reason:"La subinterfaz de R1 usa 192.168.20.254. Según el plan de direccionamiento debe responder en 192.168.20.1.",set:n=>n.r.subs[20].ip="192.168.20.254"}
 };
 const missions={
   cambio:{name:"Cambio de puesto",story:"Tras mover dos equipos, PC-A no llega a su gateway y PC-B no puede devolver tráfico a la otra red.",faults:["access","gateway"],hint:"Compara el puerto donde está PC-A con su VLAN. En PC-B revisa hacia dónde envía el tráfico de otras redes."},
   enlace:{name:"Nuevo enlace",story:"Un cambio en el enlace SW1–R1 dejó aislada una de las redes. Las dos PCs conservan las direcciones previstas.",faults:["trunk","dot"],hint:"Compara las VLAN permitidas en el switch con las etiquetas que procesa R1. Son dos verificaciones independientes."},
   retorno:{name:"Sin respuesta",story:"Los equipos no se comunican. Se modificaron el direccionamiento de un host y la configuración del router.",faults:["mask","ip"],hint:"El primer salto depende de la máscara local. Después comprueba que R1 esté usando la dirección que espera la PC."},
   corte:{name:"Tras el apagón",story:"Al recuperar la energía, varios puertos quedaron sin servicio. Incluso después de levantar los enlaces queda un problema de retorno.",faults:["port","link","gateway"],hint:"Compara el estado administrativo en SW1 y R1. Revisa después el gateway que utiliza el destino."},
   respaldo:{name:"Copia antigua",story:"Se restauró una configuración anterior. Los puertos físicos están activos, pero se perdieron parámetros de las dos VLAN.",faults:["vlan","trunk","dot"],hint:"La existencia de una VLAN, su paso por el trunk y el procesamiento de su etiqueta son condiciones distintas."},
   mixto:{name:"Incidente final",story:"Un técnico cambió el direccionamiento de una PC, un puerto de acceso y una subinterfaz. Aísla los tres problemas.",faults:["mask","port","dot"],hint:"Sigue el camino en orden. Primero la decisión de red del origen, luego el puerto del destino y por último la etiqueta que usa R1."}
 };
 const has=(o,k)=>typeof k==="string"&&Object.hasOwn(o,k);
 const empty=()=>({cause:"",proof:"",fix:""});
 function fresh(id){
   return {device:"a",observed:[],active:"",rows:missions[id].faults.map(empty),graded:false,attempts:0,hint:false};
 }
 function setup(id){
   const net=R.fresh("access");
   net.sw.ports.f1.vlan=20;
   for(const key of missions[id].faults)faults[key].set(net);
   return net;
 }
 function probe(id,key,net=setup(id)){
   const [d,c]=probes[key];
   return {cmd:R.devices[d]+" · "+c,output:R.run(net,"inter",d,c).text};
 }
 function action(key){
   const [d,lines]=fixes[key];
   return R.devices[d]+" · "+lines.filter(c=>!["enable","configure terminal","end"].includes(c)).join(" → ");
 }
 function valid(id,state){
   if(!has(missions,id)||!state||!has(R.devices,state.device)||!Array.isArray(state.observed)||state.observed.length>Object.keys(probes).length||
      !state.observed.every(x=>has(probes,x))||(state.active!==""&&!state.observed.includes(state.active))||!Array.isArray(state.rows)||
      state.rows.length!==missions[id].faults.length||typeof state.graded!=="boolean"||typeof state.hint!=="boolean"||!Number.isSafeInteger(state.attempts)||state.attempts<0)return false;
   if(state.graded&&new Set(state.rows.map(r=>r?.cause)).size!==state.rows.length)return false;
   return state.rows.every(r=>r&&typeof r==="object"&&[["cause",faults],["proof",probes],["fix",fixes]].every(([k,map])=>
     (!state.graded&&r[k]==="")||(has(map,r[k])&&(k!=="proof"||state.observed.includes(r[k])))));
 }
 function ready(id,state){
   if(valid(id,{...state,graded:false})&&state.rows.every(r=>r.cause)&&new Set(state.rows.map(r=>r.cause)).size!==state.rows.length)return "Cada falla debe tener una causa distinta.";
   if(!valid(id,{...state,graded:true}))return "Selecciona causa, evidencia y corrección para cada falla.";
   return "";
 }
 function grade(id,state){
   const error=ready(id,state);
   if(error)throw Error(error);
   const net=setup(id),trace=[];
   const rows=state.rows.map(({cause,proof,fix})=>{
     const correct=missions[id].faults.includes(cause),observed=correct&&faults[cause].evidence.includes(proof);
     const [dev,commands]=fixes[fix];
     const commandsOK=commands.every(c=>{
       const p=R.prompt(net,dev),r=R.run(net,"inter",dev,c);
       trace.push(p+" "+c+(r.text?"\n"+r.text:""));return !r.invalid;
     });
     return {cause:correct,proof:observed,fix:correct&&fix===cause&&commandsOK};
   });
   const t=R.targets("inter"),paths=[R.ping(net,"inter","a",t.b.ip),R.ping(net,"inter","b",t.a.ip)];
   const ping=paths.every(p=>p[0]),network=ping&&R.checks(net,"inter").every(c=>c[1]);
   const ok=network&&rows.every(r=>r.cause&&r.proof&&r.fix);
   return {rows,net,paths,ping,network,ok,trace};
 }
 function answers(id){
   return missions[id].faults.map(key=>({cause:faults[key].name,proof:probe(id,faults[key].evidence[0]).cmd,reason:faults[key].reason,fix:action(key)}));
 }
 return {missions,faults,fixes,probes,probe,action,grade,ready,fresh,valid,answers,setup};
})();
if(typeof module!=="undefined")module.exports=Casos;
