"use strict";(()=>{
/* Following deals and firms. The list lives in this browser; changes come from /uk/updates.json. */
const research=window.CLTResearch;if(!research)return;
const $=id=>document.getElementById(id),day=research.formatDate;
let updates=null,loading=null;
const load=()=>loading||=fetch("/uk/updates.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.json()}).then(x=>updates=x).catch(e=>{loading=null;throw e});
const isFirm=key=>key.startsWith("firm:"),bare=key=>isFirm(key)?key.slice(5):key;
const about=(key,c)=>isFirm(key)?c.firms.includes(bare(key)):c.id===key;
/* Older follows stored only a fingerprint of the record. They start from the first change on file. */
const unread=(key,entry)=>updates.changes.filter(c=>about(key,c)&&(Number.isInteger(entry.seen)?c.n>entry.seen:entry.since?c.on>entry.since:true));
const known=key=>isFirm(key)?updates.firms[bare(key)]:updates.deals[key];
const entries=()=>Object.entries(research.read()).filter(([,v])=>v&&typeof v==="object");
function edit(fn){const x=research.read();fn(x);research.write(x)}
function markRead(keys){if(!updates)return;edit(x=>{for(const k of keys)if(x[k])x[k]={...x[k],seen:updates.latest}})}
function el(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n}
function changeList(rows){const ul=el("ul","","change-items");for(const c of rows)for(const [kind,text,url] of c.items){const li=el("li"),s=el("span",text+" ");li.append(el("b",kind),s);if(url){const a=el("a","Source");a.href=url;a.rel="noopener noreferrer";s.append(a)}ul.append(li)}return ul}

async function count(){const badges=document.querySelectorAll("[data-follow-count]"),list=entries();if(!list.length){for(const b of badges)b.hidden=true;return}
 try{await load()}catch{return}
 /* A new follow has nothing unread: remember where the log stood when it was made. */
 const fresh=entries().filter(([,v])=>!Number.isInteger(v.seen)&&v.since);if(fresh.length&&!fresh.some(([k,v])=>unread(k,v).length)){markRead(fresh.map(([k])=>k));return}
 const n=new Set(entries().flatMap(([k,v])=>unread(k,v).map(c=>c.n))).size;for(const b of badges){b.textContent=String(n);b.hidden=!n;b.setAttribute("aria-label",n+(n===1?" unread update":" unread updates"))}}

/* Firm pages: a Follow button. Deal pages get theirs from dossier.js. */
const slot=document.querySelector("[data-follow-firm]");
if(slot){const b=el("button","Follow","secondary follow-btn");b.type="button";b.dataset.follow="firm:"+slot.dataset.followFirm;b.title="See every new deal and change recorded for this firm";b.setAttribute("aria-label","Follow "+slot.dataset.followName);b.onclick=()=>research.toggle(b.dataset.follow);research.syncButton(b);slot.prepend(b);slot.hidden=false}

/* On a followed deal or firm page, say what is new, then treat it as read. */
async function notice(){const key=document.querySelector("main [data-follow]")?.dataset.follow,main=document.querySelector("main.standalone");if(!key||!main||$("following"))return;const entry=research.read()[key];if(!entry)return;try{await load()}catch{return}
 const rows=unread(key,entry);if(!rows.length)return;const box=el("section","","follow-notice");box.setAttribute("aria-label","New since you last looked");box.append(el("h2","New since you last looked"));
 for(const c of rows.slice(0,8)){if(isFirm(key)){const h=el("h3"),a=el("a",c.title);a.href=c.url;h.append(a);box.append(h)}box.append(changeList([c]))}
 if(rows.length>8)box.append(el("p","And "+(rows.length-8)+" more on the Following page."));main.querySelector("h1").after(box);if(rows.length<=8)markRead([key])}

/* Following page */
const encode=()=>entries().map(([k])=>isFirm(k)?"firm."+bare(k):"deal."+k).sort().join(",");
const decode=s=>s.split(",").map(x=>/^(deal|firm)\.([a-z0-9-]{1,80})$/.exec(x)).filter(Boolean).map(m=>m[1]==="firm"?"firm:"+m[2]:m[2]).filter(known);
function row(key,entry){const item=known(key),news=unread(key,entry),box=el("article","","entry follow-row"),h=el("h3"),a=el("a",item?item.t:bare(key));
 a.href="/uk/"+(isFirm(key)?"firms/":"deals/")+encodeURIComponent(bare(key))+".html";h.append(a);if(news.length)h.append(el("span",news.length+" new","new-tag"));box.append(h);
 const meta=!item?"This record is no longer in the UK coverage.":isFirm(key)?item.n+(item.n===1?" recorded deal":" recorded deals"):item.s;box.append(el("p",meta,"meta"));
 if(item&&!isFirm(key)&&item.d&&item.d[0]>=new Date().toISOString().slice(0,10))box.append(el("p","Next: "+day(item.d[0])+", "+item.d[1],"follow-next"));
 for(const c of news.slice(0,6)){box.append(el("p",(isFirm(key)?c.title+" · ":"")+"Recorded "+day(c.on),"change-when"),changeList([c]))}
 if(news.length>6)box.append(el("p","And "+(news.length-6)+" earlier changes.","meta"));
 const tools=el("div","","follow-actions");if(news.length){const r=el("button","Mark as read","secondary");r.type="button";r.setAttribute("aria-label","Mark "+a.textContent+" as read");r.onclick=()=>markRead([key]);tools.append(r)}
 const feed=el("a","Feed");feed.href="/uk/feeds/"+(isFirm(key)?"firms/":"deals/")+encodeURIComponent(bare(key))+".xml";feed.setAttribute("aria-label","Feed for "+a.textContent);if(item)tools.append(feed);
 const off=el("button","Unfollow","secondary");off.type="button";off.setAttribute("aria-label","Unfollow "+a.textContent);off.onclick=()=>{research.toggle(key);$("follow-name").focus()};tools.append(off);
 const label=el("label","Label"),input=el("input");input.maxLength=60;input.value=entry.group||"";input.placeholder="Optional";input.setAttribute("aria-label","Label for "+a.textContent);input.onchange=()=>research.group(key,input.value);label.append(input);tools.append(label);
 box.append(tools);return box}
function renderPage(){const list=entries().map(([key,entry])=>({key,entry,news:unread(key,entry).length,name:known(key)?.t||key}));const host=$("following-list"),total=new Set(list.flatMap(x=>unread(x.key,x.entry).map(c=>c.n))).size;
 host.replaceChildren();$("following-elsewhere").hidden=!list.length;
 $("following-status").textContent=list.length?list.length+(list.length===1?" item":" items")+" followed. "+(total?total+(total===1?" unread update.":" unread updates."):"Nothing new since you last looked."):"You are not following anything yet. Add a deal or firm above, or press Follow on its page.";
 if(total>1){const all=el("button","Mark all as read","secondary");all.type="button";all.onclick=()=>markRead(list.map(x=>x.key));host.append(all)}
 const groups=new Map();for(const x of list){const g=typeof x.entry.group==="string"?x.entry.group.trim():"";if(!groups.has(g))groups.set(g,[]);groups.get(g).push(x)}
 for(const [g,rows] of [...groups].sort(([a],[b])=>(a==="")-(b==="")||a.localeCompare(b))){const s=el("section");if(g||groups.size>1)s.append(el("h2",g||"No label"));for(const x of rows.sort((a,b)=>b.news-a.news||a.name.localeCompare(b.name)))s.append(row(x.key,x.entry));host.append(s)}}
function offer(){const raw=new URLSearchParams(location.search).get("follow");if(!raw)return;history.replaceState(null,"",location.pathname);const have=research.read(),extra=decode(raw).filter(k=>!have[k]);const box=el("section","","follow-notice");
 if(!extra.length){box.append(el("p","Everything in that link is already on your list."))}else{const b=el("button","Follow "+extra.length+(extra.length===1?" item":" items"),"secondary");b.type="button";b.onclick=()=>{edit(x=>{for(const k of extra)x[k]={seen:updates.latest}});box.remove()};box.append(el("h2","Add these to your list?"),el("p",extra.map(k=>known(k).t).join(", ")),b)}$("following").before(box)}
async function page(){const host=$("following");if(!host)return;try{await load()}catch{const p=el("p","Your list could not be checked for updates. Reload the page to try again.");p.setAttribute("role","alert");host.before(p);return}
 host.hidden=false;offer();renderPage();window.addEventListener("clt-follow-change",renderPage);window.addEventListener("storage",renderPage);
 const names=new Map([...Object.entries(updates.firms).map(([id,f])=>[research.normalise(f.t),"firm:"+id]),...Object.entries(updates.deals).map(([id,d])=>[research.normalise(d.t),id])]);
 $("follow-add").onsubmit=e=>{e.preventDefault();const input=$("follow-name"),typed=research.normalise(input.value);if(!typed)return;const near=[...names].filter(([n])=>n.includes(typed)),key=names.get(typed)||(near.length===1?near[0][1]:null);
  if(!key){$("following-status").textContent=near.length?near.length+" names match. Choose one from the list.":"No deal or firm matches that name.";return}
  if(research.read()[key]){$("following-status").textContent="You already follow "+known(key).t+".";return}edit(x=>{x[key]={seen:updates.latest}});input.value="";$("following-status").textContent="Now following "+known(key).t+"."};
 const address={feed:()=>location.origin+"/api/feed?follow="+encode(),calendar:()=>location.origin+"/api/feed?follow="+encode()+"&format=calendar",device:()=>location.origin+"/uk/following.html?follow="+encode()};
 for(const b of host.querySelectorAll("[data-copy]"))b.onclick=async()=>{const url=address[b.dataset.copy]();try{await navigator.clipboard.writeText(url);$("copy-status").textContent="Copied."}catch{$("copy-status").textContent=url}}}

/* What changed page */
function filter(){const bar=document.querySelector("[data-change-filter]");if(!bar)return;bar.hidden=false;const select=$("change-kind"),rows=[...document.querySelectorAll("[data-change]")];
 const run=()=>{const keys=entries().map(([k])=>k);let n=0;for(const r of rows){const on=!select.value||(select.value==="followed"?keys.some(k=>isFirm(k)?r.dataset.firms.split(" ").includes(bare(k)):k===r.dataset.record):r.dataset.kind===select.value);r.hidden=!on;if(on)n++}
  for(const d of document.querySelectorAll(".change-day"))d.hidden=!d.querySelector("[data-change]:not([hidden])");$("change-count").textContent=n+(n===1?" change":" changes")+(select.value==="followed"&&!keys.length?". You are not following anything yet.":"")};select.onchange=run;run()}

window.addEventListener("clt-follow-change",count);window.addEventListener("storage",count);filter();document.addEventListener("DOMContentLoaded",()=>page().then(notice).then(count));
})();
