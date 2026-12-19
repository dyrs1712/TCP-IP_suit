"use strict";
AtlasSession.run(()=>{
"use strict";
(() => {
  const {ic,esc,terms,showTerm,scopeOptions,matches}=Aprender, host=$("#learning");
  const all=[...terms.values()].sort((a,b)=>a.title.localeCompare(b.title,"es"));
  const letters=[...new Set(all.map(t=>t.title[0].toUpperCase()))];
  host.innerHTML=`<section class="box lex-search"><div class="row-a">
    <label class="term-find">${ic("search",20)}<input type="search" id="term-query" placeholder="Buscar término o definición…" aria-label="Buscar término o definición" maxlength="120" autocomplete="off"></label>
    <select id="lex-part" aria-label="Filtrar por parte">${scopeOptions("",false)}</select>
    <button class="btn ghost" id="favorites" aria-pressed="false">${ic("star")} Favoritos</button></div>
    <div class="alpha">${["",...letters].map(l=>`<button type="button" data-letter="${l}" aria-pressed="${!l}">${l||"Todos"}</button>`).join("")}</div></section>
    <div class="row-a between-a lex-head"><span id="found" role="status"></span><button class="link" id="clear-lex">Limpiar filtros</button></div>
    <div id="lex-results" class="lex-grid"></div>`;
  const search=$("#term-query"),part=$("#lex-part"),fav=$("#favorites"),results=$("#lex-results");
  let letter="",onlyFav=false;
  function render(){
    const marks=new Set(get("favoritos-glosario",[])),query=normal(search.value.trim());
    const subset=all.filter(t=>(!onlyFav||marks.has(t.id)) && (!letter||t.title.toUpperCase().startsWith(letter)) &&
       (!part.value || t.refs.some(c=>matches(c,part.value))) && normal([t.title,t.def,t.example].join(" ")).includes(query));
    if(query)subset.sort((a,b)=> Number(normal(b.title).startsWith(query))-Number(normal(a.title).startsWith(query)));
    fav.setAttribute("aria-pressed",String(onlyFav));
    $$("[data-letter]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.letter===letter)));
    $("#found").textContent=`${subset.length} de ${all.length} términos`;
    results.innerHTML=subset.map(t=>`<button class="box word-item" data-term="${t.id}" aria-haspopup="dialog">
      <span class="row-a between-a"><small class="tag">${esc(book.get(t.refs[0]).label)}</small>${marks.has(t.id)?ic("star",18):ic("arrow",18)}</span>
      <strong>${esc(t.title)}</strong><span>${esc(t.def)}</span></button>`).join("")||
      `<p class="box empty-a">${onlyFav && !marks.size?"Abre un término y pulsa Favorito para guardarlo aquí.":"No hay términos que coincidan. Prueba con otra palabra o limpia los filtros."}</p>`;
  }
  search.oninput=()=>{letter="";render();};
  part.onchange=render;
  fav.onclick=()=>{onlyFav=!onlyFav;render();};
  $(".alpha").onclick=ev=>{const a=ev.target.closest("[data-letter]");if(a){letter=a.dataset.letter;render();}};
  results.onclick=ev=>{const b=ev.target.closest("[data-term]");if(b)showTerm(b.dataset.term);};
  $("#clear-lex").onclick=()=>{onlyFav=false;search.value=letter=part.value="";render();search.focus();};
  $("#term-popup").addEventListener("close",render);
  window.addEventListener("storage",render);
  document.addEventListener("atlas:cambio",e=>{if(e.detail.includes("favoritos-glosario"))render();});
  render();
  const term=new URLSearchParams(location.search).get("termino");
  if(term)showTerm(term);
})();
});
