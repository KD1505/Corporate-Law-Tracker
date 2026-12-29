"use strict";(()=>{
/* Build a reading list by ticking deals. The list lives in the address, so sharing it needs no account and stores nothing. */
const $=id=>document.getElementById(id),topics=$("reading-topics"),bar=$("reading-bar"),params=new URLSearchParams(location.search);
const items=[...topics.querySelectorAll(".reading-item")],first=new Map();for(const el of items)if(!first.has(el.dataset.id))first.set(el.dataset.id,el);
const chosen=new Set((params.get("list")||"").split(",").filter(id=>first.has(id))),opened=chosen.size>0,name=$("reading-name");name.value=(params.get("name")||"").slice(0,80);
const count=$("reading-count"),plural=n=>n+(n===1?" transaction":" transactions");
function address(){const u=new URL("/uk/reading/index.html",location.origin);if(chosen.size)u.searchParams.set("list",[...chosen].join(","));if(name.value.trim())u.searchParams.set("name",name.value.trim());return u.href.replace(/%2C/gi,",")}
function sync(){for(const el of items)el.querySelector("input").checked=chosen.has(el.dataset.id);count.textContent=chosen.size?plural(chosen.size)+" chosen":"Nothing chosen yet";for(const id of ["reading-share","reading-cite","reading-clear"])$(id).disabled=!chosen.size;history.replaceState(null,"",address()+location.hash);tip()}
async function copy(text,done){try{await navigator.clipboard.writeText(text);count.textContent=done}catch{const t=document.createElement("textarea");t.value=text;t.readOnly=true;t.className="reading-copy";t.setAttribute("aria-label","Copy this text");$("reading-actions-copy")?.remove();t.id="reading-actions-copy";bar.append(t);t.focus();t.select();count.textContent="Copying is blocked in this browser. Select the text below and copy it."}}
topics.addEventListener("change",e=>{const el=e.target.closest(".reading-item");if(!el)return;e.target.checked?chosen.add(el.dataset.id):chosen.delete(el.dataset.id);sync()});
name.addEventListener("input",()=>{history.replaceState(null,"",address());if(opened)heading()});
let away=false;function tip(){const j=document.querySelector(".reading-jump");if(!j)return;j.hidden=!away||!chosen.size;j.textContent=plural(chosen.size)+" chosen · go to your list"}
const today=new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"});
$("reading-share").onclick=()=>copy(address(),"Link copied. Anyone who opens it sees this list.");
$("reading-cite").onclick=()=>copy([...chosen].map(id=>first.get(id).dataset.cite+" accessed "+today).join("\n"),plural(chosen.size)+" copied as citations");
$("reading-print").onclick=()=>print();$("reading-clear").onclick=()=>{chosen.clear();name.value="";if(opened)location.href="/uk/reading/index.html";else sync()};
function heading(){$("reading-title").textContent=name.value.trim()||"Shared reading list"}
if(opened){heading();$("reading-intro").textContent=plural(chosen.size)+" chosen from CorpLawTracker, each with its structure and original documents.";const list=$("reading-chosen").querySelector("ol");for(const id of chosen){const el=first.get(id).cloneNode(true);el.querySelector(".reading-pick").remove();list.append(el)}$("reading-chosen").hidden=false;topics.hidden=true;name.parentElement.hidden=true;$("reading-clear").textContent="Make your own list";document.querySelector(".reading-nav").hidden=true}else if(document.documentElement.classList.contains("reading-shared"))location.replace("/uk/reading/index.html");
const jump=document.createElement("a");jump.className="reading-jump";jump.href="#reading-bar";jump.hidden=true;document.getElementById("main").append(jump);
if("IntersectionObserver"in window)new IntersectionObserver(([e])=>{away=!e.isIntersecting&&!opened;tip()}).observe(bar);
sync();
})();
