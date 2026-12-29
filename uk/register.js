"use strict";(()=>{
/* Filters and sorts a server-rendered register. Without this script the full table still reads in order. */
const table=document.querySelector("[data-register]"),bar=document.getElementById("register-tools");if(!table||!bar||!window.CLTResearch)return;
const {normalise,words,saveCSV}=window.CLTResearch,body=table.tBodies[0],rows=[...body.rows],input=bar.querySelector("input"),select=bar.querySelector("select"),count=document.getElementById("register-count"),empty=document.getElementById("register-empty"),noun=table.dataset.register;
const text=new Map(rows.map(r=>[r,normalise(r.textContent+" "+(r.dataset.also||""))])),params=new URL(location.href).searchParams;
bar.hidden=false;input.value=params.get("q")||"";if(select&&[...select.options].some(o=>o.value===params.get("type")))select.value=params.get("type");
function filter(){const need=words(input.value),type=select?select.value:"";let n=0;for(const r of rows){const ok=need.every(w=>text.get(r).includes(w))&&(!type||r.dataset.type===type);r.hidden=!ok;if(ok)n++}
count.textContent=n===rows.length?rows.length+" "+noun:n+" of "+rows.length+" "+noun;empty.hidden=n>0;table.hidden=n===0;
const u=new URL(location.href);for(const [k,v] of [["q",input.value.trim()],["type",type]])v?u.searchParams.set(k,v):u.searchParams.delete(k);if(u.href!==location.href)history.replaceState(null,"",u)}
const key=(r,i)=>r.cells[i].dataset.sort||r.cells[i].textContent.trim().toLowerCase();
for(const b of table.querySelectorAll("th button"))b.addEventListener("click",()=>{const th=b.closest("th"),i=th.cellIndex,was=th.getAttribute("aria-sort"),up=was?was==="descending":b.dataset.first!=="descending";
for(const x of table.querySelectorAll("th[aria-sort]"))x.removeAttribute("aria-sort");th.setAttribute("aria-sort",up?"ascending":"descending");
rows.sort((a,c)=>{const d=key(a,i).localeCompare(key(c,i),"en",{numeric:true});return up?d:-d});body.append(...rows)});
input.addEventListener("input",filter);select?.addEventListener("change",filter);
document.getElementById("register-clear").addEventListener("click",()=>{input.value="";if(select)select.value="";filter();input.focus()});
document.getElementById("register-csv").addEventListener("click",()=>saveCSV([[...table.tHead.rows[0].cells].map(c=>c.textContent.trim()).concat("Page"),...rows.filter(r=>!r.hidden).map(r=>[...r.cells].map(c=>c.textContent.replace(/\s+/g," ").trim()).concat(r.querySelector("a").href))],"corplawtracker-"+noun.replaceAll(" ","-")+".csv"));
filter()})();
