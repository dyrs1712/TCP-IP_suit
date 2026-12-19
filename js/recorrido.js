"use strict";
(() => {
  let player, currentTable="arp", deck, step;
  const canvas=$("#topology");
  const ns="http://www.w3.org/2000/svg";
  function svg(tag,attrs,parent,text) {
    const el=document.createElementNS(ns,tag);
    for(const [name,value] of Object.entries(attrs)) el.setAttribute(name,String(value));
    if(text!==undefined) el.textContent=text;
    parent.append(el);
    return el;
  }
  // Ilustraciones vectoriales originales. El núcleo de la ruta se mantiene
  // independiente de las coordenadas para poder reorganizarlo en móvil.
  const symbols=`<defs>
    <linearGradient id="steel" x1="0" x2=".6" y1="0" y2="1">
      <stop stop-color="#d5edff"/><stop offset=".35" stop-color="#8cb6e3"/><stop offset="1" stop-color="#426797"/>
    </linearGradient>
    <linearGradient id="face" x1="0" y1="0" x2="1" y2=".8"><stop stop-color="#225882"/><stop offset="1" stop-color="#182e53"/></linearGradient>
    <linearGradient id="glass" x1="0" x2="1" y1="0" y2=".5"><stop stop-color="#137784"/><stop offset="1" stop-color="#153559"/></linearGradient>
    <linearGradient id="rside"><stop stop-color="#356593"/><stop offset=".32" stop-color="#468bb1"/><stop offset=".7" stop-color="#1e5179"/><stop offset="1" stop-color="#183252"/></linearGradient>
    <g id="host" stroke-linejoin="round">
      <path d="M-32-22q0-4 4-4h56q4 0 4 4v35h-64z" fill="url(#steel)" stroke="#c0e7ff"/>
      <rect x="-28" y="-22" width="56" height="31" rx="2" fill="url(#glass)" stroke="#16355b" stroke-width="2"/>
      <path d="M-21-14l7 6-7 6m11 0h12" stroke-width="2.6" fill="none" stroke="#72ffe7" stroke-linecap="round"/>
      <path d="M-32 13h64l9 12h-82z" fill="url(#steel)" stroke="#afd8ff"/>
      <path d="M-41 25h82l-2 3h-78z" fill="#5378a6"/>
      <path d="M-26 15h52l4 5h-60zM-7 21h14l1 2H-8z" fill="#28446a"/>
      <path d="M-24 17.5h48" stroke="#6592b7" stroke-dasharray="3 2"/>
    </g>
    <g id="switch" stroke-linejoin="round">
      <path d="M-43-6l16-16h54L43-6v21h-86Z" fill="url(#steel)" stroke="#a5d9ff"/>
      <path d="M-42-6h84v22h-84z" fill="url(#face)" stroke="#7caad7"/>
      <path d="M-42-1h84" stroke="#60ffe3" stroke-width="1.8"/>
      <path d="M-36 7h56" stroke="#091e36" stroke-dasharray="7 2" stroke-width="8"/>
      <path d="M-36 6h56" stroke="#6189aa" stroke-dasharray="5 4"/>
      <circle cx="29" cy="7" r="2.2" fill="#6affde"/><circle cx="36" cy="7" r="2.2" fill="#ffd487"/>
      <path d="M-21-17H9l-4-3m4 3-5 2m17 3h-30l4-2m-4 2 5 3" fill="none" stroke="#163a60" stroke-width="1.6" stroke-linecap="round"/>
    </g>
    <g id="router">
      <path d="M-39-11v23a39 16 0 0 0 78 0v-23z" fill="url(#rside)" stroke="#8fbfee"/>
      <path d="M-39 2a39 16 0 0 0 78 0" fill="none" stroke="#4af5d9" stroke-width="2"/>
      <ellipse cy="-11" rx="39" ry="16" fill="#296183" stroke="#8ce9f6" stroke-width="2"/>
      <g transform="translate(0 -11) scale(1 .44) rotate(45)" fill="#efffff">
        <path d="M-3-3v-15h-6l9-11 9 11H3v15zM-3 3v15h-6l9 11 9-11H3V3zM-4 0l-11-9v6h-14v6h14v6zM4 0l11-9v6h14v6H15v6z"/>
      </g>
    </g>
    <g id="server">
      <rect x="-25" y="-28" width="50" height="55" fill="url(#steel)" rx="5" stroke="#a5d9ff"/>
      <path d="M-21-17h42m-42 16h42m-42 16h42" stroke="#203e62" stroke-width="13"/>
      <path d="M-16-17h4m-4 16h4m-4 16h4" stroke="#67ffe6" stroke-width="4"/>
      <path d="M-4-17h20M-4-1h20M-4 15h20" stroke="#83b7e0" stroke-dasharray="2 2" stroke-width="5"/>
    </g>
  </defs>`;
  function topology() {
    const {remote,nodes,end,n1,n2,practice}=deck;
    const {a,l,x,y,b}=nodes;
    const small=canvas.clientWidth<640;
    const mid=!small&&canvas.clientWidth<900;
    const W=small?360:mid?880:1060, H=small?(remote?285:188):230;
    const fan=remote?"l":"r";
    const coord=small ?
      (remote ? {a:[59,48],sw1:[180,48],r:[301,48],l:[180,134],sw2:[301,211],b:[59,211]} :
        {a:[59,48],sw1:[180,48],l:[301,48],r:[180,132]}):
      (remote ? {a:[W*.09,130],sw1:[W*.29,130],r:[W*.5,130],sw2:[W*.71,130],b:[W*.91,130],l:[W*.29,34]} :
        {a:[W*.16,130],sw1:[W*.50,130],l:[W*.84,130],r:[W*.50,34]});
    const inventory={
      a:[a.name,a.ip,"host"],l:[l.name,l.ip,"host"],
      sw1:["SW1","LAN "+n1,"switch"],sw2:["SW2","LAN "+n2,"switch"],
      r:["Router R1",remote?"Gi0/0 · Gi0/1":x.ip,"router"],
      b:[b.name,b.ip,practice?"server":"host"]
    };
    const links=remote?[["a","sw1"],["sw1","r"],["sw1","l"],["r","sw2"],["sw2","b"]]:
      [["a","sw1"],["sw1","l"],["sw1","r"]];
    const names=step.paths.map(p=>p.map(n=>inventory[n][0]).join(" → ")).join(" · ");
    const vp=document.createElementNS(ns,"svg");
    vp.setAttribute("viewBox",`0 0 ${W} ${H}`);
    vp.setAttribute("role","img");
    vp.setAttribute("aria-label",`${a.name} (${a.ip}) → ${end.name} (${end.ip}). ${step.label}. ${names}`);
    vp.innerHTML=symbols;
    if(!small) {
      const areas=remote ? [[4,.426*W,n1],[.574*W-4,.426*W,n2]]:[[4,W-8,n1]];
      for(const [left,w,net] of areas) {
        svg("rect",{x:left,y:2,width:w,height:H-6,rx:16,class:"lan-zone"},vp);
        const right=left>W/2;
        svg("text",{x:right?left+w-18:left+18,y:30,class:"lan-label","text-anchor":right?"end":"start"},vp,`LAN ${net}  /24`);
      }
    }
    let arrows=[];
    for(const [from,to] of links) {
      const [x1,y1]=coord[from], [x2,y2]=coord[to];
      const run=step.paths.find(p=>p.some((v,j)=>v===from && p[j+1]===to || v===to && p[j+1]===from));
      svg("line",{x1,x2,y1,y2,class:"cable"},vp);
      if(run) {
        svg("line",{x1,x2,y1,y2,class:"live"},vp);
        const angle=Math.atan2(y2-y1,x2-x1)*180/Math.PI+(run.indexOf(from)>run.indexOf(to)?180:0);
        arrows.push([angle,(x1+x2)/2,(y1+y2)/2]);
      }
    }
    for (const [id,[cx,cy]] of Object.entries(coord)) {
      const [name,sub,kind]=inventory[id], active=step.at===id;
      const group=svg("g",{transform:`translate(${cx} ${cy})`,class:active?"hardware active":"hardware"},vp);
      const k=small?.68:id===fan?.81:1;
      const icon=svg("g",{transform:`scale(${k})`},group);
      if(active) svg("rect",{x:-52,y:-37,width:104,height:74,rx:19,class:"node-focus"},icon);
      svg("ellipse",{cy:30,rx:37,ry:4,fill:"#051526",opacity:".53"},icon);
      svg("use",{href:"#"+kind},icon);
      const aside=!small&&id===fan;
      const above=small&&((id==="r"&&remote)||id==="sw1");
      const textX=aside?48:0;
      const textY=aside?-3:above?-31:small?42:55;
      const anchor=aside?"start":"middle";
      svg("text",{x:textX,y:textY,"text-anchor":anchor,class:"node-label"},group,name);
      if(!above) svg("text",{x:textX,y:textY+(small?16:20),"text-anchor":anchor,class:"node-sub"},group,sub);
    }
    for(const [angle,cx,cy] of arrows) {
      svg("path",{d:"M-4-5 2 0-4 5",transform:`translate(${cx} ${cy}) rotate(${angle})`,class:"dir"},vp);
    }
    canvas.replaceChildren(vp);
    for(const path of step.paths) {
      const points=path.map(id=>coord[id].slice());
      const inset=(a,b,r)=>{
        const d=Math.hypot(a[0]-b[0],a[1]-b[1]);
        return a.map((v,i)=>v+(b[i]-v)*Math.min(.39,r/d));
      };
      const last=points.length-1;
      points[0]=inset(points[0],points[1],small?32:50);
      points[last]=inset(points[last],points[last-1],small?33:54);
      const envelope=svg("g",{class:"envelope",transform:`translate(${points[last][0]},${points[last][1]})`},vp);
      const mark=svg("g",{transform:small?"scale(.72)":"scale(1)"},envelope);
      svg("rect",{x:-12,y:-9,width:24,height:18,rx:3},mark);
      svg("path",{d:"M-11-7 0 1 11-7M-11 7l7-7m8 0 7 7"},mark);
      AtlasPlayer.animate(envelope,points.map(([cx,cy])=>({transform:`translate(${cx}px,${cy}px)`})),
        {duration:(points.length>2?1850:1150)/Number($("#speed").value),easing:"ease-in-out",fill:"forwards"});
    }
    $("#event-line").textContent=step.label;
  }
  function inspector() {
    const f=step.frame, arp=!!f.spa;
    const box=$("#packet-fields");
    const caption=element("div", f.type.startsWith("ARP") ? f.type+" · Ethernet" : "ICMP "+f.type,"packet-type "+step.kind);
    const rows=element("dl",undefined,"field-list");
    const entries=arp?[
      ["MAC origen",f.macSrc],["MAC destino",f.macDst],["EtherType","0x0806 · ARP"],
      ["Operación",f.type==="ARP Request"?"1 · Request":"2 · Reply"],
      ["Sender IP",f.spa],["Sender MAC",f.sha],["Target IP",f.tpa],["Target MAC",f.tha]
    ]:[
      ["IP origen",f.src],["IP destino",f.dst],["TTL",f.ttl],
      ["MAC origen",f.macSrc||"Sin trama"],["MAC destino",f.macDst||"Sin trama"],
      ["EtherType",f.eth?"0x0800 · IPv4":"—"],
      ["Tipo ICMP",f.type==="Time Exceeded"?"11 · Código 0":f.type==="Echo Request"?"8 · Solicitud":"0 · Respuesta"]
    ];
    for (const [key,value] of entries) {
      const line=element("div");
      const old=$$("dl>div",box).find(item=>$("dt",item).textContent===key);
      if (old && $("dd",old).textContent!==String(value)) line.className="changed";
      line.append(element("dt",key),element("dd",value));
      rows.append(line);
    }
    box.replaceChildren(caption,rows);

    if(arp) box.append(element("p","ARP usa Ethernet directamente. No incluye cabecera IPv4 ni TTL.","fine"));
  }
  function drawTable() {
    $$("[data-table]").forEach(b=>{
      b.setAttribute("aria-pressed",String(currentTable===b.dataset.table));
      const added=b.dataset.table==="arp"?step.newArp:b.dataset.table==="mac"?step.newMac:[];
      b.classList.toggle("has-new",added.length>0);
    });
    const wrap=$("#table-contents");
    let headings, rows, help;
    if(currentTable==="arp") {
      headings=["Equipo","IP vecina","MAC aprendida"];
      rows=step.arp.map(r=>[[r.owner,r.ip,r.mac],step.newArp.includes(r.id),r.ip===step.lookup]);
      help="Cada equipo resuelve una IP vecina en su propia interfaz de salida.";
    } else if(currentTable==="mac") {
      headings=["Switch","MAC origen","Puerto","Equipo"];
      rows=step.mac.map(r=>[[r.owner,r.mac,r.port,r.who],step.newMac.includes(r.id)]);
      help="El switch aprende por la MAC de origen y reenvía según la MAC de destino.";
    } else {
      headings=["Equipo","Prefijo","Next hop","Salida"];
      rows=deck.routes.map(r=>[[r.owner,r.network,r.next?.ip||"Directo",r.iface],false,r===step.route]);
      help="Se muestran las rutas de los equipos que intervienen en el envío. La fila marcada es la ruta más específica elegida.";
    }
    const area=element("div",undefined,"live-scroll");
    area.tabIndex=0;
    const table=element("table"), head=table.createTHead().insertRow(), body=table.createTBody();
    table.setAttribute("aria-label",$('[data-table][aria-pressed="true"]').textContent);
    for (const label of headings) { const th=element("th",label);th.scope="col";head.append(th); }
    for(const [cells,fresh,isActive] of rows) {
      const tr=body.insertRow();
      for(const val of cells) tr.insertCell().textContent=val;
      if(fresh) tr.classList.add("learned");
      if(isActive) tr.classList.add("match");
    }
    area.append(table);
    if(!rows.length) area.append(element("p",currentTable==="arp"?"Aún no se ha aprendido ninguna asociación IP–MAC.":"Los switches aún no han recibido tramas.","no-entries"));
    wrap.replaceChildren(area,element("p",help,"fine"));
    if(currentTable==="routes" && step.route) wrap.append(element("p",step.route.owner+" · "+step.route.network+" → "+(step.route.next?.ip||"Entrega directa"),"selection"));
    if (currentTable==="arp" && step.lookup) wrap.append(element("p","IP consultada · "+step.lookup,"selection"));
  }
  function interfaces(scenario) {
    let details=$(".interface-map");
    if (!details) {
      details=element("details",undefined,"box assumptions interface-map");
      $(".inspect").after(details);
    }
    const head=element("summary","Direcciones IP, MAC y puertos de la topología");
    const area=element("div",undefined,"live-scroll");
    area.tabIndex=0;
    const table=element("table");
    table.setAttribute("aria-label","Interfaces de la topología");
    const header=table.createTHead().insertRow();
    for (const label of ["Equipo","Interfaz","IPv4 /24","MAC","Switch","Puerto"]) {
      const th=element("th",label);th.scope="col";header.append(th);
    }
    const rows=table.createTBody();
    for (const key of (scenario.remote?["a","l","x","y","b"]:["a","l","x"])) {
      const n=scenario.nodes[key];
      const row=rows.insertRow();
      for(const value of [n.name,n.iface,n.ip,n.mac,n.sw.toUpperCase(),n.port]) row.insertCell().textContent=value;
    }
    area.append(table);
    details.replaceChildren(head,area,element("p","Las MAC de los equipos son ejemplos. Los switches de esta topología conmutan tramas sin necesitar una dirección IP de gestión."));
  }
  function render(scenario,snapshot) {
    if (deck!==scenario) interfaces(scenario);
    deck=scenario;step=snapshot;
    topology();inspector();drawTable();
  }
  player=AtlasPlayer.build({mapping:{scenario:"ruta",cache:"cache",ttl:"ttl"},compute:SimMotor.network,render});
  $$("[data-table]").forEach(b=>b.addEventListener("click",()=>{currentTable=b.dataset.table;drawTable();}));
  $("#replay-warm").addEventListener("click",()=>{
    $("#cache").value="caliente";currentTable="arp";player.load();
    $(".sim-panel").scrollIntoView({block:"start"});
    notify("Se reutilizarán las entradas de un ping exitoso.");
  });
  let width=canvas.clientWidth;
  if(window.ResizeObserver) new ResizeObserver(()=>{
    if(canvas.clientWidth!==width) {width=canvas.clientWidth;topology();}
  }).observe(canvas);
})();
