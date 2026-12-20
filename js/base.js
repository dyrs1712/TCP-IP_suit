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
  if(!AtlasSession.isLocal())return AtlasSession.read(name,fallback);
  try {
    return JSON.parse(localStorage.getItem(prefix + name)) ?? fallback;
  } catch { return sessionData.get(name) ?? fallback; }
}
function set(name, data) {
  if(!AtlasSession.isLocal())return AtlasSession.write(name,data);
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
  if(AtlasSession.signed()){set("tema", dark ? "oscuro" : "claro");currentTheme();return;}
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
  if(!AtlasSession.isLocal())return;
  if (ev.key === "atlas:tema") {
    document.documentElement.classList.toggle("dark", ev.newValue === "oscuro");
    currentTheme();
  } else if (!ev.key || ev.key.startsWith(prefix)) refresh();
});
window.addEventListener("pageshow", ev=>{ if(!ev.persisted || AtlasSession.isLocal())refresh(); });
paintSaved();

// Controles comunes, incluida la navegación en /lecturas/.
function dibujarCuenta(){
  const person='<svg class="icon" width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 6 0 0 1 16 0v1"/></svg>';
  const close='<svg class="icon" width="20" height="20" aria-hidden="true"><use href="#i-close"/></svg>';
  $(".tools").insertAdjacentHTML("beforeend",`<button class="atlas-account" id="auth-open" aria-label="Iniciar sesión" aria-haspopup="dialog" aria-controls="auth-modal">${person}<span>Entrar</span></button>`);
  $("#principal").insertAdjacentHTML("beforebegin",`<div class="container" id="auth-loading" hidden>
    <div class="auth-waiting" role="status"><span></span>Abriendo Atlas…</div>
    <div class="auth-blocked" hidden>Falta conectar tu cuenta. <button class="link" type="button">Ver detalles</button></div>
  </div>`);
  document.body.insertAdjacentHTML("beforeend",`<dialog id="auth-modal" aria-labelledby="auth-title" aria-describedby="auth-copy">
    <button class="ico close-account" data-close aria-label="Cerrar ventana">${close}</button>
    <div class="auth-symbol">${person}</div>
    <span class="tag">Atlas TCP/IP</span>
    <h2 id="auth-title">Iniciar sesión</h2>
    <div id="auth-email" hidden></div>
    <p id="auth-copy"></p>
    <p id="auth-error" role="alert" hidden></p>
    <button type="button" class="btn ghost" id="auth-login" hidden>
     <svg aria-hidden="true" width="20" height="20" viewBox="0 0 18 18"><path fill="#4285f4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.91c1.71-1.57 2.69-3.9 2.69-6.62Z"/><path fill="#34a853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26a5.4 5.4 0 0 1-8.02-2.85H1.02v2.33A9 9 0 0 0 9 18Z"/><path fill="#fbbc05" d="M4.03 10.71a5.42 5.42 0 0 1 0-3.42V4.96H1.02a9.02 9.02 0 0 0 0 8.08l3.01-2.33Z"/><path fill="#ea4335" d="M9 3.58c1.32 0 2.51.46 3.45 1.35L15 2.39A8.64 8.64 0 0 0 9 0a9 9 0 0 0-7.98 4.96l3.01 2.33A5.36 5.36 0 0 1 9 3.58Z"/></svg>
     Continuar con Google</button>
    <button class="btn ghost" type="button" id="auth-guest">Continuar sin cuenta</button>
    <div class="session-detail" role="status" id="auth-status"></div>
    <a class="btn primary" href="${root}progreso.html" id="auth-profile">Mi progreso y respaldos</a>
    <button class="btn primary" id="auth-retry" hidden>Reintentar</button>
    <button class="btn ghost" id="auth-logout" hidden>Cerrar sesión</button>
  </dialog>`);
}
dibujarCuenta();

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
  ["Modo CCNA 200-301","ccna.html","Roadmap de Cisco, diagnóstico y objetivos por dominio."],
  ["Laboratorios CCNA","ccna.html#labs","Switching, Routing, IOS, ACL, OSPF, EtherChannel, Packet Tracer, WLC y Ansible."],
  ["Simulacro CCNA","ccna.html#examen","Examen en inglés, corrección y repaso adaptativo."],
  ["Plan diario","plan.html","Dos lecciones diarias, capítulos pendientes y calendario de estudio."],
  ["Mapa de dependencias","mapa.html","Conocimientos previos, rutas y temas relacionados."],
  ["Descargas","descargas.html","Estudiar sin conexión, guardar capítulos offline por partes y liberar espacio."],
  ["Repaso de cabeceras","cabeceras.html","Practicar headers de Ethernet, ARP, IPv4, ICMP, TCP, UDP y DNS por campos."],
  ["Temas por reforzar","refuerzo.html","Dashboard de debilidades por tema, aciertos, errores y prácticas recomendadas."],
  ["Sumarización CIDR","cidr.html","Resumen de rutas IPv4, prefijo común, supernetting y redes adicionales."],
  ["Troubleshooting avanzado","diagnostico.html","Diagnóstico de fallas combinadas de VLAN, trunk, direccionamiento y gateway."],
  ["Packet Analyzer","packet-analyzer.html","Tramas Ethernet, VLAN, bytes y cabeceras de ARP, IPv4, ICMP, DNS, UDP y TCP."],
  ["Network Lab","network-lab.html","Prácticas Cisco con ping, VLAN, trunk, router-on-a-stick y diagnóstico."],
  ["Mi progreso","progreso.html","Perfil, cuenta, sincronización, racha, estadísticas, migración y respaldo JSON."],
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

AtlasSession.begin();

// Tras una primera visita en línea se puede reabrir la lectura ya consultada sin red.
if("serviceWorker" in navigator && window.isSecureContext && location.protocol!=="file:"){
 const warm=async()=>{
   const active=await navigator.serviceWorker.getRegistration(new URL(root,location.href).href);
   if(active?.active && active.scope===new URL(root,location.href).href)
     active.active.postMessage({resources:[location.href,...performance.getEntriesByType("resource").map(r=>r.name).filter(u=>u.startsWith(active.scope)||u.startsWith("https://www.gstatic.com/firebasejs/"))]});
 };
 navigator.serviceWorker.register(root+"sw.js",{scope:root})
   .then(()=>navigator.serviceWorker.ready).then(warm).catch(()=>{});
 AtlasSession.run(()=>warm().catch(()=>{}));
}
