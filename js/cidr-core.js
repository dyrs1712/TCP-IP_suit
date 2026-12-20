"use strict";
// Intervalos IPv4 inclusivos. Incluso el tamaño de /0 cabe en un Number entero exacto.
const ResumenCIDR=(()=>{
 const {ip,integer}=typeof module!=="undefined"?require("./subnet-core.js"):Subredes;
 const binary=n=>n.toString(2).padStart(32,"0");
 const network=(base,p)=>({base,p,end:base+2**(32-p)-1,cidr:ip(base)+"/"+p});
 function parse(text){
   const m=typeof text==="string"&&text.trim().match(/^([0-9.]+)\/(0|[1-9]|[12][0-9]|3[012])$/);
   if(!m)throw Error("Usa una dirección de red con prefijo de /0 a /32, por ejemplo 10.145.10.0/24.");
   const n=integer(m[1]),p=+m[2],size=2**(32-p),base=n-n%size;
   if(n!==base)throw Error(m[0]+" tiene bits de host activos. La red correspondiente es "+ip(base)+"/"+p+".");
   return network(n,p);
 }
 // Cada vez se toma el mayor bloque alineado que todavía cabe en el intervalo.
 function cover(base,end){
   const blocks=[];
   while(base<=end){
     let size=1,p=32;
     while(p>0&&base%(size*2)===0&&base+size*2-1<=end){size*=2;p--;}
     blocks.push(network(base,p));base+=size;
   }
   return blocks;
 }
 const canonical=list=>list.map(s=>parse(s)).sort((a,b)=>a.base-b.base||a.p-b.p);
 function solve(list){
   if(!Array.isArray(list)||list.length<2||list.length>12)throw Error("Escribe entre 2 y 12 redes.");
   const rows=canonical(list),spans=[];
   if(new Set(rows.map(r=>r.cidr)).size!==rows.length)throw Error("Hay redes repetidas. Incluye cada red una sola vez.");
   for(const r of rows){
     const prev=spans.at(-1);
     if(prev&&r.base<=prev.end+1)prev.end=Math.max(prev.end,r.end);
     else spans.push({base:r.base,end:r.end});
   }
   const lo=spans[0].base,hi=spans.at(-1).end,left=binary(lo),right=binary(hi);
   let p=0;
   while(p<32&&left[p]===right[p])p++;
   const size=2**(32-p),summary=network(lo-lo%size,p),parts=[],extras=[],exact=[];
   let cursor=summary.base,used=0;
   function part(start,end,extra){
     if(start>end)return;
     parts.push({start,end,extra,count:end-start+1});
     (extra?extras:exact).push(...cover(start,end));
   }
   for(const r of spans){
     part(cursor,r.base-1,true);part(r.base,r.end,false);
     used+=r.end-r.base+1;cursor=r.end+1;
   }
   part(cursor,summary.end,true);
   return {rows,lo,hi,left,right,summary,size,used,parts,extras,exact,overlap:rows.reduce((a,r)=>a+r.end-r.base+1,0)>used,
     id:"cidr:"+rows.map(r=>r.cidr).join(",")};
 }
 function grade(solution,input,choice){
   const answer=parse(input),s=solution.summary;
   if(!["exact","extra"].includes(choice))throw Error("Indica si el resumen incluye direcciones adicionales.");
   const hit=answer.cidr===s.cidr;
   const classification=choice===(solution.extras.length?"extra":"exact");
   const message=hit?"El prefijo y la dirección de red son correctos.":answer.base>solution.lo||answer.end<solution.hi?
    "Tu bloque deja fuera parte de las redes solicitadas.":"Tu bloque cubre las redes, pero existe un prefijo más específico.";
   return {ok:hit&&classification,hit,classification,message};
 }
 const samples=[
   ["10.145.10.0/24","10.145.11.0/24"],
   ["192.168.18.128/27","192.168.18.160/27","192.168.18.192/26"],
   ["10.17.64.0/25","10.17.64.128/26","10.17.65.64/26","10.17.65.128/25"]
 ];
 function generate(level){
   const rand=n=>Math.floor(Math.random()*n);
   const patterns=[
     [[0,4],[4,4]],[[0,2],[2,2],[4,4]],[[0,4],[4,2],[6,1],[7,1]],
     [[0,2],[2,1],[5,1],[6,2]],[[1,1],[3,1],[4,2]],[[0,2],[4,1],[6,1]]
   ];
   const index=level===0?0:level===1?1+rand(2):3+rand(3);
   const p=level===0?[23,25,26][rand(3)]:level===1?[18,21,24,26][rand(4)]:[15,19,23,25,27][rand(5)];
   const slots=2**(p-8),base=10*2**24+rand(slots)*2**(32-p),unit=2**(29-p);
   const rows=patterns[index].map(([i,n])=>ip(base+i*unit)+"/"+(p+3-Math.log2(n)));
   return rand(2)?rows:rows.reverse();
 }
 function fromId(id){
   if(typeof id!=="string"||!id.startsWith("cidr:")||id.length>260)return null;
   try{const list=id.slice(5).split(",");return solve(list).id===id?list:null;}catch{return null;}
 }
 function valid(s){
   try{
     if(!s||!Number.isInteger(s.level)||s.level<0||s.level>3||!Array.isArray(s.list)||!s.list.every(x=>typeof x==="string"&&x.length<=18)||
       typeof s.input!=="string"||s.input.length>19||!["","exact","extra"].includes(s.choice)||!["working","checked","shown"].includes(s.mode)||
       !Number.isInteger(s.hints)||s.hints<0||s.hints>3)return false;
     const a=solve(s.list);
     if(s.mode==="checked")grade(a,s.input,s.choice);
     return true;
   }catch{return false;}
 }
 return {parse,solve,cover,grade,generate,samples,fromId,valid};
})();
if(typeof module!=="undefined")module.exports=ResumenCIDR;
