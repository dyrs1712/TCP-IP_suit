"use strict";
const CCTest=(()=>{
 const {state,pages,host,read,save,go,lang,record,priority,click,box,bar,button,link,tag,note,code,e,day,course}=CC;
 const {item,generate,correct}=CCModel;
 const kinds={diagnostic:"Diagnóstico",mock:"Simulacro",daily:"Reto diario",review:"Refuerzo",single:"Práctica"};
 const empty=(q,a)=>a==null||q.type==="cli"&&!a.trim()||q.type==="multi"&&!a.length||q.type==="match"&&a.filter(x=>x!=null).length<q.choices.length;
 const format=s=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");
 function start(mode,id,exact){
   const active=read("run"),old=read("history",{list:[]}).list;
   if(active.live&&active.end&&active.end<=Date.now()){finish(active,true);return;}
   if(active.live&&active.mode===mode&&mode!=="single"){go("quiz");return;}
   if(active.live&&!confirm(`Tienes una sesión de ${kinds[active.mode]} a medias. ¿Descartarla y empezar otra?`))return;
   const now=Date.now(),today=day();
   const seed=mode==="daily"?Number(today.replaceAll("-",""))+state.v:now%1000000000;
   let pref=priority().filter(u=>mode==="review"?!u.ev.lab&&(u.ev.pending||u.ev.due<=day()):true).map(u=>u.id);
   if(mode==="single")pref=[id];
   if(["daily","diagnostic","mock"].includes(mode))pref=[];
   if(mode==="mock"){
     const recent=old.find(x=>x.mode==="mock");
     if(recent){
       const seen=new Set(recent.list.map(([i])=>CCItems[i][state.v]));
       pref=CCModel.mix(CC.units().map(u=>u.id).filter(id=>!seen.has(id)),CCModel.rng(seed));
     }
   }
   let list=exact?[exact]:generate(state.v,mode,seed,pref);
   if(mode==="review")list=list.map(pair=>{const u=CC.evidence(CCItems[pair[0]][state.v]);return u.ref||pair;});
   if(mode==="daily"&&old.some(t=>t.mode==="daily"&&t.date===today)){go("resultado/"+old.find(t=>t.mode==="daily"&&t.date===today).start);return;}
   if(!list.length)return notify("No hay preguntas pendientes.");
   const test={live:true,start:now,date:today,mode,end:mode==="mock"?now+7200000:0,at:0,list,answers:list.map(()=>null),marked:[],en:mode==="mock"?true:state.en};
   if(save("run",test))go("quiz");
 }
 function finish(t,expired){
   const latest=read("run");
   if(latest.start!==t.start||!latest.live){go("examen");return;}
   if(latest.updated!==t.updated){if(expired)return finish(latest,true);notify("El intento cambió en otro dispositivo. Revisa las últimas respuestas.");CC.render(false);return;}
   const rows=t.list.map((ref,i)=>{const q=item(state.v,...ref);return {id:q.id,ok:correct(q,t.answers[i]),level:q.level,ref};});
   const score=rows.filter(x=>x.ok).length;
   const result={...t,live:false,expired,score,seconds:Math.min(t.end?7200:9999999,Math.max(0,Math.round((Date.now()-t.start)/1000)))};
   const history=read("history",{list:[]}).list;
   const list=[result,...history.filter(x=>x.start!==t.start)];
   const kept=list.filter((x,i)=>i<8||x.mode==="mock"&&list.slice(0,i).filter(b=>b.mode==="mock").length<4||["diagnostic","daily"].includes(x.mode)&&list.findIndex(b=>b.mode===x.mode)===i);
   if(!save("history",{list:kept}))return;
   save("run",{live:false});record(rows,kinds[t.mode]);go("resultado/"+t.start);
 }
 function results(t){
   return `<a class="cc-line" href="#resultado/${t.start}"><span><b>${kinds[t.mode]}</b><small>${t.date} · ${format(t.seconds)} min ${t.expired?"· Tiempo agotado":""}</small></span><strong>${t.score}/${t.list.length} →</strong></a>`;
 }
 const resume=()=>read("run").live?`<div class="cc-note cr"><span>En curso · ${kinds[read("run").mode]} · ${read("run").at+1}/${read("run").list.length}</span>${link("Continuar","quiz","primary")}</div>`:"";
 function actions(){
   click("cc-diagnose",()=>start("diagnostic"));click("cc-mock",()=>start("mock"));
   click("cc-daily",()=>start("daily"));click("cc-review",()=>start("review"));
 }
 pages.examen=()=>{
   const hist=read("history",{list:[]}).list;
   host.innerHTML=resume()+`<div class="cc-grid">${box(`${tag("20 preguntas · Sin reloj")}<h2>Diagnóstico inicial</h2><p>Mide tu punto de partida en cada dominio. Se incluyen todos los bloques con su peso correspondiente.</p>${button("Iniciar diagnóstico","cc-diagnose")}`)}
   ${box(`${tag("40 preguntas · 120 min")}<h2>Simulacro en inglés</h2><p>Practica selección única y múltiple, asociaciones y comandos. El reloj sigue al cerrar la página. Al terminar, revisa las explicaciones en español.</p>${button("Iniciar simulacro","cc-mock")}`)}</div>
   ${box(`<h3>Distribución del simulacro · v${CCModel.versions[state.v].label}</h3>${course().map(d=>`<div class="cc-line"><span>${d.name}</span><b>${d.weight*0.4} · ${d.weight} %</b></div>`).join("")}<small>Preguntas originales de Atlas. El tamaño y la calificación son de práctica. Puedes marcar preguntas y volver a ellas.</small>`)}
   ${box(bar("Intentos recientes",link("Ver refuerzo","repaso"))+(hist.length?hist.map(results).join(""):"<p>Aquí aparecerán tus resultados y las explicaciones de cada ejercicio.</p>"))}`;
   actions();
 };
 function question(q,a){
   if(q.type==="cli")return code(q.extra)+`<label class="field">Comando completo, sin prompt<input id="cmd" maxlength="170" spellcheck="false" autocomplete="off" placeholder="Escribe el comando IOS" value="${e(a||"")}"></label>`;
   if(q.type==="match")return `<p>Arrastra cada ficha a su término o elige en la lista.</p>
    <div class="cr chips">${q.order.map(i=>`<span draggable="true" data-drag="${i}">${e(q.choices[i])}</span>`).join("")}</div>${q.extra.map((term,j)=>`<label class="cc-line drop">${e(term)}<select aria-label="${e(term)}" data-match="${j}"><option value="">Elegir</option>${q.order.map(i=>`<option value="${i}"${a?.[j]===i?" selected":""}>${e(q.choices[i])}</option>`).join("")}</select></label>`).join("")}`;
   return (q.extra?code(q.extra):"")+q.order.map((i,j)=>`<label class="cc-answer"><input type="${q.type==="one"?"radio":"checkbox"}" name="option" value="${i}" ${q.type==="one"?a===i?"checked":"":a?.includes(i)?"checked":""}><span>${"ABCD"[j]}</span>${e(q.choices[i])}</label>`).join("");
 }
 pages.quiz=()=>{
   const t=read("run");
   if(!t.live){go("examen");return;}
   if(t.end&&t.end<=Date.now()){finish(t,true);return;}
   const all=t.list.map(r=>item(state.v,...r)),n=all.length,timed=t.mode==="mock";
   let en=timed||state.en,endDialog=false;
   const blanks=()=>all.filter((q,i)=>empty(q,t.answers[i])).length;
   function persist(){
     const last=read("run");
     if(last.start!==t.start||last.updated!==t.updated){notify("El intento cambió en otra pestaña. Se ha actualizado.");CC.render(false);return false;}
     if(!save("run",t))return false;
     t.updated=read("run").updated;return true;
   }
   const tick=()=>{
     const remaining=Math.ceil((t.end-Date.now())/1000);
     if(timed&&remaining<=0){clearInterval(timer);finish(t,true);}
     else if($("#cc-time"))$("#cc-time").textContent=timed?format(remaining):"Sin reloj";
   };
   const timer=setInterval(tick,1000);state.cleanup=()=>clearInterval(timer);
   function render(scroll=true){
     const i=t.at,q=all[i],a=t.answers[i],marked=t.marked.includes(i);
     host.innerHTML=`<div class="cr"><a class="link" href="#examen">← Guardar y salir</a><strong id="cc-time"></strong></div>
     <div class="cc-work"><section class="box panel"><div class="cr">${tag(kinds[t.mode]+" · "+(i+1)+" de "+n)}${timed?"":button(en?"Ver en español":"Ver en inglés","translate","ghost")}</div>
       <h2 class="cc-question" lang="${en?"en":"es"}">${e(en?q.en:q.es)}</h2>${q.type==="multi"?"<small>Marca dos opciones.</small>":""}
       <div id="cc-fields">${question(q,a)}</div><div class="cr">
       ${i?button("Anterior","prev","ghost"):""}${n>1?button(marked?"Quitar marca":"Marcar","flag","ghost"):""}
       ${i<n-1?button("Siguiente","next"):button(n===1?"Comprobar":"Finalizar","end")}</div>
       <div id="cc-confirm"></div></section>
       ${box(`<h3>Tu sesión</h3><div id="cc-numbers"></div>${n>1?button("Entregar ahora","early","ghost"):""}<p><small>Las respuestas se guardan al elegirlas. Las omitidas cuentan como error al entregar.</small></p>`,"quiz-side")}</div>`;
     tick();
     function numbers(){
       $("#cc-numbers").innerHTML=`<p>${n-blanks()} respondidas · ${t.marked.length} marcadas</p><div class="cc-numbers">${all.map((q,j)=>`<button class="${empty(q,t.answers[j])?"":"done"} ${t.marked.includes(j)?"flag":""}" aria-label="Pregunta ${j+1}${t.marked.includes(j)?", marcada":""}" ${i===j?'aria-current="step"':""} data-jump="${j}">${j+1}</button>`).join("")}</div>`;
       $$("[data-jump]").forEach(b=>b.onclick=()=>jump(+b.dataset.jump));
     }
     numbers();
     const jump=j=>{t.at=j;if(persist())render();};
     const answer=x=>{if(t.end&&Date.now()>=t.end){finish(t,true);return;}t.answers[i]=x;if(persist())numbers();if(endDialog)confirmEnd();};
     $$('#cc-fields input[name="option"]').forEach(b=>b.onchange=()=>answer(q.type==="one"?+b.value:$$('#cc-fields input:checked').map(x=>+x.value)));
     if($("#cmd"))$("#cmd").oninput=()=>answer($("#cmd").value);
     $$("[data-drag]").forEach(b=>b.ondragstart=ev=>ev.dataTransfer.setData("text/plain",b.dataset.drag));
     $$("[data-match]").forEach(s=>{
       s.onchange=()=>{const m=$$("[data-match]");for(const el of m)if(el!==s&&el.value===s.value)el.value="";answer(m.map(x=>x.value===""?null:+x.value));};
       s.parentElement.ondragover=ev=>ev.preventDefault();
       s.parentElement.ondrop=ev=>{ev.preventDefault();const d=ev.dataTransfer.getData("text/plain");if(/^[0-2]$/.test(d)){s.value=d;s.onchange();}};
     });
     function confirmEnd(){
       if(n===1){if(blanks())return notify("Completa tu respuesta.");finish(t,false);return;}
       endDialog=true;$("#cc-confirm").innerHTML=note(`<b>¿Entregar este intento?</b> Quedan ${blanks()} sin contestar. ${button("Confirmar entrega","confirm-end")}`,!blanks());
       click("confirm-end",()=>finish(t,false));$("#confirm-end").focus({preventScroll:true});$("#cc-confirm").scrollIntoView({block:"nearest"});
     }
     click("translate",()=>{en=!en;render(false);});click("prev",()=>jump(i-1));click("next",()=>jump(i+1));
     click("flag",()=>{t.marked=marked?t.marked.filter(x=>x!==i):[...t.marked,i];if(persist())render(false);});
     click("end",confirmEnd);click("early",confirmEnd);endDialog=false;
     if(scroll)window.scrollTo(0,0);
   }
   render(false);
 };
 function review(q,a,i,single=false){
   const right=correct(q,a),ans=q.type==="cli"?a:q.type==="match"?q.extra.map((t,j)=>t+" → "+(q.choices[a?.[j]]||"—")).join(" · "):q.type==="one"?q.choices[a]:(a||[]).map(x=>q.choices[x]).join(", ");
   return `<details class="cc-review" ${single?"open":""}><summary><span class="${right?"cc-good":"cc-bad"}">${right?"✓":"×"}</span> ${i+1}. ${e(q.title)} · ${q.id}</summary>
     <p lang="en">${e(q.en)}</p><p><b>${e(q.es)}</b></p>${typeof q.extra==="string"&&q.extra?code(q.extra):""}
     <p>Tu respuesta · <strong>${e(ans||"Sin respuesta")}</strong></p>
     ${q.choices.map((c,k)=>`<div class="cc-explain"><b class="${q.type==="match"||k===0||q.type==="multi"&&k===1?"cc-good":"cc-bad"}">${q.type==="match"?q.extra[k]+" → ":k===0||q.type==="multi"&&k===1?"✓ ":"× "}${e(c)}</b> · ${e(q.why[k])}</div>`).join("")}
     <div class="cr">${link("Estudiar el objetivo","tema/"+q.id)}<button class="link" data-again="${q.index}">Practicar de nuevo →</button></div></details>`;
 }
 pages.resultado=id=>{
   const t=read("history",{list:[]}).list.find(x=>x.start===+id);
   if(!t){go("examen");return;}
   const qs=t.list.map(r=>item(state.v,...r)),ok=i=>correct(qs[i],t.answers[i]);
   const summary=course().map((d,i)=>{
    const group=qs.map((q,j)=>q.id.startsWith((i+1)+".")?j:-1).filter(j=>j>=0);
    return group.length?`<div class="cc-line"><span>${d.name}</span><b>${group.filter(ok).length}/${group.length}</b></div>`:"";
   }).join("");
   host.innerHTML=box(`<div class="cr"><h2>${kinds[t.mode]} · ${t.score}/${qs.length}</h2>${tag(Math.round(t.score*100/qs.length)+" % · "+format(t.seconds)+" min")}</div>${t.expired?note("Se agotaron los 120 minutos. Se corrigieron las respuestas guardadas.",false):""}
   ${qs.length>1?summary:""}<div class="cr">${link("Ver mi plan","hoy","primary")}${link("Reforzar errores","repaso")}${link("Exámenes","examen")}</div>`)+
   box(bar("Corrección",qs.length>1?`<label><input type="checkbox" id="missed"> Solo errores</label>`:"")+`<div id="correction">${qs.map((q,i)=>review(q,t.answers[i],i,qs.length===1)).join("")}</div>`);
   $$("[data-again]").forEach(b=>b.onclick=()=>start("single",null,[+b.dataset.again,Math.floor(Math.random()*1e9)]));
   click("missed",()=>{$$(".cc-review").forEach((n,i)=>n.hidden=$("#missed").checked&&ok(i));});
 };
 return {start,resume,actions,results};
})();
