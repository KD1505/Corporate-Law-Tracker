function dealUrl(id){return location.origin+location.pathname+"#/deal/"+encodeURIComponent(id);}
function citeText(d){
  const s=primarySrc(d);
  return `"${plain(d.headline)}", CorpLawTracker, ${d.time} (${isVerified(d)?"Document-reviewed":dealHasOfficial(d)?"Official filing linked; full claim review pending":"Reported; review pending"}). ${s?`${srcAction(d).cite}: ${s.name}, ${s.url}. `:""}${dealUrl(d.id)} (accessed ${new Date().toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"})}).`;
}
function plain(s=""){const t=document.createElement("textarea");t.innerHTML=stripTags(String(s));return t.value;}
function openMeth(){ovlOpen("meth");}

/* Dialogs: move focus in, keep Tab inside, and give focus back on close. */
let _ovlReturn=null;
function ovlOpen(id){const o=$(id);if(!o)return;_ovlReturn=document.activeElement;o.classList.add("on");
  const f=o.querySelector("select,input:not([type=hidden]),a[href],button");if(f)setTimeout(()=>f.focus(),0);}
function ovlClose(id){const o=$(id);if(!o||!o.classList.contains("on"))return;o.classList.remove("on");
  if(_ovlReturn&&_ovlReturn.isConnected)_ovlReturn.focus();_ovlReturn=null;}
document.addEventListener("keydown",e=>{if(e.key!=="Tab")return;const o=document.querySelector(".ovl.on");if(!o)return;
  const f=[...o.querySelectorAll("a[href],button,select,input,textarea")].filter(x=>!x.disabled&&x.offsetParent);if(!f.length)return;
  if(e.shiftKey&&document.activeElement===f[0]){e.preventDefault();f[f.length-1].focus();}
  else if(!e.shiftKey&&document.activeElement===f[f.length-1]){e.preventDefault();f[0].focus();}});

/* ============================ DAILY BRIEF SUBSCRIBE ============================ */
/* Wire this to your email provider. Paste the form/POST endpoint from Beehiiv,
   Substack, Buttondown, ConvertKit or Formspree. Until then, signups are stored
   locally and shown so you can confirm the UX. The field name is "email". */
const SUBSCRIBE_ENDPOINT = ""; // e.g. "https://formspree.io/f/xxxxxx" or a Beehiiv embed URL
function briefCtaHtml(){
  if(!SUBSCRIBE_ENDPOINT)return `<div class="brief-cta"><h4>Daily source-linked deal brief</h4><p>Subscribe to our working RSS feed. Email delivery is not enabled yet, and this site does not collect subscriptions until a provider is connected.</p><a class="abtn primary" href="/brief.xml" target="_blank" rel="noopener">Open daily brief (RSS) ↗</a></div>`;
  if(lsGet("clt_subscribed",false)){
    return `<div class="brief-cta"><div class="brief-ok"><span class="tick">✓</span><span>You're on the list - the next brief lands tomorrow morning. <a href="#" id="briefManage" style="color:var(--accent)">Use a different email</a></span></div></div>`;
  }
  return `<div class="brief-cta">
    <h4>Get the brief - the day's Indian corporate deals, before 9am.</h4>
    <p>One concise, verified email each morning: the deals that moved overnight, who advised whom, and what's on the regulators' desk. Built only on primary filings - the same standard as everything here.</p>
    <form class="brief-form" id="ctaForm">
      <input id="ctaEmail" type="email" required autocomplete="email" placeholder="you@firm.com" aria-label="Your work email">
      <button type="submit" id="ctaBtn">Get the brief</button>
    </form>
    <div class="brief-note">Free · no spam · unsubscribe in one click.</div>
  </div>`;
}
function bindBriefCta(){
  const f=$("ctaForm");
  if(f)f.onsubmit=e=>{e.preventDefault();submitEmail($("ctaEmail").value,$("ctaBtn"),()=>render());};
  const m=$("briefManage");
  if(m)m.onclick=e=>{e.preventDefault();lsSet("clt_subscribed",false);render();};
}
function openSub(){
  const b=$("subBody");
  if(!SUBSCRIBE_ENDPOINT){b.innerHTML=`<h3>Stay current with CorpLawTracker</h3><p>Use the live RSS brief to follow source-linked transactions. Email delivery is not set up yet; we will not simulate a subscription.</p><p><a href="/brief.xml" target="_blank" rel="noopener">Open daily deal brief (RSS) ↗</a></p>`;ovlOpen("sub");return;}
  if(lsGet("clt_subscribed",false)){
    b.innerHTML=`<div class="brief-ok" style="margin-top:6px"><span class="tick">✓</span><span>You're already subscribed - the next brief lands tomorrow morning.</span></div>`;
  }
  ovlOpen("sub");
}
function isEmail(v){return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((v||"").trim());}
function submitEmail(value,btn,after){
  if(!SUBSCRIBE_ENDPOINT){toast("Email delivery not yet available. Follow RSS instead.");return;}
  const email=(value||"").trim();
  if(!isEmail(email)){toast("Enter a valid email address.");return;}
  const orig=btn?btn.textContent:"";
  if(btn){btn.disabled=true;btn.textContent="…";}
  const reset=()=>{if(btn){btn.disabled=false;btn.textContent=orig;}};
  const done=()=>{
    // remember locally so the UI reflects the subscription
    const list=lsGet("clt_sub_emails",[]); if(!list.includes(email)){list.push(email);lsSet("clt_sub_emails",list);}
    lsSet("clt_subscribed",true);
    toast("You're on the list - first brief lands tomorrow morning.");
    reset();
    if(after)after();
  };
  if(SUBSCRIBE_ENDPOINT){
    const body=new FormData(); body.append("email",email); body.append("source","corplawtracker.com");
    fetch(SUBSCRIBE_ENDPOINT,{method:"POST",body,headers:{Accept:"application/json"}})
      .then(r=>{if(!r.ok)throw Error("Subscription rejected: "+r.status);done();})
      .catch(()=>{ reset(); toast("Subscription failed. Please try again."); });
  } else {
    reset(); toast("Email delivery is not configured.");
  }
}

/* Announce view changes to screen readers. #main is deliberately NOT a live
   region - it re-renders wholesale, so marking it live would read the entire
   feed aloud on every filter change. */
function announce(msg){ const n=$("a11yStatus"); if(n) n.textContent=msg; }

/* ============================ ROUTING (deep links) ============================ */
/* Feed filters live in the address (#/?q=…&type=…) so a filtered view can be
   refreshed, bookmarked, shared and reached with the Back button. */
