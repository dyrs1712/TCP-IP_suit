"use strict";
AtlasSession.run(()=>{
"use strict";

function updateHome() {
  const done = chapters.filter(d => get("hecho:" + d.key, false));
  const pct = Math.round(100 * done.length / chapters.length);
  $("#ring").setAttribute("stroke-dasharray", pct + " 100");
  $("#total").textContent = done.length + " de 30 capítulos";
  $("#percent").textContent = pct + "%";
  const last = get("ultima",null);
  const doc = last && book.get(last.key);
  let recent = doc || chapters[0];
  let section = last && last.id;
  if (doc && get("hecho:" + doc.key, false) && done.length < chapters.length) {
    recent = chapters.find(d => d.num > doc.num && !get("hecho:" + d.key, false))
      || chapters.find(d => !get("hecho:" + d.key,false));
    section = "";
  }
  const url = route(recent,section);
  $("#start").href = url;
  $("#start span").textContent = doc ? "Continuar leyendo" : "Empezar a estudiar";
  $("#resume").href = url;
  $("#resume > span > span").textContent = recent.label.replace("Capítulo","Cap.") + " · " + recent.title;
  $("#resume").title = recent.label + " · " + recent.title;
  if (doc && !document.body.dataset.ready) {
    for (const part of $$(".part")) part.open = Number(part.dataset.part) === recent.part;
  }
  document.body.dataset.ready = "true";
}
function updateSaved() {
  const saved = get("guardados",[]).filter(id => book.has(id));
  const list = $(".saved-list");
  list.hidden = !saved.length;
  $(".empty").hidden = !!saved.length;
  $$(".saved-row").forEach(el => { el.hidden = !saved.includes(el.dataset.item); });
  const notes = $(".note-list");
  notes.replaceChildren();
  for (const doc of LECTURAS) {
    const text = get("nota:" + doc.key,"").trim();
    if (!text) continue;
    const a = element("a", undefined, "box");
    a.href = route(doc,"mis-notas");
    a.append(element("b",doc.label + " · " + doc.title),element("p",text));
    notes.append(a);
  }
  $(".saved-notes").hidden = !notes.children.length;
}
function overview() {
  const parts = $$(".part");
  const btn = $("#fold");
  function update() {
    $("span",btn).textContent = parts.some(d => d.open) ? "Contraer todo" : "Expandir todo";
  }
  parts.forEach(d => d.addEventListener("toggle",update));
  btn.addEventListener("click", () => {
    const open = !parts.some(d => d.open);
    parts.forEach(d => {d.open = open;});
    update();
  });
  const links = $$(".quick-index a");
  links.forEach(a=>a.addEventListener("click", () => {
    const part = document.getElementById(a.hash.slice(1));
    part.open = true;
  }));
  function position() {
    const current = parts.filter(p => p.getBoundingClientRect().top < 135).pop() || parts[0];
    links.forEach(a=>a.classList.toggle("active",a.hash === "#" + current.id));
  }
  position();
  window.addEventListener("scroll", position,{passive:true});
}
if ($("#fold")) overview();
if ($("#start")) {updateHome(); document.addEventListener("actualizar",updateHome);}
if ($(".saved-list")) {updateSaved(); document.addEventListener("actualizar",updateSaved);}
});
