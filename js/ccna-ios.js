"use strict";
// Intérprete de un subconjunto de IOS. Estado efímero, sin ejecutar órdenes del sistema.
const CCIOS=(()=>{
 function fresh(router=false){
   const ports=router?["g0/0","g0/1"]:["fa0/1","fa0/2","g0/1","g0/2"];
   return {router,mode:"",focus:"",host:router?"R1":"SW1",vlans:{1:"default"},process:null,routes:[],saved:"",ports:Object.fromEntries(ports.map(p=>[p,{up:!router,access:1,mode:"access",native:1,allowed:"all",ip:"unassigned",mask:"",ospf:""}]))};
 }
 const prompt=t=>t.host+(t.mode?((t.mode==="exec"?"":`(${t.mode})`)+"#"):">");
 const intName=s=>s.replace(/^gigabitethernet|^gi/,"g").replace(/^fastethernet/,"fa");
 function running(t){
   const rows=["hostname "+t.host];
   for(const [id,name] of Object.entries(t.vlans))if(+id>1)rows.push("vlan "+id," name "+name);
   for(const [id,p] of Object.entries(t.ports)){
     rows.push("interface "+id);
     if(t.router){
       if(p.mask)rows.push(" ip address "+p.ip+" "+p.mask);
       if(p.ospf)rows.push(" ip ospf "+p.ospf);
     }else{
       rows.push(" switchport mode "+p.mode);
       if(p.mode==="access")rows.push(" switchport access vlan "+p.access);
       else rows.push(" switchport trunk native vlan "+p.native," switchport trunk allowed vlan "+p.allowed);
     }
     rows.push(p.up?" no shutdown":" shutdown");
   }
   if(t.process)rows.push("router ospf "+t.process);
   rows.push(...t.routes.map(r=>"ip route "+r));return rows.join("\n");
 }
 function execute(t,line){
   const raw=line.trim().replace(/\s+/g," "),s=raw.toLowerCase();
   if(!s)return "";
   const err="% Comando no disponible en "+prompt(t)+". Usa ? para ver la sintaxis admitida.";
   const global=t.mode==="config",iface=t.mode==="config-if",conf=t.mode.startsWith("config");
   if(s==="?")return !t.mode?"enable · show ip interface brief":t.mode==="exec"?"configure terminal · show running-config · show startup-config · show ip interface brief · copy running-config startup-config\n"+(t.router?"show ip route · show ip ospf interface brief":"show vlan brief · show interfaces trunk"):global?"hostname NOMBRE · interface PUERTO · "+(t.router?"ip route RED MÁSCARA NEXT-HOP [AD] · router ospf ID":"vlan ID")+" · exit · end · do show running-config":iface?"shutdown · no shutdown · exit · end · "+(t.router?"ip address IP MÁSCARA · ip ospf ID area N":"switchport mode access|trunk · switchport access vlan ID · switchport trunk native vlan ID · switchport trunk allowed vlan [add] LISTA"):t.mode==="config-vlan"?"name NOMBRE · exit · end":"exit · end";
   if(!t.mode&&/^(en|enable)$/.test(s)){t.mode="exec";return "";}
   if(s==="exit"&&t.mode){t.mode=global?"exec":conf?"config":"";return "";}
   if(s==="end"&&conf){t.mode="exec";return "";}
   if(s==="disable"&&t.mode==="exec"){t.mode="";return "";}
   if(conf&&s.startsWith("do show "))return execute({...t,mode:"exec"},s.slice(3));
   if(!conf){
     if(/^sh(ow)? ip int(erface)? br(ief)?$/.test(s))return "Interface  IP-Address      Status   Protocol\n"+Object.entries(t.ports).map(([k,p])=>k.padEnd(11)+p.ip.padEnd(16)+(p.up?"up       up":"administratively down   down")).join("\n");
     if(!t.mode)return err;
     if(/^(conf t|configure terminal)$/.test(s)){t.mode="config";return "Enter configuration commands, one per line.";}
     if(/^sh(ow)? run(ning-config)?$/.test(s))return running(t);
     if(s==="show startup-config")return t.saved||"startup-config is not present";
     if(["copy running-config startup-config","write memory","wr"].includes(s)){t.saved=running(t);return "Building configuration...\n[OK]";}
     if(!t.router&&/^sh(ow)? vlan br(ief)?$/.test(s))return "VLAN  Name              Ports\n"+Object.entries(t.vlans).map(([id,name])=>id.padEnd(6)+name.padEnd(18)+Object.keys(t.ports).filter(k=>t.ports[k].mode==="access"&&+id===t.ports[k].access).join(", ")).join("\n");
     if(!t.router&&/^sh(ow)? int(erfaces)? trunk$/.test(s))return "Port   Native   Allowed\n"+Object.entries(t.ports).filter(([,p])=>p.mode==="trunk"&&p.up).map(([k,p])=>k.padEnd(7)+String(p.native).padEnd(9)+p.allowed).join("\n");
     if(t.router&&s==="show ip ospf interface brief")return "Interface  PID  Area\n"+Object.entries(t.ports).filter(([,p])=>p.up&&p.ospf&&p.mask).map(([k,p])=>k.padEnd(11)+p.ospf.replace(" area ","    ")).join("\n");
     if(t.router&&s==="show ip route"){
       const connected=Object.values(t.ports).filter(p=>p.up&&p.mask);
       const lines=connected.map(p=>"C  "+network(p.ip,p.mask)+" is directly connected");
       for(const route of t.routes){
         const [addr,mask,via,ad]=route.split(" ");
         if(connected.some(p=>network(p.ip,p.mask)===network(via,p.mask)))lines.push("S  "+network(addr,mask)+" ["+(ad||1)+"/0] via "+via);
       }
       return lines.join("\n")||"Sin rutas instaladas. Revisa las interfaces y los next hops.";
     }
     return err;
   }
   function network(ip,mask){
     const m=CCNet.address(mask),bits=m.toString(2).padStart(32,"0");
     if(bits.includes("01"))throw Error("Máscara no contigua");
     const n=Number(CCNet.address(ip)&m);
     return [24,16,8,0].map(shift=>(n>>>shift)&255).join(".")+"/"+bits.replaceAll("0","").length;
   }
   let m;
   const vlan=n=>+n>=1&&+n<=4094&&!(+n>=1002&&+n<=1005);
   try{
     if(global&&(m=s.match(/^hostname ([a-z][a-z0-9-]{0,30})$/))){t.host=raw.split(" ")[1];return "";}
     if((m=s.match(/^int(?:erface)? (\S+)$/))){
       const name=intName(m[1]);if(!Object.hasOwn(t.ports,name))return "% Interfaces disponibles · "+Object.keys(t.ports).join(", ");
       t.mode="config-if";t.focus=name;return "";
     }
     if(!t.router&&(m=s.match(/^vlan (\d+)$/))&&vlan(m[1])){t.mode="config-vlan";t.focus=String(+m[1]);t.vlans[t.focus]??="VLAN"+t.focus.padStart(4,"0");return "";}
     if(t.mode==="config-vlan"&&/^name [\w-]{1,32}$/.test(s)){t.vlans[t.focus]=raw.slice(5);return "";}
     if(t.router&&global&&(m=s.match(/^router ospf (\d+)$/))&&+m[1]>0&&+m[1]<=65535){t.process=m[1];t.mode="config-router";return "";}
     if(t.router&&global&&(m=s.match(/^(no )?ip route ([\d.]+) ([\d.]+) ([\d.]+)(?: (\d+))?$/))){
       if(network(m[2],m[3]).split("/")[0]!==m[2])return "% Red y máscara incompatibles.";
       CCNet.address(m[4]);if(m[5]&&(+m[5]<1||+m[5]>254))return "% AD fuera de rango.";
       const row=s.replace(/^(no )?ip route /,"");t.routes=t.routes.filter(x=>x!==row);if(!m[1])t.routes.push(row);return "";
     }
     if(!iface)return err;
     const p=t.ports[t.focus];
     if(/^((no )?shut(down)?)$/.test(s)){p.up=s.startsWith("no");return "";}
     if(t.router){
       if((m=s.match(/^ip add(?:ress)? ([\d.]+) ([\d.]+)$/))){
         const net=network(m[1],m[2]),[n,b]=net.split("/");
         if(+b<31&&(n===m[1]||CCNet.address(n)+2n**BigInt(32-Number(b))-1n===CCNet.address(m[1])))return "% Dirección de red o broadcast.";
         p.ip=m[1];p.mask=m[2];return "";
       }
       if((m=s.match(/^ip ospf (\d+) area (\d+)$/))&&+m[1]>0&&+m[1]<=65535&&+m[2]<=4294967295){t.process=m[1];p.ospf=s.slice(8);return "";}
     }else{
       if((m=s.match(/^switchport mode (access|trunk)$/))){p.mode=m[1];return "";}
       if((m=s.match(/^switchport (access|trunk native) vlan (\d+)$/))&&vlan(m[2])){
         p[m[1]==="access"?"access":"native"]=+m[2];return Object.hasOwn(t.vlans,m[2])?"":"Aviso · Crea también la VLAN en el switch.";
       }
       if((m=s.match(/^switchport trunk allowed vlan (add )?(\d+(?:,\d+)*)$/))&&m[2].split(",").every(vlan)){
         if(m[1]&&p.allowed==="all")return "Todas las VLAN ya están permitidas.";
         p.allowed=[...new Set([...(m[1]?p.allowed.split(","):[]),...m[2].split(",")])].sort((a,b)=>a-b).join(",");return "";
       }
     }
     return err;
   }catch(ex){return "% "+ex.message;}
 }
 return {fresh,prompt,execute,running};
})();
