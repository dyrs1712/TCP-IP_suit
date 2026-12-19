"use strict";
// Capturas sintéticas. Los offsets se calculan al serializar cada campo en orden de red.
const Tramas=(()=>{
 const ip=s=>s.split(".").map(Number),mac=s=>s.split(":").map(x=>parseInt(x,16));
 const u16=n=>[n>>>8&255,n&255],u32=n=>[...u16(n>>>16),...u16(n)];
 const hex=x=>x.toString(16).padStart(2,"0").toUpperCase(),hx=n=>"0x"+u16(n).map(hex).join("");
 function sum(data){
   let n=0;
   for(let i=0;i<data.length;i+=2)n+=data[i]*256+(data[i+1]||0);
   while(n>65535)n=(n&65535)+(n>>>16);
   return 65535-n;
 }
 const host=(name,address,m)=>({name,ip:address,mac:"02:00:00:00:"+m});
 const a=host("PC-A","192.168.20.10","20:0A"),b=host("PC-B","192.168.30.10","30:0B"),c=host("PC-B","192.168.20.11","20:0B");
 const r=host("R1","192.168.20.1","00:01"),s=host("R1","192.168.30.1","00:01"),dns=host("DNS","192.168.20.53","20:35"),web=host("Web","192.168.20.80","20:50");
 const broadcast="FF:FF:FF:FF:FF:FF";
 function frame(src,dst,kind,summary,vlan=0,req=false){
   const bytes=[],layers=[],to=req?broadcast:dst.mac;
   function layer(name,info){layers.push({name,info,start:bytes.length,fields:[]});}
   function add(name,data,value,desc){
     const part=layers.at(-1),field={name,value:String(value),start:bytes.length,size:data.length,desc};
     bytes.push(...data);part.fields.push(field);part.end=bytes.length;return field;
   }
   function check(field,values){const x=sum(values);bytes.splice(field.start,2,...u16(x));field.value=hx(x);}
   layer("Ethernet II","Trama del enlace entre "+src.name+" y "+(req?"todos los equipos de la VLAN":dst.name)+".");
   add("Destination MAC",mac(to),to,req?"Broadcast. Todos los equipos de esta VLAN pueden recibir la solicitud.":"Identifica al receptor en este enlace. Para otra red será la MAC del siguiente salto.");
   add("Source MAC",mac(src.mac),src.mac,"Dirección física del emisor en este enlace.");
   if(vlan){
     add("TPID",u16(0x8100),"0x8100","Indica que le sigue una etiqueta 802.1Q.");
     layer("802.1Q","Etiqueta que utiliza el trunk entre SW1 y R1.");
     add("TCI · VLAN ID",u16(vlan),vlan,"Los 12 bits inferiores indican la VLAN. PCP y DEI valen cero en este caso.");
   }
   add("EtherType",u16(kind==="ARP"?2054:2048),kind==="ARP"?"0x0806":"0x0800","Identifica el protocolo encapsulado. 0806 corresponde a ARP y 0800 a IPv4.");
   const f={bytes,layers,kind,summary,vlan,from:src.mac,to,src:src.ip,dst:dst.ip,source:src.ip,dest:req?"Broadcast":dst.ip};
   function finish(){
     if(bytes.length<60){
       const n=60-bytes.length;
       layer("Padding","Relleno Ethernet para alcanzar el mínimo de la trama.");
       add("Relleno",Array(n).fill(0),n+" B","Estos bytes quedan fuera de la longitud de IPv4 o del mensaje ARP.");
     }
     return f;
   }
   return {f,layer,add,check,finish};
 }
 function arp(src,dst,req,v=0){
   const {add,layer,finish}=frame(src,dst,"ARP",req?"¿Quién tiene "+dst.ip+"?":src.ip+" tiene "+src.mac,v,req);
   layer("ARP","Resuelve la dirección IPv4 de un vecino de este enlace.");
   add("Hardware type",u16(1),1,"El valor 1 indica Ethernet.");
   add("Protocol type",u16(2048),"0x0800","Las direcciones de red son IPv4.");
   add("Hardware size",[6],6,"Longitud de una MAC en bytes.");
   add("Protocol size",[4],4,"Longitud de una dirección IPv4 en bytes.");
   add("Opcode",u16(req?1:2),req?"1 · Request":"2 · Reply","La solicitud busca la MAC. La respuesta informa la asociación.");
   add("Sender MAC",mac(src.mac),src.mac,"MAC que anuncia el emisor.");
   add("Sender IP",ip(src.ip),src.ip,"IPv4 correspondiente a la MAC del emisor.");
   const target=req?"00:00:00:00:00:00":dst.mac;
   add("Target MAC",mac(target),target,"En la solicitud aún se desconoce. Los ceros de ARP se distinguen del broadcast de Ethernet.");
   add("Target IP",ip(dst.ip),dst.ip,dst===r?"La IP final pertenece a otra subred. PC-A busca la MAC del gateway.":"La IPv4 de la que se necesita conocer la MAC en la solicitud.");
   return finish();
 }
 function packet(src,dst,kind,summary,len,ttl=64,id=0x3120,from=src,to=dst,vlan=0){
   const obj=frame(from,to,kind,summary,vlan),{add,layer,f,check}=obj;
   const proto={ICMP:1,DNS:17,TCP:6}[kind],pos=f.bytes.length;
   Object.assign(f,{ttl,src:src.ip,dst:dst.ip,source:src.ip,dest:dst.ip});
   layer("IPv4","Paquete de "+src.ip+" a "+dst.ip+".");
   add("Version / IHL",[69],"4 · 20 B","Versión 4 y cinco palabras de 32 bits. Sin opciones.");
   add("DSCP / ECN",[0],"0","Clase de servicio y señalización de congestión.");
   add("Total length",u16(20+len),20+len+" B","Incluye la cabecera IPv4 y su carga útil.");
   add("Identification",u16(id),hx(id),"Permite asociar los fragmentos del mismo datagrama.");
   add("Flags / Offset",u16(0x4000),"DF · 0","No fragmentar. El desplazamiento es cero.");
   add("TTL",[ttl],ttl,"Cada router que reenvía el paquete resta uno. Un switch de capa 2 conserva este campo.");
   add("Protocol",[proto],proto+" · "+(kind==="DNS"?"UDP":kind),"Indica el protocolo que debe interpretar la carga de IPv4.");
   const h=add("Header checksum",[0,0],"","Se recalcula cuando R1 reduce el TTL. Cubre solo la cabecera IPv4.");
   add("Source IP",ip(src.ip),src.ip,"Extremo de origen. En este recorrido no hay NAT.");
   add("Destination IP",ip(dst.ip),dst.ip,"Destino final del paquete, aunque la primera trama se entregue al gateway.");
   check(h,f.bytes.slice(pos));
   return {...obj,at:f.bytes.length,pseudo:[...ip(src.ip),...ip(dst.ip),0,proto,...u16(len)]};
 }
 function echo(src,dst,req,from=src,to=dst,vlan=0,ttl=64){
   const {f,at,add,layer,finish,check}=packet(src,dst,"ICMP","Echo "+(req?"Request":"Reply")+" · TTL "+ttl,40,ttl,req?0x2210:0x1730,from,to,vlan);
   layer("ICMP","Mensaje empleado por ping para comprobar conectividad.");
   add("Type",[req?8:0],req?"8 · Request":"0 · Reply","Tipo 8 para la solicitud de eco y 0 para la respuesta.");
   add("Code",[0],0,"Los mensajes de eco usan código cero.");
   const h=add("Checksum",[0,0],"","Comprueba el mensaje ICMP completo.");
   add("Identifier",u16(0x2301),"0x2301","Permite vincular la respuesta con el proceso que envió el ping.");
   add("Sequence",u16(1),1,"Número de secuencia de esta prueba.");
   add("Datos",Array.from({length:32},(_,i)=>i+32),"32 B","En la respuesta se devuelve la misma carga útil.");
   check(h,f.bytes.slice(at));return finish();
 }
 function ports(add,p,q){
   add("Source port",u16(p),p,"Puerto de la aplicación que envía el segmento o datagrama.");
   add("Destination port",u16(q),q,"Puerto al que se entrega el contenido en el destino.");
 }
 function query(reply){
   const name=[5,97,116,108,97,115,4,116,101,115,116,0],len=8+12+name.length+4+(reply?16:0);
   const {layer,add,check,f,at,pseudo,finish}=packet(reply?dns:a,reply?a:dns,"DNS",reply?"A · 192.0.2.80":"Consulta A · atlas.test",len,64,reply?0x55:0x31);
   layer("UDP","Datagrama de una consulta DNS clásica.");
   ports(add,reply?53:53210,reply?53210:53);
   add("Length",u16(len),len+" B","Incluye 8 bytes de cabecera UDP y el mensaje DNS.");
   const h=add("Checksum",[0,0],"","Cubre la pseudocabecera IPv4 y el datagrama UDP.");
   layer("DNS","Resolución del nombre de ejemplo atlas.test.");
   add("Transaction ID",u16(0x31fa),"0x31FA","La respuesta debe coincidir con esta consulta.");
   add("Flags",u16(reply?0x8180:0x100),reply?"0x8180":"0x0100","QR indica consulta o respuesta. RD solicita recursión.");
   for(const [k,v] of [["Questions",1],["Answers",+reply],["Authority",0],["Additional",0]])add(k,u16(v),v,"Número de entradas en esta sección del mensaje.");
   add("QNAME",name,"atlas.test","Cada etiqueta va precedida de su longitud. Un cero marca el final.");
   add("QTYPE",u16(1),"A","Registro que asocia el nombre con una IPv4.");
   add("QCLASS",u16(1),"IN","Clase Internet.");
   if(reply){
     add("NAME",u16(0xc00c),"↳ atlas.test","Puntero al nombre situado en el byte 12 del mensaje DNS.");
     add("TYPE",u16(1),"A","La respuesta contiene una dirección IPv4.");
     add("CLASS",u16(1),"IN","Clase Internet.");
     add("TTL de DNS",u32(300),"300 s","Tiempo que puede mantenerse la respuesta en caché. Se mide en segundos.");
     add("RDLENGTH",u16(4),4,"El dato ocupa cuatro bytes.");
     add("RDATA",ip("192.0.2.80"),"192.0.2.80","Dirección de ejemplo devuelta al cliente.");
   }
   check(h,[...pseudo,...f.bytes.slice(at)]);return finish();
 }
 function tcp(i){
   const reply=i===1,flags=[2,18,16][i],seq=[1000,5000,1001][i],ack=[0,1001,5001][i],label=["SYN","SYN, ACK","ACK"][i];
   const {layer,add,check,f,at,pseudo,finish}=packet(reply?web:a,reply?a:web,"TCP",label+" · Seq "+seq+" · Ack "+ack,20,64,0x920+i);
   layer("TCP","Three-way handshake de una conexión web.");
   ports(add,reply?443:50920,reply?50920:443);
   add("Sequence number",u32(seq),seq,"El bit SYN consume una posición en el espacio de secuencia.");
   add("Acknowledgment",u32(ack),ack,"Con ACK activo, indica el próximo número de secuencia esperado.");
   add("Data offset",[80],"5 · 20 B","Longitud del header en palabras de cuatro bytes.");
   add("Flags",[flags],label,"SYN sincroniza los números iniciales y ACK confirma la recepción.");
   add("Window",u16(32768),32768,"Ventana que anuncia el receptor para el control de flujo.");
   const h=add("Checksum",[0,0],"","Cubre pseudocabecera IPv4 y segmento TCP.");
   add("Urgent pointer",[0,0],0,"No hay datos urgentes.");
   check(h,[...pseudo,...f.bytes.slice(at)]);return finish();
 }
 const sets={
   lan:{name:"Ping local",tip:"PC-A y PC-B comparten la VLAN 20 y la máscara /24. La caché ARP empieza vacía.",frames:[arp(a,c,true),arp(c,a,false),echo(a,c,true),echo(c,a,false)]},
   vlan:{name:"Ping entre VLAN",tip:"Captura en el trunk de SW1 y R1, sin NAT. PC-A está en VLAN 20 y PC-B en VLAN 30.",frames:[arp(a,r,true,20),arp(r,a,false,20),echo(a,b,true,a,r,20),arp(s,b,true,30),arp(b,s,false,30),echo(a,b,true,s,b,30,63),echo(b,a,false,b,s,30),echo(b,a,false,r,a,20,63)]},
   dns:{name:"DNS sobre UDP",tip:"La MAC del servidor DNS ya está en caché. PC-A solicita el registro A de atlas.test.",frames:[query(false),query(true)]},
   tcp:{name:"Conexión TCP",tip:"El cliente inicia una conexión al puerto 443 de un servidor de su LAN. Observa los flags y los números de secuencia.",frames:[tcp(0),tcp(1),tcp(2)]}
 };
 const qs={
   lan:[["¿Cómo responderá PC-B al ARP Request?",["Con un ARP Reply unicast","Con otro broadcast","Enviará el ping a R1"],0,"PC-B ya conoce la MAC de PC-A por el ARP Request."],["¿Qué protocolo usa el ping que sigue?",["TCP","ICMP","DNS"],1,"ICMP Echo Request usa el tipo 8."],["¿Qué tipo tendrá la respuesta ICMP?",["8","3","0"],2,"Echo Reply es el tipo 0."]],
   vlan:[["¿De quién aprenderá la MAC PC-A?",["De PC-B","Del gateway 192.168.20.1","Del servidor DNS"],1,"PC-B está en otra subred. ARP resuelve la MAC del siguiente salto."],["¿Qué IP de destino llevará el Echo Request?",["192.168.30.10","192.168.20.1","192.168.30.1"],0,"El destino de capa 3 es PC-B."],["Con la caché de R1 vacía, ¿qué hará antes de reenviar?",["Cambiar la IP de origen","Enviar ARP por PC-B en VLAN 30","Difundir el ping"],1,"R1 debe conocer la MAC del destino directamente conectado."],["¿Quién contestará a R1?",["PC-B","PC-A","SW1"],0,"La IPv4 consultada pertenece a PC-B."],["¿Con qué TTL saldrá el Echo Request de R1?",["64","62","63"],2,"Un salto por un router reduce el TTL de 64 a 63."],["¿A qué MAC entregará PC-B su respuesta?",["A la de PC-A","A la de su gateway","A broadcast"],1,"La vuelta también cruza el router."],["¿Qué conserva R1 al reenviar el Echo Reply?",["Las MAC","El TTL","Las IP de ambos extremos"],2,"Sin NAT, ambas IP se conservan."]],
   dns:[["¿Qué puerto de destino tendrá la respuesta UDP?",["53","53210","443"],1,"El servidor responde al puerto efímero que eligió el cliente."]],
   tcp:[["¿Qué flags enviará el servidor?",["SYN y ACK","FIN","Solo ACK"],0,"El servidor confirma el SYN del cliente y envía su propio SYN."],["¿Qué valor de ACK enviará el cliente?",["5000","1001","5001"],2,"El SYN del servidor consume una posición desde 5000."]]
 };
 for(const [key,data] of Object.entries(sets)){
   data.questions=qs[key];
   data.frames.forEach((f,i)=>{f.time=(i*0.00136+(i>0?.00017:0)).toFixed(6);});
 }
 return {sets,hex,sum};
})();
if(typeof module!=="undefined")module.exports=Tramas;
