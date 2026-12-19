"use strict";
// IPv4 como enteros positivos. No se usan operaciones con signo de 32 bits.
const Subredes = (() => {
  const max = 2**32-1;
  const ip = n=>[24,16,8,0].map(k=>Math.floor(n/2**k)%256).join(".");
  function integer(s){
    const bytes=s.trim().split(".");
    if(bytes.length!==4 || bytes.some(b=>!(/^(0|[1-9]\d{0,2})$/.test(b)) || Number(b)>255))
      throw Error("Escribe cuatro octetos entre 0 y 255, sin ceros iniciales.");
    return bytes.reduce((n,b)=>n*256+Number(b),0);
  }
  function subnet(n,p){
    if(!Number.isSafeInteger(n)||n<0||n>max||!Number.isInteger(p)||p<0||p>30)
      throw Error("Usa una red IPv4 con prefijo de /0 a /30 para LAN con broadcast.");
    const size=2**(32-p),base=Math.floor(n/size)*size;
    return {base,p,size,network:ip(base),prefix:"/"+p,mask:ip(max-size+1),wild:ip(size-1),
      first:ip(base+1),last:ip(base+size-2),broadcast:ip(base+size-1),hosts:size-2};
  }
  function plan(cidr,needs){
    const m=cidr.trim().match(/^([.\d]+)\/(0|[1-9]\d?)$/);
    if(!m)throw Error("Escribe la dirección de red con su prefijo, por ejemplo 192.168.40.0/24.");
    const n=integer(m[1]),parent=subnet(n,Number(m[2]));
    if(n!==parent.base)throw Error(`La red para ese prefijo es ${parent.network}${parent.prefix}. Usa esa dirección como base.`);
    if(needs.length<1||needs.length>20||needs.some(v=>!Number.isSafeInteger(v)||v<1||v>max-1))throw Error("Escribe de 1 a 20 cantidades de hosts, todas enteras y positivas.");
    const jobs=needs.map((need,i)=>({need,name:String.fromCharCode(65+i),bits:Math.max(2,Math.ceil(Math.log2(need+2)))})).sort((a,b)=>b.need-a.need);
    const used=jobs.reduce((n,j)=>n+2**j.bits,0);
    if(used>parent.size)throw Error(`Necesitas ${used} direcciones contando cada bloque completo y solo caben ${parent.size}. Amplía la red base o reduce los requisitos.`);
    let next=parent.base;
    const rows=jobs.map(j=>{
      const net=subnet(next,32-j.bits);
      next+=net.size;
      return {...j,...net};
    });
    return {parent,rows,used,free:parent.size-used};
  }
  const rand=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
  function make(mode,level){
    const n=integer(`10.${rand(0,255)}.${rand(0,255)}.0`);
    if(mode==="ip"){
      const p=[rand(25,30),rand(17,24),rand(9,16)][level];
      const net=subnet(n+rand(0,255),p);
      return {mode,level,address:ip(net.base+rand(1,net.hosts)),p};
    }
    const p=[24,22,19][level],base=subnet(n,p),needs=[];
    for(let k=1;k<=level+3;k++){
      const size=base.size/2**k;
      needs.push(rand(size/2-1,size-2));
    }
    // Presentar las LAN sin ordenar para que el alumno determine la prioridad.
    needs.unshift(needs.pop());
    if(level>0) [needs[1],needs[2]]=[needs[2],needs[1]];
    return {mode:"vlsm",level,cidr:base.network+base.prefix,needs};
  }
  return {ip,integer,subnet,plan,make};
})();
if(typeof module!=="undefined") module.exports=Subredes;

