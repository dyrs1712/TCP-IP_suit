"use strict";
// Configuración pública de la aplicación web de Atlas. El acceso se limita con reglas de Firestore.
const firebaseConfig = {
  apiKey: "AIzaSyDWGhm6JAfurzpnd4_sTa2Dwct609GkuF0",
  authDomain: "tcpip-dee76.firebaseapp.com",
  projectId: "tcpip-dee76",
  appId: "1:1091553648707:web:432ad7b121abc7f088b4f6"
};

"use strict";
// Un campo por sección o elemento. Firestore combina los campos cambiados sin reemplazar
// capítulos, favoritos o tarjetas ajenos a esa edición. Cada cuenta tiene su propia colección.
const AtlasDatos = (() => {
  const sets = new Set(["guardados","favoritos-glosario"]);
  const maps = new Set(["fallos","agenda"]);
  const validKey = /^(?:hecho:\d{2}|nota:[a-zA-Z0-9]+|(?:campo|tarea):[A-Za-z0-9]+:\d+|tema|tamano|ultima|examen|subred|vlsm|guardados|favoritos-glosario|resultados|agenda|fallos)$/;
  const safe = k => typeof k==="string" && k.length<650 && !["constructor","prototype","__proto__"].includes(k);
  const pack = (key,part="") => encodeURIComponent(key+"|"+part).replace(/\./g,"%2E");
  const unpack = name => {
    try{
      const raw=decodeURIComponent(name),pos=raw.indexOf("|");
      if(pos<1)return null;
      const k=raw.slice(0,pos),p=raw.slice(pos+1);
      if(!validKey.test(k)||!safe(p)||pack(k,p)!==name)return null;
      return [k,p];
    }catch{return null;}
  };
  function bucket(k,p){
    if(k==="agenda"||k==="fallos"){
      let idx=0;
      for(const c of p)idx=(idx*31+c.charCodeAt(0))%16;
      return k+"-"+idx;
    }
    if(k==="examen"||k==="resultados")return "examenes";
    if(k==="subred"||k==="vlsm")return "redes";
    if(/^(nota|campo|tarea):/.test(k))return "lectura-"+k.split(":")[1];
    return "estudio";
  }
  function parts(k,v){
    if(sets.has(k))return new Map((v||[]).map(id=>[id,true]));
    if(maps.has(k))return new Map(Object.entries(v||{}));
    if(k==="resultados")return new Map((v||[]).map(x=>[String(x.start),x]));
    return new Map([["",v]]);
  }
  function edits(k,before,after){
    if(!validKey.test(k))throw Error("Clave de estudio desconocida");
    const prev=parts(k,before),next=parts(k,after),changes=new Map();
    for(const p of new Set([...prev.keys(),...next.keys()])){
      if(!safe(p))throw Error("Identificador no válido");
      const old=JSON.stringify(prev.get(p)),val=JSON.stringify(next.get(p));
      if(val===old)continue;
      if(val && new TextEncoder().encode(val).length>500000)throw Error("Contenido demasiado grande");
      const field=pack(k,p);
      if(field.length>1450)throw Error("Identificador demasiado largo");
      changes.set(field,{bucket:bucket(k,p),value:val??null});
    }
    return changes;
  }
  function decode(docs){
    const state=new Map(),seen=new Set();
    for(const doc of docs){
      const body=doc.data();
      if(body.version!==1 || !body.items || typeof body.items!=="object")throw Error("Formato de progreso desconocido");
      for(const [raw,text] of Object.entries(body.items)){
        const pair=unpack(raw);
        if(!pair||typeof text!=="string")continue;
        const [k,p]=pair;
        if(bucket(k,p)!==doc.id)continue;
        const val=JSON.parse(text);
        if(sets.has(k)){
          if(val===true && p)state.set(k,[...(state.get(k)||[]),p]);
        }else if(maps.has(k)){
          if(!val || typeof val!=="object"||!p)continue;
          if(!state.has(k))state.set(k,Object.create(null));
          state.get(k)[p]=val;
        }else if(k==="resultados"){
          if(Number.isSafeInteger(val?.start) && Array.isArray(val.list) && String(val.start)===p)
            state.set(k,[...(state.get(k)||[]),val]);
        }else if(!p)state.set(k,val);
        seen.add(raw);
      }
    }
    if(state.has("resultados"))state.set("resultados",state.get("resultados").sort((a,b)=>b.start-a.start).slice(0,20));
    return state;
  }
  // Mantener las ediciones locales que siguen en vuelo mientras llegan cambios remotos.
  function overlay(docs,changes){
    const copy=new Map(docs.map(doc=>{const d=doc.data();return [doc.id,{...d,items:{...d.items}}];}));
    for(const [field,{bucket,value}] of changes){
      if(!copy.has(bucket))copy.set(bucket,{version:1,items:{}});
      const items=copy.get(bucket).items;
      if(value===null)delete items[field];else items[field]=value;
    }
    return decode([...copy].map(([id,body])=>({id,data:()=>body})));
  }
  return {edits,decode,overlay};
})();

