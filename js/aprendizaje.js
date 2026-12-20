"use strict";
// Utilidades compartidas por las lecturas y las herramientas de estudio.
const Aprender = (() => {
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);
  const ic = (name,size=18) => `<svg width="${size}" height="${size}" class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  function shuffle(array) {
    const a = [...array];
    for (let i=a.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }
  const pad = n => String(n).padStart(2,"0");
  function day(offset=0) {
    const d = new Date();
    d.setDate(d.getDate()+offset);
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  }
  const date = str => new Date(str+"T12:00:00").toLocaleDateString("es-PE",{day:"numeric",month:"short"}).replace(/\.$/,"");
  const agenda = () => get("agenda",{});
  const errors = () => get("fallos",{});
  const intervals=[1,3,7,14,30];
  const spacing=card=>intervals[Math.min(card.stage,intervals.length-1)];
  function schedule(card,ok){
    return ok?{stage:Math.min(card.stage+1,intervals.length),due:day(spacing(card))}:{stage:0,due:day()};
  }
  const due = () => Object.values(agenda()).filter(x=>x.due<=day()).length;
  const questions = new Map((typeof ATLAS_DATA !== "undefined" ? ATLAS_DATA.questions : []).map(q=>[q.id,q]));
  const terms = new Map((typeof ATLAS_DATA !== "undefined" ? ATLAS_DATA.terms : []).map(t=>[t.id,t]));
  function paint() {
    const n = due();
    $$("[data-due]").forEach(el=>{
      el.hidden=!n;
      el.textContent=n;
      el.title=`${n} para repasar hoy`;
    });
  }
  const saveAgenda = a => {const ok=set("agenda",a);paint();return ok;};
  function add(ids) {
    const a=agenda();
    let count=0;
    for(const id of ids) if (!a[id]) {a[id]={stage:0,due:day()};count++;}
    return count && saveAgenda(a) ? count : 0;
  }
  function planButton(el,id) {
    if(!el) return;
    el.disabled = !!agenda()[id];
    el.innerHTML = ic(el.disabled?"check":"calendar")+(el.disabled?"En tu repaso":"Añadir al repaso");
    el.onclick = () => {
      if(add([id])) notify("Agregado al repaso de hoy");
      planButton(el,id);
    };
  }
  // El banco se corrige con un intento real. La autoevaluación solo mueve la fecha.
  function record(attempts) {
    Actividad.intento(attempts);
    const bank=errors(),a=agenda(),now=Date.now();
    for(const {id,ok,details={}} of attempts){
      const old=bank[id];
      if(ok) {
        if(!old || old.solved) continue;
        old.solved=true; old.last=now;
        if(a[id] && a[id].due<=day()) a[id]=schedule({stage:0},true);
      } else {
        bank[id]={id,...details,misses:(old?.misses||0)+1,last:now,solved:false};
        a[id]={stage:0,due:day()};
      }
    }
    set("fallos",bank);
    saveAgenda(a);
  }
  function scopeOptions(selected="",allowDocs=true){
    const option=(value,text)=>`<option value="${value}" ${selected===value?"selected":""}>${esc(text)}</option>`;
    const parts=ATLAS_DATA.topics.slice(1).map((name,k)=>option("p"+(k+1),`Parte ${k+1} · ${name}`)).join("");
    const docs=LECTURAS.filter(x=>["capitulo","apendice"].includes(x.kind));
    return option("","Todas las partes")+`<optgroup label="Por parte">${parts}</optgroup>`+
      (allowDocs?`<optgroup label="Por lectura">${docs.map(d=>option(d.key,d.label+" · "+d.title)).join("")}</optgroup>`:"");
  }
  const matches = (code,scope) => !scope || code===scope || "p"+book.get(code)?.part===scope;
  const move = () => {
    const el=$("#learning");
    if(el.getBoundingClientRect().top<parseInt(getComputedStyle(document.documentElement).getPropertyValue("--head")) || el.getBoundingClientRect().top>innerHeight*0.42) el.scrollIntoView({block:"start"});
    el.focus({preventScroll:true});
  };
  const menu=$(".study-menu");
  if(menu){
    document.addEventListener("click",ev=>{if(!menu.contains(ev.target) || ev.target.closest("a")) menu.open=false;});
    document.addEventListener("focusin",ev=>{if(!menu.contains(ev.target)) menu.open=false;});
    document.addEventListener("keydown",ev=>{
      if(ev.key==="Escape" && menu.open) {menu.open=false;$("summary",menu).focus();}
    });
    window.addEventListener("pageshow",()=>{menu.open=false;});
  }
  document.addEventListener("actualizar",paint);
  paint();
  function showTerm(id){
    const t=terms.get(id),popup=$("#term-popup");
    if(!t || !popup) return;
    const body=$("#term-body");
    body.innerHTML=`<span class="tag">Glosario · Parte ${book.get(t.refs[0]).part}</span>
    <h2>${esc(t.title)}</h2><p>${esc(t.def)}</p>
    ${t.example?`<div class="note-a">${ic("bulb",21)}<p>${esc(t.example)}</p></div>`:""}
    <div class="doc-refs">${t.refs.map(code=>{
      const d=book.get(code);
      return `<a class="link" href="${route(d)}">${ic("book",16)}${esc(d.label)} · ${esc(d.title)}${ic("right",15)}</a>`;
    }).join("")}</div>
    <div class="row-a"><button class="btn primary" id="plan-term"></button><button class="btn ghost" id="star-term"></button></div>
    ${current?'<a class="link" href="../glosario.html">Abrir glosario completo '+ic("arrow",16)+'</a>':""}`;
    if(current) $$(".doc-refs a",body).forEach((a,i)=>{
      if(current.key===t.refs[i]){
        a.textContent="Continuar leyendo";
        a.onclick=ev=>{ev.preventDefault();popup.close();};
      }
    });
    planButton($("#plan-term"),"t:"+id);
    const star=$("#star-term");
    function paintStar(){
      const active=get("favoritos-glosario",[]).includes(id);
      star.setAttribute("aria-pressed",String(active));
      star.innerHTML=ic("star",17)+(active?"En favoritos":"Favorito");
    }
    paintStar();
    star.onclick=()=>{
      const fav=new Set(get("favoritos-glosario",[]));
      if(fav.has(id))fav.delete(id);else fav.add(id);
      set("favoritos-glosario",[...fav]);paintStar();
      document.dispatchEvent(new Event("glosario"));
    };
    const changeTerm=e=>{
      if(e.detail.includes("favoritos-glosario"))paintStar();
      if(e.detail.includes("agenda"))planButton($("#plan-term"),"t:"+id);
    };
    document.addEventListener("atlas:cambio",changeTerm);
    popup.addEventListener("close",()=>document.removeEventListener("atlas:cambio",changeTerm),{once:true});
    popup.showModal();
    popup.scrollTop=0;
  }
  // Solo la primera aparición en prosa. El texto y las figuras originales se conservan.
  function markTerms(article){
    const names=[...terms.values()].sort((a,b)=>b.title.length-a.title.length);
    const map=new Map(names.map(t=>[t.title.toLowerCase(),t]));
    const re=new RegExp("(?<![\\p{L}\\p{N}])(?:"+names.map(t=>t.title.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")(?![\\p{L}\\p{N}])","giu");
    const nodes=[], walker=document.createTreeWalker(article,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()){
      const parent=walker.currentNode.parentElement;
      if(parent.closest("p,li") && !parent.closest("code,pre,figure,button,a,label,summary,h1,h2,h3,h4,textarea,table,form"))nodes.push(walker.currentNode);
    }
    const seen=new Set();
    for(const node of nodes){
      const text=node.data,frag=document.createDocumentFragment();
      let pos=0;
      for(const m of text.matchAll(re)){
        const term=map.get(m[0].toLowerCase());
        if(!term || seen.has(term.id) || (/^[A-Z]{2,3}$/.test(term.title) && term.title!==m[0]))continue;
        const btn=element("button",m[0],"inline-term");
        btn.title="Ver definición de "+term.title;
        btn.type="button";
        btn.setAttribute("aria-haspopup","dialog");
        btn.onclick=()=>showTerm(term.id);
        frag.append(text.slice(pos,m.index),btn);
        seen.add(term.id);pos=m.index+m[0].length;
      }
      if(pos){frag.append(text.slice(pos));node.replaceWith(frag);}
    }
    if(seen.size){
      const hint=element("a",undefined,"gloss-hint");
      hint.href="../glosario.html";
      hint.innerHTML=ic("dictionary",16)+" Toca los términos subrayados para ver su definición.";
      article.before(hint);
    }
  }
  if(current && $(".prose") && terms.size) markTerms($(".prose"));
  // El mismo enunciado aparece en el mazo y en la agenda. La última línea es la pregunta.
  function cardFront(text){
    const lines=text.split("\n"),question=lines.pop(),context=lines.shift();
    const facts=lines.length?'<ul class="card-facts">'+lines.map(line=>'<li>'+esc(line)+'</li>').join("")+"</ul>":"";
    return (context?'<p class="card-scenario">'+esc(context)+'</p>':"")+facts+'<h2 class="card-prompt">'+esc(question)+'</h2>';
  }
  function cardBack(text){
    const [answer,...why]=text.split("\n");
    return '<div class="card-reason"><span>'+ic("bulb",16)+' Respuesta</span><strong>'+esc(answer)+'</strong>'+
      (why.length?'<p>'+esc(why.join(" "))+'</p>':"")+'</div>';
  }
  return {cardFront,cardBack,ic,esc,shuffle,day,date,agenda,errors,schedule,spacing,saveAgenda,add,due,planButton,questions,terms,showTerm,record,scopeOptions,matches,move};
})();
