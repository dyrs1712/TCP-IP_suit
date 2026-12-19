"use strict";
const AtlasSession=(()=>{
  let mode="waiting",service=null,user=null,ready=false,leaving=false,failed=false,working=false;
  let state=new Map(),outbox=new Map(),busy=null,task,deadline,stopData=()=>{},stopAuth=()=>{};
  const callbacks=[];
  let last=0,reconnect=false,fromServer=false;
  const storeKey=(key,id=user?.uid)=>"atlas-sync:"+repo+":"+config.projectId+":"+encodeURIComponent(id||"")+":"+key;
  function storage(key,data){
    try{
      if(data===undefined)return localStorage.getItem(key);
      if(data===null)localStorage.removeItem(key);
      else localStorage.setItem(key,data);
      return true;
    }catch{return false;}
  }
  const queueKey=()=>storeKey("queue");
  const online=()=>navigator.onLine;
  function pending(){
    const raw=storage(queueKey());
    if(raw===false)throw Error("Sin almacenamiento");
    const changes=new Map(JSON.parse(raw||"[]"));
    for(const [name,row] of changes){
      const pair=AtlasDatos.unpack(name);
      if(!pair||AtlasDatos.bucket(...pair)!==row.bucket||typeof row.ticket!=="string"||
        (row.value!==null && typeof row.value!=="string"))throw Error("Cola inválida");
    }
    return changes;
  }
  // Un solo registro atómico por proyecto y UID. Un acuse antiguo nunca retira una edición posterior.
  function persist(delta,ack=new Map()){
    const remaining=pending();
    for(const [key,row] of ack)if(remaining.get(key)?.ticket===row.ticket)remaining.delete(key);
    for(const [key,row] of delta)remaining.set(key,row);
    if(!storage(queueKey(),remaining.size?JSON.stringify([...remaining]):null))throw Error("Sin espacio");
    return remaining;
  }
  function status(){
    const label=failed?"Error":!ready?"Conectando":isLocal()?"Solo en este navegador":!online()?"Pendiente de conexión":
      outbox.size||busy?"Guardando…":fromServer?"Guardado":"Conectando";
    const detail=last?new Date(last).toLocaleString("es-PE",{dateStyle:"short",timeStyle:"short"}):"";
    return {label,last,detail,uid:user?.uid,name:user?.displayName||"",email:user?.email||"",count:outbox.size,failed,ready};
  }
  function signal(){
    const x=status(),desc=x.label+(x.detail?" · Última confirmación "+x.detail:"");
    trigger.dataset.state=failed?"error":isLocal()?"local":x.label==="Guardado"?"ok":"busy";
    trigger.title=(user?"Mi cuenta":"Iniciar sesión")+" · "+desc;
    $("#auth-status").textContent=desc;
    document.dispatchEvent(new CustomEvent("atlas:estado",{detail:x}));
  }
  function guestData(){
    const data={};
    for(let i=0;i<localStorage.length;i++){
      const raw=localStorage.key(i);
      if(!raw?.startsWith(prefix))continue;
      const k=raw.slice(prefix.length);
      if(AtlasDatos.validKey.test(k))data[k]=JSON.parse(localStorage.getItem(raw));
    }
    const theme=localStorage.getItem("atlas:tema");
    if(["claro","oscuro"].includes(theme))data.tema=theme;
    return data;
  }
  function snapshot(){
    if(!ready)throw Error("Sesión pendiente");
    return signed()?clone(Object.fromEntries(state)):guestData();
  }
  function applyMany(data){
    if(!ready||leaving)return false;
    const keys=Object.keys(data);
    if(keys.some(k=>!AtlasDatos.validKey.test(k)))return false;
    if(isLocal()){
      const undo=new Map();
      try{
        for(const k of keys){
          const name=k==="tema"?"atlas:tema":prefix+k;
          undo.set(name,localStorage.getItem(name));
          localStorage.setItem(name,k==="tema"?data[k]:JSON.stringify(data[k]));
        }
      }catch{
        for(const [key,val] of undo)storage(key,val);
        return false;
      }
    }else if(!commit(data))return false;
    if(keys.includes("tema")){
      document.documentElement.classList.toggle("dark",data.tema==="oscuro");
      currentTheme();
    }
    refresh();
    document.dispatchEvent(new CustomEvent("atlas:cambio",{detail:keys}));
    return true;
  }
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
      (ready?"Tu progreso se comparte entre los dispositivos donde uses esta cuenta. En Mi progreso puedes importar los datos de invitado de este navegador.":"Se necesita acceso a Firestore para abrir tus datos."):
      configured?"Continúa tus lecturas, prácticas y repasos desde cualquier dispositivo. Como invitado, tu avance queda solo en este navegador. Al entrar puedes importarlo desde Mi progreso.":"El propietario del sitio debe completar la configuración de Firebase para activar Google y la sincronización. Puedes seguir estudiando con el almacenamiento local.";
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
    $("#auth-guest").hidden=linked;
    $("#auth-profile").hidden=!ready;
    $("#auth-guest").disabled=working;
    signal();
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
    warn(message(err)+(outbox.size?" Los cambios quedan pendientes para esta cuenta.":""));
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
    fromServer=true;
    if(!storage(storeKey("cache"),JSON.stringify(docs.map(doc=>[doc.id,{version:1,items:doc.data().items}]))))storage(storeKey("cache"),null);
    if(!outbox.size){last=Date.now();storage(storeKey("last"),String(last));}
    signal();
    if(outbox.size && !failed && !busy){clearTimeout(task);task=setTimeout(flush,30);}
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
      if(user?.uid!==next?.uid){if(user)storage(storeKey("cache"),null);restart();}
      return;
    }
    if(!next){activate("local");return;}
    user=next;
    last=Number(storage(storeKey("last")))||0;
    try{outbox=pending();}catch{fail({publicText:"No se pudo leer la cola de esta cuenta. Revisa el almacenamiento del navegador."});return;}
    paint();
    // Reanudar la copia local solo después de que Auth confirme la identidad.
    try{
      const cached=JSON.parse(storage(storeKey("cache"))||"null");
      if(cached){
        state=AtlasDatos.overlay(cached.map(([id,v])=>({id,data:()=>v})),outbox);
        activate("cloud");
      }
    }catch{/* Esperar la copia confirmada. */}
    stopData=service.watch(next.uid,receive,fail);
  }
  function read(k,fallback){
    if(!ready || !signed())return fallback;
    return clone(state.get(k)??fallback);
  }
  function commit(data){
    if(!signed()||leaving||!user)return false;
    const delta=new Map(),ticket=Date.now()+"-"+Math.random();
    try{
      for(const [k,val] of Object.entries(data))
        for(const [name,row] of AtlasDatos.edits(k,state.get(k),val))delta.set(name,{...row,ticket});
    }catch{warn("Revisa el formato o el tamaño de los datos. Este cambio no se guardó.");return false;}
    if(!delta.size)return true;
    try{outbox=persist(delta);}
    catch{
      storage(storeKey("cache"),null);
      try{outbox=persist(delta);}catch{warn("El navegador no tiene espacio para guardar el cambio. Libera espacio y vuelve a intentarlo.");return false;}
    }
    for(const [k,val] of Object.entries(data))state.set(k,clone(val));
    clearTimeout(task);signal();
    if(!failed && online())task=setTimeout(flush,/^(nota:|campo:|subred$|vlsm$)/.test(Object.keys(data)[0])?420:100);
    return true;
  }
  const write=(k,v)=>commit({[k]:v});
  async function flush(){
    clearTimeout(task);
    if(busy)return busy;
    if(!outbox.size)return true;
    if(!signed() || leaving || !user||!online())return false;
    const owner=user.uid;
    busy=Promise.resolve().then(async()=>{
      try{
        while(outbox.size && !leaving && user?.uid===owner && online()){
          const batch=new Map(outbox);
          await service.push(owner,batch);
          if(leaving||user?.uid!==owner)return false;
          outbox=persist(new Map(),batch);
          last=Date.now();storage(storeKey("last"),String(last));
          failed=false;problem.textContent="";
        }
        return !outbox.size;
      }catch(err){
        if(!leaving && online())fail(err);
        return false;
      }finally{busy=null;if(!leaving)paint();}
    });
    return busy;
  }
  async function retrySync(){
    if(!online()){signal();return;}
    if(!ready||!service||!signed()||!outbox.size){restart();return;}
    failed=false;problem.textContent="";paint();
    if(await flush()){panel.close();notify("Cambios guardados");}
  }
  async function signIn(){
    if(!isLocal()||working||!configured)return;
    if(!service){
      sessionStorage.removeItem("atlas-guest:"+repo);
      try{service=await conectarFirebase(config,repo);stopAuth=service.listenAuth(userChanged,fail);}
      catch{warn("No se pudo cargar Google. Comprueba tu conexión e inténtalo de nuevo.");return;}
    }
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
      if(online() && outbox.size)await Promise.race([flush(),new Promise(r=>setTimeout(r,1800))]);
      if(outbox.size && !confirm("Hay cambios pendientes. Se enviarán al volver a entrar con esta misma cuenta en este navegador. ¿Cerrar sesión?"))return;
      storage(storeKey("cache"),null);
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
    retry.onclick=retrySync;
    $("#auth-guest").onclick=()=>{
      if(user)return;
      panel.close();
      if(!ready){
        clearTimeout(deadline);stopAuth();service=null;
        sessionStorage.setItem("atlas-guest:"+repo,"1");
        activate("local");
      }
      notify("Modo invitado · Avance local");
    };
    window.addEventListener("offline",signal);
    window.addEventListener("online",()=>{
      if(reconnect && isLocal()){restart();return;}
      if(!ready){restart();return;}
      signal();if(signed() && outbox.size)retrySync();
    });
    window.addEventListener("storage",e=>{
      if(!signed()||e.key!==queueKey())return;
      try{outbox=pending();signal();}catch{fail({publicText:"No se pudo leer la cola de cambios."});}
    });
    // Navegar sin Internet es seguro una vez persistida la cola por usuario.
    document.addEventListener("click",async e=>{
      if(!online()||!outbox.size||failed||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      const a=e.target.closest("a[href]");
      if(!a||a.target||a.hasAttribute("download"))return;
      const url=new URL(a.href,location.href);
      if(url.origin!==location.origin || (url.pathname===location.pathname && url.search===location.search && url.hash))return;
      e.preventDefault();
      await Promise.race([flush(),new Promise(r=>setTimeout(r,950))]);
      if(!leaving)location.assign(url.href);
    });
    document.addEventListener("visibilitychange",()=>{if(document.hidden&&outbox.size&&!failed)flush();});
    window.addEventListener("pageshow",e=>{if(e.persisted&&configured)restart();});
    window.addEventListener("pagehide",e=>{if(e.persisted&&configured)content.style.visibility="hidden";});
    if(!configured||sessionStorage.getItem("atlas-guest:"+repo)==="1"){activate("local");return;}
    paint();
    deadline=setTimeout(()=>fail({publicText:"Firebase no respondió a tiempo. Verifica el acceso a Internet, la aplicación web y la base de datos de Firestore."}),15000);
    try{
      service=await conectarFirebase(config,repo);
      if(ready && isLocal())return;
      stopAuth=service.listenAuth(userChanged,fail);
    }catch(e){
      if(!ready && !user){
        reconnect=true;activate("local");
        problem.textContent="Google no está disponible en este momento. Puedes estudiar como invitado y volver a intentar la conexión.";
        problem.hidden=false;
      }else fail(e);
    }
  }
  return {begin,read,write,flush,isLocal,signed,snapshot,applyMany,guestData,status,retry:retrySync,run:fn=>{if(ready)fn();else callbacks.push(fn);}};
})();

"use strict";