const FKEYS=["q","type","sector","geo","city","stage","firm","firm2","ev","from","to"];
const EVIDENCE={reviewed:"Document-reviewed",filing:"Official filing linked",reported:"Reported only"};
function blankFilters(){return {geo:"all",type:null,sector:"All Sectors",q:"",firm:"",firm2:"",city:"",stage:"",ev:"",from:"",to:""};}
function filterQuery(f=F){const p=new URLSearchParams(),b=blankFilters();for(const k of FKEYS)if(f[k]&&f[k]!==b[k])p.set(k,f[k]);return p.toString();}
function filtersFrom(query){
  const p=new URLSearchParams(query||""),f=blankFilters();
  for(const k of FKEYS){const v=(p.get(k)||"").slice(0,120);if(!v)continue;
    if(k==="type"&&!TYPES[v])continue;if(k==="stage"&&!STAGES[v])continue;if((k==="geo"||k==="city")&&!CITYLABEL[v])continue;
    if(k==="sector"&&!SECTORS.includes(v))continue;if(k==="ev"&&!EVIDENCE[v])continue;if((k==="from"||k==="to")&&!/^\d{4}-\d{2}-\d{2}$/.test(v))continue;
    if((k==="firm"||k==="firm2")&&!firmKnown(v))continue;
    f[k]=v;}
  return f;
}
function routeHash(r){
  if(r.name==="feed"){const q=filterQuery();return "#/"+(q?"?"+q:"");}
  if(r.name==="deal")return "#/deal/"+encodeURIComponent(r.id);
  if(r.name==="firm")return "#/firm/"+encodeURIComponent(r.id);
  if(r.name==="law")return "#/law/"+encodeURIComponent(r.id);
  return "#/"+r.name;
}
function parseHash(){
  const raw=(location.hash||"").replace(/^#\/?/,""),cut=raw.indexOf("?");
  let h=cut<0?raw:raw.slice(0,cut);
  try{h=decodeURIComponent(h);}catch{h="";}
  if(!h||h==="feed"){F=filtersFrom(cut<0?"":raw.slice(cut+1));$("q").value=F.q;return {name:"feed"};}
  const[p,...rest]=h.split("/");const id=rest.join("/");
  if(p==="deal"&&id)return {name:"deal",id};
  if(p==="firm"&&id)return {name:"firm",id};
  if(p==="law"&&id)return {name:"law",id};
  const pages=["foryou","precedents","pipeline","analytics","regulatory","calendar","trends","moves","firms","watch","saved","compare","coverage"];
  return pages.includes(p)?{name:p}:{name:"feed"};
}
/* Remember where the reader was in each view, so Back returns to the same row. */
let _hash=location.hash,_depth=0;
const _spots=new Map();
try{history.scrollRestoration="manual";}catch{}
function keepSpot(){const m=$("main"),line=m&&m.scrollTop>0?m.getBoundingClientRect().top:0;let row=null;
  // Anchor to a row, not a pixel offset: off-screen rows have estimated heights.
  for(const el of document.querySelectorAll("#main .feed>[data-deal]")){const b=el.getBoundingClientRect();if(b.bottom>line+60){row={id:el.dataset.deal,top:b.top};break;}}
  _spots.set(_hash,{m:m?m.scrollTop:0,w:window.scrollY,n:_feedCount,row});}
function returnToSpot(){const s=_spots.get(_hash);if(!s){scrollTopReset();return;}
  while(_feedCount<s.n&&_feedCount<_feedList.length&&document.querySelector("#main .feed"))feedAppend();
  const m=$("main");window.scrollTo(0,s.w);if(m)m.scrollTop=s.m;
  if(!s.row||!(s.m||s.w))return;
  let tries=4;(function settle(){const el=[...document.querySelectorAll("#main .feed>[data-deal]")].find(x=>x.dataset.deal===s.row.id);if(!el)return;
    const by=el.getBoundingClientRect().top-s.row.top;if(Math.abs(by)>1){if(s.m)m.scrollTop+=by;else window.scrollBy(0,by);}
    if(--tries)requestAnimationFrame(settle);})();}
function go(r){
  keepSpot();route=r;const h=routeHash(r);
  if((location.hash||"#/")!==h){_depth++;location.hash=h;}
  _hash=location.hash;_spots.delete(_hash);
  render();scrollTopReset();focusView();
}
function goBack(fallback){if(_depth>0)history.back();else go(fallback);}
function focusView(){const m=$("main");if(m&&document.activeElement!==$("q"))m.focus({preventScroll:true});}
function scrollTopReset(){window.scrollTo(0,0);var m=document.querySelector('.main');if(m)m.scrollTop=0;}
let _popped=false;
window.addEventListener("popstate",()=>{_popped=true;});
window.addEventListener("hashchange",()=>{
  const back=_popped;_popped=false;
  if(location.hash===_hash)return;
  keepSpot();_hash=location.hash;route=parseHash();
  const seen=back&&_spots.has(_hash);
  if(seen)_depth=Math.max(0,_depth-1);else _depth++;
  render();if(seen)returnToSpot();else scrollTopReset();focusView();
});
/* Filters changed in place (typing, toolbar): update the address without a new history entry. */
function syncAddress(){if(route.name!=="feed")return;const h=routeHash(route);
  if((location.hash||"#/")!==h){history.replaceState(null,"",location.pathname+location.search+h);_hash=location.hash;}}

function resetFilters(){F=blankFilters();$("q").value="";}
function anyFilterActive(){return !!filterQuery();}
/* Search matches every word, in any order, across parties, counsel, sector and type.
   Quotation marks search for an exact phrase. */
const _hay=new WeakMap();
function norm(s){return String(s).toLowerCase().replace(/&amp;/g,"&").replace(/&#39;|\u2019/g,"'").replace(/&quot;/g,'"').replace(/<[^>]+>/g," ").replace(/\s*&\s*/g," and ").replace(/\s+/g," ").trim();}
function hayOf(d){let h=_hay.get(d);if(h===undefined){
  h=norm([d.headline,d.sum,d.detail,d.parties,d.sector,d.city,d.value,TY(d.type).label,ST(d.stage).l,CL(d.geo),d.time,
    ...(d.firms||[]).flatMap(f=>[f.name,...(f.lead||[]).map(l=>l.n),...(f.team||[])])].filter(Boolean).join(" · "));_hay.set(d,h);}return h;}
let _termKey=null,_termVal=null;
function searchTerms(q){if(q===_termKey)return _termVal;const terms=[];String(q).replace(/"([^"]+)"|(\S+)/g,(_,p,w)=>{const t=norm(p||w).replace(/^and$/,"");if(t)terms.push(t);return "";});
  const needle=norm(q);
  const aliases=needle.length<3?[]:(window.CLT_COMPANY_ALIASES||[]).filter(e=>[e.legalName,...(e.formerNames||[]),...(e.aliases||[]),...Object.values(e.identifiers||{})].some(l=>norm(l).includes(needle)));
  _termKey=q;return _termVal={terms,aliases};}
function matchesFilters(d){
  if(F.geo!=="all"&&d.geo!==F.geo)return false;
  if(F.type&&d.type!==F.type)return false;
  if(F.sector!=="All Sectors"&&d.sector!==F.sector)return false;
  if(F.city&&d.geo!==F.city)return false;
  if(F.stage&&d.stage!==F.stage)return false;
  if(F.firm&&!dealFirms(d).includes(F.firm))return false;
  if(F.firm2&&!dealFirms(d).includes(F.firm2))return false;
  if(F.ev&&(isVerified(d)?"reviewed":dealHasOfficial(d)?"filing":"reported")!==F.ev&&!(F.ev==="filing"&&dealHasOfficial(d)))return false;
  if(F.from||F.to){const t=parseDealDate(d.time);if(!t)return false;
    if(F.from&&t<Date.parse(F.from+"T00:00:00"))return false;if(F.to&&t>Date.parse(F.to+"T23:59:59"))return false;}
  if(F.q){
    const hay=hayOf(d),{terms,aliases}=searchTerms(F.q);
    if(!terms.every(t=>hay.includes(t))&&!aliases.some(e=>(e.dealIds||[]).includes(d.id)
      ||hay.includes(norm(e.legalName))||(e.formerNames||[]).some(n=>hay.includes(norm(n)))))return false;
  }
  return true;
}
const IMPRANK={hi:0,md:1,lo:2};
function sortList(list){
  const a=list.slice();
  if(sortMode==="value")a.sort((x,y)=>parseCr(y.value)-parseCr(x.value));
  else if(sortMode==="priority")a.sort((x,y)=>(IMPRANK[x.imp]??3)-(IMPRANK[y.imp]??3)||parseCr(y.value)-parseCr(x.value));
  else a.sort((x,y)=>parseDealDate(y.time)-parseDealDate(x.time)); // stable: same-day records keep pipeline order
  return a;
}

/* ============================ SIDEBAR ============================ */
function buildSidebar(){
  const grp=(label,items)=>`<div class="ng"><h4>${label}</h4>${items.map(b=>`<a class="ni" href="#/${b.k==="feed"?"":b.k}" data-browse="${b.k}"><span class="ic" aria-hidden="true">${b.ic}</span>${b.label}${b.ct!==undefined?`<span class="ct" ${b.ctid?`id="${b.ctid}"`:""}>${b.ct}</span>`:""}</a>`).join("")}</div>`;
  const ws=[{k:"feed",ic:"▤",label:"Today"},{k:"foryou",ic:"◈",label:"My Practice"},{k:"watch",ic:"★",label:"Watchlist",ct:starred.size,ctid:"starCt"},{k:"saved",ic:"⌗",label:"Saved Searches"},{k:"compare",ic:"⊞",label:"Compare",ct:cmp.size,ctid:"cmpCt"}];
  const intel=[{k:"precedents",ic:"⌕",label:"Precedent Transactions"},{k:"pipeline",ic:"◷",label:"Deal Pipeline"},{k:"analytics",ic:"▦",label:"Observed Mandates"},{k:"trends",ic:"◎",label:"Market Commentary"},{k:"moves",ic:"⇄",label:"People Moves"},{k:"firms",ic:"⚖",label:"Law Firms"}];
  const reg=[{k:"regulatory",ic:"§",label:"Regulatory Radar"},{k:"calendar",ic:"☷",label:"Regulatory Calendar"},{k:"coverage",ic:"◫",label:"Coverage & Method"}];
  const geo=`<div class="ng"><h4>Geography</h4>${GEOS.map(g=>{const ct=g.id==="all"?DEALS.length:DEALS.filter(d=>d.geo===g.id).length;
    return `<a class="ni" href="#/${g.id==="all"?"":"?geo="+g.id}" data-geo="${g.id}"><span class="dot" style="background:${g.dot}"></span>${g.label}<span class="ct">${ct}</span></a>`}).join("")}</div>`;
  const typ=`<div class="ng"><h4>Deal Type</h4>${Object.entries(TYPES).map(([k,v])=>{const ct=DEALS.filter(d=>d.type===k).length;
    return ct?`<a class="ni" href="#/?type=${k}" data-type="${k}"><span class="dot" style="background:${v.c}"></span>${v.label}<span class="ct">${ct}</span></a>`:""}).join("")}</div>`;
  const learn=`<div class="ng"><h4>Learn</h4><a class="ni" href="/academy.html"><span class="ic" aria-hidden="true">◆</span>India Academy</a></div>`;
  $("sidebar").innerHTML=grp("Workspace",ws)+grp("Intelligence",intel)+grp("Regulatory",reg)+learn+geo+typ;
  const plainClick=(n,fn)=>n.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();fn();};
  $("sidebar").querySelectorAll("[data-browse]").forEach(n=>plainClick(n,()=>{const k=n.dataset.browse;
    if(k==="feed"){resetFilters();go({name:"feed"});}else go({name:k});}));
  $("sidebar").querySelectorAll("[data-geo]").forEach(n=>plainClick(n,()=>{F.geo=n.dataset.geo;F.city="";F.firm="";F.firm2="";go({name:"feed"});}));
  $("sidebar").querySelectorAll("[data-type]").forEach(n=>plainClick(n,()=>{F.type=F.type===n.dataset.type&&route.name==="feed"?null:n.dataset.type;go({name:"feed"});}));
}
function markSidebar(){
  document.querySelectorAll("aside .ni").forEach(n=>{n.classList.remove("active");n.removeAttribute("aria-current");});
  if(route.name==="feed"){$("sidebar").querySelector(`[data-geo="${F.geo}"]`)?.classList.add("active");
    if(F.type)$("sidebar").querySelector(`[data-type="${F.type}"]`)?.classList.add("active");
    if(!F.type&&F.geo==="all"&&!anyFilterActive())$("sidebar").querySelector('[data-browse="feed"]')?.classList.add("active");}
  else {const pmap={law:"regulatory",deal:"feed",firm:"firms"};$("sidebar").querySelector(`[data-browse="${pmap[route.name]||route.name}"]`)?.classList.add("active");}
  document.querySelectorAll("aside .ni.active").forEach(n=>n.setAttribute("aria-current","page"));
}
function syncCounts(){const s=$("starCt");if(s)s.textContent=starred.size;const c=$("cmpCt");if(c)c.textContent=cmp.size;}

/* ============================ CARDS / ROWS ============================ */
function typeBadge(d){const t=TY(d.type);return `<span class="ttype ${t.cls}">${t.label}</span>`;}
function starBtn(d,extra=""){return `<button class="star ${starred.has(d.id)?'on':''}" data-star="${d.id}" aria-pressed="${starred.has(d.id)}" aria-label="${starred.has(d.id)?'Remove from':'Add to'} watchlist: ${escA(stripTags(d.headline))}" title="${starred.has(d.id)?'Remove from watchlist':'Add to watchlist'}" ${extra}>${starred.has(d.id)?'★':'☆'}</button>`;}
function cmpBtn(d){return `<button class="cmpadd ${cmp.has(d.id)?'on':''}" data-cmp="${d.id}" aria-pressed="${cmp.has(d.id)}" aria-label="Compare: ${escA(stripTags(d.headline))}" title="Add to side-by-side comparison">${cmp.has(d.id)?'✓ Comparing':'Compare'}</button>`;}
function dealLink(d){return `<a class="hl" href="#/deal/${encodeURIComponent(d.id)}">${d.headline}</a>`;}
function counselLine(d){return d.firms.map(f=>`<span class="fm">${f.name}</span>${f.side?` <span class="side">(${f.side})</span>`:""}`).join(" · ");}
function dealCard(d){
  const t=TY(d.type), st=ST(d.stage), g=CL(d.geo);
  const firms=d.firms.length?`<div class="firms"><b>Counsel:</b> ${counselLine(d)}</div>`:"";
  return `<div class="card" data-deal="${d.id}">
    <div class="accentbar" style="background:${t.c}"></div>
    <div class="r1">${typeBadge(d)}
      <span class="stage"><span class="sd" style="background:${st.c}"></span>${st.l}</span>
      ${d.imp==="hi"?'<span class="priority">PRIORITY</span>':""}
      ${trustBadge(d)}
      ${ageChip(d)}
      ${d.value&&d.value!=="—"?`<span class="cardval">${d.value}</span>`:'<span style="margin-left:auto"></span>'}
      ${cmpBtn(d)}${starBtn(d)}
    </div>
    <h3>${dealLink(d)}</h3>
    <div class="sum">${d.sum}</div>
    ${impl(d)?`<div class="impl"><b>Why it matters</b> · ${impl(d)}</div>`:""}
    <div class="meta"><span class="tag geo">${g}</span><span class="tag">${d.sector}</span></div>
    ${firms}
    <div class="srcrow">${(()=>{const s=primarySrc(d);return s?`<span class="schip">${s.name}</span>`:"";})()}<span class="stime">${d.time}</span><span class="go">Open →</span></div>
  </div>`;
}
function dealRow(d){
  const st=ST(d.stage);
  const vr=!isVerified(d)&&dealHasOfficial(d)?`<span class="vr" style="color:var(--teal);font-weight:750;font-size:11px" title="${escA(TIP_OFFICIAL)}" role="img" aria-label="Official filing linked">§</span>`:isVerified(d)?`<span class="vr" style="color:var(--green);font-weight:750;font-size:11px" title="${escA(TIP_VERIFIED)}" role="img" aria-label="Document reviewed">✓</span>`:`<span class="vr" style="color:var(--amber);font-weight:750;font-size:11px" title="${escA(TIP_REPORTED)}" role="img" aria-label="Reported">◔</span>`;
  return `<div class="crow" data-deal="${d.id}" title="${escA(stripTags(impl(d)||d.sum||d.headline))}">
    ${typeBadge(d)}${vr}
    <span class="ch">${dealLink(d)}</span>
    <span class="cv">${d.value&&d.value!=="—"?d.value:""}</span>
    <span class="cs"><span class="sd" style="width:6px;height:6px;border-radius:50%;background:${st.c};display:inline-block"></span>${st.l}</span>
    ${ageChip(d)}${cmpBtn(d)}${starBtn(d)}
  </div>`;
}

/* ============================ FEED / TODAY ============================ */
function heroHtml(){
  if(lsGet("clt_hero_hidden",false))return "";
  return `<div class="hero">
    <button class="hx" id="heroX" title="Dismiss - this stays available under Methodology">✕</button>
    <h1>The decision engine for India\u2019s corporate legal market.</h1>
    <div class="hsub">Source-linked corporate transactions and regulatory developments, with named legal advisers when reported and evidence limitations shown - insights you can take the same morning.</div>
    <div class="hprops">
      <div class="hp"><b>Law-firm partners &amp; BD</b><span>See which companies are raising, buying or restructuring - and which rival firm took the mandate - while the pitch window is still open.</span></div>
      <div class="hp"><b>In-house counsel</b><span>Every new rule arrives with the deadline and the exact action for your documents - not a circular to decode.</span></div>
      <div class="hp"><b>Knowledge &amp; research</b><span>Source-linked, citation-ready deal and statute records that drop straight into a memo.</span></div>
    </div>
    <div class="hcta"><button class="abtn primary" id="heroGo">Set up my practice feed</button><button class="abtn" id="heroMeth">See how we verify</button></div>
  </div>`;
}
/* Deadline text can carry several dates. Show only the next one still ahead. */
const MON={jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
function nextDeadline(r){
  const today=new Date();today.setHours(0,0,0,0);let best=null;
  for(const part of String(r.deadline||"").split(/;|\n/)){const m=part.match(/\bby\s+(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/i);if(!m||!(m[2].toLowerCase() in MON))continue;
    const t=new Date(+m[3],MON[m[2].toLowerCase()],+m[1]);if(t>=today&&(!best||t<best.t))best={t,label:part.replace(m[0],"").trim(),date:`${+m[1]} ${m[2]} ${m[3]}`,r};}
  return best;}
function upcomingDeadlines(){return REGITEMS.map(nextDeadline).filter(Boolean).sort((a,b)=>a.t-b.t);}
function deadlineStrip(){
  const dl=upcomingDeadlines();
  if(!dl.length)return "";
  return `<div class="bandh"><h3>Action window · regulatory deadlines</h3><a class="more" href="#/regulatory">Open radar →</a></div>
  <div class="dlstrip">${dl.map(x=>`<a class="dlitem" href="#/regulatory"><span class="dld">${x.date}</span><span class="dlt">${x.r.title}${x.label?" · "+x.label:""}</span></a>`).join("")}</div>`;
}
function priorityBand(){
  // recency-aware: the most IMPORTANT deals among the RECENT ones, so the latest
  // material developments surface rather than the same evergreen marquee deals.
  const ts=d=>Date.parse(d.time)||0, now=Date.now();
  const recent=DEALS.filter(d=>now-ts(d)<=30*864e5);
  const pool=recent.length>=3?recent:DEALS;
  const ranked=pool.slice().sort((x,y)=>(IMPRANK[x.imp]??3)-(IMPRANK[y.imp]??3)||parseCr(y.value)-parseCr(x.value)||ts(y)-ts(x)).slice(0,3);
  if(!ranked.length)return "";
  return `<div class="bandh"><h3>${pool===recent?"Key deals, last 30 days":"Key deals"}</h3><button type="button" class="more" data-sort="priority">Sort feed by priority →</button></div>
  <div class="prio">${ranked.map(d=>{const st=ST(d.stage);return `<div class="priocard" data-deal="${d.id}" style="border-left-color:${TY(d.type).c}">
    <div class="pbadges">${typeBadge(d)}${trustBadge(d)}${ageChip(d)}</div>
    <h3>${dealLink(d)}</h3>
    <div class="pw">${impl(d)?`<b style="color:var(--accent);font-weight:700">Why this matters</b> · ${stripTags(impl(d))}`:stripTags(d.sum)}</div>
    <div class="pmeta">${d.value&&d.value!=="—"?`<b>${d.value}</b> · `:""}${st.l} · ${d.sector}</div>
  </div>`;}).join("")}</div>`;
}
function sortListByPriority(list){return list.slice().sort((x,y)=>(IMPRANK[x.imp]??3)-(IMPRANK[y.imp]??3)||parseCr(y.value)-parseCr(x.value));}
function toolbarHtml(list,opts={}){
  return `<div class="toolbar">
    <span class="tcount">${list.length.toLocaleString("en-GB")} record${list.length===1?"":"s"}${opts.scope?` · ${opts.scope}`:""}</span>
    <select class="tsel" id="tbSort" aria-label="Sort records">
      <option value="latest" ${sortMode==="latest"?"selected":""}>Latest first</option>
      <option value="value" ${sortMode==="value"?"selected":""}>Largest value</option>
      <option value="priority" ${sortMode==="priority"?"selected":""}>Priority</option>
    </select>
    <div class="seg" title="Density"><button id="tbComf" aria-pressed="${density==="comfortable"}" class="${density==="comfortable"?"on":""}">Cards</button><button id="tbComp" aria-pressed="${density==="compact"}" class="${density==="compact"?"on":""}">Rows</button></div>
    ${opts.sector?`<select class="tsel" id="tbSector" aria-label="Filter by sector">${SECTORS.map(s=>`<option value="${s}" ${s===F.sector?"selected":""}>${s==="All Sectors"?"All sectors":s}</option>`).join("")}</select>`:""}
    ${opts.save?`<button class="abtn" id="saveV">Save this search</button>`:""}
    <button class="abtn" id="tbLink">Copy link</button>
    <button class="abtn" id="tbCSV">Export CSV</button>
  </div>`;
}
function bindToolbar(list,label){
  const s=$("tbSort");if(s)s.onchange=e=>{sortMode=e.target.value;lsSet("clt_sort",sortMode);render();};
  const c1=$("tbComf");if(c1)c1.onclick=()=>{density="comfortable";lsSet("clt_density",density);render();};
  const c2=$("tbComp");if(c2)c2.onclick=()=>{density="compact";lsSet("clt_density",density);render();};
  const sec=$("tbSector");if(sec)sec.onchange=e=>{F.sector=e.target.value;render();};
  const lk=$("tbLink");if(lk)lk.onclick=()=>copyText(location.href,"View link copied");
  const csv=$("tbCSV");if(csv)csv.onclick=()=>{
    // Files are client-side, on the currently filtered records only.
    // Apostrophe-prefix formula-like values to prevent spreadsheet injection.
    const safeCell=value=>{
      let t=plain(value==null?"":value).trim();
      if(/^[=+\-@\t\r]/.test(t))t="'"+t;
      return '"'+t.replace(/"/g,'""')+'"';
    };
    const header=["Deal ID","Headline","Deal type","Stage","Sector","Date","Reported value","Counsel (source-attributed only)","Evidence level","Primary source URL","CorpLawTracker URL"];
    const rows=[header,...list.map(d=>[
      d.id,d.headline,TY(d.type).label,ST(d.stage).l,d.sector,d.time,d.value,
      (d.firms||[]).map(f=>f.name).join("; "),
      d.quality?.reviewed?"Document-reviewed":d.quality?.directOfficialFiling?"Official filing linked":"Reported only",
      (d.sources||[]).find(s=>s.official)?.url||(d.sources||[])[0]?.url||"",
      dealUrl(d.id)
    ])];
    const text=rows.map(row=>row.map(safeCell).join(",")).join("\r\n");
    const blob=new Blob(["\uFEFF"+text],{type:"text/csv;charset=utf-8"});
    const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;
    a.download="corplawtracker-filtered-"+new Date().toISOString().slice(0,10)+".csv";a.click();
    setTimeout(()=>URL.revokeObjectURL(u),2000);
    toast("Exported "+list.length+" filtered records with evidence labels");
  };
  const sv=$("saveV");if(sv)sv.onclick=saveCurrentView;
}
/* ---- Windowed feed: render a screenful, stream the rest in on scroll ----
   Rendering 1,000+ rows in one innerHTML made every view switch and scroll
   janky. We now paint FEED_PAGE rows, then append more just before they
   scroll into view. */
const FEED_PAGE=60;
let _feedList=[],_feedFn=null,_feedCount=0,_feedObs=null;
function feedHtml(list,fn,empty){_feedList=list;_feedFn=fn;_feedCount=Math.min(FEED_PAGE,list.length);
  return list.length?`<div class="feed">${list.slice(0,_feedCount).map(fn).join("")}</div>${feedMoreHtml()}`:`<div class="empty">${empty}</div>`;}
function feedMoreHtml(){
  const left=_feedList.length-_feedCount;
  return left>0?`<div class="feedmore" id="feedMore"><span class="fmspin"></span><button type="button" class="abtn fmtxt" onclick="feedAppend()">Show more (${left.toLocaleString("en-GB")} remaining)</button></div>`:"";
}
function feedAppend(){
  if(_feedCount>=_feedList.length)return;
  const feed=document.querySelector("#main .feed"); if(!feed)return;
  const next=_feedList.slice(_feedCount,_feedCount+FEED_PAGE);
  const tmp=document.createElement("div");
  tmp.innerHTML=next.map(_feedFn).join("");
  const frag=document.createDocumentFragment();
  while(tmp.firstChild)frag.appendChild(tmp.firstChild);
  feed.appendChild(frag);
  _feedCount+=next.length;
  const more=document.getElementById("feedMore");
  if(more){
    const left=_feedList.length-_feedCount;
    if(left<=0){ if(_feedObs)_feedObs.unobserve(more); more.remove(); }
    else{ const t=more.querySelector(".fmtxt"); if(t)t.textContent="Show more ("+left.toLocaleString("en-GB")+" remaining)"; }
  }
}
function initFeedLazy(){
  if(_feedObs){_feedObs.disconnect();_feedObs=null;}
  const s=document.getElementById("feedMore"); if(!s)return;
  // #main scrolls by itself on desktop; on phones the page scrolls instead.
  const m=$("main"),root=m&&/auto|scroll/.test(getComputedStyle(m).overflowY)&&m.scrollHeight>m.clientHeight+4?m:null;
  try{
    _feedObs=new IntersectionObserver(function(es){
      for(const e of es) if(e.isIntersecting){ feedAppend(); if(s.isConnected&&_feedObs){_feedObs.unobserve(s);_feedObs.observe(s);} }
    },{root:root,rootMargin:"800px 0px"});
    _feedObs.observe(s);
  }catch(err){ while(_feedCount<_feedList.length)feedAppend(); }
}
const _seenBefore=lsGet("clt_seen_ids",null); // read once: the list is refreshed at the end of start-up
function cltSinceLastVisit() {
  const prev=_seenBefore;
  if(!Array.isArray(prev)||!prev.length)return "";
  const known=new Set(prev);
  const fresh=DEALS.filter(d=>!known.has(d.id)).sort((x,y)=>parseDealDate(y.time)-parseDealDate(x.time));
  const total=fresh.length;fresh.length=Math.min(6,total);
  if(!total)return "";
  const esc=s=>s; // records are already sanitised when they load
  return '<section class="sec" style="margin:12px 0 22px"><h3 style="margin:0 0 8px">'+total+' record'+(total===1?'':'s')+' added since your previous visit</h3>'
    +'<p style="font-size:12px;color:var(--ink3);margin:0 0 8px">Newly published transaction records, not necessarily changes to previously tracked deals.</p>'
    +fresh.map(d=>'<p style="margin:7px 0"><a href="#/deal/'+encodeURIComponent(d.id)+'">'+esc(d.headline)+'</a> <span style="color:var(--ink3)">'+esc(d.time)+'</span></p>').join("")
    +'<p style="font-size:11px;color:var(--ink3);margin-top:8px">Worked out in this browser only.</p></section>';
}
function escH(s){return (window.CLT_ESCAPE||String)(s);}
/* A search also points to the firm profiles and statutes it names. */
function searchAlso(q){
  const {terms}=searchTerms(q);if(!terms.length||norm(q).length<3)return "";
  const hit=s=>terms.every(t=>norm(s).includes(t));
  const firms=[...new Set(DEALS.flatMap(dealFirms))].filter(n=>firmKnown(n)&&hit(n)).sort((a,b)=>cntFirm(b)-cntFirm(a)).slice(0,5);
  const laws=[];for(const A of REGLIB)for(const it of A.items)if(hit(it.t+" "+it.key.map(k=>k.s).join(" ")))laws.push(it.t);
  if(!firms.length&&!laws.length)return "";
  return `<div class="also"><span>Also in CorpLawTracker</span>${firms.map(n=>`<a class="webchip" href="#/firm/${encodeURIComponent(n)}">${n} · firm profile</a>`).join("")}${laws.slice(0,5).map(t=>`<a class="webchip" href="#/law/${lawId(t)}">§ ${t}</a>`).join("")}</div>`;
}
function renderFeed(title,list,sub){
  const home=route.name==="feed"&&!anyFilterActive();
  const sorted=sortList(list);
  const clear=anyFilterActive()&&route.name==="feed"?`<button type="button" class="clearf" id="clearF">✕ Clear filters</button>`:"";
  const empty=route.name==="watch"?`Your watchlist is empty. Select ☆ on any record to keep it here.`
    :`<b>No records match${F.q?` “${escH(F.q)}”`:" these filters"}.</b><br>Try fewer words, check the spelling, or remove a filter. Routine exchange notices are kept in the <a href="/filings.html">disclosure archive</a>.`;
  const body=feedHtml(sorted,density==="compact"?dealRow:dealCard,empty);
  const label=route.name==="watch"?"Watchlist":currentLabel();
  $("main").innerHTML=`
    ${home&&!lsGet("clt_orient_hidden",false)?`<div class="orient"><span><b style="color:var(--ink)">Source-linked corporate transaction research for India</b> - document coverage and editorial review vary by record.</span><button class="orientx" id="orientX" aria-label="Dismiss this">✕</button></div>`:""}
    ${home?`<div class="coverage"><span class="cv-dot"></span><b>${(window.CLT_DATA&&window.CLT_DATA.UPDATED)||"Last data build not confirmed"}</b> · exchange feeds can be delayed or blocked · <a href="/coverage.html">Detailed source coverage</a></div>`:""}
    ${home?`<div class="stats" id="stats"></div>`:""}
    ${home?cltSinceLastVisit()+priorityBand()+deadlineStrip():""}
    <div class="vh"><h2>${title}</h2><span class="sub">${sub||(sorted.length.toLocaleString("en-GB")+(sorted.length===1?" record":" records"))}</span>${clear}</div>
    ${toolbarHtml(sorted,{save:anyFilterActive()&&route.name==="feed",sector:route.name==="feed",scope:route.name==="watch"?"watchlist":""})}
    ${route.name==="feed"&&F.q?searchAlso(F.q):""}
    ${body}
    ${home?briefCtaHtml():""}
    <footer class="foot" role="contentinfo">CorpLawTracker · Source-linked Indian corporate transactions and regulation.<br>Headlines and research summaries link to original sources; verify primary filings before advising.<br><nav aria-label="About this site" class="footnav"><a href="/about.html">About</a> · <a href="/methodology.html">Methodology</a> · <a href="/coverage.html">Coverage</a> · <a href="/corrections.html">Corrections</a> · <a href="/contact.html">Contact</a> · <a href="/privacy.html">Privacy</a> · <a href="/terms.html">Terms</a></nav></footer>`;
  if(home)buildStats();
  bindCards();bindToolbar(list,label);
  $("main").querySelectorAll("[data-nav]").forEach(n=>n.onclick=()=>go({name:n.dataset.nav}));
  $("main").querySelectorAll("[data-sort]").forEach(n=>n.onclick=()=>{sortMode=n.dataset.sort;lsSet("clt_sort",sortMode);render();});
  $("orientX")&&($("orientX").onclick=()=>{lsSet("clt_orient_hidden",true);render();});
  bindBriefCta();
  $("heroX")&&($("heroX").onclick=()=>{lsSet("clt_hero_hidden",true);render();toast("You can reread the pitch under Methodology");});
  $("heroGo")&&($("heroGo").onclick=()=>go({name:"foryou"}));
  $("heroMeth")&&($("heroMeth").onclick=openMeth);
  $("main").querySelectorAll(".priocard[data-deal]").forEach(c=>c.onclick=e=>{if(e.target.closest("a,[data-star],[data-cmp]"))return;go({name:"deal",id:c.dataset.deal});});
  if(route.name==="feed"){
    $("clearF")&&($("clearF").onclick=()=>{resetFilters();render();});
  }
  initFeedLazy();
  announce(`${title}: ${sorted.length} item${sorted.length===1?"":"s"}`);
}

/* ============================ FIRMS ============================ */
/* What our own records show a firm doing; no view of its size, rank or quality. */
function firmFocus(n){const c={};for(const d of DEALS)if(dealFirms(d).includes(n)){const l=TY(d.type).label;c[l]=(c[l]||0)+1;}const top=Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([l,k])=>l+" ("+k+")");return top.length?"In our records: "+top.join(", ")+".":"Named as counsel in published reports.";}
function cntFirm(n){return DEALS.filter(d=>dealFirms(d).includes(n)).length;}
function collectPartners(name){const set=new Map();
  DEALS.forEach(d=>d.firms.filter(f=>f.name===name).forEach(f=>(f.lead||[]).forEach(l=>set.set(l.n,l.role))));
  return [...set.entries()].map(([n,role])=>({n,role}));}
function renderFirms(){
  const names=[...new Set([...Object.keys(FIRMS),...(window.CLT_FIRM_CATALOG||[]).map(f=>f.n)])].filter(n=>cntFirm(n)>0).sort((a,b)=>cntFirm(b)-cntFirm(a));
  const cards=names.map(n=>{const f=FIRMS[n]||{city:"",type:"Law firm",focus:firmFocus(n),web:""};
    return `<div class="fcard" data-firm="${encodeURIComponent(n)}">
      <div class="fnm"><a class="hl" href="#/firm/${encodeURIComponent(n)}">${n}</a></div><div class="fmeta">${[f.city,f.type].filter(Boolean).join(" · ")}</div>
      <div class="ffocus">${f.focus}</div>
      <div class="fstat"><div><b>${cntFirm(n)}</b><span>mandate${cntFirm(n)===1?"":"s"} recorded</span></div></div>
    </div>`}).join("");
  $("main").innerHTML=`
    <div class="vh"><h2>Law Firms</h2><span class="sub">${names.length} firms named as counsel · ordered by mandates recorded here, not market share</span></div>
    <div class="firmgrid">${cards}</div>`;
  $("main").querySelectorAll("[data-firm]").forEach(c=>c.onclick=e=>{if(!e.target.closest("a"))go({name:"firm",id:decodeURIComponent(c.dataset.firm)});});
}
function renderFirm(name){
  const f=FIRMS[name]||(firmKnown(name)?{city:"",type:"law firm",focus:firmFocus(name),web:""}:null); if(!f){go({name:"firms"});return;}
  const list=sortList(DEALS.filter(d=>dealFirms(d).includes(name)));
  const partners=collectPartners(name);
  const pchips=partners.length?`<div class="pchips">${partners.map(p=>`<span class="pchip">${p.n}${p.role?` <span class="pr">· ${p.role}</span>`:""}</span>`).join("")}</div>`:"";
  const web=f.web?`<a class="fweb" href="${f.web}" target="_blank" rel="noopener">Visit firm website ↗</a>`:"";
  $("main").innerHTML=`
    <a class="back" href="#/firms">← Law Firms</a>
    <div class="firmhero">
      <h1>${name}</h1><div class="fmeta">${[f.city,/practice|firm/i.test(f.type)?f.type[0].toUpperCase()+f.type.slice(1):f.type+" firm"].filter(Boolean).join(" · ")}</div>
      <div class="ffocus">${f.focus}</div>${web}
      ${firmSummary(list)}
      ${pchips?`<div style="margin-top:14px"><h4 style="font-size:11px;color:var(--ink3);font-weight:700;margin-bottom:4px">Partners named on these records</h4>${pchips}</div>`:""}
    </div>
    <div class="vh"><h2>Deals · ${name}</h2><span class="sub">${list.length} tracked</span></div>
    ${toolbarHtml(list,{scope:name})}
    ${feedHtml(list,density==="compact"?dealRow:dealCard,"No records yet.")}`;
  bindCards();bindToolbar(list,name);initFeedLazy();
}
/* What the firm is recorded as working on, from the same records listed below. */
function firmSummary(list){
  const count=fn=>{const o={};list.forEach(d=>{const k=fn(d);if(k)o[k]=(o[k]||0)+1;});return Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,4);};
  const types=count(d=>TY(d.type).label),secs=count(d=>d.sector);if(list.length<3)return "";
  const row=(l,x)=>`<div class="mrow"><span class="mk">${l}</span><span class="mv">${x.map(([k,n])=>k+" ("+n+")").join(" · ")}</span></div>`;
  return `<div class="side-meta firmsum">${row("Most recorded work",types)}${row("Most recorded sectors",secs)}</div>`;}

/* ============================ DEAL DETAIL ============================ */
/* When the data split is active the feed holds a slim record (_thin). Opening a
   deal fetches its full ~1.5 KB file and merges it in place, then re-renders.
   If the fetch fails we render what we already have rather than showing nothing. */
const _hydrating=new Set();
function hydrateDeal(id){
  if(_hydrating.has(id))return Promise.resolve(); _hydrating.add(id);
  return fetch("data/deals/"+encodeURIComponent(id)+".json")
    .then(r=>{ if(!r.ok) throw new Error("HTTP "+r.status); return r.json(); })
    .then(full=>{
      const i=DEALS.findIndex(x=>x.id===id);
      if(i>=0){ DEALS[i]=Object.assign({},DEALS[i],window.CLT_SAFE_DEAL?window.CLT_SAFE_DEAL(full):full,{_thin:false}); }
      if(route.name==="deal"&&route.id===id) renderDeal(id);
    })
    .catch(e=>{ console.warn("CorpLawTracker: could not hydrate",id,e.message);
      const n=$("thinNote");if(n&&route.name==="deal"&&route.id===id)n.innerHTML='The full record could not be loaded, so this page shows the summary only. <a href="/d/'+encodeURIComponent(id)+'.html">Open the full record page</a>.'; })
    .finally(()=>_hydrating.delete(id));
}
function cltCuratedFacts(d) {
  if (!d || !d.transaction || !d.openOffer) return "";
  const esc = x => String(x == null ? "" : x).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const fmt = x => typeof x === "number" ? x.toLocaleString("en-IN") : esc(x);
  const money = x => "₹" + Number(x).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2});
  const tx=d.transaction, oo=d.openOffer;
  const row=(label,val)=>`<tr><th scope="row" style="text-align:left;padding:9px 10px;border-bottom:1px solid #e9e5db;min-width:180px">${esc(label)}</th><td style="padding:9px 10px;border-bottom:1px solid #e9e5db">${esc(val)}</td></tr>`;
  const sellerRows=(tx.sellers||[]).map(s=>`<tr><td>${esc(s.name)}</td><td style="text-align:right">${fmt(s.sharesTransferred)}</td><td style="text-align:right">${fmt(s.sharesToAlMaha)}</td><td style="text-align:right">${fmt(s.sharesToIndigoInfracon)}</td></tr>`).join("");
  const tableStyle="width:100%;border-collapse:collapse;font-size:13px;line-height:1.6";
  const columnsStyle="padding:9px 10px;text-align:right;border-bottom:1px solid #e9e5db";
  return `<section class="sec" id="sec-verified-maths">
    <h2 style="margin:15px 0 10px">Verified transaction structure</h2>
    <table style="${tableStyle}">
      ${row("SPA date",tx.spaDate)}
      ${row("Listed target",tx.target.name+" (formerly "+tx.target.previousName+"); BSE "+tx.target.bseScrip)}
      ${row("Cash SPA value",money(tx.spaConsiderationINR))}
      ${row("SPA share purchase",fmt(tx.spaShares)+" shares / "+tx.spaPct+"%")}
      ${row("SPA price per share",money(tx.spaPricePerShareINR))}
      ${row("Al Maha (Acquirer 1)",fmt(tx.alMaha.spaShares)+" shares / "+tx.alMaha.spaPctOfTarget+"% of target")}
      ${row("Indigo Infracon (Acquirer 2)",fmt(tx.indigoInfracon.spaShares)+" shares / "+tx.indigoInfracon.spaPctOfTarget+"% of target")}
      ${row("Inter-acquirer allocation",tx.buyerAllocationRatio)}
      ${row("Share face value",money(tx.target.faceValueINR))}
      ${row("Control transfer",tx.promoterChanges)}
    </table>
    <h2 style="margin:26px 0 12px">Seller-by-seller share allocation under the SPA</h2>
    <div style="overflow-x:auto"><table style="${tableStyle};min-width:560px">
      <thead><tr><th style="padding:9px 10px;text-align:left;border-bottom:1px solid #e9e5db">Selling promoter</th><th style="${columnsStyle}">Total shares</th><th style="${columnsStyle}">To Al Maha</th><th style="${columnsStyle}">To Indigo</th></tr></thead>
      <tbody>${sellerRows}<tr style="font-weight:700"><td style="padding:9px 10px">Total</td><td style="${columnsStyle}">${fmt(tx.spaShares)}</td><td style="${columnsStyle}">${fmt(tx.alMaha.spaShares)}</td><td style="${columnsStyle}">${fmt(tx.indigoInfracon.spaShares)}</td></tr></tbody>
    </table></div>
    <h2 style="margin:26px 0 12px">Mandatory open offer: maximum vs. actual outcome</h2>
    <table style="${tableStyle}">
      <thead><tr><th style="text-align:left;padding:9px 10px;border-bottom:1px solid #e9e5db">Measure</th><th style="${columnsStyle}">Offer ceiling</th><th style="${columnsStyle}">Actual</th></tr></thead>
      <tbody>
       <tr><td style="padding:9px 10px">Public shares</td><td style="${columnsStyle}">${fmt(oo.offerSharesMaximum)}</td><td style="${columnsStyle}">${fmt(oo.acceptedSharesActual)} accepted (${fmt(oo.tenderedSharesActual)} tendered)</td></tr>
       <tr><td style="padding:9px 10px">Cash consideration</td><td style="${columnsStyle}">${money(oo.offerConsiderationMaximumINR)}</td><td style="${columnsStyle}">${money(oo.acceptedConsiderationActualINR)}</td></tr>
       <tr><td style="padding:9px 10px">Joint post-offer shares</td><td style="${columnsStyle}">${fmt(oo.fullAcceptanceProForma.combinedShares)} if fully accepted (${oo.fullAcceptanceProForma.combinedPct}%)</td><td style="${columnsStyle}">${fmt(oo.postOfferCombinedSharesActual)} (approx. ${oo.postOfferCombinedPctApprox}%)</td></tr>
      </tbody>
    </table>
    <p style="margin:10px 0;font-size:13px"><b>Escrow:</b> ${money(oo.cashEscrowINR)} cash (100% of full-acceptance obligation) with ${esc(oo.escrowAgent)}. <b>Tender:</b> ${esc(oo.tenderOpen)} to ${esc(oo.tenderClose)}. <b>Manager:</b> ${esc(oo.manager)}. <b>Registrar:</b> ${esc(oo.registrar)}. This was not a minimum-acceptance or conditional offer.</p>
    ${(d.keyContractTerms||[]).length?`<h2 style="margin:26px 0 12px">Disclosed SPA covenants and completion mechanics</h2><ul style="padding-left:20px">${d.keyContractTerms.map(t=>`<li style="margin-bottom:8px">${esc(t)}</li>`).join("")}</ul>`:""}
    ${(d.followUp||[]).length?`<h2 style="margin:26px 0 12px">Later developments: separate from the 2025 acquisition</h2>${d.followUp.map(e=>`<p style="margin:8px 0"><b>${esc(e.date)}</b> · ${esc(e.description)} <span style="font-size:12px">(${esc(e.status)})</span> <a href="${esc(e.source)}" target="_blank" rel="noopener noreferrer">Disclosure index</a></p>`).join("")}`:""}
    ${(d.editorialCautions||[]).length?`<h2 style="margin:26px 0 12px">Verification and interpretation notes</h2><ul style="padding-left:20px">${d.editorialCautions.map(t=>`<li style="margin-bottom:7px">${esc(t)}</li>`).join("")}</ul>`:""}
   </section>`;
}

