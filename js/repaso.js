"use strict";
AtlasSession.run(()=>{
"use strict";
(() => {
  const {ic,esc,day,date,agenda,saveAgenda,add,errors,shuffle,matches,scopeOptions,questions,terms,move}=Aprender;
  const host=$("#learning");
  const {schedule,spacing}=Aprender;
  let queue=[],total=0,remembered=0,scope="";
  const cards=TARJETAS.map(([code,anchor,q,a],idx)=>({code,anchor,q,a,id:"c:"+idx}));
  function entry(id,bank){
    const key=id.slice(2);
    if(id.startsWith("c:")){
      const card=cards[Number(key)];
      if(!card)return;
      const doc=book.get(card.code);
      return {card:true,name:"Tarjeta · "+doc.label,q:card.q,a:card.a,url:route(doc,card.anchor),link:"Ver lectura"};
    }
    if(id.startsWith("t:")){
      const t=terms.get(key);
      if(!t)return;
      return {name:"Glosario",q:"¿Qué significa "+t.title+"?",a:[t.def,t.example].filter(Boolean).join("\n\n"),url:"glosario.html?termino="+encodeURIComponent(t.id),link:"Abrir término"};
    }
    if(id.startsWith("q:")){
      const q=questions.get(key);
      if(!q)return;
      const doc=book.get(q.code);
      return {name:"Examen · "+doc.label,q:q.q,a:q.options[0]+"\n\n"+q.why,url:route(doc),link:"Ver lectura"};
    }
    const n=bank[id];
    if(n)return {name:n.kind,q:n.prompt,a:n.answer,url:Actividad.ruta(id),link:"Resolver de nuevo"};
  }
  function listing(){
    const bank=errors(),today=day();
    return Object.entries(agenda()).map(([id,v])=>({id,...v,info:entry(id,bank),ready:v.due<=today})).filter(r=>r.info).sort((a,b)=>a.due.localeCompare(b.due));
  }
  function dashboard(summary=""){
    const list=listing(),ready=list.filter(r=>r.ready),planned=list.filter(r=>!r.ready);
    const days=Array.from({length:7},(_,i)=>({
      label:i===0?"Hoy":new Date(day(i)+"T12:00:00").toLocaleDateString("es-PE",{weekday:"short"}).replace(".",""),
      count:i===0?ready.length:planned.filter(item=>item.due===day(i)).length
    }));
    const max=Math.max(...days.map(x=>x.count),1);
    host.innerHTML=`${summary?`<div class="note-a wrap-up" role="status">${ic("done",22)}<p>${esc(summary)}</p></div>`:""}
    <div class="cols-a agenda-top"><div class="night-a">
      <span class="eyebrow">${ic("calendar")} Para hoy</span>
      <strong>${ready.length} <small>de ${list.length}</small></strong>
      <p>${ready.length?"Incluye tarjetas pendientes y errores recientes.":planned.length?"Estás al día. Tu siguiente repaso es el "+date(planned[0].due)+".":"Añade tarjetas del temario o guarda un término desde el glosario."}</p>
      ${ready.length?`<button id="begin" class="btn mint">Empezar repaso ${ic("arrow")}</button>`:'<a href="#add-list">Elegir tarjetas '+ic("down")+'</a>'}
    </div>
    <section class="box pane-a stack-a compact-a"><h3>Próximos 7 días</h3>
      <div class="week-a">${days.map((d,i)=>`<div title="${esc(date(day(i)))} · ${d.count}"><b>${d.count}</b><span style="height:${4+72*d.count/max}px"></span><small>${esc(d.label)}</small></div>`).join("")}</div>
      <small>Los vencimientos se calculan con la fecha de tu dispositivo.</small></section>
    </div>
    <form id="add-list" class="box pane-a stack-a compact-a">
      <div class="row-a between-a"><h2>Añadir tarjetas</h2><a class="link" href="tarjetas.html">Elegir una por una ${ic("arrow",16)}</a></div>
      <p>Selecciona un grupo de las ${cards.length} tarjetas de la guía. Se omiten las que ya programaste.</p>
      <div class="row-a add-controls"><label>Contenido<select id="from">${scopeOptions(scope)}</select></label>
        <label>Cantidad<select id="amount"></select></label>
        <button class="btn primary" id="add">${ic("plus",17)} Añadir para hoy</button></div>
      <div class="note-a">${ic("bulb")}<p>Si recuerdas una respuesta, volverá en 1, 3, 7, 14 y luego cada 30 días. Si fallas, vuelve a la lista de hoy. Los errores se corrigen en el <a class="link" href="examenes.html#errores">banco de errores</a>.</p></div>
    </form>
    <section class="box pane-a stack-a compact-a">
      <div class="row-a between-a"><h2>Mi agenda</h2><select aria-label="Filtrar agenda" id="filter-queue"><option value="">Todas las fechas</option><option value="today">Para hoy</option><option value="later">Próximas</option></select></div>
      <div id="planned"></div><small>La agenda se sincroniza cuando usas tu cuenta.</small>
    </section>`;
    if(ready.length)$("#begin").onclick=()=>{queue=ready.map(r=>r.id);total=queue.length;remembered=0;study();move();};
    const from=$("#from"),amount=$("#amount"),form=$("#add-list");
    const available=()=>{
      const a=agenda();
      return cards.filter(c=>matches(c.code,scope)&&!a[c.id]);
    };
    function update(){
      scope=from.value;
      const n=available().length;
      const nums=[...new Set([1,5,10,20,n].filter(v=>v<=n))];
      amount.replaceChildren(...nums.map(v=>new Option(n===v?`Todas (${n})`:v,v)));
      amount.value=Math.min(n,5);
      amount.disabled=$("#add").disabled=n===0;
      if(!n)amount.replaceChildren(new Option("Sin nuevas","0"));
    }
    from.onchange=update;update();
    form.onsubmit=e=>{
      e.preventDefault();
      const n=add(shuffle(available()).slice(0,Number(amount.value)).map(c=>c.id));
      dashboard();move();
      if(n)notify(n===1?"Una tarjeta añadida":n+" tarjetas añadidas");
    };
    const filter=$("#filter-queue");
    function display(){
      const data=listing().filter(r=>!filter.value || (filter.value==="today")===r.ready);
      const el=$("#planned");
      el.innerHTML=data.map(r=>`<div class="slot-a">
        <span class="pill-a ${r.ready?"today-a":""}">${r.ready?"Hoy":esc(date(r.due))}</span>
        <div><small>${esc(r.info.name)} · ${r.stage?"Nivel "+r.stage:"Inicio"}</small><p>${esc(r.info.q)}</p></div>
        <button class="ico" data-remove="${esc(r.id)}" title="Quitar de la agenda" aria-label="Quitar de la agenda · ${esc(r.info.q)}">${ic("trash",18)}</button></div>`).join("")||'<p class="empty-a">Sin tarjetas programadas para esta selección.</p>';
      $$("[data-remove]",el).forEach(b=>b.onclick=()=>{
        if(!confirm("¿Quitar esta tarjeta de tu agenda? El resto de tu progreso se conserva."))return;
        const a=agenda();delete a[b.dataset.remove];saveAgenda(a);dashboard();
      });
    }
    filter.onchange=display;display();
  }
  function study(){
    const id=queue[0],s=agenda()[id],info=id && entry(id,errors());
    if(!id){
      dashboard(`Sesión terminada. Recordaste ${remembered} de ${total}. ${total===remembered?"Ya programamos tus próximas fechas.":`Para volver a practicar hoy te queda${total-remembered===1?"":"n"} ${total-remembered} ${total-remembered===1?"tarjeta":"tarjetas"}.`}`);
      move();return;
    }
    if(!s||!info||s.due>day()){queue.shift();total--;study();return;}
    const n=spacing(s);
    host.innerHTML=`<section class="box pane-a session-a stack-a">
      <div><div class="row-a between-a"><span class="tag">${esc(info.name)}</span><small>${total-queue.length+1} de ${total}</small></div>
      <progress class="meter-a" value="${total-queue.length}" max="${total}"></progress></div>
      ${info.card?'<div class="session-card">'+Aprender.cardFront(info.q)+'</div>':'<h2>'+esc(info.q)+'</h2>'}
      <button class="btn primary" id="reveal-a">${ic("eye",19)} Ver respuesta</button>
      <div id="answer-a" class="stack-a" hidden>${info.card?Aprender.cardBack(info.a):'<div class="note-a"><p>'+esc(info.a)+'</p></div>'}
        <div class="row-a"><button class="btn ghost" id="repeat">${ic("reset",17)} Otra vez hoy</button>
        <button class="btn primary" id="remember">${ic("done",17)} Lo recordé · ${n===1?"mañana":n+" días"}</button></div>
        <a class="link" href="${info.url}">${info.link} ${ic("arrow",16)}</a>
      </div>
      <div class="row-a between-a"><button class="link" id="leave">Volver a la agenda</button><small>Tu avance se guarda con cada respuesta.</small></div>
    </section>`;
    $("#leave").onclick=()=>{dashboard();move();};
    $("#reveal-a").onclick=e=>{
      e.currentTarget.hidden=true;$("#answer-a").hidden=false;
      $("#remember").focus({preventScroll:true});
      $("#remember").scrollIntoView({block:"nearest"});
    };
    function rate(ok){
      const a=agenda();
      if(a[id]&&a[id].due<=day()){
        Actividad.evento("rep-"+id,"repaso");
        if(ok)remembered++;
        a[id]=schedule(s,ok);
        saveAgenda(a);
      }
      queue.shift();study();move();
    }
    $("#repeat").onclick=()=>rate(false);
    $("#remember").onclick=()=>rate(true);
  }
  document.addEventListener("atlas:cambio",e=>{
    if(!e.detail.some(k=>k==="agenda"||k==="fallos"))return;
    if(!$(".session-a"))dashboard();
    else if(!agenda()[queue[0]] || agenda()[queue[0]].due>day())study();
  });
  window.addEventListener("pageshow",e=>{if(e.persisted)dashboard();});
  dashboard();
})();
});
