"use strict";
AtlasSession.run(()=>{
"use strict";

const part = $("#filter-part"), chapter = $("#filter-chapter");
let deck = [], index = 0, flipped = false;
function optionsForPart() {
  chapter.replaceChildren(new Option("Todas las lecturas",""));
  for (const doc of LECTURAS) {
    if (!["capitulo","apendice"].includes(doc.kind) || (part.value && doc.part !== Number(part.value))) continue;
    chapter.add(new Option(doc.label + " · " + doc.title,doc.key));
  }
}
function show() {
  Aprender.planButton($("#plan-card"),"c:"+TARJETAS.indexOf(deck[index]));
  const [code,id,question,solution] = deck[index], doc = book.get(code);
  const panel=$("#card-answer");
  $("#source").textContent = doc.label + " · " + doc.title;
  $("#context").href = route(doc,id);
  $("#card-count").textContent = (index + 1) + " de " + deck.length;
  const face=$("#card-text");
  const front=Aprender.cardFront(question);
  if(face.dataset.index!==String(TARJETAS.indexOf(deck[index]))){
    face.dataset.index=String(TARJETAS.indexOf(deck[index]));
    face.innerHTML=front;
  }
  panel.hidden=!flipped;
  panel.innerHTML=flipped?Aprender.cardBack(solution):"";
  $("#reveal").setAttribute("aria-expanded",String(flipped));
  $("#reveal span").textContent=flipped?"Ocultar respuesta":"Ver respuesta";
  $("#previous").disabled = index === 0;
  $("#next").disabled = index === deck.length-1;
}
function startDeck() {
  deck = TARJETAS.filter(([id]) => (!part.value || book.get(id).part === Number(part.value)) &&
    (!chapter.value || id === chapter.value));
  index = 0; flipped = false; show();
}
const source = book.get(new URLSearchParams(location.search).get("lectura"));
if (source && ["capitulo","apendice"].includes(source.kind)) part.value = String(source.part);
optionsForPart();
if (source && source.part === Number(part.value)) chapter.value = source.key;
startDeck();
part.addEventListener("change", () => {optionsForPart(); startDeck();});
chapter.addEventListener("change",startDeck);
$("#reveal").addEventListener("click",() => {
  flipped=!flipped;
  if(flipped)Actividad.evento("tarjeta-"+TARJETAS.indexOf(deck[index]),"repaso");
  show();
  if(flipped)$("#reveal").scrollIntoView({block:"nearest"});
  else $(".flash").scrollIntoView({block:"nearest"});
});
function turn(step){
  index+=step; flipped=false; show();
  $(".flash").scrollIntoView({block:"nearest"});
}
$("#next").addEventListener("click", () => turn(1));
$("#previous").addEventListener("click", () => turn(-1));
$("#shuffle").addEventListener("click", () => {
  const old = deck[index];
  for (let i = deck.length-1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i+1));
    [deck[i],deck[j]] = [deck[j],deck[i]];
  }
  if (deck[0] === old && deck.length > 1) [deck[0],deck[1]] = [deck[1],deck[0]];
  index = 0; flipped=false; show(); notify("Tarjetas mezcladas");
});
document.addEventListener("keydown",ev => {
  if ($("dialog[open]") || ev.target.matches("input,select,textarea") || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  if (ev.key === "ArrowLeft") $("#previous").click();
  if (ev.key === "ArrowRight") $("#next").click();
  if (ev.key === " " && !ev.target.matches("button,a")) {ev.preventDefault(); $("#reveal").click();}
});

document.addEventListener("atlas:cambio",e=>{if(e.detail.includes("agenda"))show();});
});
