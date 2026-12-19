"use strict";
// Funciones compartidas. Todas las rutas son relativas a la raíz del proyecto.
const $ = (selector, base = document) => base.querySelector(selector);
const $$ = (selector, base = document) => Array.from(base.querySelectorAll(selector));
const root = document.body.dataset.root;
const key = document.body.dataset.key;
const book = new Map(LECTURAS.map(doc => [doc.key, doc]));
const current = book.get(key);
const chapters = LECTURAS.filter(x => x.kind === "capitulo");
const repo = new URL(root, location.href).pathname;
const prefix = "atlas:" + repo + ":v1:";
const sessionData = new Map();
let feedbackTimer;
function notify(message) {
  const el = $("#feedback");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => el.classList.remove("show"), 2900);
}
function get(name, fallback) {
  try {
    return JSON.parse(localStorage.getItem(prefix + name)) ?? fallback;
  } catch { return sessionData.get(name) ?? fallback; }
}
function set(name, data) {
  sessionData.set(name, data);
  try {
    localStorage.setItem(prefix + name, JSON.stringify(data));
    return true;
  } catch {
    notify("El navegador no permitió guardar los cambios en este dispositivo.");
    return false;
  }
}
function element(tag, text, cls) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (cls) el.className = cls;
  return el;
}
function route(doc, anchor) {
  return root + doc.href + (anchor ? "#" + encodeURIComponent(anchor) : "");
}
function currentTheme() {
  const description = document.documentElement.classList.contains("dark")
    ? "Activar modo claro" : "Activar modo oscuro";
  $(".theme").title = description;
  $(".theme").setAttribute("aria-label", description);
}
currentTheme();
$(".theme").addEventListener("click", () => {
  const dark = document.documentElement.classList.toggle("dark");
  try { localStorage.setItem("atlas:tema", dark ? "oscuro" : "claro"); }
  catch { notify("El cambio de tema se aplicará solo en esta página."); }
  currentTheme();
});
function paintSaved() {
  const saved = new Set(get("guardados", []));
  for (const btn of $$("[data-save]")) {
    const id = btn.dataset.save, active = saved.has(id);
    btn.setAttribute("aria-pressed", String(active));
    const desc = book.get(id).label.toLowerCase();
    btn.title = active ? "Quitar " + desc + " de Guardados" : "Guardar " + desc;
    btn.setAttribute("aria-label", btn.title);
    if ($("span", btn)) $("span", btn).textContent = active ? "Guardado" : "Guardar";
  }
  for (const el of $$("[data-item]")) el.classList.toggle("is-done", get("hecho:" + el.dataset.item, false));
}
function refresh() {
  paintSaved();
  document.dispatchEvent(new Event("actualizar"));
}
$$("[data-save]").forEach(btn => btn.addEventListener("click", () => {
  const saved = new Set(get("guardados", []));
  const id = btn.dataset.save;
  if (saved.has(id)) saved.delete(id); else saved.add(id);
  if (set("guardados", Array.from(saved))) notify(saved.has(id) ? "Lectura guardada" : "Lectura retirada de Guardados");
  refresh();
}));
window.addEventListener("storage", ev => {
  if (ev.key === "atlas:tema") {
    document.documentElement.classList.toggle("dark", ev.newValue === "oscuro");
    currentTheme();
  } else if (!ev.key || ev.key.startsWith(prefix)) refresh();
});
window.addEventListener("pageshow", refresh);
paintSaved();

