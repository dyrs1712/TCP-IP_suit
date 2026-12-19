"use strict";

// Aritmética entera hasta 2^32. El prefijo /0 también es válido.
function subnet(value) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/.exec(value.trim());
  if (!m || m.slice(1).some(s => s.length > 1 && s[0] === "0")) return null;
  const p = Number(m[5]), octets = m.slice(1,5).map(Number);
  if (p > 32 || octets.some(n => n > 255)) return null;
  const value32 = octets.reduce((n,b) => n*256+b,0);
  const size = 2**(32-p);
  const net = Math.floor(value32/size) * size;
  const last = net+size-1;
  const dotted = n => [24,16,8,0].map(b => Math.floor(n/2**b)%256).join(".");
  return {
    p, octets, size, net:dotted(net), mask:dotted(2**32-size), wildcard:dotted(size-1),
    broadcast:p < 31 ? dotted(last) : "No aplica",
    hosts:p < 31 ? size-2 : size,
    from:dotted(p < 31 ? net+1 : net), to:dotted(p < 31 ? last-1 : last)
  };
}
function calculate() {
  const result = subnet($("#cidr").value);
  $("#calc-message").textContent = result ? "" : "Usa cuatro octetos de 0 a 255 sin ceros iniciales y un prefijo de /0 a /32. Por ejemplo, 10.0.2.45/27.";
  $(".calc-result").hidden = !result;
  if (!result) return;
  const {p,octets,size,net,mask,wildcard,broadcast,hosts,from,to} = result;
  const format = n => n.toLocaleString("es-PE");
  const output = $("#output");
  output.replaceChildren();
  const rows = [["Red",net + "/" + p],["Máscara de subred",mask],["Wildcard",wildcard],
    ["Broadcast",broadcast],["Primera dirección utilizable",from],["Última dirección utilizable",to],
    ["Direcciones totales",format(size)],["Direcciones utilizables",format(hosts)]];
  for (const [term,value] of rows) {
    const pair = element("div");
    pair.append(element("dt",term),element("dd",value));
    output.append(pair);
  }
  const bits = $(".bits");
  bits.replaceChildren();
  octets.forEach((octet,i) => {
    const part = element("span");
    const s = octet.toString(2).padStart(8,"0");
    const n = Math.min(8,Math.max(0,p-i*8));
    part.append(element("b",s.slice(0,n)),s.slice(n));
    bits.append(part);
  });
  const rule = p === 32 ? "El prefijo /32 identifica una sola dirección." :
    p === 31 ? "En un enlace punto a punto /31, las dos direcciones se usan para sus extremos." :
    "Al descontar la red y el broadcast quedan " + format(hosts) + " direcciones utilizables en el cálculo convencional.";
  $("#calc-explain").textContent = "El prefijo ocupa los primeros " + p + " bits de la dirección. Los " + (32-p)
    + " bits restantes dan un bloque de 2^" + (32-p) + " = " + format(size) + ". " + rule;
}
$(".calc-form").addEventListener("submit", ev => {ev.preventDefault(); calculate();});
calculate();
