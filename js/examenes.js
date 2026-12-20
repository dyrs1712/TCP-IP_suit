"use strict";
AtlasSession.run(()=>{
"use strict";
(() => {
  const {questions,errors,ic,esc,scopeOptions,matches,move,record,shuffle}=Aprender;
  const host=$("#learning"),query=new URLSearchParams(location.search);
  const source=query.get("lectura");
  const label=code=>book.get(code).label;
  const all=[...questions.values()];
  let scope=all.some(q=>q.code===source)?source:"";
  const pending=()=>Object.values(errors()).filter(e=>!e.solved);
  const tests=()=>get("resultados",[]);
  const load=()=>get("examen",null);
  const titleOf=q=>esc(label(q.code)+" · "+book.get(q.code).title);
  const clock=n=>[Math.floor(n/60),n%60].map(k=>String(k).padStart(2,"0")).join(":");
  const when=t=>new Date(t).toLocaleString("es-PE",{dateStyle:"medium",timeStyle:"short"});
  const resultCount=test=>test.list.filter(a=>a.choice===0).length;
  const percentage=t=>Math.round(100*resultCount(t)/t.list.length);
  let timer,active=null;
  function tabs(tab) {
    return `<nav class="tabs-a" aria-label="Secciones de exámenes">${[
      ["nuevo","exam","Examen"],["errores","flag","Banco de errores"],["historial","clockback","Historial"]
    ].map(([id,ico,text])=>`<a href="#${id}" ${id===tab?'aria-current="page"':""}>${ic(ico)}${text}${id==="errores" && pending().length?`<b>${pending().length}</b>`:""}</a>`).join("")}</nav>`+(active?`<div class="note-a wrap-up">${ic("time")}<p>Tienes un examen en curso. ${active.end?"El reloj sigue corriendo.":""} <a class="link" href="#nuevo">Continuar examen</a></p></div>`:"");
  }
  function go(hash){
    if(location.hash==="#"+hash)render();
    else location.hash=hash;
  }
  function setup(){
    const latest=tests()[0];
    host.innerHTML=tabs("nuevo")+`<div class="cols-a">
      <form class="box pane-a stack-a" id="prepare">
        <div><span class="tag">Práctica a tu medida</span><h2>Configura tu examen</h2></div>
        <label>Contenido<select id="scope">${scopeOptions(scope)}</select></label>
        <div class="pair-a">
        <label>Preguntas<select id="length"></select></label>
        <label>Temporizador<select id="minutes"><option value="0">Sin límite</option>
        ${[5,10,15,30,60,90,120].map(t=>`<option value="${t}">${t} minutos</option>`).join("")}</select></label>
        </div>
        <div class="note-a">${ic("shuffle",19)}<p id="sample"></p></div>
        <div class="row-a between-a"><button class="btn primary">Empezar examen ${ic("arrow")}</button>
        <small>Los errores se añaden al repaso de hoy.</small></div>
      </form>
      <aside class="stack-a">
        <div class="night-a"><span class="eyebrow">${ic("target")} Último examen</span>
          ${latest?`<strong>${percentage(latest)} %</strong><p>${resultCount(latest)} de ${latest.list.length} aciertos · ${esc(latest.name)}</p><a href="#resultado-${latest.start}">Ver corrección ${ic("arrow")}</a>`:
          `<strong>${all.length}</strong><p>Preguntas disponibles. Aquí verás tu resultado al terminar el primer examen.</p>`}
        </div>
        <div class="box pane-a stack-a compact-a"><h3>${ic("flag")} Banco de errores</h3>
        <p>${pending().length?`Tienes ${pending().length} ejercicios pendientes de corregir.`:"Aquí podrás reintentar preguntas de exámenes y ejercicios de subredes."}</p>
        <a class="link" href="#errores">Revisar errores ${ic("arrow",16)}</a></div>
      </aside>
    </div>`;
    const select=$("#scope"),len=$("#length"),pool=()=>all.filter(q=>matches(q.code,scope));
    function update(){
      scope=select.value;
      const n=pool().length;
      len.replaceChildren(...[...new Set([5,10,15,20,30,50,n].filter(k=>k<=n))].map(k=>new Option(k===n?`Todas (${n})`:k,k)));
      len.value=String(Math.min(10,n));
      $("#sample").textContent=`${n} preguntas disponibles. Las preguntas y alternativas se mezclan en cada intento. Verás las explicaciones al terminar.`;
    }
    select.onchange=update;update();
    $("#prepare").onsubmit=ev=>{
      ev.preventDefault();
      start(shuffle(pool()).slice(0,Number(len.value)),select.selectedOptions[0].text,Number($("#minutes").value));
    };
  }
  function start(rows,name,minutes=0){
    if (!rows.length)return;
    const now=Date.now();
    active={name,start:now,end:minutes?now+minutes*60000:0,pos:0,
      list:rows.map(q=>({qid:q.id,order:shuffle([0,1,2,3]),choice:null}))};
    set("examen",active);
    history.replaceState(null,"",location.pathname+location.search+"#nuevo");
    run();move();
  }
  function run(){
    clearInterval(timer);
    const current=active, {pos,list}=current, item=list[pos],q=questions.get(item.qid);
    const count=()=>list.filter(a=>a.choice!==null).length;
    host.innerHTML=`<div class="cols-a exam-live">
    <section class="box pane-a stack-a">
      <div class="row-a between-a"><span class="tag">Pregunta ${pos+1} de ${list.length}</span>
      <span class="pill-a">${ic("time",16)} <span id="timer"></span></span></div>
      <div><small>${titleOf(q)}</small><h2>${esc(q.q)}</h2></div>
      <div class="choices" role="group" aria-label="Elige una respuesta">
      ${item.order.map((n,i)=>`<button class="opt-a" data-opt="${n}" aria-pressed="${item.choice===n}"><b>${"ABCD"[i]}</b><span>${esc(q.options[n])}</span>${ic("check")}</button>`).join("")}</div>
      <div class="row-a between-a"><button class="btn ghost" id="prev-q" ${pos===0?"disabled":""}>${ic("left",16)} Anterior</button>
       <button class="btn primary" id="next-q">${pos===list.length-1?"Entregar examen":"Siguiente"} ${ic("arrow",17)}</button></div>
    </section>
    <aside class="box pane-a stack-a compact-a">
      <h3>${esc(current.name)}</h3>
      <div><p id="answered" aria-live="polite"></p><progress class="meter-a" max="${list.length}" value="${count()}"></progress></div>
      <div class="palette-a">${list.map((a,i)=>`<button aria-label="Pregunta ${i+1}" data-jump="${i}" ${i===pos?'aria-current="step"':""} class="${a.choice!==null?"filled":""}">${i+1}</button>`).join("")}</div>
      <button class="btn ghost" id="finish" ${pos===list.length-1?"hidden":""}>Entregar examen</button>
      <small>Tu avance se guarda con cada respuesta. ${current.end?"El reloj sigue corriendo si sales de la página.":"Puedes salir y volver a esta página para continuar."}</small>
      <button class="link" id="discard">Descartar intento</button>
    </aside></div>`;
    function tick(){
      if(current.end && current.end<=Date.now()){finish(true);return;}
      const seconds=current.end?Math.ceil((current.end-Date.now())/1000):Math.floor((Date.now()-current.start)/1000);
      $("#timer").textContent=clock(Math.max(seconds,0))+(current.end?" restantes":"");
    }
    const summary=()=>{$("#answered").textContent=`${count()} de ${list.length} respondidas`;$(".meter-a").value=count();};
    summary();
    function jump(i){current.pos=i;set("examen",current);run();move();}
    $$("[data-opt]").forEach(b=>b.onclick=()=>{
      if(current.end && current.end<=Date.now())return finish(true);
      item.choice=Number(b.dataset.opt);
      $$("[data-opt]").forEach(b2=>b2.setAttribute("aria-pressed",String(b===b2)));
      $(`[data-jump="${pos}"]`).classList.add("filled");summary();set("examen",current);
    });
    $$("[data-jump]").forEach(b=>b.onclick=()=>jump(Number(b.dataset.jump)));
    $("#prev-q").onclick=()=>jump(pos-1);
    $("#next-q").onclick=()=>pos+1<list.length?jump(pos+1):finish(false);
    $("#finish").onclick=()=>finish(false);
    $("#discard").onclick=()=>{
      if(confirm("¿Descartar las respuestas de este intento? El historial se conservará.")){
        clearInterval(timer);active=null;set("examen",null);render();move();
      }
    };
    timer=setInterval(tick,500);tick();
  }
  function finish(auto){
    if(!active)return;
    if(load()?.start!==active.start){render();return;}
    const blank=active.list.filter(a=>a.choice===null).length;
    if(!auto && blank && !confirm(`${blank===1?"Queda una pregunta sin responder. Se contará como error.":"Quedan "+blank+" sin responder. Se contarán como errores."} ¿Entregar de todos modos?`))return;
    clearInterval(timer);
    const t=active;
    active=null;
    if(tests().some(x=>x.start===t.start)){go("resultado-"+t.start);return;}
    t.expired=auto || !!(t.end && Date.now()>=t.end);
    t.elapsed=Math.round(((t.expired?t.end:Date.now())-t.start)/1000);
    record(t.list.map(a=>({id:"q:"+a.qid,ok:a.choice===0,details:{choice:a.choice}})));
    set("resultados",[t,...tests()]);set("examen",null);
    go("resultado-"+t.start);
  }
  function explain(q,choice,open=false){
    return `<details class="rationale" ${open?"open":""}><summary>${ic("down",16)} Ver explicación</summary>
      <p>Tu respuesta · <b>${esc(q.options[choice]??"Sin responder")}</b></p>
      <p class="ok-a">Correcta · <b>${esc(q.options[0])}</b></p>
      <p>${esc(q.why)}</p><a href="${route(book.get(q.code))}" class="link">${ic("book",16)} ${titleOf(q)}</a></details>`;
  }
  function correction(t){
    const n=resultCount(t),total=t.list.length,failed=t.list.filter(a=>a.choice!==0);
    host.innerHTML=tabs("historial")+`<section class="night-a score-a"><div class="score-circle"><strong>${percentage(t)}%</strong></div>
      <div><span class="eyebrow">${t.expired?"Tiempo agotado":"Examen finalizado"}</span><h2>${n} de ${total} aciertos</h2>
      <p>${esc(t.name)} · ${clock(t.elapsed)} · ${when(t.start)}</p></div>
      <div class="row-a">${failed.length?'<button class="btn mint" id="retry">Reintentar errores</button>':""}<a href="#nuevo">Nuevo examen ${ic("arrow",16)}</a></div></section>
      <div class="row-a between-a review-a"><h2>Corrección</h2><a class="link" href="repaso.html">Ver repaso de hoy ${ic("calendar")}</a></div>
      <div class="stack-a compact-a">${t.list.map((item,i)=>{
        const q=questions.get(item.qid),ok=item.choice===0;
        return `<article class="box pane-a feedback-a"><span class="tag ${ok?"ok-a":"wrong-a"}">${i+1} · ${ok?"Correcta":item.choice===null?"Sin responder":"Incorrecta"}</span>
        <h3>${esc(q.q)}</h3>${explain(q,item.choice,!ok)}</article>`;
      }).join("")}</div>`;
    if(failed.length)$("#retry").onclick=()=>start(shuffle(failed).map(a=>questions.get(a.qid)),"Reintento de errores");
  }
  function historyList(){
    host.innerHTML=tabs("historial")+`<div class="stack-a compact-a"><p>Resultados ordenados del más reciente al más antiguo.</p>${tests().map(t=>`<a class="box row-a history-item" href="#resultado-${t.start}">
       <b>${percentage(t)}%</b><div><strong>${esc(t.name)}</strong><p>${when(t.start)} · ${resultCount(t)}/${t.list.length} aciertos · ${clock(t.elapsed)}</p></div>${ic("right")}</a>`).join("")||'<div class="box empty-a">Todavía no tienes exámenes terminados. <a href="#nuevo" class="link">Empezar uno</a></div>'}</div>`;
  }
  function errorList(resolved=false){
    const chapter=query.get("reforzar"), selected=chapter&&book.has(chapter);
    const data=Object.values(errors()).filter(e=>!selected||(e.id.startsWith("q:")&&questions.get(e.id.slice(2))?.code===chapter)).sort((a,b)=>b.last-a.last);
    const n=data.filter(e=>!e.solved).length;
    const rows=data.filter(e=>e.solved===resolved);
    const qs=rows.filter(x=>x.id.startsWith("q:")).map(x=>questions.get(x.id.slice(2)));
    host.innerHTML=tabs("errores")+(selected?`<div class="notice-l">${esc(book.get(chapter).title)} · Preguntas de examen <a class="link" href="examenes.html#errores">Ver todo el banco</a></div>`:"")+`<div class="row-a between-a bank-a"><div class="row-a">
      <button class="btn ghost" id="only-open" aria-pressed="${!resolved}">Pendientes · ${n}</button>
      <button class="btn ghost" id="only-done" aria-pressed="${resolved}">Resueltos · ${data.length-n}</button></div>
      ${qs.length?`<button id="retry" class="btn primary">${ic("reset",16)} Practicar preguntas (${qs.length})</button>`:""}</div>
      <p class="bank-note">Cada error se programa para hoy. Resuélvelo en un nuevo intento para marcarlo como corregido.</p>
      <div class="stack-a compact-a">${rows.map(e=>{
        const q=questions.get(e.id.slice(2));
        return `<article class="box pane-a feedback-a"><div class="row-a between-a"><span class="tag">${esc(q?label(q.code):e.kind)} · ${e.misses} ${e.misses===1?"fallo":"fallos"}</span><small>${when(e.last)}</small></div>
          <h3>${esc(q?q.q:e.prompt)}</h3>
          ${q?explain(q,e.choice):`<details class="rationale"><summary>${ic("down",16)} Ver solución</summary><p>${esc(e.answer)}</p></details>`}
          ${q?`<button class="link" data-redo="${q.id}">${ic("reset",15)} Volver a intentar</button>`:`<a class="link" href="${Actividad.ruta(e.id)}">${ic("calc",16)} Resolver de nuevo</a>`}</article>`;
      }).join("")||`<div class="box empty-a">${resolved?"Aquí verás los errores que corrijas.":"No tienes errores pendientes."} <a class="link" href="#nuevo">Hacer un examen</a></div>`}</div>`;
    $("#only-open").onclick=()=>errorList(false);
    $("#only-done").onclick=()=>errorList(true);
    if(qs.length)$("#retry").onclick=()=>start(shuffle(qs),"Banco de errores");
    $$("[data-redo]").forEach(b=>b.onclick=()=>start([questions.get(b.dataset.redo)],"Banco de errores"));
  }
  function render(){
    clearInterval(timer);
    active=load();
    const hash=location.hash.slice(1);
    if(active && active.end && active.end<=Date.now()){finish(true);return;}
    if(active && !["errores","historial"].includes(hash) && !hash.startsWith("resultado-")){run();return;}
    if(active && active.end) timer=setInterval(()=>{if(active && active.end<=Date.now())finish(true);},500);
    if(hash==="errores")return errorList();
    if(hash==="historial")return historyList();
    if(hash.startsWith("resultado-")){
      const t=tests().find(t=>"resultado-"+t.start===hash);
      if(t)return correction(t);
    }
    setup();
  }
  document.addEventListener("atlas:cambio",e=>{
    if(e.detail.some(k=>["examen","fallos","resultados"].includes(k)))render();
  });
  window.addEventListener("hashchange",()=>{render();move();});
  window.addEventListener("storage",e=>{if(AtlasSession.isLocal()&&e.key===prefix+"examen")render();});
  window.addEventListener("pageshow",e=>{if(e.persisted)render();});
  render();
})();
});
