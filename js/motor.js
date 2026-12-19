"use strict";
// El motor devuelve instantáneas independientes. Retroceder en la animación
// reconstruye las tablas tal como eran en ese momento sin enviar tráfico real.
const SimMotor = (() => {
  function encapsulation({model="tcp5", protocol="tcp", payload=100}={}) {
    const osi = model === "osi", four = model === "tcp4";
    const tcp = protocol === "tcp", name = tcp ? "TCP" : "UDP";
    const data = Number(payload), header = tcp ? 20 : 8;
    const ip = data + header + 20;
    const pad = Math.max(0,46 - ip);
    const size = ip + pad + 18;
    const fields = {
      eth: ["Ethernet","Ethernet II",14,"MAC destino (6 B) · MAC origen (6 B) · EtherType (2 B)","Destino 02:00:00:10:00:0B · Origen 02:00:00:10:00:0A · EtherType 0x0800"],
      ip: ["IPv4","IPv4 header",20,`192.168.10.10 → 192.168.10.11 · TTL 64 · Protocol ${tcp ? 6 : 17} (${name})`,`Total Length = ${ip} B · IHL = 5 palabras de 32 bits`],
      transport:[name,name + " header",header,
        tcp ? "Puerto 51000 → 80 · SEQ 1001 · ACK 5001 · Conexión establecida" : "Puerto 51000 → 9000 · Un solo datagram UDP",
        tcp ? "Data Offset = 5 palabras de 32 bits · Sin opciones" : `Length = ${data + header} B · Incluye el header UDP`],
      data:["Datos","Datos de aplicación",data,`${data} bytes de mensaje preparados por PC-A`,"El tamaño ya incluye la información del protocolo de aplicación."],
      pad:["Pad","Padding",pad,"Ethernet completa el mínimo de 46 B en su campo de datos.","Estos bytes quedan fuera del tamaño total declarado por IPv4."],
      fcs:["FCS","Frame Check Sequence",4,"Trailer de Ethernet que permite detectar errores en la trama.","El receptor comprueba el FCS antes de entregar la carga útil."]
    };
    const layers = [
      ["app","Application","Aplicación"],
      ...(osi ? [["pres","Presentation","Presentación"],["sess","Session","Sesión"]] : []),
      ["trans","Transport","Transporte"],
      ["net",osi ? "Network" : "Internet",osi ? "Red" : "Internet"],
      ["link",four ? "Network Access" : "Data Link",four ? "Acceso a la red" : "Enlace de datos"],
      ...(!four ? [["phy","Physical","Física"]] : [])
    ];
    const l4 = tcp ? "TCP segment" : "UDP datagram";
    const packet = ["ip","transport","data"];
    const frame = ["eth",...packet,...(pad ? ["pad"] : []),"fcs"];
    const padText = pad ? ` También añade ${pad} B de padding para alcanzar los 64 B mínimos del frame.` : "";
    const steps = [];
    function add(side,key,unit,parts,title,reason,focus,signals=false) {
      const length = parts.reduce((sum,k)=>sum+fields[k][2],0);
      const previous = steps.length ? steps.at(-1).length : length;
      const layer = layers.findIndex(x=>x[0]===(four && key==="phy" ? "link" : key));
      steps.push({side,key,unit,parts,title,reason,focus,signals,length,layer,delta:length-previous});
    }
    const dataOnly=["data"], message=["transport","data"];
    add("tx","app","Message",dataOnly,"PC-A prepara el mensaje",
      `La aplicación entrega ${data} bytes. El mensaje cabe en ${tcp ? "un único segmento TCP" : "un único datagram UDP"}. Avanza para ver cómo cada capa trata lo recibido como su payload.`,"data");
    if (osi) {
      add("tx","pres","Datos de aplicación",dataOnly,"Presentación acuerda el formato",
        "Los extremos usan una representación común. El mensaje ya está codificado y este ejemplo no aplica compresión ni cifrado, así que el tamaño se conserva.","data");
      add("tx","sess","Datos de aplicación",dataOnly,"Sesión organiza el diálogo",
        "El intercambio pertenece a una sesión de aplicación ya abierta. Aquí se muestra su función en OSI sin agregar una cabecera independiente.","data");
    }
    add("tx","trans",l4,message,`${name} añade ${header} B de header`,
        tcp ? "El puerto origen 51000 y el puerto destino 80 identifican los extremos de la conexión. TCP también incorpora los números SEQ y ACK para ordenar y confirmar los bytes."
            : "UDP incorpora los puertos 51000 y 9000, la longitud y el checksum. En este envío no utiliza números de secuencia ni confirmaciones.","transport");
    add("tx","net","IPv4 packet",packet,"IPv4 añade las direcciones de los hosts",
        `La IP origen es 192.168.10.10 y la IP destino es 192.168.10.11. La cabecera sin opciones ocupa 20 B. Protocol = ${tcp ? 6 : 17} le indicará a PC-B que debe entregar los datos a ${name}.`,"ip");
    add("tx","link","Ethernet frame",frame,"Ethernet envuelve el paquete",
        `PC-A conoce la MAC de PC-B porque ambos están en el mismo enlace y la asociación está en su caché. Agrega 14 B de header y un trailer FCS de 4 B.${padText}`,"eth");
    add("tx","phy","Bits en el enlace",frame,"PC-A transmite los bits",
        `La interfaz convierte el frame en señales. Los ${size} B equivalen a ${size*8} bits del frame. El cálculo excluye el preámbulo y el delimitador de inicio.`,"fcs",true);
    add("rx","phy","Bits recuperados",frame,"PC-B reconstruye la trama",
        `La interfaz de PC-B recupera los ${size*8} bits del frame y los organiza en ${size} bytes. La desencapsulación comienza en el receptor.`,"fcs",true);
    add("rx","link","IPv4 packet",packet,"Ethernet comprueba y retira el frame",
        `La MAC destino corresponde a PC-B y la verificación del FCS es correcta. EtherType 0x0800 identifica IPv4. Se quitan el header y el FCS${pad ? " y se excluye el padding según la longitud IP" : ""}.`,"ip");
    add("rx","net",l4,message,"IPv4 entrega los datos a " + name,
        `PC-B valida la cabecera y reconoce su dirección de destino. Retira 20 B y usa el campo Protocol (${tcp ? 6 : 17}) para elegir ${name}.`,"transport");
    add("rx","trans","Message",dataOnly,name+" identifica la aplicación",
        tcp ? `TCP verifica el checksum, ordena los bytes y entrega los ${data} B a la aplicación de la conexión en el puerto 80. Se retira la cabecera de 20 B.`
          : `UDP verifica la longitud y el checksum utilizado en este ejemplo. Retira su header de 8 B y entrega ${data} B al socket del puerto 9000.`,"data");
    if (osi) {
      add("rx","sess","Datos de aplicación",dataOnly,"Sesión reconoce el diálogo",
        "La aplicación relaciona los datos recibidos con la conversación en curso. Esta función del modelo OSI mantiene la longitud del mensaje.","data");
      add("rx","pres","Datos de aplicación",dataOnly,"Presentación interpreta los bytes",
        "PC-B interpreta el formato acordado con PC-A. Como no hubo compresión ni cifrado en este envío, se conserva la misma cantidad de bytes.","data");
    }
    add("rx","app","Message",dataOnly,"El mensaje llegó a PC-B",
        `La aplicación recibe los mismos ${data} B de partida. En el enlace viajaron ${size} B de frame, de los que ${size-data} B correspondían al overhead de las capas inferiores.`,"data");
    return {steps,layers,fields,size,data,pad,ip,header,name,l4,frame};
  }

  const broadcast = "FF:FF:FF:FF:FF:FF";
  function network({scenario="remota",cache="fria",ttl=64}={}) {
    const practice = scenario==="servidor" || scenario==="vecino";
    const remote = scenario==="remota" || scenario==="servidor";
    const n1=practice?20:10, n2=practice?30:20;
    const ip=(n,host)=>"192.168."+n+"."+host;
    function endpoint(id,name,net,host,port,iface) {
      const addr = "02:00:00:" + net + ":00:" + host.toString(16).toUpperCase().padStart(2,"0");
      return {id,name,net,ip:ip(net,host),mac:addr,port,iface,sw:net===n1?"sw1":"sw2"};
    }
    const A=endpoint("a","PC-A",n1,10,"Fa0/1","Fa0"),
          L=endpoint("l",practice||!remote?"PC-B":"PC-C",n1,11,"Fa0/2","Fa0"),
          X=endpoint("x","R1",n1,1,"Gi0/1","Gi0/0"),
          Y=endpoint("y","R1",n2,1,"Gi0/1","Gi0/1"),
          B=endpoint("b",practice?"Servidor S":"PC-B",n2,practice?20:10,"Fa0/1","Fa0");
    const end=remote?B:L;
    const swName={sw1:"SW1",sw2:"SW2"};
    const link = node => node===X || node===Y ? "r" : node.id;
    const nodeName = node => node.name==="R1" ? "R1 "+node.iface : node.name;
    const nodes = {a:A,l:L,x:X,y:Y,b:B};
    const routes = [];
    function addRoute(owner,iface,net,next) {
      routes.push({owner,iface,net,prefix:net===0?0:24,
        network:net===0?"0.0.0.0/0":ip(net,0)+"/24", next});
    }
    function hostRoutes(host,gw) {
      addRoute(host.name,host.iface,host.net,null);
      addRoute(host.name,host.iface,0,gw);
    }
    hostRoutes(A,X);
    if (remote) {
      addRoute("R1",X.iface,n1,null);
      addRoute("R1",Y.iface,n2,null);
    }
    hostRoutes(end,remote?Y:X);
    function bestRoute(src,dest) {
      return routes.filter(r=>r.owner===src.name && (r.prefix===0 || r.net===dest.net))
        .sort((a,b)=>b.prefix-a.prefix)[0];
    }
    let arp=[], mac=[];
    function learnARP(owner,target) {
      const id=owner.id+"-"+target.id;
      if (!arp.some(e=>e.id===id)) arp.push({id,owner:nodeName(owner),ip:target.ip,mac:target.mac});
    }
    function learnMAC(source) {
      if (!mac.some(e=>e.id===source.id)) mac.push({id:source.id,owner:swName[source.sw],mac:source.mac,port:source.port,who:nodeName(source)});
    }
    function run(limit) {
      const steps=[];
      let route=null,lookup=null;
      function add(stage,title,reason,at,frame=null,paths=[],kind="idle",label="") {
        const before=steps.at(-1);
        const learned=(key,rows)=>before?rows.filter(e=>!before[key].some(b=>b.id===e.id)).map(e=>e.id):[];
        steps.push({stage,title,reason,at,frame,paths,kind,label:label||title,
          newArp:learned("arp",arp),newMac:learned("mac",mac),arp:[...arp],mac:[...mac],route,lookup});
      }
      function packet(src,dst,ttl,type) {
        return {type,src:src.ip,dst:dst.ip,ttl,from:src.name,to:dst.name};
      }
      function frameFor(src,dest,data) {
        return {...data,macSrc:src.mac,macDst:dest.mac,eth:"0x0800",sender:nodeName(src),receiver:nodeName(dest)};
      }
      function choose(src,dest,data,returning) {
        route=bestRoute(src,dest);
        const next=route.next||dest;
        lookup=next.ip;
        const directly=!route.next;
        const via=directly ? `El destino está en el enlace de salida. El next hop es el propio ${dest.name} (${dest.ip}).`
          : `La IP final queda fuera de ${ip(src.net,0)}/24. La ruta por defecto usa el gateway ${next.ip}. ${src.name} necesita la MAC de R1.`;
        const echo = returning && data.type==="Echo Reply" && src===end
          ? src.name+" crea un Echo Reply con TTL 64 e invierte las IP. " : "";
        add(returning?"Vuelta · Routing":"Ida · Routing",src.name+" consulta su routing table",
          echo+`La coincidencia más específica para ${dest.ip} es ${route.network}. ${via}`,
          link(src),data,[],"route","Next hop · "+next.ip);
        return next;
      }
      function resolve(src,dest,data) {
        const sw=swName[src.sw];
        const cached=arp.find(e=>e.id===src.id+"-"+dest.id);
        const has=Boolean(cached);
        const stage="ARP · "+nodeName(src);
        lookup=dest.ip;
        add(stage,has?"La asociación ya está en la ARP cache":"Falta la MAC del siguiente salto",
          has ? `${nodeName(src)} encuentra ${dest.ip} → ${cached.mac}. Puede formar el frame directamente y se ahorra el ARP Request.`
              : `${nodeName(src)} busca ${dest.ip} en la caché de su interfaz. La ruta ya está elegida. El paquete IPv4 queda en espera mientras ARP averigua la MAC del vecino.`,
          link(src),data,[],"cache",(has?"Entrada válida · ":"Sin entrada · ")+dest.ip);
        if (has) return;
        const request={type:"ARP Request",eth:"0x0806",macSrc:src.mac,macDst:broadcast,spa:src.ip,tpa:dest.ip,sha:src.mac,tha:"00:00:00:00:00:00"};
        learnMAC(src);
        add(stage,src.name+" envía un ARP Request",
          `El frame va a ${broadcast} (broadcast). ARP pregunta «¿Quién tiene ${dest.ip}?». ${sw} aprende la MAC de origen por ${src.port}. El mensaje ARP viaja directamente sobre Ethernet, sin TTL.`,
          src.sw,request,[[link(src),src.sw]],"request","ARP Request · Broadcast");
        const extra=src===A ? (dest===X ? L:X) : null;
        const paths=[[src.sw,link(dest)]];
        if(extra) paths.push([src.sw,link(extra)]);
        learnARP(dest,src);
        add(stage,sw+" difunde la solicitud en la LAN "+src.net,
          `El switch envía una copia por cada puerto activo de la misma VLAN salvo el de entrada. ${extra ? extra.name+" recibe la pregunta y la ignora. " : ""}${nodeName(dest)} reconoce su IP y aprende la MAC de ${src.name}. El broadcast termina en esta LAN.`,
          link(dest),request,paths,"request","¿Quién tiene "+dest.ip+"?");
        const reply={type:"ARP Reply",eth:"0x0806",macSrc:dest.mac,macDst:src.mac,spa:dest.ip,tpa:src.ip,sha:dest.mac,tha:src.mac};
        learnMAC(dest);
        learnARP(src,dest);
        add(stage,dest.name+" devuelve un ARP Reply",
          `La respuesta es unicast. ${sw} aprende la MAC de ${dest.name} en ${dest.port} y la reenvía por ${src.port}. ${nodeName(src)} guarda ${dest.ip} → ${dest.mac}.`,
          link(src),reply,[[link(dest),src.sw,link(src)]],"reply","ARP Reply · Unicast");
      }
      function send(src,dest,data,direction) {
        const sw=swName[src.sw], to=mac.find(e=>e.mac===dest.mac && e.owner===sw);
        const f=frameFor(src,dest,data);
        learnMAC(src);
        const what=data.type==="Time Exceeded"?"error":direction;
        const text = src.name==="R1" && data.from!=="R1" ?
          `R1 crea una nueva trama en ${src.iface}. Las IP se mantienen. El nuevo par de MAC corresponde a ${nodeName(src)} y ${dest.name}.` :
          `${src.name} encapsula el mensaje ICMP en IPv4 y Ethernet. La IP final es ${data.dst} y la MAC destino pertenece a ${nodeName(dest)}.`;
        add("ICMP · "+(direction==="out"?"Ida":"Vuelta"),src.name+" → "+dest.name+" por "+sw,
          text+` ${sw} localiza la MAC destino en ${to.port}. El switch conserva el TTL en ${data.ttl}.`,
          link(dest),f,[[link(src),src.sw,link(dest)]],what,data.type+" · TTL "+data.ttl);
        return f;
      }
      function router(data,arrival,exit,dest,returning) {
        route=null;lookup=null;
        const ttl=data.ttl;
        add("R1 · Network Layer","R1 retira la trama Ethernet",
          `R1 valida el frame que llegó a ${arrival.iface}. La MAC de destino era la de esa interfaz, pero la IP destino ${data.dst} pertenece a ${dest.name}. El paquete requiere reenvío.`,
          "r",data,[],"route","R1 · TTL recibido "+ttl);
        if (ttl<=1) {
          add("R1 · TTL agotado","El paquete se descarta en R1",
            "El TTL pasaría de 1 a 0. R1 descarta el paquete original antes de reenviarlo. Genera un mensaje ICMP Time Exceeded dirigido a PC-A.",
            "r",{...data,ttl:0},[],"error","TTL 1 → 0 · Paquete descartado");
          const error=packet(X,A,64,"Time Exceeded");
          choose(X,A,error,true);resolve(X,A,error);
          const f=send(X,A,error,"back");
          add("Fin · TTL agotado","PC-A recibe ICMP Time Exceeded",
            "La solicitud nunca alcanzó la segunda LAN. Prueba con TTL 2 para cruzar un router o selecciona «Misma red» y observa qué ocurre con TTL 1.",
            "a",f,[],"error","Ping fallido · ICMP tipo 11");
          return null;
        }
        const forwarded={...data,ttl:ttl-1};
        add("R1 · Forwarding","El TTL baja de "+ttl+" a "+forwarded.ttl,
          "Al reenviar el paquete, R1 resta una unidad al TTL y actualiza el checksum de la cabecera IPv4. Las direcciones IP de origen y destino se conservan porque esta red no utiliza NAT.",
          "r",forwarded,[],"route","TTL "+ttl+" → "+forwarded.ttl+" · IPv4");
        const next=choose(exit,dest,forwarded,returning);
        resolve(exit,next,forwarded);
        return send(exit,next,forwarded,returning?"back":"out");
      }
      const request=packet(A,end,limit,"Echo Request");
      add("Inicio · Ping","PC-A quiere hacer ping a "+end.name,
        `Con una máscara /24, PC-A pertenece a ${ip(n1,0)}/24 y ${end.name} a ${ip(end.net,0)}/24. ${remote ? "Están en redes distintas." : "Comparten la misma LAN."} La IP de destino ya se conoce. ¿A quién se debe entregar el primer frame?`,
        "a",request,[],"idle",A.ip+" → "+end.ip);
      const first=choose(A,end,request,false);
      resolve(A,first,request);
      let received=send(A,first,request,"out");
      if(remote) received=router(request,X,Y,end,false);
      if(!received) return steps;
      route=null;lookup=null;
      add("ICMP · Destino",end.name+" recibe el Echo Request",
        `${end.name} reconoce su MAC, valida el FCS y retira Ethernet. La dirección IP también coincide. El campo Protocol = 1 entrega el mensaje a ICMP. El TTL al llegar es ${received.ttl}.`,
        link(end),received,[],"out","Solicitud recibida · TTL "+received.ttl);
      const response=packet(end,A,64,"Echo Reply");
      const last=choose(end,A,response,true);
      resolve(end,last,response);
      let returned=send(end,last,response,"back");
      if(remote) returned=router(response,Y,X,A,true);
      route=null;lookup=null;
      const count=steps.filter(e=>e.frame?.type==="ARP Reply").length;
      add("Fin · Ping correcto","PC-A recibe el Echo Reply",
        `${remote?"Cada sentido cruzó R1. El router cambió las MAC y redujo el TTL en un salto.":"El intercambio fue local. El switch no modificó el TTL."} ${count ? "Se completaron "+count+(count===1?" resolución ARP.":" resoluciones ARP.")+" Prueba el mismo ping con caché." : "Las entradas se reutilizaron y no hizo falta enviar solicitudes ARP."}`,
        "a",returned,[],"back","Ping correcto · TTL de respuesta "+returned.ttl);
      return steps;
    }
    if(cache==="caliente") run(64);
    const steps=run(Number(ttl));
    return {steps,remote,nodes,end,n1,n2,routes,practice};
  }
  return {encapsulation,network};
})();
if (typeof module!=="undefined" && module.exports) module.exports=SimMotor;
