"use strict";
// Validación estricta antes de importar un respaldo de CCNA. Los borradores de IOS y claves del WLC nunca se exportan.
function CCValidate(data){
 const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x),int=(x,a=0,b=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=a&&x<=b;
 const txt=(s,len)=>typeof s==="string"&&s.length<=len,flag=x=>typeof x==="boolean";
 const date=d=>txt(d,10)&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 const arr=(a,n,test)=>Array.isArray(a)&&a.length===n&&a.every(test);
 if(!obj(data)||JSON.stringify(data).length>350000)return false;
 return Object.entries(data).every(([k,x])=>{
   if(!obj(x)||!int(x.updated,1))return false;
   if(k==="config")return int(x.v,0,1)&&flag(x.en);
   const m=/^v([01])-(.+)$/.exec(k);if(!m)return false;
   const v=+m[1],kind=m[2];
   const id=t=>typeof t==="string"&&CCItems.some(r=>r[v]===t&&t!=="-");
   const ref=t=>arr(t,2,a=>int(a,0,1e9))&&CCItems[t[0]]&&CCItems[t[0]][v]!=="-";
   const validAnswer=(a,q)=>a===null||(q.type==="cli"?txt(a,170):q.type==="one"?int(a,0,q.choices.length-1):
     Array.isArray(a)&&a.length<=q.choices.length&&a.every(s=>s===null||int(s,0,q.choices.length-1)));
   const test=t=>obj(t)&&int(t.start,1)&&date(t.date)&&["mock","diagnostic","single","daily","review"].includes(t.mode)&&int(t.end)&&flag(t.live)&&flag(t.en)&&
     Array.isArray(t.list)&&int(t.list.length,1,40)&&t.list.every(ref)&&int(t.at,0,t.list.length-1)&&
     arr(t.answers,t.list.length,(a,i)=>validAnswer(a,CCModel.item(v,...t.list[i])))&&Array.isArray(t.marked)&&t.marked.every(n=>int(n,0,t.list.length-1))&&
     (t.live||flag(t.expired)&&int(t.score,0,t.list.length)&&int(t.seconds));
   if(kind==="run")return x.live===false||test(x);
   if(kind==="history")return Array.isArray(x.list)&&x.list.length<=16&&x.list.every(t=>test(t)&&!t.live);
   if(kind==="date")return x.value===""||date(x.value);
   if(kind==="plan")return date(x.date)&&id(x.id)&&arr(x.checks,5,flag);
   if(/^pt[0-3]$/.test(kind))return date(x.date);
   if(kind.startsWith("oral"))return id(kind.slice(4).split("-")[0])&&/^oral[1-6]\.\d{1,2}(-\d{1,2})?$/.test(kind)&&txt(x.text,1200)&&arr(x.rub,3,flag);
   if(!kind.startsWith("u")||!id(kind.slice(1)))return false;
   return int(x.count,1)&&int(x.mistakes)&&int(x.streak)&&date(x.due)&&txt(x.source,60)&&arr(x.levels,4,l=>int(l,-1,1))&&
     Array.isArray(x.recent)&&int(x.recent.length,1,5)&&x.recent.every(n=>int(n,0,1))&&
     (x.pending===undefined||flag(x.pending))&&(!x.ref||ref(x.ref)&&CCItems[x.ref[0]][v]===kind.slice(1))&&
     (!x.lab||["switch","routing","ios","fault","capture","acl","automation","services","wifi","pt"].includes(x.lab));
 });
}
