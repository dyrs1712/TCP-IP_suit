"use strict";
// Motor didáctico aislado. Todos los dispositivos, puertos y respuestas viven en memoria.
const RedLab=(()=>{
 const labels={lan:"Una LAN",vlan:"Inter-VLAN",access:"Falla de acceso",trunk:"Falla de trunk",gateway:"Falla de gateway"};
 const devices={a:"PC-A",b:"PC-B",sw:"SW1",r:"R1"};
 const fault={access:"La VLAN de acceso de Fa0/1 no coincide con la de PC-A.",trunk:"El enlace trunk no transporta la VLAN 30.",gateway:"El gateway de PC-B no corresponde a su VLAN."};
 const mask="255.255.255.0";
 const validIP=s=>typeof s==="string"&&/^(0|[1-9]\d{0,2})(\.(0|[1-9]\d{0,2})){3}$/.test(s)&&s.split(".").every(n=>+n<256);
 const bits=m=>m.split(".").map(n=>(+n).toString(2).padStart(8,"0")).join("");
 const validMask=s=>validIP(s)&&/^1+0+$/.test(bits(s));
 const address=(s,m)=>s.split(".").map((a,i)=>a&m.split(".")[i]).join(".");
 const local=(net,ip)=>validIP(net.ip)&&validMask(net.mask)&&validIP(ip)&&address(net.ip,net.mask)===address(ip,net.mask);
 const tag=n=>/^\d{1,4}$/.test(n)&&+n>=1&&+n<=4094;
 const vlanOf=d=>d==="a"?20:30;
 function targets(id){
   return Object.fromEntries(["a","b"].map(d=>{
     const v=id==="lan"?20:vlanOf(d);
     return [d,{ip:"192.168."+v+"."+(d==="b"&&v===20?11:10),mask,gw:id==="lan"?"":"192.168."+v+".1"}];
   }));
 }
 function fresh(id){
   const cfg=targets(id),router=id!=="lan",blank=id==="vlan";
   const node={mode:"user",port:""};
   const n={a:cfg.a,b:cfg.b,sw:{...node,vlans:blank?[1]:router?[1,20,30]:[1,20],ports:{
     f1:{mode:"access",vlan:blank?1:20,up:true},f2:{mode:"access",vlan:blank?1:router?30:20,up:true},
     g:{mode:blank?"access":"trunk",allowed:null,up:true}
   }},r:{...node,up:!blank,subs:blank?{}:{20:{ip:cfg.a.gw,mask,vlan:20,up:true},30:{ip:cfg.b.gw,mask,vlan:30,up:true}}}};
   if(id==="lan"){n.r.up=false;n.r.subs={};n.b.ip="";n.b.mask="";}
   if(id==="access")n.sw.ports.f1.vlan=30;
   if(id==="trunk")n.sw.ports.g.allowed=[20];
   if(id==="gateway")n.b.gw="192.168.30.254";
   return n;
 }
 const pNames={f1:"Fa0/1",f2:"Fa0/2",g:"Gi0/1",main:"Gi0/0"};
 const over=(p,v)=>p.mode==="trunk"&&p.up&&(!p.allowed||p.allowed.includes(v));
 const pcPort=d=>d==="a"?"f1":"f2";
 function checks(n,id){
   const t=targets(id),sw=n.sw,r=n.r,lan=id==="lan",vs=lan?[20]:[20,30];
   const items=[
     ["Direcciones IPv4 y máscaras",["a","b"].every(d=>n[d].ip===t[d].ip&&n[d].mask===mask),"Compara ipconfig de cada PC con la tabla de direcciones. Las dos máscaras son /24."],
     ["VLAN creadas en SW1",vs.every(v=>sw.vlans.includes(v)),"Revisa show vlan brief. En configuración global crea cada VLAN con vlan seguido del ID."],
     ["Puertos de acceso",["a","b"].every(d=>{const p=sw.ports[pcPort(d)];return p.up&&p.mode==="access"&&p.vlan===(lan?20:vlanOf(d));}),"Revisa Fa0/1 y Fa0/2 con show vlan brief. Fa0/1 va en VLAN 20 y Fa0/2 en VLAN "+(lan?20:30)+"."]
   ];
   if(!lan)items.push(
     ["Enlace trunk 802.1Q",vs.every(v=>over(sw.ports.g,v)),"En SW1, show interfaces trunk debe listar Gi0/1 y permitir las dos VLAN."],
     ["Interfaz física de R1",r.up,"Consulta show ip interface brief en R1 y activa Gi0/0 con no shutdown."],
     ["Subinterfaces y etiquetas",vs.every(v=>Object.values(r.subs).some(s=>s.vlan===v&&s.up&&s.ip==="192.168."+v+".1"&&s.mask===mask)),"Usa show running-config en R1. Cada etiqueta dot1Q debe tener la IP de su gateway. El sufijo de la interfaz es libre."],
     ["Default gateways",["a","b"].every(d=>n[d].gw===t[d].gw),"En cada PC ejecuta ipconfig. La puerta de enlace es la dirección .1 de su subred."]);
   return items;
 }
 function ping(n,id,from,dst){
   const src=n[from],sw=n.sw,r=n.r;
   if(!validIP(src.ip)||!validMask(src.mask))return [false,"El origen aún no tiene dirección IPv4."];
   if(dst===src.ip)return [true,"Respuesta local.",64];
   function vlan(d){
     const p=sw.ports[pcPort(d)];
     return p.up&&p.mode==="access"&&sw.vlans.includes(p.vlan)?p.vlan:null;
   }
   const other=from==="a"?"b":"a",target=n[other],a=vlan(from),b=vlan(other);
   if(!a)return [false,"Revisa el puerto de origen y su VLAN."];
   if(local(src,dst)&&target.ip===dst){
     return a===b&&local(target,src.ip)?[true,"Entrega directa en la LAN.",64]:[false,"Sin respuesta ARP en la VLAN de origen."];
   }
   if(id==="lan")return [false,"No hay ruta a ese destino en esta LAN."];
   const router=vl=>r.up&&over(sw.ports.g,vl)&&Object.values(r.subs).find(s=>s.up&&s.vlan===vl&&validIP(s.ip)&&validMask(s.mask));
   const entry=router(a);
   if(!entry||!local(entry,src.ip))return [false,"Sin respuesta del router en la VLAN de origen."];
   if(entry.ip===dst&&local(src,dst))return [true,"Responde la subinterfaz local.",255];
   if(local(src,dst)||src.gw!==entry.ip||!local(src,src.gw))return [false,"No se pudo resolver el siguiente salto. Comprueba ipconfig."];
   if(Object.values(r.subs).some(s=>s.ip===dst&&s.up&&s.vlan))return [true,"Responde R1.",255];
   if(!b||dst!==target.ip)return [false,"El destino no está disponible en la topología."];
   const exit=router(b);
   if(!exit||!local(exit,dst))return [false,"R1 no llega a la VLAN de destino."];
   if(!local(target,exit.ip)||target.gw!==exit.ip||local(target,src.ip))return [false,"Falta la ruta de retorno. Comprueba el gateway del destino."];
   return [true,"Enrutamiento entre VLAN verificado.",63];
 }
 function prompt(n,d){
   if(d==="a"||d==="b")return devices[d]+">";
   const mode=n[d].mode;
   return devices[d]+({user:">",priv:"#",cfg:"(config)#",vlan:"(config-vlan)#",port:"(config-if)#",sub:"(config-subif)#"})[mode];
 }
 function show(n,d,c){
   const {ports,vlans}=n.sw,r=n.r;
   const desc=x=>x?"up":"administratively down";
   const allow=ports.g.allowed?.join(",")??"1-4094";
   if(d==="sw"&&/^sh(?:ow)? vlan(?: br(?:ief)?)?$/.test(c))
     return "VLAN  Estado   Puertos de acceso\n"+vlans.slice().sort((a,b)=>a-b).map(v=>String(v).padEnd(6)+"active   "+["f1","f2","g"].filter(k=>ports[k].mode==="access"&&(ports[k].vlan||1)===v).map(k=>pNames[k]).join(", ")).join("\n");
   if(d==="sw"&&/^sh(?:ow)? int(?:erfaces?)? trunk$/.test(c))
     return ports.g.mode!=="trunk"||!ports.g.up?"Sin puertos en trunk.":"Port   Encapsulation  Status    Native\nGi0/1  802.1Q         trunking  1\nPermitidas  "+allow+"\nActivas     "+vlans.filter(v=>over(ports.g,v)).join(",");
   if(/^sh(?:ow)? ip int(?:erface)? br(?:ief)?$/.test(c)){
     const row=(name,ip,up)=>name.padEnd(13)+(ip||"unassigned").padEnd(17)+desc(up)+" / "+(up?"up":"down");
     return "Interface    IP-Address       Status / Protocol\n"+(d==="sw"?Object.entries(ports).map(([k,p])=>row(pNames[k],"",p.up)):[row("Gi0/0","",r.up),...Object.entries(r.subs).map(([k,p])=>row("Gi0/0."+k,p.ip,r.up&&p.up))]).join("\n");
   }
   if(/^sh(?:ow)? run(?:ning-config)?$/.test(c)){
     if(d==="sw")return vlans.map(v=>"vlan "+v).concat(Object.entries(ports).map(([k,p])=>"interface "+pNames[k]+"\n switchport mode "+p.mode+(k!=="g"?"\n switchport access vlan "+p.vlan:"\n switchport trunk allowed vlan "+allow)+(p.up?"":"\n shutdown"))).join("\n");
     return "interface Gi0/0\n "+(r.up?"no shutdown":"shutdown")+Object.entries(r.subs).map(([k,p])=>"\ninterface Gi0/0."+k+(p.vlan?"\n encapsulation dot1Q "+p.vlan:"")+(p.ip?"\n ip address "+p.ip+" "+p.mask:"")+(p.up?"":"\n shutdown")).join("");
   }
   if(d==="r"&&/^sh(?:ow)? ip route$/.test(c))return Object.entries(r.subs).filter(([,s])=>s.ip&&s.up&&r.up&&s.vlan).map(([k,s])=>"C  "+address(s.ip,s.mask)+"/"+bits(s.mask).indexOf("0")+"  directly connected, Gi0/0."+k).join("\n")||"Sin rutas conectadas.";
 }
 function commands(n,id,d){
   const x=n[d],t=targets(id),lan=id==="lan";
   if(d==="a"||d==="b")return ["ipconfig",("ip "+t[d].ip+" "+mask+" "+t[d].gw).trim(),"ping "+t[d==="a"?"b":"a"].ip,...(lan?[]:["ping "+t[d].gw])];
   const sw=d==="sw",checks=sw?["show vlan brief","show interfaces trunk"]:["show ip interface brief","show running-config","show ip route"];
   if(x.mode==="user")return ["enable",...checks];
   if(x.mode==="priv")return ["configure terminal",...checks];
   if(x.mode==="cfg")return [...(sw?["vlan 20",...(lan?[]:["vlan 30"]),"interface fa0/1","interface fa0/2",...(lan?[]:["interface gi0/1"])]:["interface gi0/0","interface gi0/0.20","interface gi0/0.30"]),"end"];
   let a=[];
   if(x.mode!=="vlan")a=sw?x.port==="g"?["switchport mode trunk","switchport trunk allowed vlan 20,30"]:["switchport mode access","switchport access vlan "+(x.port==="f2"&&!lan?30:20)]:x.mode==="sub"?["encapsulation dot1Q 20","encapsulation dot1Q 30","ip address 192.168.20.1 "+mask,"ip address 192.168.30.1 "+mask]:[];
   return [...a,...(x.mode!=="vlan"?["no shutdown"]:[]),"exit","end"];
 }
 function run(n,id,d,input){
   const c=input.toLowerCase().trim().replace(/\s+/g," "),x=n[d],sw=d==="sw";
   let m;
   const ok=(text="")=>({text}),invalid=text=>({text:"% "+text,invalid:true});
   const unknown=()=>invalid("Comando no implementado en este modo. Usa ? para ver opciones.");
   if(c==="?"||c==="help")return ok(commands(n,id,d).join("\n"));
   if(d==="a"||d==="b"){
     if(c==="ipconfig"||c==="ipconfig /all"||c==="show ip")return ok("IPv4      "+(x.ip||"Sin asignar")+"\nMáscara   "+(x.mask||"—")+"\nGateway   "+(x.gw||"—"));
     if((m=c.match(/^ip(?:config)? (\S+) (\S+)(?: (\S+))?$/))){
       if(!validIP(m[1])||!validMask(m[2])||(m[3]&&!validIP(m[3])))return invalid("Usa ip DIRECCIÓN MÁSCARA [GATEWAY].");
       Object.assign(x,{ip:m[1],mask:m[2],gw:m[3]||""});return ok("IPv4 actualizada.");
     }
     if((m=c.match(/^ping (\S+)$/))){
       if(!validIP(m[1]))return invalid("Escribe la dirección IPv4 de destino.");
       const [pass,why,ttl]=ping(n,id,d,m[1]);
       return {pass,dst:m[1],text:(pass?"Respuesta de "+m[1]+" · 32 bytes · TTL="+ttl+"\n4 enviados, 4 recibidos.":"Tiempo de espera agotado. 0 de 4 respuestas.")+"\n"+why};
     }
     return unknown();
   }
   if(/^en(able)?$/.test(c)){x.mode="priv";return ok();}
   if(c==="end"&&x.mode!=="user"){x.mode="priv";return ok();}
   if(c==="exit"){x.mode=({user:"user",priv:"user",cfg:"priv"})[x.mode]||"cfg";x.port="";return ok();}
   const out=show(n,d,c.replace(/^do /,""));
   if(out!==undefined)return ok(out);
   if(/^(conf(igure)? t(erminal)?)$/.test(c)&&x.mode==="priv"){x.mode="cfg";return ok();}
   if(["user","priv"].includes(x.mode))return invalid("Usa enable y configure terminal para configurar. Consulta ? para ver los comandos de este modo.");
   if(sw&&(m=c.match(/^(no )?vlan (\d+)$/))){
     if(!tag(m[2])||(+m[2]===1&&m[1]))return invalid("ID de VLAN no válido.");
     x.vlans=x.vlans.filter(v=>v!==+m[2]);
     if(!m[1]){x.vlans.push(+m[2]);x.mode="vlan";}else x.mode="cfg";
     return ok();
   }
   if((m=c.match(/^(no )?int(?:erface)? (f|fa|fastethernet|g|gi|gigabitethernet) ?0\/(\d+)(?:\.(\d+))?$/))){
     const g=m[2][0]==="g",p=m[3],sub=m[4];
     if(sw){
       if(m[1]||sub||(g?p!=="1":!["1","2"].includes(p)))return invalid("SW1 tiene Fa0/1, Fa0/2 y Gi0/1.");
       x.port=g?"g":"f"+p;x.mode="port";
     }else{
       if(!g||p!=="0"||(sub&&!tag(sub))||(!sub&&m[1]))return invalid("Usa Gi0/0 o Gi0/0.N.");
       if(m[1]){delete x.subs[+sub];x.mode="cfg";x.port="";return ok();}
       if(sub&&!x.subs[+sub]&&Object.keys(x.subs).length>=16)return invalid("Máximo de 16 subinterfaces en esta práctica.");
       x.mode=sub?"sub":"port";x.port=sub?String(+sub):"main";
       if(sub)x.subs[x.port]??={vlan:0,ip:"",mask:"",up:true};
     }
     return ok();
   }
   if(!["sub","port"].includes(x.mode))return unknown();
   const p=sw?x.ports[x.port]:x.mode==="sub"?x.subs[x.port]:x;
   if(/^(no )?shut(?:down)?$/.test(c)){p.up=c.startsWith("no");return ok();}
   if(sw){
     if((m=c.match(/^sw(?:itchport)? mode (access|trunk)$/))){p.mode=m[1];return ok();}
     if(x.port!=="g"&&(m=c.match(/^sw(?:itchport)? access vlan (\d+)$/))&&tag(m[1])){p.vlan=+m[1];return ok();}
     if(x.port==="g"&&(m=c.match(/^sw(?:itchport)? trunk allowed vlan (?:(add|remove) )?(.+)$/))){
       if(m[2]==="all"){p.allowed=null;return ok();}
       const ids=m[2].split(/,\s*/);
       if(!ids.every(tag))return invalid("Enumera los ID separados por comas, por ejemplo 20,30.");
       const incoming=ids.map(Number);
       if(m[1]==="add"){if(p.allowed)p.allowed=[...new Set([...p.allowed,...incoming])];}
       else if(m[1]==="remove")p.allowed=(p.allowed||Array.from({length:4094},(_,i)=>i+1)).filter(v=>!incoming.includes(v));
       else p.allowed=[...new Set(incoming)];
       return ok();
     }
   }else if(x.mode==="sub"){
     if((m=c.match(/^enc(?:ap(?:sulation)?)? dot1q (\d+)$/))&&tag(m[1])){
       if(Object.values(x.subs).some(s=>s!==p&&s.vlan===+m[1]))return invalid("Otra subinterfaz ya usa esta etiqueta. Puedes quitarla con no interface Gi0/0.N.");
       p.vlan=+m[1];return ok();
     }
     if((m=c.match(/^ip address (\S+) (\S+)$/))){
       if(!validIP(m[1])||!validMask(m[2]))return invalid("Dirección o máscara inválida.");
       if(!p.vlan)return invalid("Primero configura encapsulation dot1Q.");
       if(Object.values(x.subs).some(s=>s!==p&&s.ip&&(local(s,m[1])||local({ip:m[1],mask:m[2]},s.ip))))return invalid("Esta subred se superpone con otra subinterfaz.");
       p.ip=m[1];p.mask=m[2];return ok();
     }
     if(c==="no ip address"){p.ip="";p.mask="";return ok();}
   }
   return unknown();
 }
 // Comprobar también el estado que llega desde un respaldo antes de usarlo en la CLI.
 function valid(n){
   const obj=v=>v&&typeof v==="object"&&!Array.isArray(v);
   const ip=x=>x===""||validIP(x),addr=x=>obj(x)&&ip(x.ip)&&(x.mask===""||validMask(x.mask));
   const mode=x=>obj(x)&&["user","priv","cfg","vlan","port","sub"].includes(x.mode)&&typeof x.port==="string";
   const port=x=>obj(x)&&["access","trunk"].includes(x.mode)&&typeof x.up==="boolean";
   const vs=a=>Array.isArray(a)&&a.length<=4094&&a.every(v=>Number.isInteger(v)&&tag(v));
   if(!obj(n)||![n.a,n.b].every(p=>addr(p)&&ip(p.gw))||!mode(n.sw)||!mode(n.r))return false;
   const {sw,r}=n,p=sw.ports;
   return obj(p)&&port(p.g)&&(p.g.allowed===null||vs(p.g.allowed))&&[p.f1,p.f2].every(f=>port(f)&&Number.isInteger(f.vlan)&&tag(f.vlan))&&
     vs(sw.vlans)&&sw.mode!=="sub"&&(sw.mode!=="port"||["f1","f2","g"].includes(sw.port))&&typeof r.up==="boolean"&&
     obj(r.subs)&&Object.keys(r.subs).length<=16&&Object.entries(r.subs).every(([k,x])=>tag(k)&&addr(x)&&typeof x.up==="boolean"&&Number.isInteger(x.vlan)&&(x.vlan===0||tag(x.vlan)))&&
     (r.mode!=="sub"||Object.hasOwn(r.subs,r.port))&&(r.mode!=="port"||r.port==="main");
 }
 return {fresh,valid,run,checks,commands,targets,ping,prompt,devices,labels,fault};
})();
if(typeof module!=="undefined")module.exports=RedLab;
