/* ============================ REGULATORY CALENDAR ============================ */
function parseRegDate(s=""){const m=String(s).match(/(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})/);if(m){const t=Date.parse(`${m[1]} ${m[2]} ${m[3]}`);if(t)return t;}const y=String(s).match(/(20\d{2})/);return y?Date.parse(`1 Jan ${y[1]}`):0;}
function renderCalendar(){
  const entries=[],now=new Date();now.setHours(0,0,0,0);
  const ahead=upcomingDeadlines();
  const unread=r=>r.published||/^see notification/i.test(r.effective||"");
  const published=REGITEMS.filter(r=>r.status!=="Commentary"&&unread(r)).map(r=>({t:parseRegDate(r.published||r.effective),date:"Published "+(r.published||String(r.effective).replace(/.*published\s+([^)]+)\).*/i,"$1")),title:r.title,note:r.impact,tag:r.reg,law:(r.laws&&r.laws[0])||null,src:(r.sources||[])[0]})).sort((a,b)=>b.t-a.t);
  REGITEMS.filter(r=>r.status!=="Commentary"&&!unread(r)).forEach(r=>entries.push({t:parseRegDate(r.effective),date:r.effective,title:r.title,note:r.impact,tag:r.reg,law:(r.laws&&r.laws[0])||null,deal:(r.deals&&r.deals[0])||r.linkDeal||null}));
  Object.entries(LAWDETAIL).forEach(([lid,D])=>(D.amendments||[]).forEach(a=>{const f=findLaw(lid);entries.push({t:parseRegDate(a.date),date:a.date,title:(f?f.it.t:lid)+(a.t?": "+a.t:""),note:a.d,tag:"Amendment",law:lid,deal:null});}));
  entries.sort((a,b)=>b.t-a.t);
  const row=e=>`<div class="calrow"><div class="cal-d">${e.date}</div><div class="cal-b"><h3 class="cal-t">${e.title} <span class="rpill" style="font-size:11px">${e.tag}</span></h3><div class="cal-n">${e.note}</div><div class="cal-links">${e.src&&e.src.url?`<a href="${e.src.url}" target="_blank" rel="noopener">Read the notification</a> `:""}${e.law?`<span class="lawchip" data-law="${e.law}">§ Open in Library</span>`:""}${e.deal?dealChip(e.deal):""}</div></div></div>`;
  const future=[...ahead.map(x=>({date:x.date,title:x.r.title,note:x.label||x.r.action,tag:x.r.reg+" deadline",law:(x.r.laws||[])[0]||null})),...entries.filter(e=>e.t>+now).reverse()];
  const rows=`<div class="calh">Coming up</div>${future.map(row).join("")||'<p class="note">No upcoming dates on file. This calendar is not a complete list of Indian regulatory deadlines.</p>'}${published.length?`<div class="calh">Recently published: check the notification for its effective date</div>${published.map(row).join("")}`:""}<div class="calh">In effect or decided, newest first</div>${entries.filter(e=>e.t<=+now).map(row).join("")}`;
  $("main").innerHTML=`<div class="vh"><h2>Regulatory Calendar</h2><span class="sub">Deadlines, commencement dates and amendments covered by the library</span></div>${rows}
    <div class="foot">Selected items only. Check the regulator’s current text before advising.</div>`;
  $("main").querySelectorAll("[data-law]").forEach(n=>n.onclick=()=>go({name:"law",id:n.dataset.law}));
  $("main").querySelectorAll("[data-deal]").forEach(n=>n.onclick=()=>go({name:"deal",id:n.dataset.deal}));
}

