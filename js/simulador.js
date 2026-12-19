"use strict";
// Control compartido de las dos líneas de tiempo.
const AtlasPlayer = (() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const sim = document.querySelector(".sim-panel");
  function animate(node, frames, options) {
    if (!reduce.matches && node.animate) return node.animate(frames,options);
  }
  function build({mapping, compute, render, setup}) {
    const params = new URLSearchParams(location.search);
    const selectors = Object.entries(mapping).map(([id,query]) => {
      const el = document.getElementById(id);
      const value = params.get(query);
      if ([...el.options].some(o=>o.value===value)) el.value=value;
      return {id,query,el};
    });
    const slider = $("#step-slider"), play=$("#autoplay"), speed=$("#speed");
    let index=-1, timeout=0, running=false, deck;
    const speedFactor = () => Number(speed.value);
    function positionURL() {
      const url = new URL(location.href);
      for(const {query,el} of selectors) url.searchParams.set(query,el.value);
      url.searchParams.set("paso",index+1);
      try { history.replaceState(null,"",url); } catch { /* Algunos visores son de solo lectura. */ }
    }
    function schedule() {
      clearTimeout(timeout);
      if (running) timeout=setTimeout(()=>show(index+1,true), (deck.nodes?5150:4100)/speedFactor());
    }
    function controls() {
      const last=index===deck.steps.length-1;
      sim.classList.toggle("running",running);
      $("#prev-step").disabled=index===0;
      $("#next-step").disabled=last;
      $("span",play).textContent=running?"Pausar":last?"Repetir":"Reproducir";
      slider.max=deck.steps.length;
      slider.value=String(index+1);
      $("#step-count").textContent=`Paso ${index+1} de ${deck.steps.length}`;
      slider.setAttribute("aria-valuetext",$("#step-count").textContent+" · "+deck.steps[index].title);
      slider.style.setProperty("--pct",(100*index/(deck.steps.length-1))+"%");
    }
    function pause() {
      if (!running) return;
      running=false;
      clearTimeout(timeout);
      for (const a of $(".visual",sim).getAnimations?.({subtree:true})||[]) {
        if (a.playState==="running") { a.pause(); a.atlasPaused=true; }
      }
      controls();
    }
    function show(next,auto=false) {
      if (!auto) pause();
      const prev=index;
      $$(".ghost-field").forEach(ghost=>ghost.remove());
      index=Math.min(deck.steps.length-1,Math.max(0,Math.floor(Number(next)||0)));
      if(index===deck.steps.length-1) running=false;
      const step=deck.steps[index];
      $("#phase").textContent=step.stage || (step.side==="tx"?"Encapsulación":"Desencapsulación");
      $("#sequence").textContent=String(index+1).padStart(2,"0");
      $("#explanation").textContent=step.title;
      $("#reason").textContent=step.reason;
      $(".visual").dataset.phase=step.kind || step.side;
      $(".visual").style.setProperty("--motion", (1.85/speedFactor())+"s");
      render(deck,step,index,prev);
      animate($(".message"),[{opacity:.3,transform:"translateY(4px)"},{opacity:1,transform:"none"}],{duration:240});
      positionURL(); controls(); schedule();
    }
    function load(initial=0) {
      pause(); index=-1;
      const opts=Object.fromEntries(selectors.map(s=>[s.id,s.el.value]));
      deck=compute(opts);
      setup?.(deck,show);
      show(initial);
    }
    function toggle() {
      if (running) {pause();return;}
      running=true;
      for(const a of $(".visual",sim).getAnimations?.({subtree:true})||[]) {
        if (a.atlasPaused) {a.play();a.atlasPaused=false;}
      }
      if(index===deck.steps.length-1) show(0,true);
      else {controls();schedule();}
    }
    selectors.forEach(({el})=>el.addEventListener("change",()=>load()));
    slider.addEventListener("input",()=>show(slider.valueAsNumber-1));
    $("#prev-step").addEventListener("click",()=>show(index-1));
    $("#next-step").addEventListener("click",()=>show(index+1));
    $("#restart").addEventListener("click",()=>show(0));
    play.addEventListener("click",toggle);
    speed.addEventListener("change",()=>{
      $(".visual").style.setProperty("--motion",(1.85/speedFactor())+"s");
      schedule();
    });
    document.addEventListener("keydown",e=>{
      if (e.altKey||e.metaKey||e.ctrlKey||$("dialog[open]")||e.target.closest("select,textarea,input,[contenteditable]")) return;
      if (["ArrowLeft","ArrowRight"].includes(e.key)) {
        e.preventDefault(); show(index+(e.key==="ArrowLeft"?-1:1));
      }
      if (e.code==="Space" && !e.target.closest("button,a,summary")) { e.preventDefault();toggle(); }
    });
    document.addEventListener("visibilitychange",()=>{if(document.hidden) pause();});
    document.addEventListener("click",e=>{if(e.target.closest(".search-open"))pause();});
    window.addEventListener("pagehide",pause);
    load(Number(params.get("paso"))-1);
    return {show, pause, load, speedFactor, get step(){return deck.steps[index];}, get index(){return index;}};
  }
  return {build,animate,reduce};
})();
