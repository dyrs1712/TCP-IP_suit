"use strict";
(() => {
  const stacks=[$("#origin"),$("#destination")], pdu=$("#pdu");
  let selected, controls;
  function setup(deck,go) {
    stacks.forEach((stack,i)=>{
      const role=i?"rx":"tx";
      stack.replaceChildren();
      deck.layers.forEach(([code,name,es],j)=>{
        const n=deck.layers.length-j;
        const button=element("button",undefined,"level "+code);
        button.append(element("b","L"+n),element("span",name));
        button.title=(i?"Receptor":"Emisor")+" · "+es;
        button.setAttribute("aria-label",button.title);
        const dest=deck.steps.findIndex(v=>v.layer===j&&v.side===role);
        button.addEventListener("click",()=>go(dest));
        stack.append(button);
      });
    });
    pdu.replaceChildren();
    $("#sizes").replaceChildren();
    const rows=[
      ["Datos de aplicación",deck.data,0],
      [deck.l4,deck.header+deck.data,deck.header],
      ["IPv4 packet",deck.ip,20],
      ["Ethernet frame",deck.size,18+deck.pad]
    ];
    for (const [label,bytes,inc] of rows) {
      const row=element("div",undefined,"sumrow");
      row.dataset.bytes=bytes;
      row.append(element("span",label),element("span",inc?"+"+inc+" B":"Base"),element("b",bytes+" B"));
      $("#sizes").append(row);
    }
    $("#overhead").textContent=`Overhead total de ${deck.size-deck.data} B${deck.pad?" con "+deck.pad+" B de padding":""}. La eficiencia es ${deck.data} ÷ ${deck.size} × 100.`;
    $("#efficiency").textContent=(100*deck.data/deck.size).toLocaleString("es-PE",{maximumFractionDigits:2})+" % útiles";
  }
  function details(deck,k) {
    selected=k;
    const [short,label,bytes,spec,extra]=deck.fields[k];
    for (const b of $$("button",pdu)) b.setAttribute("aria-pressed",String(b.dataset.field===k));
    const h=element("h3",undefined,"current-field "+k);
    h.append(element("i"),element("span",label),element("b",bytes+" B"));
    const grid=$("#byte-grid");
    grid.replaceChildren(h,element("p",spec),element("p",extra));
  }
  function render(deck,step,index,prev) {
    const sender=step.side==="tx", wire=$(".wire");
    $(".packet-view").classList.toggle("signal",step.signals);
    stacks.forEach((stack,i)=>{
      stack.parentElement.classList.toggle("active",sender===(i===0));
      [...stack.children].forEach((button,j)=>{
        const active=sender===(i===0)&&j===step.layer;
        button.classList.toggle("visited",i===0?(!sender||j<step.layer):(!sender&&j>step.layer));
        if (active) button.setAttribute("aria-current","step");
        else button.removeAttribute("aria-current");
      });
    });
    const group=$("#phase");
    const label=element("span"," · "+deck.layers[step.layer][1],"compact-layer");
    group.append(label);
    const unit=$("#unit-name"), amount=$("#unit-size");
    unit.textContent=step.unit;
    amount.textContent=step.signals?(step.length*8).toLocaleString("es-PE")+" bits":step.length+" B";
    const seq=new Map([...pdu.children].map(n=>[n.dataset.field,n.getBoundingClientRect()]));
    const justBefore=prev>=0&&Math.abs(index-prev)===1;
    const old=step.length-step.delta;
    $("#equation").textContent=step.signals ? `${step.length} B × 8 = ${step.length*8} bits` :
       step.delta ? `${old} B ${step.delta>0?"+":"−"} ${Math.abs(step.delta)} B = ${step.length} B` :
       (index===0?"Payload de la aplicación":index===deck.steps.length-1?"Mensaje recuperado":"Se conserva el tamaño");
    pdu.replaceChildren();
    for (const k of step.parts) {
      const [short,label,bytes]=deck.fields[k];
      const box=element("button",undefined,"field "+k);
      box.dataset.field=k;
      box.title=label+" · "+bytes+" B";
      box.setAttribute("aria-label",box.title);
      box.append(element("b",short),element("span",bytes+" B"));
      box.addEventListener("click",()=>{controls.pause();details(deck,k);});
      pdu.append(box);
    }
    pdu.dataset.blocks=step.parts.length;
    details(deck,step.focus);
    const speed=Number($("#speed").value);
    for (const field of [...pdu.children]) {
      const k=field.dataset.field;
      const now=field.getBoundingClientRect(), last=seq.get(k);
      if (justBefore && last && now.width) {
        const x=last.left-now.left+(last.width-now.width)/2;
        AtlasPlayer.animate(field,[{transform:`translateX(${x}px) scaleX(${last.width/now.width})`},{transform:"none"}],{duration:520/speed,easing:"cubic-bezier(.2,.75,.3,1)"});
      } else if(!last || !justBefore) {
        AtlasPlayer.animate(field,[{opacity:0,transform:`translateY(${k==="fcs"||k==="pad"?30:-30}px) scale(.86)`},{opacity:1,transform:"none"}],{duration:540/speed,easing:"ease-out"});
      }
    }
    if(justBefore) {
      for(const [k,r] of seq) {
        if(step.parts.includes(k)) continue;
        const rect=$(".packet-space").getBoundingClientRect();
        const ghost=element("span",deck.fields[k][0],"ghost-field "+k);
        ghost.setAttribute("aria-hidden","true");
        ghost.style.left=(r.left-rect.left)+"px";ghost.style.width=r.width+"px";
        $(".packet-space").append(ghost);
        const anim=AtlasPlayer.animate(ghost,[{opacity:1,transform:"translateY(0)"},{opacity:0,transform:"translateY(-45px) scale(.8)"}],{duration:460/speed,easing:"ease-out"});
        if(anim) anim.finished.then(()=>ghost.remove(),()=>ghost.remove());else ghost.remove();
      }
    }
    for(const row of $$(".sumrow")) row.classList.toggle("this-size",Number(row.dataset.bytes)===step.length);
    wire.classList.toggle("active",step.signals);
    wire.replaceChildren(...["1011","0100","1010"].map(v=>element("span",step.signals?v:"")));
    AtlasPlayer.animate(wire,[{opacity:.25},{opacity:1}],{duration:480});
  }
  controls=AtlasPlayer.build({
    mapping:{model:"modelo",protocol:"protocolo",payload:"datos"}, compute:SimMotor.encapsulation,setup,render
  });
})();
