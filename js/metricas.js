"use strict";
// Calcula el diagnóstico desde los intentos existentes. La agenda y el banco no añaden intentos.
const Metricas=(()=>{
  function topic(id,questions,kind=""){
    const [prefix,key,num]=id.split(":");
    if(prefix==="hdr")return ({__proto__:null,ethernet:"03",arp:"08",ipv4:"07",icmp:"09",udp:"14",tcp:"15",dns:"19"})[key];
    if(prefix==="q")return questions.get(key)?.code;
    if(prefix==="pa"){
      if(key==="tcp")return "15";
      if(key==="dns")return "19";
      if(key==="lan")return num==="0"?"08":"09";
      if(key==="vlan")return ["0","2","3"].includes(num)?"08":"07";
    }
    if(prefix==="lab")return key==="gateway"?"gateway":key==="lan"?"lan":"vlan";
    if(prefix==="n"&&key)return kind==="VLSM"||key.includes("-")?"vlsm":"subred";
    if(prefix==="cidr")return "cidr";
    if(prefix==="ts")return "ts";
  }
  function analyze({results,log,bank,questions,from="",origin="",localDate}){
    const topics=new Map(),seen=new Set(),dates=new Map();
    function group(key){
      if(!topics.has(key))topics.set(key,{key,tries:0,hits:0,wrong:0,pending:[],recent:"",history:[],origins:new Set()});
      return topics.get(key);
    }
    function accept(id){return !origin||(origin==="quiz"?id.startsWith("q:"):!id.startsWith("q:"));}
    function add(id,ok,date,kind,at){
      if(!accept(id)||date<from)return;
      const key=topic(id,questions,kind);
      if(!key)return;
      const g=group(key);
      g.tries++;g.hits+=+ok;g.wrong+=+!ok;g.origins.add(kind);
      if(date>g.recent)g.recent=date;
      g.history.push({ok,at,date});
    }
    for(const [code,e] of Object.entries(log)){
      const [date,id,ts]=code.split("|");
      if(id?.startsWith("exam-"))dates.set(id.slice(5),date);
      if(id&&typeof e.ok==="boolean")add(id,e.ok,date,e.tipo,parseInt(ts,10)||0);
    }
    for(const t of results){
      if(seen.has(t.start))continue;
      seen.add(t.start);
      const date=dates.get(String(t.start))||localDate(t.start);
      for(const item of t.list)add("q:"+item.qid,item.choice===0,date,"Examen",t.start);
    }
    for(const err of Object.values(bank)){
      if(err.solved||!accept(err.id)||localDate(err.last)<from)continue;
      const key=topic(err.id,questions,err.kind);
      if(key)group(key).pending.push(err);
    }
    const rows=[...topics.values()];
    for(const row of rows){
      row.pending.sort((a,b)=>b.last-a.last);
      row.history.sort((a,b)=>a.at-b.at);
      row.rate=row.tries?row.hits/row.tries:null;
      row.pct=row.tries?Math.round(row.rate*100):null;
      row.level=row.pending.length||row.tries>=3&&row.rate<.7?0:row.tries<3?1:row.rate<.85?2:3;
    }
    return rows.sort((a,b)=>a.level-b.level||b.pending.length-a.pending.length||b.wrong-a.wrong||(a.rate??1)-(b.rate??1)||b.tries-a.tries||a.key.localeCompare(b.key));
  }
  return {analyze,topic};
})();
if(typeof module!=="undefined")module.exports=Metricas;
