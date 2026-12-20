"use strict";
const CC=(()=>{
 const {esc:e,day,ic}=Aprender,host=$("#cc-content");
 const labels={mapa:"Roadmap",hoy:"Hoy",labs:"Laboratorios",examen:"Exámenes",repaso:"Refuerzo",entrevista:"Entrevista"};
 const labNames={switch:"Switching",routing:"Routing",acl:"Listas de acceso",ios:"Cisco IOS",wifi:"Wireless · WLC",services:"Servicios IP",automation:"Automatización e IA",capture:"Wireshark",pt:"Packet Tracer",fault:"Troubleshooting"};
 const state={v:0,en:false,page:"mapa",arg:"",cleanup:null},pages={};
 const stats=()=>get("ccna",{});
 function store(key,value){const d=stats();d[key]={...value,updated:Date.now()};return set("ccna",d);}
 const key=k=>"v"+state.v+"-"+k;
 const read=(k,def={})=>stats()[key(k)]||def;
 const save=(k,x)=>store(key(k),x);
 const course=()=>CCModel.course(state.v);
 const units=()=>course().flatMap(d=>d.units);
 const unit=id=>units().find(t=>t.id===id);
 const unitFor=(old,newer)=>state.v?newer:old;
 const lang=(en,es)=>state.en?en:es;
 function init(){
   const config=stats().config||{};
   state.v=[0,1].includes(config.v)?config.v:+(day()>="2027-02-03");state.en=config.en===true;
   $("#cc-version").value=String(state.v);$("#cc-lang").value=state.en?"en":"es";
   $("#cc-version").onchange=()=>{state.v=+$("#cc-version").value;store("config",{v:state.v,en:state.en});go("mapa");};
   $("#cc-lang").onchange=()=>{state.en=$("#cc-lang").value==="en";store("config",{v:state.v,en:state.en});if(["quiz","entrevista"].includes(state.page))render(false);};
   window.addEventListener("hashchange",()=>render());
   document.addEventListener("atlas:cambio",ev=>{if(ev.detail.includes("ccna")&&["mapa","hoy","repaso","examen"].includes(state.page))render(false);});
   window.addEventListener("storage",ev=>{if(AtlasSession.isLocal()&&ev.key===prefix+"ccna"&&["mapa","hoy","repaso","examen"].includes(state.page))render(false);});
   render(false);
 }
 function go(h){if(location.hash==="#"+h)render();else location.hash=h;}
 function render(move=true){
   if(state.cleanup){state.cleanup();state.cleanup=null;}
   const [p,arg]=location.hash.slice(1).split("/");
   state.page=Object.hasOwn(pages,p)?p:"mapa";state.arg=arg||"";
   const current=Object.hasOwn(labNames,state.page)?"labs":state.page==="quiz"||state.page==="resultado"?"examen":state.page==="tema"?"mapa":state.page;
   $("#cc-nav").innerHTML=Object.entries(labels).map(([id,n])=>`<a href="#${id}" ${id===current?'aria-current="page"':""}>${n}</a>`).join("");
   $("#cc-lang").disabled=state.page==="quiz"&&read("run").mode==="mock";
   if($("#cc-lang").disabled)$("#cc-lang").value="en";else $("#cc-lang").value=state.en?"en":"es";
   host.replaceChildren();pages[state.page](state.arg);
   if(move){window.scrollTo(0,0);host.focus({preventScroll:true});}
 }
 function bar(text,extra=""){return `<div class="cr"><h2>${text}</h2>${extra}</div>`;}
 function button(name,id,style="primary"){return `<button type="button" class="btn ${style}" id="${id}">${name}</button>`;}
 function link(name,path,style="ghost"){return `<a href="#${path}" class="btn ${style}">${name}</a>`;}
 function note(msg,ok=true){return `<div class="cc-note${ok?"":" bad"}" role="status">${msg}</div>`;}
 const tag=text=>`<span class="cc-tag">${text}</span>`;
 const box=(html,cl="")=>`<section class="box panel ${cl}">${html}</section>`;
 const code=t=>`<pre class="output"><code>${e(t)}</code></pre>`;
 const sel=(id,label,values,val,cl="")=>`<label class="field ${cl}">${label}<select id="${id}">${values.map(pair=>{const [k,t]=Array.isArray(pair)?pair:[pair,pair];return `<option value="${e(k)}"${String(val)===String(k)?" selected":""}>${e(t)}</option>`;}).join("")}</select></label>`;
 const input=(id,label,value="",max=100)=>`<label class="field">${label}<input autocomplete="off" id="${id}" value="${e(value)}" maxlength="${max}"></label>`;
 function click(id,fn){const n=document.getElementById(id);if(n)n.onclick=fn;}
 const val=id=>document.getElementById(id).value;
 function record(rows,source="Práctica"){
   const d=stats(),now=Date.now();
   for(const {id,ok,level=1,ref,lab} of rows){
     if(!unit(id))continue;
     const k=key("u"+id),u=d[k]||{levels:[0,0,0,0],recent:[],mistakes:0,streak:0,count:0};
     u.levels[level]=ok?1:-1;u.recent=[...u.recent,+ok].slice(-5);u.updated=now;
     u.streak=ok?u.streak+1:0;u.mistakes+=+!ok;u.count++;
     u.due=ok?day([1,3,7,14,30][Math.min(4,u.streak-1)]):day();
     u.source=source;
     if(!ok){u.pending=true;u.ref=ref||null;u.lab=lab||"";}
     else if(u.pending&&(!u.lab||u.lab===lab)&&(!u.ref||ref?.[0]===u.ref[0])){u.pending=false;u.ref=null;u.lab="";}
     if(u.pending)u.due=day();
     d[k]=u;
   }
   if(set("ccna",d)){
     const log=get("actividad",{}),key=day()+"|ccna-"+state.v+"-"+now;
     log[key]={tipo:"CCNA · "+source,ccTotal:rows.length,ccHits:rows.filter(row=>row.ok).length};
     set("actividad",log);
   }
 }
 function evidence(id){return read("u"+id,{levels:[0,0,0,0],recent:[],count:0,mistakes:0});}
 function metric(items){
   const data=items.map(t=>evidence(t.id)),tried=data.filter(t=>t.count),rate=x=>x.recent.reduce((a,b)=>a+b,0)/x.recent.length;
   return {coverage:tried.length,total:items.length,score:tried.length?Math.round(tried.reduce((a,t)=>a+rate(t),0)*100/tried.length):null,weighted:tried.reduce((a,t)=>a+rate(t),0)/items.length,missed:data.filter(t=>t.pending).length};
 }
 function priority(){
   const list=units().map(u=>({...u,ev:evidence(u.id)}));
   const rank=u=>u.ev.pending?0:u.ev.due<=day()?1:!u.ev.count?2:3;
   return list.sort((a,b)=>rank(a)-rank(b)||(a.ev.due||"").localeCompare(b.ev.due||"")||a.ev.count-b.ev.count);
 }
 function challenge(id,level,source=labNames[state.page]){
   let done=false;
   return ok=>{
     if(done)return;
     record([{id,level,ok,lab:state.page}],source);
     if(ok)done=true;
   };
 }
 function download(name,contents,type="text/plain"){
   const url=URL.createObjectURL(new Blob([contents],{type})),a=document.createElement("a");
   a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
 }
 const heading=(s,extra="")=>`<div class="lab-crumb"><a href="#labs">← Laboratorios</a><span> / </span>${labNames[state.page]||""}</div>${bar(s,extra)}`;
 return {state,pages,labNames,labels,stats,save,read,store,course,unit,units,unitFor,lang,init,go,render,bar,button,link,tag,note,box,code,sel,input,click,val,record,evidence,metric,priority,challenge,download,heading,e,day,ic,host};
})();