// Published for all deals by the deterministic evidence pipeline.
// A disclosure gap is an unknown in our sourced record, not a negative fact.
function cltEvidencePanel(d) {
  const r=d.evidenceDossier;
  if (!r || (d.transaction && d.openOffer)) return "";
  const esc=x=>String(x??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
  const findings=(r.facts||[]).map(f=>
    '<li style="margin:7px 0"><b>'+esc(f.label||"Documented fact")+':</b> '+esc(f.fact)
    +' <a href="'+esc(f.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Evidence ↗</a>'
    +(f.status?' <span style="color:var(--ink3)">('+esc(f.status)+')</span>':"")+'</li>').join("");
  const cautions=(d.editorialCautions||[]).slice(0,8).map(c=>'<li style="margin:7px 0">'+esc(c)+'</li>').join("");
  const gaps=(r.gaps||[]).slice(0,7).map(g=>'<li style="margin:7px 0">'+esc(g)+'</li>').join("");
  return '<section class="sec" id="sec-evidence"><h4>Research file · coverage &amp; limitations</h4>'
    +'<p><b>'+esc(r.depth||"Source-linked record")+'</b> — '+esc(r.coverageStatement||"")+'</p>'
    +(findings?'<div style="font-size:12px;font-weight:650;margin:14px 0 5px">Findings tied to a source</div><ul style="padding-left:18px">'+findings+'</ul>':"")
    +(cautions?'<div style="font-size:12px;font-weight:650;margin:14px 0 5px">Editorial cautions and important distinctions</div><ul style="padding-left:18px">'+cautions+'</ul>':"")
    +(gaps?'<div style="font-size:12px;font-weight:650;margin:14px 0 5px">What the available record does not establish</div><ul style="padding-left:18px">'+gaps+'</ul>':"")
    +'<p style="font-size:12px;color:var(--ink3);margin-top:10px">A filing link does not verify every statement. Read the original filing; no missing terms have been inferred.</p></section>';
}

/* Rank by what actually connects two records: the same company first, then the
   same kind of work in the same sector, then a shared firm. Say which it is. */
const NAMESTOP=new Set("limited ltd private pvt company india indian the and act acts acted advises advised advise assists on of in for its with from crore million billion partners associates legal law series fundraise acquisition acquires acquire stake ipo qip proposed bank group holdings capital investment investments amalgamation merger scheme disclosure general updates securities allotment industries international services finance financial technologies".split(" "));
function nameWords(d){const firms=new Set(norm(dealFirms(d).join(" ")).split(/[^a-z0-9]+/));
  return new Set(norm(d.headline).split(/[^a-z0-9]+/).filter(w=>w.length>3&&!/^\d+$/.test(w)&&!NAMESTOP.has(w)&&!firms.has(w)));}
function relatedDeals(d){
  const words=nameWords(d),firms=dealFirms(d),out=[];
  for(const x of DEALS){if(x.id===d.id)continue;
    const w=nameWords(x);let shared=0;words.forEach(k=>{if(w.has(k))shared++;});
    const same=shared>=2||(shared===1&&Math.min(words.size,w.size)<=2);
    const firm=x.firms.find(f=>firms.includes(f.name)),peer=x.sector===d.sector&&x.type===d.type;
    const s=(same?10+shared:0)+(peer?3:0)+(firm?2:0);
    if(s>=3)out.push({id:x.id,headline:x.headline,s,t:parseDealDate(x.time),why:same?"Similar party name":peer&&firm?"Same sector, deal type and counsel":"Same sector and deal type"});}
  return out.sort((a,b)=>b.s-a.s||b.t-a.t).slice(0,5);
}

function renderDeal(id){
  const d=DEALS.find(x=>x.id===id);
  if(!d){$("main").innerHTML=`<div class="vh"><h2>This record is not in the transaction feed</h2></div><div class="empty">It may have been moved to the disclosure archive or withdrawn after review.<br><br><a class="abtn primary" href="/d/${encodeURIComponent(id)}.html">Try the archived page</a> <a class="abtn" href="#/">Browse all records</a></div>`;return;}
  if(window.CLT_SPLIT && d._thin) hydrateDeal(id);
  const t=TY(d.type), st=ST(d.stage);
  const firmsHtml=d.firms.map(f=>{
    const lead=(f.lead&&f.lead.length)?f.lead.map(l=>`<div class="lead"><b>${l.n}</b> <span class="role">- ${l.role}</span></div>`).join(""):"";
    const team=(f.team&&f.team.length)?`<div class="teamline"><span class="lbl">Team:</span> ${f.team.join(" · ")}</div>`:"";
    const note=f.note?`<div class="note" style="margin-top:5px">${f.note}</div>`:"";
    const fn=firmKnown(f.name)?`<a class="fn link" href="#/firm/${encodeURIComponent(f.name)}">${f.name}</a>`:`<span class="fn">${f.name}</span>`;
    return `<div class="firmblk"><div class="fh">${fn}${f.side?`<span class="sidetag">${f.side}</span>`:""}</div>${lead}${team}${note}</div>`;
  }).join("");
  const allSrcs=srcsWithOfficial(d).filter(s=>/^https?:\/\//i.test(s.url||""));
  const srcHtml=allSrcs.map(s=>`<div class="srcitem"><div class="st"><span class="snm">${s.name}</span>${srcOfficial(s)?`<span class="otag" title="${escA(TIP_OFFICIAL)}">OFFICIAL</span>`:''}<a class="sgo" href="${s.url}" target="_blank" rel="noopener">Open ↗</a></div>${s.blurb?`<div class="sblurb">${s.blurb}</div>`:""}</div>`).join("");
  const mergedDocs=[...officialDocs(d),...(d.docs||[])].filter((x,i,a)=>a.findIndex(y=>y.url===x.url)===i);
  const docsHtml=mergedDocs.length?mergedDocs.map(dc=>`<a class="doc" href="${dc.url}" target="_blank" rel="noopener"><span class="di" aria-hidden="true">§</span>${dc.label}<span style="margin-left:auto;color:var(--ink3)" aria-hidden="true">↗</span></a>`).join(""):"";
  const fw=frameworkOf(d);
  const fwHtml=fw.length?`<div class="sec" id="sec-framework"><h4>Legal framework · what to review <span style="font-weight:500;text-transform:none;letter-spacing:0;color:var(--ink4)">(${fw.length})</span></h4>${fw.map(x=>`<div class="fwitem ${x.flag||''}"><div class="fwref">${x.ref}${x.flag==="amended"?'<span class="fwtag amd">Recently amended</span>':x.flag==="central"?'<span class="fwtag ctr">Central</span>':''}</div><div class="fwnote">${x.note}</div></div>`).join("")}<div class="note" style="margin-top:10px">General transactional-review references - not legal advice; verify against the current text and the deal's specific facts. <a href="#/regulatory" style="font-weight:700;font-style:normal">Open the Regulatory Library →</a></div></div>`:"";
  const comm=commentaryOf(d);
  const commHtml=comm.length?`<div class="sec" id="sec-commentary"><h4>Commentary &amp; analysis <span style="font-weight:500;text-transform:none;letter-spacing:0;color:var(--ink4)">(${comm.length})</span></h4>${comm.map(c=>`<div class="srcitem"><div class="st"><span class="snm">${c.title}</span><a class="sgo" href="${c.url}" target="_blank" rel="noopener">${c.source}${c.date?` · ${c.date}`:""} ↗</a></div><div class="sblurb">${c.insight}</div></div>`).join("")}</div>`:"";
  const relReg=regItemsFor(d);
  const relRegHtml=relReg.length?`<div class="sec" id="sec-regulatory"><h4>Related regulatory developments</h4>${relReg.map(r=>`<a class="doc" href="#/regulatory"><span class="di" aria-hidden="true">§</span>${r.title}<span style="margin-left:auto;color:var(--ink3)" aria-hidden="true">→</span></a>`).join("")}</div>`:"";
  const sx=structOf(d);
  const structHtml=sx?`<div class="sec" id="sec-structure"><h4>Deal structure &amp; key terms <span style="font-weight:600;text-transform:none;letter-spacing:0;color:${sx.status==="Confirmed"?"var(--green)":"var(--amber)"}">· ${sx.status}</span></h4>
    ${sx.consideration&&sx.consideration!=="—"?`<div class="stk"><div class="stk-l">Consideration</div><div class="stk-v">${sx.consideration}</div></div>`:""}
    ${(sx.conditions&&sx.conditions.length&&sx.conditions[0]!=="—")?`<div class="stk"><div class="stk-l">Conditions / mechanics</div><div class="stk-v"><ul class="play" style="padding-left:16px;margin:0">${sx.conditions.map(x=>`<li>${x}</li>`).join("")}</ul></div></div>`:""}
    ${(sx.approvals&&sx.approvals.length&&sx.approvals[0]!=="—")?`<div class="stk"><div class="stk-l">Approvals</div><div class="stk-v">${sx.approvals.join(" · ")}</div></div>`:""}
    ${sx.novel?`<div class="stk"><div class="stk-l">What's notable</div><div class="stk-v">${sx.novel}</div></div>`:""}</div>`:"";
  const trigHtml=(sx&&sx.triggers&&sx.triggers.length)?`<div class="sec" id="sec-triggers"><h4>Why these laws apply here · deal-specific triggers</h4>${sx.triggers.map(t=>{const f=findLaw(t.law);return `<div class="trigrow"><span class="trig-s"${f?` data-law="${t.law}"`:""}>§ ${f?f.it.t:t.law}</span><span class="trig-n">${t.note}</span></div>`;}).join("")}</div>`:"";
  const tl=d.timeline&&d.timeline.length?`<div class="sec"><h4>Timeline</h4><div class="tl">${d.timeline.map(e=>`<div class="ev"><div class="ed">${e.d}</div><div class="et">${e.t}</div></div>`).join("")}</div></div>`:"";
  const related=relatedDeals(d);
  const relHtml=related.length?`<div class="sec" id="sec-related"><h4>Related records</h4>${related.map(r=>`<a class="doc" href="#/deal/${encodeURIComponent(r.id)}"><span><span class="docwhy">${r.why}</span>${r.headline}</span><span style="margin-left:auto;color:var(--ink3)" aria-hidden="true">→</span></a>`).join("")}</div>`:"";
  const webParts=[["Deal structure",sx?1:0,"sec-structure"],["Legal framework",fw.length,"sec-framework"],["Commentary",comm.length,"sec-commentary"],["Regulatory",relReg.length,"sec-regulatory"],["Related records",related.length,"sec-related"]].filter(x=>x[1]>0);
  const webStrip=webParts.length?`<div class="webstrip"><span class="webstrip-lbl">This deal connects to →</span>${webParts.map(w=>`<span class="webchip" data-scroll="${w[2]}"><b>${w[1]}</b> ${w[0]}</span>`).join("")}</div>`:"";
  const ps=primarySrc(d);
  const snapReasons=(d.scoreReasons&&d.scoreReasons.length)?d.scoreReasons:[];
  const snapGlance=(d.parties?`<b>${d.parties}</b><br>`:"")+[t.label,d.value&&d.value!=="—"?`<b>${d.value}</b>`:"",d.sector,d.city,d.time?"disclosed "+d.time:""].filter(Boolean).join(" · ")+".";
  const snapHtml=`<div class="sec"><h4>At a glance</h4><p style="margin:0;font-size:14px">${snapGlance}</p>${snapReasons.length?`<div style="margin-top:11px"><div style="font-family:var(--mono);font-size:11px;letter-spacing:.8px;text-transform:uppercase;color:var(--ink3);margin-bottom:7px">Why it's tracked</div><div style="display:flex;flex-wrap:wrap;gap:6px">${snapReasons.map(r=>`<span class="tag">${r}</span>`).join("")}</div></div>`:""}${ps?`<div style="margin-top:13px"><a class="abtn primary" href="${ps.url}" target="_blank" rel="noopener" style="display:inline-block;text-decoration:none">${srcAction(d).read} ↗</a></div>`:""}</div>`;
  $("main").innerHTML=`
   <button type="button" class="back" id="ddBack">← ${_depth>0?"Back":"All records"}</button>
   <div class="dd">
     <div class="dd-head">${typeBadge(d)}
       <span class="stage"><span class="sd" style="background:${st.c}"></span>${st.l}</span>
       ${d.imp==="hi"?'<span class="priority">PRIORITY</span>':""}
       ${trustBadge(d)}
       ${dealHasOfficial(d)?`<span class="official" title="${escA(TIP_OFFICIAL)}">OFFICIAL SOURCE</span>`:''}
       ${reviewedBy(d)?`<span class="rev">✔ Reviewed · ${reviewedBy(d)}</span>`:''}
       ${ageChip(d)}
     </div>
     <h1>${d.headline}</h1>
     <div class="lede">${d.sum}</div>
     ${d._thin?`<p class="note" id="thinNote" role="status">Loading the full record…</p>`:""}
     <div class="actbar">
       ${starBtn(d,'style="font-size:14px;border:1px solid var(--line);border-radius:6px;padding:4px 10px;margin-left:0"')}
       <button class="abtn" id="ddCite">Copy citation</button>
       <button class="abtn" id="ddLink">Copy link</button>
       <button class="abtn" id="ddExport">Download data (JSON)</button>
       <button class="abtn" id="ddPrint">Print or save as PDF</button>
       ${cmpBtn(d)}
     </div>
     ${webStrip}
     <div class="dd-grid">
       <div>
         ${snapHtml}
         ${confidenceMeter(d)}
         ${impl(d)?`<div class="sec" style="background:var(--accent-soft);border-color:transparent"><h4 style="color:var(--accent)">Why it matters · practice implication</h4><p style="color:var(--ink);font-size:13.5px">${impl(d)}</p></div>`:""}
         ${(()=>{const su=(d.sum||"").replace(/<[^>]+>/g,"").trim().toLowerCase(),de=(d.detail||"").replace(/<[^>]+>/g,"").trim();return de&&de.toLowerCase().slice(0,60)!==su.slice(0,60)?`<div class="sec"><h4>What happened</h4><p>${d.detail}</p></div>`:"";})()}
         ${structHtml}
         ${cltCuratedFacts(d)}
         ${cltEvidencePanel(d)}
         ${(d.possibleRelatedFilings||[]).length?`<div class="sec"><h4>Possibly related filing notices · research leads</h4><p style="font-size:12px">Grouped by company, disclosure label and timing. These are <b>not</b> confirmed to belong to the same economic transaction.</p>${d.possibleRelatedFilings.map(x=>`<p><a href="/d/${encodeURIComponent(x.id)}.html">${(window.CLT_ESCAPE?window.CLT_ESCAPE(x.headline):x.headline)}</a> · ${(window.CLT_ESCAPE?window.CLT_ESCAPE(x.time):x.time)}</p>`).join("")}</div>`:""}

         ${trigHtml}
         ${fwHtml}
         ${commHtml}
         ${relRegHtml}
         ${firmsHtml?`<div class="sec"><h4>Counsel &amp; teams</h4>${firmsHtml}</div>`:""}
         <div class="sec"><h4>Sources &amp; official filings · what each adds <span style="font-weight:500;text-transform:none;letter-spacing:0;color:var(--ink4)">(${allSrcs.length})</span>${(()=>{var L=(window.CLT_DATA&&window.CLT_DATA.LINKCHECK)||{};var s=L.deals&&L.deals[d.id];if(s==='v')return ` <span class="lveri" title="At least one source URL responded successfully; link health does not validate research claims or prove every source is available.">✓ Links checked ${L.at}</span>`;if(s==='i')return ` <span class="lveri warn" title="A source link could not be reached on the last automated check - under review.">⚠ Link under review</span>`;return '';})()}</h4>${srcHtml}</div>
         ${docsHtml?`<div class="sec"><h4>Public documents</h4>${docsHtml}</div>`:""}
       </div>
       <div>
         <div class="sec"><h4>Deal facts</h4><div class="side-meta">
           <div class="mrow"><span class="mk">Type</span><span class="mv">${t.label}</span></div>
           <div class="mrow"><span class="mk">Stage</span><span class="mv">${st.l}</span></div>
           <div class="mrow"><span class="mk">Value</span><span class="mv">${d.value&&d.value!=="—"?d.value:"Not disclosed in our sources"}</span></div>
           <div class="mrow"><span class="mk">Parties</span><span class="mv">${d.parties||"—"}</span></div>
           <div class="mrow"><span class="mk">Sector</span><span class="mv">${d.sector}</span></div>
           <div class="mrow"><span class="mk">City</span><span class="mv">${d.city||CL(d.geo)}</span></div>
           <div class="mrow"><span class="mk">Disclosed</span><span class="mv">${d.time||"—"}</span></div>
           <div class="mrow"><span class="mk">Research status</span><span class="mv" style="color:${isVerified(d)?"var(--green)":"var(--amber)"}">${isVerified(d)?"Document-reviewed":dealHasOfficial(d)?"Specific filing linked":"Reported source"}</span></div>
         </div></div>
         ${tl}
         ${relHtml}
       </div>
     </div>
   </div>`;
  $("main").querySelectorAll("[data-star]").forEach(b=>b.onclick=e=>{e.stopPropagation();toggleStar(b.dataset.star);render();});
  $("main").querySelectorAll("[data-cmp]").forEach(b=>b.onclick=e=>{e.stopPropagation();toggleCmp(b.dataset.cmp);render();});
  $("main").querySelectorAll("[data-scroll]").forEach(n=>n.onclick=()=>document.getElementById(n.dataset.scroll)?.scrollIntoView({behavior:"smooth",block:"start"}));
  $("main").querySelectorAll(".trig-s[data-law]").forEach(n=>n.onclick=()=>go({name:"law",id:n.dataset.law}));
  $("ddCite")&&($("ddCite").onclick=()=>copyText(citeText(d),"Citation copied"));
  $("ddLink")&&($("ddLink").onclick=()=>copyText(dealUrl(d.id),"Deal link copied"));
  $("ddExport")&&($("ddExport").onclick=()=>{const record={...d};delete record._thin;delete record.sourceQuarantine;const blob=new Blob([JSON.stringify(record,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="corplawtracker-"+String(d.id).replace(/[^a-z0-9_-]/gi,"-")+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1500);toast("Research record exported with source URLs");});
  $("ddPrint").onclick=()=>window.print();
  $("ddBack").onclick=()=>goBack({name:"feed"});
}

