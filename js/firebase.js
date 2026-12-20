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
  const maps = new Set(["fallos","agenda","actividad","practicas","ccna"]);
  const validKey = /^(?:hecho:\d{2}|nota:[a-zA-Z0-9]+|(?:campo|tarea):[A-Za-z0-9]+:\d+|tema|tamano|ultima|examen|subred|vlsm|guardados|favoritos-glosario|resultados|agenda|fallos|perfil|actividad|practicas|ccna)$/;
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
    // Estos grupos ya están autorizados por las reglas de Atlas.
    if(k==="actividad")return "lectura-actividad"+p.slice(0,10).replaceAll("-","");
    if(k==="ccna"||k==="practicas")return "redes";
    if(k==="agenda"||k==="fallos"){
      let idx=0;
      for(const c of p)idx=(idx*31+c.charCodeAt(0))%16;
      return k+"-"+idx;
    }
    if(k==="resultados")return "lectura-resultados"+(Number(p)%32);
    if(k==="examen")return "examenes";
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
    const state=new Map();
    for(const doc of docs){
      const body=doc.data();
      if(body.version!==1 || !body.items || typeof body.items!=="object")throw Error("Formato de progreso desconocido");
      for(const [raw,text] of Object.entries(body.items)){
        const pair=unpack(raw);
        if(!pair||typeof text!=="string")continue;
        const [k,p]=pair;
        if(bucket(k,p)!==doc.id && !(k==="resultados"&&doc.id==="examenes"))continue;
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

      }
    }
    if(state.has("resultados"))state.set("resultados",[...new Map(state.get("resultados").map(row=>[row.start,row])).values()].sort((a,b)=>b.start-a.start));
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
  return {edits,decode,overlay,validKey,unpack,bucket};
})();

// Adaptador modular de Firebase. El modo invitado puede funcionar sin esta conexión.
async function conectarFirebase(config,scope){
  const load=version=>{const cdn="https://www.gstatic.com/firebasejs/"+version+"/";return Promise.all(["app","auth","firestore"].map(name=>import(cdn+"firebase-"+name+".js")));};
  const [base,authLib,dbLib]=await load("13.5.1").catch(()=>load("11.10.0"));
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

