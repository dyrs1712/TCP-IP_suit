"use strict";
AtlasSession.run(()=>{
"use strict";
// Lectura, secciones y progreso personal.
const progress = $("#position");
const readingArea = $("#principal");
const indexLinks = $$(".toc nav a");
const sections = indexLinks.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))));
const compact = window.matchMedia("(max-width: 845px)");
$(".toc").open = !compact.matches;
compact.addEventListener("change", e => { $(".toc").open = !e.matches; });
for (const link of indexLinks) link.addEventListener("click", () => {
  if (compact.matches) $(".toc").open = false;
});
const doneButton = $("#complete");
function updateComplete() {
  if (!doneButton) return;
  const done = get("hecho:" + key, false);
  doneButton.setAttribute("aria-pressed",String(done));
  $("span",doneButton).textContent = done ? "Capítulo completado" : "Marcar capítulo como completado";
  doneButton.title = done ? "Marcar como pendiente" : "Marcar como completado";
}
doneButton?.addEventListener("click", () => {
  const done = !get("hecho:" + key, false);
  if (set("hecho:" + key,done)){if(done)Actividad.evento("cap-"+key,"lectura");notify(done ? "Capítulo completado" : "Capítulo pendiente");}
  updateComplete();
});
updateComplete();
document.addEventListener("actualizar",updateComplete);
let active = -1, waiting = false;
function onRead() {
  const total = Math.max(1, document.documentElement.scrollHeight-window.innerHeight);
  progress.value = Math.min(100,100*window.scrollY/total);
  $(".top").hidden = window.scrollY < 650;
  const offset = $(".header").offsetHeight + 65;
  let where = 0;
  for (let i=1;i<sections.length;i++) {
    if (sections[i].getBoundingClientRect().top <= offset) where = i;
  }
  if (window.scrollY >= total-2) where = sections.length-1;
  if (where !== active) {
    indexLinks.forEach(a => a.removeAttribute("aria-current"));
    active = where;
    indexLinks[where].setAttribute("aria-current","location");
    if (!document.hidden && !location.hash.startsWith("#mis-notas")) set("ultima",{key,id:where ? sections[where].id : ""});
  }
  waiting=false;
}
function schedule() {
  if (!waiting) {waiting=true; requestAnimationFrame(onRead);}
}
window.addEventListener("scroll",schedule,{passive:true});
window.addEventListener("resize",schedule);
window.addEventListener("pageshow", () => {active=-1; schedule();});
document.addEventListener("visibilitychange", () => { if (!document.hidden) {active=-1; schedule();} });
for (const details of $$("details")) details.addEventListener("toggle",schedule);
onRead();

let size = get("tamano",2);
function resizeReader(n) {
  size = Math.min(4,Math.max(1,n));
  for (let i=1;i<=4;i++) readingArea.classList.toggle("size-"+i, i===size);
  $("#smaller").disabled = size===1;
  $("#larger").disabled = size===4;
  schedule();
}
resizeReader(size);
document.addEventListener("atlas:cambio",e=>{if(e.detail.includes("tamano"))resizeReader(get("tamano",2));});
$("#smaller").addEventListener("click",() => {resizeReader(size-1); set("tamano",size);});
$("#larger").addEventListener("click",() => {resizeReader(size+1); set("tamano",size);});

function remember(input, name, check=false) {
  const prop = check ? "checked" : "value";
  input.setAttribute("autocomplete","off");
  const reloadField=()=>{
    const v=get(name,check?false:"");
    if(input[prop]!==v)input[prop]=v;
  };
  reloadField();
  document.addEventListener("atlas:cambio",event=>{
    if(!event.detail.includes(name))return;
    if(check||document.activeElement!==input)reloadField();
    else input.addEventListener("blur",reloadField,{once:true});
  });
  input.addEventListener(check ? "change" : "input", () => {if(set(name,input[prop]) && input[prop])Actividad.evento("nota-"+key,"apunte");});
}
remember($("#note"), "nota:" + key);
for (const field of $$("[data-task]")) remember(field,"tarea:"+key+":"+field.dataset.task,true);
for (const field of $$("[data-answer]")) remember(field,"campo:"+key+":"+field.dataset.answer);
for (const button of $$(".copy")) button.addEventListener("click", async () => {
  const code = $("pre",button.closest(".codeblock"));
  try {
    await navigator.clipboard.writeText(code.textContent);
    notify("Código copiado");
  } catch {
    const selection = window.getSelection();
    selection.removeAllRanges();
    const range = document.createRange();
    range.selectNodeContents(code);
    selection.addRange(range);
    try {
      if (document.execCommand("copy")) {
        selection.removeAllRanges(); notify("Código copiado"); return;
      }
    } catch { /* El texto queda seleccionado para la copia manual. */ }
    notify("Código seleccionado. Usa Ctrl+C o ⌘C.");
  }
});

// Visor local. La misma captura sirve para el texto y el zoom.
function initGallery() {
  const buttons = $$(".diagram");
  const viewer = $(".viewer"), canvas = $(".canvas"), large = $(".canvas img");
  const prev = $("#prev-fig"), next = $("#next-fig");
  let index = 0, level = 0;
  function scale(delta) {
    level = delta === 0 ? 0 : Math.min(6,Math.max(0,level+delta));
    canvas.classList.toggle("expanded",level>0);
    large.removeAttribute("width");
    if (level) {
      const source = $("img",buttons[index]);
      const ratio = Number(source.getAttribute("width")) / Number(source.getAttribute("height"));
      const fit = Math.min(canvas.clientWidth,canvas.clientHeight*ratio,Number(source.getAttribute("width")));
      large.width = Math.round(fit * Math.pow(1.45,level));
    }
    canvas.scrollLeft = (canvas.scrollWidth-canvas.clientWidth)/2;
    canvas.scrollTop = (canvas.scrollHeight-canvas.clientHeight)/2;
    $('[data-zoom="-1"]').disabled = !level;
    $('[data-zoom="1"]').disabled = level === 6;
  }
  function display(n) {
    index = Math.min(buttons.length-1,Math.max(0,n));
    const src = $("img",buttons[index]);
    large.alt = src.alt;
    large.src = src.src;
    $("#figure-counter").textContent = "Figura " + (index+1) + " de " + buttons.length;
    $("#fig-name").textContent = src.alt;
    prev.disabled = index===0; next.disabled=index===buttons.length-1;
    if (!viewer.open) viewer.showModal();
    scale(0);
  }
  buttons.forEach((b,i) => b.addEventListener("click", () => display(i)));
  $$("[data-zoom]").forEach(b => b.addEventListener("click",() => scale(Number(b.dataset.zoom))));
  large.addEventListener("click", () => scale(level ? 0 : 2));
  prev.addEventListener("click", () => display(index-1));
  next.addEventListener("click", () => display(index+1));
  viewer.addEventListener("keydown", ev => {
    if (ev.key === "ArrowRight") display(index+1);
    if (ev.key === "ArrowLeft") display(index-1);
    if (ev.key === "+" || ev.key === "=") scale(1);
    if (ev.key === "-") scale(-1);
    if (ev.key === "0") scale(0);
  });
  viewer.addEventListener("close", () => large.removeAttribute("src"));
}
if ($(".viewer")) initGallery();
});