// Adaptador pequeño para el SDK modular de Firebase. La web funciona sin esta conexión
// hasta que el propietario registre su aplicación.
async function conectarFirebase(config,scope){
  const cdn="https://www.gstatic.com/firebasejs/13.5.1/";
  const [base,authLib,dbLib]=await Promise.all([
    import(cdn+"firebase-app.js"),import(cdn+"firebase-auth.js"),import(cdn+"firebase-firestore.js")
  ]);
  const app=base.initializeApp(config,"atlas-"+encodeURIComponent(scope));
  const auth=authLib.getAuth(app),db=dbLib.getFirestore(app);
  const provider=new authLib.GoogleAuthProvider();
  provider.setCustomParameters({prompt:"select_account"});
  const group=uid=>dbLib.collection(db,"atlasUsers",uid,"progress");
  return {
    listenAuth:(onUser,onError)=>authLib.onAuthStateChanged(auth,onUser,onError),
    login:()=>authLib.signInWithPopup(auth,provider),
    logout:()=>authLib.signOut(auth),
    watch(uid,apply,fail){
      return dbLib.onSnapshot(group(uid),{includeMetadataChanges:true},snap=>{
        // Un snapshot vacío de caché durante el arranque no implica que falten datos.
        if(!snap.metadata.fromCache && !snap.metadata.hasPendingWrites)apply(snap.docs);
      },fail);
    },
    async push(uid,changes){
      if(auth.currentUser?.uid!==uid)throw Error("La cuenta cambió");
      const batch=dbLib.writeBatch(db),chunks=new Map();
      for(const [field,{bucket,value}] of changes){
        if(!chunks.has(bucket))chunks.set(bucket,{});
        chunks.get(bucket)[field]=value===null?dbLib.deleteField():value;
      }
      for(const [name,items] of chunks){
        batch.set(dbLib.doc(group(uid),name),{version:1,items,updatedAt:dbLib.serverTimestamp()},{merge:true});
      }
      await batch.commit();
    }
  };
}