/* ============================ FOR YOU (personalisation) ============================ */
function loadPractice(){try{return JSON.parse(localStorage.getItem("clt_practice")||"null");}catch{return null;}}
function savePractice(p){try{p?localStorage.setItem("clt_practice",JSON.stringify(p)):localStorage.removeItem("clt_practice");}catch{}}
let _practiceDraft={sectors:[],types:[]};
function renderForYou(){
  const p=loadPractice();
  if(!p||(!p.sectors.length&&!p.types.length)){
    $("main").innerHTML=`<div class="vh"><h2>Set up your practice</h2><span class="sub">Choose the work you follow. Your choices stay in this browser.</span></div>
      <div class="sec"><h4>Sectors</h4><div class="fb" id="pSec">${SECTORS.filter(s=>s!=="All Sectors").map(s=>`<button type="button" class="chip" aria-pressed="false" data-sec="${s}">${s}</button>`).join("")}</div>
        <h4 style="margin-top:16px">Deal types</h4><div class="fb" id="pType">${Object.entries(TYPES).map(([k,v])=>`<button type="button" class="chip" aria-pressed="false" data-type="${k}">${v.label}</button>`).join("")}</div>
        <button class="mbtn primary" id="pSave" style="margin-top:16px">Save my practice</button></div>`;
    const sel={sectors:new Set(_practiceDraft.sectors),types:new Set(_practiceDraft.types)};
    $("main").querySelectorAll("#pSec .chip,#pType .chip").forEach(c=>{if(sel.sectors.has(c.dataset.sec)||sel.types.has(c.dataset.type)){c.classList.add("on");c.setAttribute("aria-pressed","true");}});
    $("main").querySelectorAll("#pSec .chip").forEach(c=>c.onclick=()=>{c.setAttribute("aria-pressed",String(c.classList.toggle("on")));const v=c.dataset.sec;sel.sectors.has(v)?sel.sectors.delete(v):sel.sectors.add(v);});
    $("main").querySelectorAll("#pType .chip").forEach(c=>c.onclick=()=>{c.setAttribute("aria-pressed",String(c.classList.toggle("on")));const v=c.dataset.type;sel.types.has(v)?sel.types.delete(v):sel.types.add(v);});
    $("pSave").onclick=()=>{if(!sel.sectors.size&&!sel.types.size){toast("Choose at least one sector or deal type");return;}savePractice({sectors:[...sel.sectors],types:[...sel.types]});render();};
    return;
  }
  const list=DEALS.filter(d=>(p.sectors.length?p.sectors.includes(d.sector):true)&&(p.types.length?p.types.includes(d.type):true));
  const label=[...p.sectors,...p.types.map(t=>TY(t)?TY(t).label:t)].join(", ")||"your practice";
  const last=window.CLT_PREVIOUS_VISIT||0;
  const publishedChanges=(window.CLT_CHANGELOG||[]).filter(e=>last&&Date.parse(e.date)>last);
  const inPractice=new Set(list.map(d=>d.id));
  const actualChanges=publishedChanges.filter(e=>inPractice.has(e.id));
  const changesHtml=last&&actualChanges.length
    ?'<div class="sec"><h4>New or revised since your previous visit · '+actualChanges.length+'</h4>'
      +actualChanges.slice(0,12).map(e=>'<p style="margin:8px 0"><a href="#/deal/'+encodeURIComponent(e.id)+'">'
        +(window.CLT_ESCAPE?window.CLT_ESCAPE(e.headline):e.headline)+'</a> · '
        +(window.CLT_ESCAPE?window.CLT_ESCAPE((e.changes||[]).join("; ")):((e.changes||[]).join("; ")))+'</p>').join("")
      +'<p class="note">Based on publication-record changes stored in this browser, not monitored transactions or verified customer alerts.</p></div>'
    :'';
  $("main").innerHTML=`<div class="vh"><h2>My Practice</h2><span class="sub">${list.length} matching · ${label} · <button type="button" class="linkbtn" id="pEdit">Edit practice</button></span></div>
    ${changesHtml}
    ${toolbarHtml(list,{scope:"My Practice"})}
    ${feedHtml(sortList(list),density==="compact"?dealRow:dealCard,"No records match all of your areas yet. Edit your practice to widen it.")}`;
  $("pEdit").onclick=()=>{_practiceDraft=p;savePractice(null);render();};
  bindCards();bindToolbar(list,"My Practice - "+label);initFeedLazy();
}

/* ============================ SAVED VIEWS ============================ */
function loadSaved(){try{return JSON.parse(localStorage.getItem("clt_saved")||"[]");}catch{return[];}}
function persistSaved(a){try{localStorage.setItem("clt_saved",JSON.stringify(a));}catch{}}
function currentLabel(){const b=[];if(F.firm)b.push(F.firm);if(F.firm2)b.push("+"+F.firm2);if(F.city)b.push(CL(F.city));else if(F.geo!=="all")b.push(CL(F.geo));if(F.type)b.push(TY(F.type).label);if(F.stage)b.push(ST(F.stage).l);if(F.sector!=="All Sectors")b.push(F.sector);if(F.ev)b.push(EVIDENCE[F.ev]);if(F.from||F.to)b.push((F.from||"start")+" to "+(F.to||"today"));if(F.q)b.push('"'+F.q+'"');return b.join(" · ")||"All deals";}
function saveCurrentView(){const a=loadSaved();a.unshift({label:currentLabel(),F:JSON.parse(JSON.stringify(F)),n:DEALS.filter(matchesFilters).length,at:Date.now()});if(a.slice(1).some(s=>filterQuery({...blankFilters(),...s.F})===filterQuery())){toast("This search is already saved");return;}
  persistSaved(a.slice(0,30));toast("Search saved. Find it under Saved Searches.");}
