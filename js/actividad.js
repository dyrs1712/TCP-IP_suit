"use strict";
const Actividad=(()=>{
  const scenarios=["lan","vlan","dns","tcp"],labs=["lan","vlan","access","trunk","gateway"];
  const tracePattern=/^pa:(lan|vlan|dns|tcp):(\d+)$/;
  const labPattern=/^lab:(lan|vlan|access|trunk|gateway)$/;
  function ruta(id){
    if(id.startsWith("hdr:"))return "cabeceras.html?error="+encodeURIComponent(id);
    if(id.startsWith("cidr:"))return "cidr.html?error="+encodeURIComponent(id);
    if(id.startsWith("ts:"))return "diagnostico.html?caso="+encodeURIComponent(id.slice(3))+"&reintento=1";
    const t=tracePattern.exec(id),n=labPattern.exec(id);
    if(t)return "packet-analyzer.html?caso="+t[1]+"&paso="+t[2]+"&reintento=1";
    if(n)return "network-lab.html?caso="+n[1]+"&reintento=1";
    return "subnetting.html?error="+encodeURIComponent(id);
  }
  // Una actividad única por ejercicio y fecha para la meta. Cada intento cuenta para los aciertos.
  function evento(id,tipo,resultado){
    const log=get("actividad",{}),day=Aprender.day();
    let code=day+"|"+id;
    if(resultado===undefined && log[code])return;
    if(resultado!==undefined)code+="|"+Date.now()+"-"+Math.random().toString(36).slice(2,9);
    log[code]={tipo,...(resultado===undefined?{}:{ok:resultado})};
    set("actividad",log);
  }
  function intento(rows){
    if(!rows.length)return;
    if(rows[0].id.startsWith("q:")){
      evento("exam-"+get("examen",{})?.start,"examen");
      return;
    }
    for(const {id,ok,details} of rows){
      const kind=id.startsWith("hdr:")?"Cabeceras":id.startsWith("cidr:")?"Sumarización CIDR":id.startsWith("ts:")?"Troubleshooting":id.startsWith("pa:")?"Packet Analyzer":id.startsWith("lab:")?"Network Lab":details?.exercise?.mode==="ip"?"Subnetting":"VLSM";
      evento(id,kind,ok);
    }
  }
  function recent(prefix,options){
    const rows=get("practicas",{});
    return options.filter(k=>rows[prefix+k]).sort((a,b)=>rows[prefix+b].updated-rows[prefix+a].updated)[0];
  }
  function guardar(key,data){
    const all=get("practicas",{});
    all[key]={...data,updated:Date.now()};
    return set("practicas",all);
  }
  AtlasSession.run(()=>{
    const modal=$("#auth-modal");
    const state=()=>{const s=AtlasSession.status();$("#auth-profile").textContent=s.uid?"Mi progreso y respaldos":"Progreso de invitado";};
    state();modal.addEventListener("focusin",state);
    if(AtlasSession.signed()){
      const btn=$("#auth-open"),name=()=>{const v=get("perfil",{}).nombre;
        $("span",btn).textContent=v?.split(" ")[0].slice(0,12)||"Mi cuenta";};
      document.addEventListener("atlas:estado",name);name();
    }
  });
  return {scenarios,labs,tracePattern,labPattern,ruta,evento,intento,guardar,recent};
})();