// El modo local original conserva su propia clave. Nunca se convierte en una cuenta
// ni se usa como fuente al abrir una cuenta de Google.
const AtlasSession=(()=>{
  let mode="waiting",service=null,user=null,ready=false,leaving=false,failed=false,working=false;
  let state=new Map(),outbox=new Map(),busy=null,task,deadline,stopData=()=>{},stopAuth=()=>{};
  const callbacks=[];
  const isLocal=()=>mode==="local";
  const signed=()=>mode==="cloud";
  const clone=v=>v===undefined?v:JSON.parse(JSON.stringify(v));
  const config=typeof firebaseConfig==="undefined"?{}:firebaseConfig;
  const configured=["apiKey","authDomain","projectId","appId"].every(k=>typeof config[k]==="string"&&config[k].trim());
  let trigger,panel,enter,exit,retry,title,copy,identity,problem,content,shade;
  function message(err){
    const code=err?.code||"";
    if(code==="auth/popup-blocked")return "El navegador bloqueó la ventana de Google. Permite las ventanas emergentes para este sitio y vuelve a entrar.";
    if(code==="auth/unauthorized-domain")return "Firebase aún no autoriza este dominio. Añade "+location.hostname+" en Authentication → Settings → Authorized domains.";
    if(code==="auth/operation-not-allowed"||code==="auth/configuration-not-found")return "El inicio con Google está desactivado. Habilítalo en Authentication → Sign-in method.";
    if(code==="auth/invalid-api-key"||code==="auth/invalid-app-credential")return "La configuración web de Firebase no es válida. Revisa los datos del proyecto.";
    if(code==="permission-denied")return "Firestore denegó el acceso. Revisa las reglas privadas de Atlas y la cuenta de Google.";
    if(code==="not-found"||code==="failed-precondition")return "Verifica que la base de datos predeterminada de Firestore esté activa en el proyecto.";
    if(code==="resource-exhausted")return "Se agotó la cuota del proyecto. Los cambios pendientes aún no se han guardado.";
    return err?.publicText || "No se pudo conectar con Firebase. Revisa tu conexión y la configuración web del proyecto.";
  }
  function paint(){
    const waiting=!ready && !failed,linked=!!user;
    const text=linked?"Mi cuenta":"Iniciar sesión";
    trigger.setAttribute("aria-label",text);
    trigger.title=text;
    trigger.classList.toggle("linked",linked);
    $("span",trigger).textContent=linked?"Mi cuenta":"Entrar";
    title.textContent=linked?"Tu cuenta":configured?"Iniciar sesión":"Conecta Firebase";
    copy.textContent=linked?
      (ready?"Tu progreso se comparte entre los dispositivos donde uses esta cuenta. Al cerrar sesión volverás a los datos locales de este navegador.":"Se necesita acceso a Firestore para abrir tus datos."):
      configured?"Continúa tus lecturas, prácticas y repasos desde cualquier dispositivo. Los datos locales anteriores se mantienen separados.":"El propietario del sitio debe completar la configuración de Firebase para activar Google y la sincronización. Puedes seguir estudiando con el almacenamiento local.";
    identity.hidden=!linked;
    identity.textContent=user?.email||user?.displayName||"Cuenta de Google";
    enter.hidden=!!(!configured||linked||failed||waiting);
    enter.disabled=working;
    exit.hidden=!linked;
    exit.disabled=working;
    retry.hidden=!failed;
    retry.disabled=working;
    retry.textContent=outbox.size?"Volver a guardar":"Reintentar conexión";
    trigger.disabled=working || waiting;
    trigger.classList.toggle("issue",failed);
    content.inert=!ready || leaving;
    $(".theme").disabled=!ready || leaving;
    shade.hidden=ready && !leaving;
    $(".auth-waiting",shade).hidden=failed;
    $(".auth-blocked",shade).hidden=!failed;
    if(!problem.textContent)problem.hidden=true;
  }
  function warn(text,show=true){
    problem.hidden=false;
    problem.textContent=text;
    if(show && !panel.open && !$("dialog[open]"))panel.showModal();
  }
  function fail(err){
    if(leaving)return;
    clearTimeout(deadline);
    failed=true;working=false;paint();
    warn(message(err)+(outbox.size?" Mantén esta página abierta para volver a guardar.":""));
  }
  function activate(next){
    if(ready||leaving)return;
    clearTimeout(deadline);
    mode=next;ready=true;failed=false;working=false;
    problem.textContent="";
    paint();
    if(signed())applyTheme();
    callbacks.splice(0).forEach(fn=>fn());
    refresh();
  }
  function applyTheme(){
    const theme=state.get("tema");
    if(theme==="oscuro"||theme==="claro")document.documentElement.classList.toggle("dark",theme==="oscuro");
    else document.documentElement.classList.remove("dark");
    currentTheme();
  }
  function receive(docs){
    if(leaving)return;
    let next;
    try{next=AtlasDatos.overlay(docs,outbox);}
    catch{fail({publicText:"No se pudo leer el progreso. No se ha sobrescrito ningún dato."});return;}
    const diff=[...new Set([...state.keys(),...next.keys()])].filter(k=>JSON.stringify(state.get(k))!==JSON.stringify(next.get(k)));
    state=next;
    if(!ready){activate("cloud");return;}
    if(!diff.length)return;
    if(diff.includes("tema"))applyTheme();
    refresh();
    document.dispatchEvent(new CustomEvent("atlas:cambio",{detail:diff}));
  }
  function restart(){
    if(leaving)return;
    leaving=true;working=true;clearTimeout(task);clearTimeout(deadline);
    stopData();stopAuth();
    state.clear();outbox.clear();
    for(const box of $$("dialog[open]"))box.close();
    paint();
    content.style.visibility="hidden";
    location.reload();
  }
  function userChanged(next){
    if(leaving)return;
    if(ready || user){
      if(user?.uid!==next?.uid)restart();
      return;
    }
    if(!next){activate("local");return;}
    user=next;paint();
    stopData=service.watch(next.uid,receive,fail);
  }
  function read(k,fallback){
    if(!ready || !signed())return fallback;
    return clone(state.get(k)??fallback);
  }
  function write(k,v){
    if(!signed()||leaving||!user)return false;
    let diff;
    try{diff=AtlasDatos.edits(k,state.get(k),v);}
    catch{warn("El cambio es demasiado grande para sincronizarlo. Acorta el contenido y vuelve a guardarlo.");return false;}
    if(!diff.size)return true;
    state.set(k,clone(v));
    for(const [name,x] of diff)outbox.set(name,x);
    clearTimeout(task);
    if(!failed)task=setTimeout(flush,/^(nota:|campo:|subred$|vlsm$)/.test(k)?420:k==="ultima"?250:25);
    return true;
  }
  async function flush(){
    clearTimeout(task);
    if(busy)return busy;
    if(!outbox.size)return true;
    if(leaving || !user)return false;
    const owner=user.uid;
    busy=(async()=>{
      try{
        while(outbox.size && !leaving && user?.uid===owner){
          const batch=new Map(outbox);
          await service.push(owner,batch);
          for(const [name,x] of batch)if(outbox.get(name)===x)outbox.delete(name);
        }
        return !outbox.size;
      }catch(err){
        if(!leaving)fail(err);
        return false;
      }finally{busy=null;}
    })();
    return busy;
  }
  async function boundedFlush(){
    let handle;
    try{
      return await Promise.race([flush(),new Promise(resolve=>{handle=setTimeout(()=>{
        warn("La conexión tarda en responder. Tus últimos cambios aún no se han confirmado. Espera a tener conexión antes de salir.");resolve(false);
      },8500);})]);
    }finally{clearTimeout(handle);}
  }
  async function signIn(){
    if(!isLocal()||working||!service||!configured)return;
    working=true;problem.textContent="";paint();
    try{await service.login();}
    catch(e){
      working=false;paint();
      if(!["auth/popup-closed-by-user","auth/cancelled-popup-request"].includes(e?.code))warn(message(e));
    }
  }
  async function signOut(){
    if(!service||working||!user)return;
    working=true;paint();
    try{
      if(outbox.size && !await boundedFlush()){
        if(!confirm("Quedan cambios sin guardar. ¿Cerrar sesión y descartar solo los cambios que todavía no se enviaron?"))return;
      }
      await service.logout();
      restart();
    }catch(e){warn(message(e));}
    finally{if(!leaving){working=false;paint();}}
  }
  async function begin(){
    trigger=$("#auth-open");panel=$("#auth-modal");enter=$("#auth-login");exit=$("#auth-logout");retry=$("#auth-retry");
    title=$("#auth-title");copy=$("#auth-copy");identity=$("#auth-email");problem=$("#auth-error");
    content=$("#principal");shade=$("#auth-loading");
    trigger.onclick=()=>{paint();panel.showModal();};
    $("button",shade).onclick=()=>trigger.click();
    enter.onclick=signIn;exit.onclick=signOut;
    retry.onclick=async()=>{
      if(outbox.size){
        working=true;paint();
        if(await boundedFlush()){failed=false;problem.textContent="";panel.close();notify("Cambios guardados");}
        working=false;paint();
      }else restart();
    };
    window.addEventListener("beforeunload",e=>{
      if(outbox.size&&!leaving){e.preventDefault();e.returnValue="";}
    });
    // Completar los cambios pendientes antes de saltar entre páginas de GitHub Pages.
    document.addEventListener("click",async e=>{
      if(!outbox.size||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      const a=e.target.closest("a[href]");
      if(!a||a.target||a.hasAttribute("download"))return;
      const url=new URL(a.href,location.href);
      if(url.origin!==location.origin || (url.pathname===location.pathname && url.search===location.search && url.hash))return;
      e.preventDefault();
      if(await boundedFlush() && !leaving)location.assign(url.href);
    });
    document.addEventListener("visibilitychange",()=>{if(document.hidden&&outbox.size&&!failed)flush();});
    window.addEventListener("pageshow",e=>{if(e.persisted&&configured)restart();});
    window.addEventListener("pagehide",e=>{if(e.persisted&&configured)content.style.visibility="hidden";});
    if(!configured){activate("local");return;}
    paint();
    deadline=setTimeout(()=>fail({publicText:"Firebase no respondió a tiempo. Verifica el acceso a Internet, la aplicación web y la base de datos de Firestore."}),15000);
    try{
      service=await conectarFirebase(config,repo);
      stopAuth=service.listenAuth(userChanged,fail);
    }catch(e){fail(e);}
  }
  return {begin,read,write,isLocal,signed,run:fn=>{if(ready)fn();else callbacks.push(fn);}};
})();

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
  if(AtlasSession.signed()){set("tema", dark ? "oscuro" : "claro");return;}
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