function countForF(sf){const o=F;F={...blankFilters(),...sf};const n=DEALS.filter(matchesFilters).length;F=o;return n;}
function renderSaved(){
  const a=loadSaved();
  const body=a.length?a.map((s,i)=>{
    const cur=countForF(s.F);const delta=cur-(typeof s.n==="number"?s.n:cur);
    const when=s.at?new Date(s.at).toLocaleDateString("en-GB",{day:"numeric",month:"short"}):"";
    const meta=`${cur} match${cur===1?"":"es"}${delta>0?` · <span style="color:var(--green);font-weight:700">+${delta} since ${when}</span>`:(when?` · saved ${when}`:" · click to run")}`;
    return `<div class="moverow"><div data-apply="${i}" style="flex:1;cursor:pointer"><div class="mv-who">${window.CLT_ESCAPE?window.CLT_ESCAPE(s.label):s.label}</div><div class="mv-what">${meta}</div></div><button type="button" class="delx" data-del="${i}" aria-label="Remove saved search ${escA(s.label)}">✕ Remove</button></div>`;
  }).join(""):'<div class="empty">No saved views yet. Apply filters on the feed, then choose <b>Save this search</b>. Saved searches stay in this browser and show how many new records match when you return.</div>';
  $("main").innerHTML=`<div class="vh"><h2>Saved Searches</h2><span class="sub">${a.length} saved · each shows new matches since you saved it</span></div>${body}`;
  $("main").querySelectorAll("[data-apply]").forEach(n=>n.onclick=()=>{F={...blankFilters(),...loadSaved()[+n.dataset.apply].F};$("q").value=F.q||"";go({name:"feed"});});
  $("main").querySelectorAll("[data-del]").forEach(n=>n.onclick=()=>{const a=loadSaved();a.splice(+n.dataset.del,1);persistSaved(a);renderSaved();});
}

/* ============================ MAIN RENDER ============================ */
const TITLES={foryou:"My Practice",precedents:"Precedent transactions",pipeline:"Deal pipeline",analytics:"Observed mandates",regulatory:"Regulatory radar and library",calendar:"Regulatory calendar",trends:"Market commentary",moves:"People moves",firms:"Law firms",watch:"Watchlist",saved:"Saved searches",compare:"Compare deals",coverage:"Coverage and method"};
function render(){
  renderView();syncAddress();finishView();
}
/* One page heading and one page title per view, for screen readers, tabs and history. */
function finishView(){
  const m=$("main");let h=m.querySelector("h1");
  if(!h){h=m.querySelector(".vh h2");if(h&&route.name==="feed"&&!anyFilterActive()){const s=document.createElement("h1");s.className="sr-only";s.textContent="Indian corporate transactions and regulation";m.prepend(s);}else if(h){h.setAttribute("role","heading");h.setAttribute("aria-level","1");}}
  const d=route.name==="deal"&&DEALS.find(x=>x.id===route.id),l=route.name==="law"&&findLaw(route.id);
  const t=d?plain(d.headline):l?l.it.t:route.name==="firm"?route.id:route.name==="feed"?(anyFilterActive()?currentLabel():""):TITLES[route.name]||"";
  document.title=(t?t+" | ":"")+"CorpLawTracker"+(t?" India":" | India legal & commercial intelligence");
}
/* Any remaining clickable element also works from the keyboard. */
const CLICKABLE='.fcard,.lawcard,.lawchip,.dealchip,.anrow[data-firm],[data-scroll],[data-jump],[data-apply],.trig-s[data-law],[onclick]:not(a):not(button)';
function keyable(root){root.querySelectorAll(CLICKABLE).forEach(n=>{if(n.matches("a,button")||n.hasAttribute("tabindex")||n.querySelector("a.hl"))return;n.tabIndex=0;n.setAttribute("role","link");});}
for(const id of ["main"])new MutationObserver(()=>keyable($(id))).observe($(id),{childList:true,subtree:true});
document.addEventListener("keydown",e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches&&e.target.matches('[role="link"][tabindex="0"]:not(a)')){e.preventDefault();e.target.click();}});
function renderView(){
  markSidebar();syncCounts();renderCmpBar();
  if(route.name==="feed"){
    const list=DEALS.filter(matchesFilters);
    let title="Latest transactions",bits=[];
    if(F.firm)bits.push(F.firm); if(F.firm2)bits.push("+ "+F.firm2);
    if(F.city)bits.push(CL(F.city)); else if(F.geo!=="all")bits.push(CL(F.geo));
    if(F.type)bits.push(TY(F.type).label); if(F.stage)bits.push(ST(F.stage).l);
    if(F.sector!=="All Sectors")bits.push(F.sector);
    if(F.ev)bits.push(EVIDENCE[F.ev]);
    if(bits.length)title=bits.join(" · ");else if(F.q)title="Search results";
    renderFeed(title,list);
  }
  else if(route.name==="firms")renderFirms();
  else if(route.name==="firm")renderFirm(route.id);
  else if(route.name==="deal")renderDeal(route.id);
  else if(route.name==="pipeline")renderPipeline();
  else if(route.name==="analytics")renderAnalytics();
  else if(route.name==="coverage")renderCoverage();
  else if(route.name==="regulatory")renderRegulatory();
  else if(route.name==="law")renderLaw(route.id);
  else if(route.name==="trends")renderTrends();
  else if(route.name==="precedents")renderPrecedents();
  else if(route.name==="calendar")renderCalendar();
  else if(route.name==="foryou")renderForYou();
  else if(route.name==="moves")renderMoves();
  else if(route.name==="saved")renderSaved();
  else if(route.name==="compare")renderCompare();
  else if(route.name==="watch")renderFeed("Watchlist",DEALS.filter(d=>starred.has(d.id)),starred.size+" starred");
}

