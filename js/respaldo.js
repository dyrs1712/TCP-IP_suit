"use strict";
// Solo se aceptan objetos de estudio. Nunca se importa almacenamiento de Firebase ni datos de sesión.
const Respaldo=(()=>{
 const obj=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
 const int=(v,lo=0,hi=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=lo&&v<=hi;
 const str=(v,n=150000)=>typeof v==="string"&&v.length<=n;
 const bool=v=>typeof v==="boolean";
 const date=s=>str(s,10)&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 const array=(v,fn)=>Array.isArray(v)&&v.every(fn);
 const fields=(v,fn)=>obj(v)&&Object.entries(v).every(([k,row])=>k.length<650&&fn(k,row));
 const choices=n=>n===null||int(n,0,3);
 const qs={lan:3,vlan:7,dns:1,tcp:2};
 const exam=v=>obj(v)&&int(v.start,1)&&str(v.name,500)&&int(v.end)&&Array.isArray(v.list)&&int(v.pos,0,v.list.length-1)&&
   v.list.length<=Aprender.questions.size&&v.list.every(t=>obj(t)&&Aprender.questions.has(t.qid)&&choices(t.choice)&&
     array(t.order,x=>int(x,0,3))&&t.order.length===4&&new Set(t.order).size===4);
 function exercise(x){
   if(!obj(x)||!int(x.level,0,2))return false;
   try{
     if(x.mode==="ip")return str(x.address,15)&&int(x.p,0,30)&&!!Subredes.subnet(Subredes.integer(x.address),x.p);
     return x.mode==="vlsm"&&str(x.cidr,18)&&!!Subredes.plan(x.cidr,x.needs);
   }catch{return false;}
 }
 function practice(k,v){
   if(!obj(v)||!int(v.updated,1))return false;
   const name=k.slice(k.indexOf("-")+1);
   if(k==="cabeceras")return Campos.valid(v);
   if(k==="cidr")return ResumenCIDR.valid(v);
   if(k.startsWith("ts-"))return Casos.valid(name,v);
   if(k.startsWith("pa-"))return Actividad.scenarios.includes(name)&&int(v.step,0,qs[name])&&fields(v.answers,(i,a)=>/^\d$/.test(i)&&+i<qs[name]&&int(a,0,2));
   return k.startsWith("net-")&&Actividad.labs.includes(name)&&RedLab.valid(v.net)&&Object.hasOwn(RedLab.devices,v.device)&&int(v.hints)&&int(v.attempts)&&bool(v.complete);
 }
 const taskId=k=>k.startsWith("hdr:")?Campos.parseId(k)!==null:k.startsWith("cidr:")?ResumenCIDR.fromId(k)!==null:k.startsWith("ts:")?Object.hasOwn(Casos.missions,k.slice(3)):Aprender.questions.has(k.slice(2))&&k.startsWith("q:")||/^n:[\d./-]+$/.test(k)||Actividad.labPattern.test(k)||
   (Actividad.tracePattern.test(k)&&+k.split(":")[2]<qs[k.split(":")[1]]);
 const cardId=k=>taskId(k)||k.startsWith("t:")&&Aprender.terms.has(k.slice(2))||/^c:\d+$/.test(k)&&!!TARJETAS[+k.slice(2)];
 function valid(k,v){
   if(!AtlasDatos.validKey.test(k))return false;
   const [kind,code]=k.split(":");
   switch(kind){
     case "hecho":return book.get(code)?.kind==="capitulo"&&bool(v);
     case "tarea":return book.has(code)&&bool(v);
     case "nota":case "campo":return book.has(code)&&str(v);
     case "tema":return ["oscuro","claro"].includes(v);
     case "tamano":return int(v,1,4);
     case "ultima":return obj(v)&&book.has(v.key)&&str(v.id,600);
     case "guardados":return array(v,id=>book.has(id));
     case "favoritos-glosario":return array(v,id=>Aprender.terms.has(id));
     case "perfil":return obj(v)&&str(v.nombre,42)&&int(v.meta,1,100);
     case "actividad":return fields(v,(key,e)=>date(key.slice(0,10))&&key[10]==="|"&&obj(e)&&str(e.tipo,50)&&(e.ok===undefined||bool(e.ok))&&(e.ccTotal===undefined||int(e.ccTotal,1,40)&&int(e.ccHits,0,e.ccTotal)));
     case "ccna":return CCValidate(v);
     case "practicas":return fields(v,practice);
     case "agenda":return fields(v,(id,t)=>cardId(id)&&obj(t)&&int(t.stage,0,5)&&date(t.due));
     case "fallos":return fields(v,(id,t)=>taskId(id)&&obj(t)&&t.id===id&&int(t.last)&&bool(t.solved)&&int(t.misses,1)&&
       (id.startsWith("q:")?choices(t.choice):str(t.kind,80)&&str(t.prompt)&&str(t.answer)&&(!id.startsWith("n:")||exercise(t.exercise))));
     case "resultados":return array(v,t=>exam(t)&&int(t.elapsed)&&bool(t.expired));
     case "examen":return v===null||exam(v);
     case "vlsm":case "subred":return obj(v)&&bool(v.done)&&exercise(v.exercise)&&v.exercise.mode===(k==="subred"?"ip":"vlsm")&&array(v.values,x=>str(x,250));
   }
   return false;
 }
 function validate(data){
   if(!obj(data))throw Error("Falta el contenido del respaldo.");
   for(const [k,v] of Object.entries(data)){
     if(!valid(k,v))throw Error("El registro «"+k.slice(0,55)+"» tiene un formato incompatible. No se ha importado nada.");
     AtlasDatos.edits(k,undefined,v);
   }
   return data;
 }
 function parse(text){
   let file;
   try{file=JSON.parse(text,(k,v)=>{if(["__proto__","constructor","prototype"].includes(k))throw Error();return v;});}
   catch{throw Error("Este archivo no es un JSON válido de Atlas.");}
   if(file?.app!=="Atlas TCP/IP"||file.version!==1)throw Error("Elige un respaldo JSON de Atlas TCP/IP, versión 1.");
   return validate(file.data);
 }
 function count(data){
   const rows=Object.entries(data),len=k=>Object.keys(data[k]||{}).length;
   return {"Capítulos":rows.filter(([k,x])=>k.startsWith("hecho:")&&x).length,
     "Notas":rows.filter(([k,x])=>k.startsWith("nota:")&&x.trim()).length,
     "Favoritos":len("guardados")+len("favoritos-glosario"),"Exámenes":len("resultados"),"Errores":len("fallos"),
     "Objetivos CCNA":Object.keys(data.ccna||{}).filter(k=>/^v[01]-u/.test(k)).length,"Agenda":len("agenda"),"Laboratorios":len("practicas"),"Respuestas":rows.filter(([k,x])=>/^(tarea|campo):/.test(k)&&x).length,
     "Días de actividad":new Set(Object.keys(data.actividad||{}).map(s=>s.slice(0,10))).size};
 }
 function merge(current,incoming){
   const data=structuredClone(current),conflicts=[];
   for(const [k,b] of Object.entries(incoming)){
     const a=data[k];
     if(a===undefined||a===null||a===""){data[k]=b;continue;}
     if(b===null||b===""||JSON.stringify(a)===JSON.stringify(b))continue;
     if(["guardados","favoritos-glosario"].includes(k))data[k]=[...new Set([...a,...b])];
     else if(/^(hecho|tarea):/.test(k))data[k]=a||b;
     else if(k==="resultados")data[k]=[...new Map([...b,...a].map(t=>[t.start,t])).values()].sort((x,y)=>y.start-x.start);
     else if(["agenda","fallos","actividad","practicas","ccna"].includes(k)){
       for(const [id,entry] of Object.entries(b)){
         const old=a[id];
         if(!old||k==="fallos"&&entry.last>old.last||(k==="ccna"||k==="practicas")&&entry.updated>old.updated||
           k==="agenda"&&(entry.due<old.due||entry.due===old.due&&entry.stage>old.stage))a[id]=entry;
       }
     }else if(/^(nota|campo):/.test(k)){
       if(!(a.endsWith("\n\n"+b)||a.startsWith(b+"\n\n")))conflicts.push({k,a,b,canJoin:(a.length+b.length+2)<=150000});
     }else if(["perfil","tema","tamano","examen","subred","vlsm","ultima"].includes(k)){
       conflicts.push({k,a,b});
     }
   }
   if(data.examen && data.resultados?.some(t=>t.start===data.examen.start))data.examen=null;
   return {data,conflicts};
 }
 return {validate,parse,count,merge};
})();
