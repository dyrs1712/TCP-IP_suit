"use strict";
// Modelos didácticos deterministas. Ningún ejercicio envía paquetes ni comandos a equipos reales.
const CCNet=(()=>{
 const sides=[[0,1],[1,2],[0,2]];
 const port=(k,i)=>[["Po1","Po1"],["Gi0/2","Gi0/1"],["Gi0/2","Gi0/2"]][k][sides[k].indexOf(i)];
 function spanning(t){
   const aggregate=t.lacp.includes("active")&&t.members>0;
   const edges=sides.map(([a,b],k)=>({a,b,k,cost:k===0&&t.members===2?3:4,
     up:t.links[k]&&(k!==0||aggregate),usable:t.links[k]&&(k!==0||aggregate)&&t.allowed[k]&&(t.native[k][0]===t.native[k][1]||!t.native[k].includes(t.vlan))}));
   const bid=i=>t.priority[i]*10+i,order=[0,1,2].sort((a,b)=>bid(a)-bid(b));
   const dist=[Infinity,Infinity,Infinity],roots=[-1,-1,-1],parent=[-1,-1,-1];
   for(const root of order){
     if(roots[root]!==-1)continue;
     dist[root]=0;roots[root]=root;
     for(let step=0;step<3;step++)for(const ed of edges){
       if(!ed.usable)continue;
       for(const [a,b] of [[ed.a,ed.b],[ed.b,ed.a]]){
         if(roots[a]!==root)continue;
         const d=dist[a]+ed.cost;
         if(d<dist[b]||d===dist[b]&&parent[b]!==-1&&bid(a)<bid(parent[b])){dist[b]=d;roots[b]=root;parent[b]=a;}
       }
     }
   }
   for(const ed of edges){
     const {a,b}=ed;
     const winner=dist[a]===dist[b]?bid(a)<bid(b)?a:b:dist[a]<dist[b]?a:b;
     ed.roles=[a,b].map(i=>!ed.up?"Down":!ed.usable?"Excluded":i===winner?"Desg":parent[i]===winner?"Root":"Altn");
     ed.fwd=ed.usable&&!ed.roles.includes("Altn");
   }
   // Traza del camino activo de PC-A (SW1) a PC-B (SW3).
   const path=edges[2].fwd?[0,2]:edges[0].fwd&&edges[1].fwd?[0,1,2]:[];
   return {edges,dist,roots,parent,path,aggregate};
 }
 function address(s,v6=false){
   const fail=()=>{throw Error("Dirección "+(v6?"IPv6":"IPv4")+" inválida. Revisa "+s);};
   if(typeof s!=="string")fail();
   if(!v6){
     const a=s.split(".");
     if(a.length!==4||a.some(x=>!/^(0|[1-9]\d{0,2})$/.test(x)||+x>255))fail();
     return a.reduce((n,x)=>n*256n+BigInt(x),0n);
   }
   const halves=s.split("::"),left=halves[0]?halves[0].split(":"):[],right=halves[1]?halves[1].split(":"):[];
   const zeros=8-left.length-right.length;
   if(halves.length>2||halves.length===1&&zeros!==0||halves.length===2&&zeros<1)fail();
   const fields=[...left,...Array(zeros).fill("0"),...right];
   if(fields.some(f=>!/^[\da-f]{1,4}$/i.test(f)))fail();
   return BigInt("0x"+fields.map(x=>x.padStart(4,"0")).join(""));
 }
 function prefix(str,v6){
   const [s,p,...extra]=str.split("/"),bits=v6?128:32;
   if(extra.length||!/^(0|[1-9]\d{0,2})$/.test(p)||+p>bits)throw Error("Indica una red con su prefijo CIDR válido.");
   const n=address(s,v6),shift=BigInt(bits-Number(p));
   if(n>>shift<<shift!==n)throw Error("El prefijo contiene bits de host. Indica la dirección de red.");
   return {p:+p,n,shift};
 }
 function lookup(rows,dest,v6=false){
   const ip=address(dest,v6);
   const candidates=rows.map((row,i)=>{
     const {p,n,shift}=prefix(row.net,v6);
     return {...row,i,p,key:n+"/"+p,matches:ip>>shift===n>>shift,status:row.up?"Candidata":"Inactiva"};
   });
   const selected=[];
   for(const key of new Set(candidates.map(row=>row.key))){
     const group=candidates.filter(x=>x.up&&x.key===key&&x.ad<255).sort((a,b)=>a.ad-b.ad||a.cost-b.cost);
     for(const x of group){
       const winner=group[0],tie=x.ad===winner.ad&&x.cost===winner.cost;
       x.status=tie?"Instalada":x.ad!==winner.ad?"Mayor AD":"Mayor costo";
       if(tie&&x.matches)selected.push(x);
     }
   }
   selected.sort((a,b)=>b.p-a.p);
   return {candidates,best:selected.filter(x=>x.p===selected[0]?.p)};
 }
 const wildcard=p=>[24,16,8,0].map(shift=>((2**(32-p)-1)>>>shift)&255).join(".");
 const ports={www:80,http:80,https:443,domain:53,ssh:22,smtp:25};
 function parseACL(text,standard=false){
   const parseLine=(s,i)=>{
     const a=s.trim().toLowerCase().split(/\s+/),fail=msg=>{throw Error("Línea "+(i+1)+" · "+msg);};
     if(a[0]==="access-list"){
       a.shift();const num=Number(a.shift());
       if(!Number.isInteger(num)||!(standard?num>=1&&num<=99||num>=1300&&num<=1999:num>=100&&num<=199||num>=2000&&num<=2699))fail("Numeración incompatible con el tipo de ACL.");
       if(number!==null&&number!==num)fail("Usa una sola ACL.");number=num;
     }else if(/^\d+$/.test(a[0])){const n=+a.shift();if(n<=seq)fail("Ordena los números de secuencia de menor a mayor.");seq=n;}
     const action=a.shift(),proto=standard?"ip":a.shift();
     if(!["permit","deny"].includes(action))fail("Falta permit o deny.");
     if(!["ip","tcp","udp","icmp"].includes(proto))fail("Elige ip, tcp, udp o icmp.");
     function spec(){
       let addr=a.shift();
       if(addr==="any")return [0n,4294967295n];
       if(!addr)fail("Falta la dirección de origen o destino.");
       if(addr==="host")return [address(a.shift()),0n];
       const wc=a[0]?.includes(".")?a.shift():"0.0.0.0";
       return [address(addr),address(wc)];
     }
     const source=spec(),target=standard?[0n,4294967295n]:spec();
     let port=null;
     if(a[0]==="eq"&&["tcp","udp"].includes(proto)){
       a.shift();let p=a.shift();port=Object.hasOwn(ports,p)?ports[p]:+p;
       if(!Number.isInteger(port)||port<0||port>65535)fail("Puerto fuera de rango.");
     }
     if(a.length)fail("Revisa la sintaxis. El simulador admite eq en el destino TCP o UDP.");
     return {action,proto,source,target,port,s:s.trim(),i};
   };
   let number=null,seq=-1;
   const rules=text.trim().split(/\r?\n/).map((s,i)=>s.trim()?parseLine(s,i):null).filter(Boolean);
   if(!rules.length||rules.length>40)throw Error("Escribe entre 1 y 40 reglas.");
   return {rules,number};
 }
 function evaluate(rules,f,applied){
   const source=address(f.src),dest=address(f.dst);
   const match=([net,w],n)=>((n^net)&(~w))===0n;
   const checks=[];
   if(applied)for(const row of rules){
     const reason=row.proto!=="ip"&&row.proto!==f.proto?"protocolo":!match(row.source,source)?"origen":!match(row.target,dest)?"destino":row.port!==null&&row.port!==f.port?"puerto":"";
     checks.push({line:row.s,reason});
     if(!reason)return {checks,action:row.action};
   }
   return {checks,action:applied?"deny":"permit",implicit:applied,bypass:!applied};
 }
 return {spanning,port,sides,address,prefix,lookup,wildcard,parseACL,evaluate};
})();