/* ============================ INIT ============================ */
let _typing=null;
$("q").addEventListener("input",e=>{const v=e.target.value;clearTimeout(_typing);_typing=setTimeout(()=>{
  if(route.name!=="feed"){keepSpot();resetFilters();$("q").value=F.q=v;route={name:"feed"};_depth++;location.hash=routeHash(route);_hash=location.hash;}
  F.q=v;render();scrollTopReset();},140);});
$("q").addEventListener("keydown",e=>{if(e.key==="Escape"&&$("q").value){e.stopPropagation();$("q").value="";$("q").dispatchEvent(new Event("input"));}});
document.addEventListener("keydown",e=>{if(e.key==="/"&&document.activeElement.tagName!=="INPUT"&&document.activeElement.tagName!=="SELECT"&&document.activeElement.tagName!=="TEXTAREA"){e.preventDefault();$("q").focus();}
  if(e.key==="Escape"){ovlClose("adv");ovlClose("meth");ovlClose("sub");}});
$("theme").onclick=()=>{const h=document.documentElement;h.dataset.theme=h.dataset.theme==="dark"?"light":"dark";lsSet("clt_theme",h.dataset.theme);};
(function(){const t=lsGet("clt_theme",null);if(t)document.documentElement.dataset.theme=t;})();
$("methOpen").onclick=openMeth;
$("methClose").onclick=()=>ovlClose("meth");
$("meth").onclick=e=>{if(e.target.id==="meth")ovlClose("meth");};
$("briefOpen").onclick=openSub;
$("subClose").onclick=()=>ovlClose("sub");
$("sub").onclick=e=>{if(e.target.id==="sub")ovlClose("sub");};
$("subForm").onsubmit=e=>{e.preventDefault();submitEmail($("subEmail").value,$("subBtn"),()=>{$("subBody").innerHTML=`<div class="brief-ok" style="margin-top:6px"><span class="tick">✓</span><span>You're on the list - the first brief lands tomorrow morning.</span></div>`;});};
route=parseHash();
buildSidebar();
// Render the requested route before supplementary widgets; neither widget may block the feed.
render();
for(const [label,setup] of [["rail",buildRail],["advanced search",buildAdv]]){
  try{setup();}catch(e){console.error("CorpLawTracker: "+label+" initialization failed",e);}
}
// Remember visible IDs across visits to show only newly published records next time.
lsSet("clt_seen_ids",DEALS.map(d=>d.id));

try{if(window.CLT_DATA&&window.CLT_DATA.UPDATED){var _u=document.getElementById("updated");if(_u)_u.textContent=window.CLT_DATA.UPDATED;}}catch(e){}

/* Mobile nav drawer + ⌘K search */
(function(){
  var t=document.getElementById("navToggle"), bd=document.getElementById("navBackdrop"), body=document.body;
  function setOpen(o){ body.classList.toggle("nav-open",o); if(t)t.setAttribute("aria-expanded",o?"true":"false"); }
  if(t)t.addEventListener("click",function(){ setOpen(!body.classList.contains("nav-open")); });
  if(bd)bd.addEventListener("click",function(){ setOpen(false); });
  document.addEventListener("click",function(e){ if(e.target.closest && e.target.closest("aside .ni")) setOpen(false); });
  document.addEventListener("keydown",function(e){
    if((e.metaKey||e.ctrlKey)&&(e.key==="k"||e.key==="K")){ e.preventDefault(); var q=document.getElementById("q"); if(q){ q.focus(); try{q.select();}catch(_){} } }
    if(e.key==="Escape") setOpen(false);
  });
})();