// Diálogos accesibles con cierre por Escape, botón o clic en el fondo.
for (const modal of $$("dialog")) {
  $("[data-close]",modal)?.addEventListener("click", () => modal.close());
  modal.addEventListener("click", ev => {
    if (ev.target === modal) {
      const r = modal.getBoundingClientRect();
      if (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom)
        modal.close();
    }
  });
}
const normal = t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const dialog = $(".searchbox"), query = $("#query"), results = $("#hits");
let entries, pending;
function makeEntry(doc, id, title, text, isTitle) {
  const heading = title || doc.title;
  return { doc, id, heading, text, isTitle, h: normal(heading),
           label: normal(doc.label + " " + doc.title + " " + doc.original), t: normal(text) };
}
function getIndex() {
  if (pending) return pending;
  pending = new Promise(resolve => {
    const el = document.createElement("script");
    el.src = root + "js/indice.js";
    el.onload = () => {
      entries = SECCIONES.flatMap(([code, sections]) =>
        sections.map(([id, title, text]) => makeEntry(book.get(code), id, title, text, false)));
      resolve();
    };
    el.onerror = () => { pending = null; resolve(); };
    document.head.append(el);
  });
  return pending;
}
const titles = LECTURAS.map(doc => makeEntry(doc, "", doc.title, doc.desc, true));
titles.push(...[
  {title:"Encapsulación y desencapsulación",href:"simuladores.html",desc:"Sigue el mensaje por las capas de OSI y TCP/IP. Compara el tamaño de los headers de TCP, UDP, IPv4 y Ethernet."},
  {title:"ARP y recorrido de paquetes",href:"arp.html",desc:"Simula un ping en la misma LAN o entre dos redes. Observa los cambios en la ARP cache, la MAC table y el TTL."}
].map(d => makeEntry({...d,label:"Simulador",original:"simuladores animación"},"",d.title,d.desc,true)));
titles.push(...[
  ["Exámenes","examenes.html","Preguntas por parte y capítulo con corrección y temporizador."],
  ["Banco de errores","examenes.html#errores","Reintenta los errores de exámenes, subnetting y VLSM."],
  ["Subnetting Trainer y VLSM","subnetting.html","Ejercicios de subredes IPv4, máscara, wildcard y hosts."],
  ["Glosario interactivo","glosario.html","Busca conceptos en inglés y definiciones en español."],
  ["Repaso espaciado","repaso.html","Agenda de tarjetas y errores para repasar hoy."]
].map(([title,href,desc])=>makeEntry({title,href,label:"Estudio",original:title},"",title,desc,true)));
function highlighted(parent, source, terms) {
  const s = normal(source);
  let at = 0;
  while (at < source.length) {
    let pos = -1, next = "";
    for (const term of terms) {
      const index = s.indexOf(term, at);
      if (index >= 0 && (pos === -1 || index < pos)) { pos = index; next = term; }
    }
    if (pos < 0) { parent.append(source.slice(at)); break; }
    parent.append(source.slice(at,pos), element("mark",source.slice(pos,pos + next.length)));
    at = pos + next.length;
  }
}
function excerpt(row, terms) {
  const found = terms.map(t => row.t.indexOf(t)).filter(n => n >= 0);
  let start = found.length ? Math.max(0, Math.min(...found) - 60) : 0;
  if (start && row.text.indexOf(" ", start) - start < 14) start = Math.max(start, row.text.indexOf(" ", start) + 1);
  return (start ? "… " : "") + row.text.slice(start, start + 176) + (row.text.length > start+176 ? "…" : "");
}
function findMatches() {
  results.replaceChildren();
  const phrase = normal(query.value.trim()).replace(/\s+/g, " ");
  if (!phrase) {
    results.append(element("h2","Búsquedas frecuentes"));
    const pills = element("div", undefined, "pills");
    for (const t of ["Simuladores","OSI","ARP","Subnetting","RIP","DHCP","TCP","IPv6","DNS","HTTP"]) {
      const b = element("button", t);
      b.addEventListener("click",() => { query.value = t; findMatches(); query.focus(); });
      pills.append(b);
    }
    results.append(pills);
    return;
  }
  const terms = [...new Set(phrase.split(" ").filter(Boolean))];
  const important = terms.filter(t => t.length > 1);
  const highlight = important.length ? important : terms;
  const matched = [];
  const chapter = /^(?:(?:capitulo|cap\.?)\s*)?0?([1-9]|[12][0-9]|30)$/.exec(phrase);
  for (const row of [...titles,...(entries || [])]) {
    let score = 0;
    if (chapter && row.doc.kind === "capitulo" && Number(row.doc.num) === Number(chapter[1]) && row.isTitle)
      score = 1000;
    else {
      for (const word of terms) {
        if (row.h.includes(word)) score += 30;
        else if (row.isTitle && row.label.includes(word)) score += 21;
        else if (row.t.includes(word)) score += 3;
        else { score = -1; break; }
      }
      if (score < 0) continue;
      if (row.h === phrase) score += 130;
      if (row.h.includes(phrase)) score += 45;
      if (row.t.includes(phrase)) score += 8;
      if (row.isTitle) score += 18;
    }
    matched.push({row,score});
  }
  matched.sort((a,b) => b.score - a.score);
  if (!matched.length) {
    results.append(element("h2",entries ? "Sin resultados" : "Buscando en los títulos…"),
      element("p", "Prueba con otro término, una sigla o el número de capítulo."));
    if (!entries && !pending) results.append(element("p","No fue posible cargar el índice de secciones."));
    return;
  }
  const count = matched.length;
  const label = count === 1 ? "1 resultado" : count + " resultados";
  results.append(element("h2",count > 45 ? "Los 45 más relevantes de " + label : label));
  for (const {row} of matched.slice(0,45)) {
    const link = element("a"), title = element("b"), sub = element("p");
    link.href = route(row.doc,row.id);
    link.addEventListener("click", () => dialog.close());
    const label = row.doc.label + (!row.doc.part ? (row.doc.label==="Estudio" ? "" : " interactivo") : row.id ? " · " + row.doc.title : " · Parte " + row.doc.part);
    highlighted(title,row.heading,highlight);
    highlighted(sub,excerpt(row,highlight),highlight);
    link.append(element("small",label),title);
    if (sub.textContent) link.append(sub);
    results.append(link);
  }
  results.scrollTop = 0;
}
function openSearch() {
  if ($("dialog[open]")) return;
  dialog.showModal();
  query.focus();
  query.select();
  findMatches();
  if (!entries) getIndex().then(findMatches);
}
$(".search-open").addEventListener("click",openSearch);
query.addEventListener("input",findMatches);
$(".searchline").addEventListener("submit", ev => {ev.preventDefault(); $("a",results)?.click();});
document.addEventListener("keydown", ev => {
  if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") {
    ev.preventDefault(); openSearch();
  }
  if (dialog.open && ["ArrowUp","ArrowDown"].includes(ev.key)) {
    const links = $$("a",results);
    if (!links.length) return;
    ev.preventDefault();
    const n = links.indexOf(document.activeElement);
    const step = ev.key === "ArrowDown" ? 1 : -1;
    (links[n+step] || query).focus();
  }
});
