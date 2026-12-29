"use strict";(()=>{
/* Header search: suggestions from the published index. Enter still searches the full desk. */
const input=document.getElementById("site-search")||document.getElementById("query");if(!input)return;
document.addEventListener("keydown",e=>{if(e.key!=="/"||e.ctrlKey||e.metaKey||e.altKey||e.target.closest("input,textarea,select,[contenteditable]"))return;e.preventDefault();input.focus();input.select()});
if(!window.CLTResearch)return;
if(input.id==="query"){/* The desk searches deals, firms and briefings; lessons on real deals have their own pages, so point to them. */
const panel=document.querySelector(".search-footer"),box=document.createElement("section");let rows=null,wait;box.className="lesson-hits";box.hidden=true;box.setAttribute("aria-label","Matching lessons");(panel.closest("form,section,.controls")||panel.parentElement).after(box);
const N=window.CLTResearch.normalise,run=async()=>{const q=window.CLTResearch.words(input.value);if(!q.length||N(input.value).length<3){box.hidden=true;return}try{rows||=(await fetch("/uk/search-index.json").then(r=>{if(!r.ok)throw Error();return r.json()})).filter(r=>r[2].startsWith("/uk/academy/"))}catch{return}
const hits=rows.filter(r=>{const t=N(r.join(" "));return q.every(w=>t.includes(w))}).slice(0,3);box.replaceChildren();box.hidden=!hits.length;if(!hits.length)return;const h=document.createElement("h2"),ul=document.createElement("ul");h.textContent=hits.length===1?"Lesson on this":"Lessons on this";for(const r of hits){const li=document.createElement("li"),a=document.createElement("a");a.href=r[2];a.textContent=r[1];li.append(a);ul.append(li)}box.append(h,ul)};
const soon=()=>{clearTimeout(wait);wait=setTimeout(run,200)};input.addEventListener("input",soon);window.addEventListener("popstate",soon);document.getElementById("reset")?.addEventListener("click",soon);if(input.value||new URLSearchParams(location.search).get("q"))soon();return}
const {normalise,words}=window.CLTResearch,list=document.createElement("ul");let index=null,loading=null,active=-1;
list.id="site-suggestions";list.className="suggestions";list.setAttribute("role","listbox");list.setAttribute("aria-label","Suggestions");list.hidden=true;input.after(list);
for(const [k,v] of [["role","combobox"],["aria-expanded","false"],["aria-controls",list.id],["aria-autocomplete","list"]])input.setAttribute(k,v);
const load=()=>loading||=fetch("/uk/search-index.json").then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json()}).then(rows=>{index=rows.map(r=>({kind:r[0],title:r[1],url:r[2],meta:r[3],name:normalise(r[1]),text:normalise(r[1]+" "+r[3]+" "+r[4])}))}).catch(()=>{loading=null});
function close(){list.hidden=true;active=-1;input.setAttribute("aria-expanded","false");input.removeAttribute("aria-activedescendant")}
function pick(i){const rows=[...list.children];if(!rows.length)return;active=(i+rows.length)%rows.length;rows.forEach((r,n)=>r.setAttribute("aria-selected",String(n===active)));input.setAttribute("aria-activedescendant",rows[active].id);rows[active].scrollIntoView({block:"nearest"})}
function show(){const q=words(input.value),phrase=normalise(input.value);if(!index||!q.length){close();return}
const rank=x=>x.name===phrase?4:x.name.startsWith(phrase)?3:x.name.includes(phrase)?2:q.every(w=>x.name.includes(w))?1:0;
const rows=index.filter(x=>q.every(w=>x.text.includes(w))).map(x=>({x,s:rank(x)})).sort((a,b)=>b.s-a.s).slice(0,8);list.replaceChildren();active=-1;input.removeAttribute("aria-activedescendant");
rows.forEach(({x},i)=>{const li=document.createElement("li"),a=document.createElement("a"),k=document.createElement("span"),t=document.createElement("strong"),m=document.createElement("small");li.id="suggestion-"+i;li.setAttribute("role","option");li.setAttribute("aria-selected","false");a.href=x.url;a.tabIndex=-1;k.textContent=x.kind;t.textContent=x.title;m.textContent=x.meta;a.append(k,t,m);li.append(a);list.append(li)});
if(!rows.length){close();return}list.hidden=false;input.setAttribute("aria-expanded","true")}
input.addEventListener("focus",()=>load().then(()=>{if(document.activeElement===input)show()}));input.addEventListener("input",()=>load().then(show));
input.addEventListener("keydown",e=>{if(e.key==="Escape"){if(!list.hidden){e.preventDefault();close()}return}if(list.hidden)return;if(e.key==="ArrowDown"){e.preventDefault();pick(active+1)}else if(e.key==="ArrowUp"){e.preventDefault();pick(active<0?-1:active-1)}else if(e.key==="Enter"&&active>=0){e.preventDefault();list.children[active].firstChild.click()}});
input.form.addEventListener("submit",e=>{if(!input.value.trim())e.preventDefault()});
document.addEventListener("pointerdown",e=>{if(!input.form.contains(e.target))close()});input.addEventListener("blur",()=>setTimeout(()=>{if(!input.form.contains(document.activeElement))close()},150));
})();
