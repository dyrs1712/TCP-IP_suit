"use strict";
// Requisitos didácticos directos para los 30 capítulos. La ruta completa se obtiene por transitividad.
const RutaEstudio=(()=>{
 const prerequisites=[[],[],[1],[2],[2,3],[4],[5],[5,6],[3,5],[7],[6,7],[6,7],[7,11],[4,7],[13],[13],[14,15],[13],[8,14,17],[14,17],[15,17],[15,17],[15,19],[15,19],[14,17],[14,15],[5],[7,26],[8,9,27],[2],[15,29]];
 const why=["","De la interconexión de redes al concepto de Internet.","Identifica qué función cumple cada capa antes de seguir una trama.","Sitúa las tecnologías de enlace en la pila TCP/IP.","Distingue el enlace local de la entrega entre redes.","Usa los conceptos de red y host para entender el prefijo.","La selección del siguiente salto requiere comparar direcciones y prefijos.","Relaciona el forwarding con los campos que consulta el router.","La resolución ARP combina direcciones IPv4 y tramas Ethernet.","ICMP comunica incidencias que aparecen al procesar paquetes IPv4.","La movilidad cambia el punto de conexión y requiere redirigir los paquetes.","Las rutas aprendidas alimentan la tabla que usa el forwarding.","Distingue un destino unicast de la entrega a un grupo.","Separa la entrega entre hosts de la entrega entre procesos.","UDP añade puertos a la entrega del nivel de red.","TCP incorpora orden y fiabilidad al transporte.","Compara las unidades de datos y el control de entrega en UDP y TCP.","Relaciona los procesos de aplicación con los servicios de transporte.","DHCP usa UDP y broadcast. ARP permite comprobar si una dirección ya está en uso.","Ubica el resolver, el servidor de nombres y el transporte de la consulta.","Las sesiones remotas se apoyan en un transporte orientado a conexión.","Identifica las conexiones de control y de datos de FTP.","Sigue la resolución de nombres y el establecimiento de la conexión web.","Relaciona los registros de correo con el transporte de los mensajes.","Identifica la comunicación entre gestores y agentes.","Compara fiabilidad y latencia al transportar audio y video.","Parte del prefijo IPv4 para aprender la notación de IPv6.","La nueva cabecera se interpreta mejor conociendo ambos esquemas de direccionamiento.","Compara los errores ICMP y el descubrimiento de vecinos en las dos versiones.","Sitúa los servicios de seguridad en las capas de comunicación.","Relaciona los objetivos de seguridad con los protocolos de transporte y aplicación."];
 const key=n=>String(n).padStart(2,"0");
 function ancestors(n){
   const seen=new Set();
   function walk(k){for(const j of prerequisites[k])if(!seen.has(j)){seen.add(j);walk(j);}}
   walk(n);return [...seen].sort((a,b)=>a-b);
 }
 const children=n=>prerequisites.flatMap((v,i)=>v.includes(n)?[i]:[]);
 function plan(docs,done,events,today){
   const finished=docs.filter(d=>done.has(d.key)&&Object.hasOwn(events,today+"|cap-"+d.key));
   const pending=docs.filter(d=>!done.has(d.key));
   const now=[...finished.slice(0,2),...pending.slice(0,Math.max(0,2-finished.length))].sort((a,b)=>a.key.localeCompare(b.key));
   const future=pending.slice(Math.max(0,2-finished.length));
   const days=[];
   for(let i=0;i<future.length;i+=2)days.push(future.slice(i,i+2));
   return {now,days,pending,finished};
 }
 return {key,plan,prerequisites,why,ancestors,children};
})();
if(typeof module!=="undefined")module.exports=RutaEstudio;
