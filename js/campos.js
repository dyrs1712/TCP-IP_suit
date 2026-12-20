"use strict";
const Campos=(()=>{
 const T=typeof module!=="undefined"?require("./tramas.js"):Tramas;
 const specs={
   ethernet:["Ethernet II","lan",0,3,"03","Trama sin etiqueta VLAN, antes de la carga útil."],
   arp:["ARP","lan",0,9,"08","Solicitud ARP para Ethernet e IPv4."],
   ipv4:["IPv4","lan",2,10,"07","Cabecera IPv4 sin opciones. IHL vale 5."],
   icmp:["ICMP","lan",2,5,"09","Echo Request. Se muestran los 8 bytes anteriores a los datos de eco."],
   udp:["UDP","dns",0,4,"14","Datagrama que transporta una consulta DNS."],
   tcp:["TCP","tcp",0,9,"15","Segmento SYN sin opciones. El byte Data offset incluye los bits reservados."],
   dns:["DNS","dns",0,6,"19","Cabecera fija de una consulta DNS, antes de la sección de preguntas."]
 };
 const data={};
 for(const [id,[name,scenario,index,count,chapter,note]] of Object.entries(specs)){
   const frame=T.sets[scenario].frames[index],part=frame.layers.find(l=>l.name===name);
   const fields=part.fields.slice(0,count).map((f,i)=>({...f,id:"hdr:"+id+":"+i,offset:f.start-part.start,bytes:frame.bytes.slice(f.start,f.start+f.size).map(T.hex).join(" ")}));
   const size=fields.reduce((n,x)=>n+x.size,0);
   const rows=[];
   for(let pos=0;pos<size;pos+=4){
     const row=[];
     for(const [i,f] of fields.entries()){
       const start=Math.max(pos,f.offset),end=Math.min(pos+4,f.offset+f.size);
       if(start<end)row.push({i,len:end-start,continued:start>f.offset});
     }
     rows.push(row);
   }
   data[id]={id,name,scenario,index,note,fields,size,rows,chapter};
 }
 function parseId(id){
   const m=typeof id==="string"&&id.match(/^hdr:([a-z0-9]+):(\d+)$/);
   if(!m||!Object.hasOwn(data,m[1])||!data[m[1]].fields[+m[2]])return null;
   return {protocol:m[1],index:+m[2]};
 }
 function valid(v){
   if(!v||!Object.hasOwn(data,v.protocol)||!["learn","test","grade"].includes(v.mode))return false;
   const size=data[v.protocol].fields.length;
   const idx=x=>Number.isInteger(x)&&x>=0&&x<size;
   return idx(v.index)&&Array.isArray(v.queue)&&v.queue.length===size&&new Set(v.queue).size===size&&v.queue.every(idx)&&
     idx(v.turn)&&Number.isInteger(v.score)&&v.score>=0&&v.score<=v.turn+(v.mode==="grade"?1:0)&&
     (v.mode==="learn"||v.queue[v.turn]===v.index)&&
     (v.choice===null&&v.mode!=="grade"||idx(v.choice))&&
     (v.width===null&&v.mode!=="grade"||[1,2,4,6].includes(v.width));
 }
 function grade(v){const f=data[v.protocol].fields[v.index];return {name:v.choice===v.index,width:v.width===f.size,ok:v.choice===v.index&&v.width===f.size};}
 return {data,parseId,valid,grade};
})();
if(typeof module!=="undefined")module.exports=Campos;
