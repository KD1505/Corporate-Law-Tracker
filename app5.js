/* ============================ STATS ============================ */
function buildStats(){
  // Each figure opens the records it counts.
  const verified=DEALS.filter(d=>isVerified(d)),official=DEALS.filter(d=>dealHasOfficial(d));
  const counsel=DEALS.filter(d=>(d.firms||[]).some(f=>firmKnown(f.name)));
  const groups=[
   {n:DEALS.length,l:"Transaction records",d:"updated nightly · all sources linked",h:"#/"},
   {n:official.length,l:"Official filing linked",d:`${share(official.length)} link to a specific exchange or regulator document`,h:"#/?ev=filing"},
   {n:counsel.length,l:"Counsel named",d:`${share(counsel.length)} name at least one law firm`,h:"#/analytics"},
   {n:verified.length,l:"Document-reviewed",d:"checked by an editor against the underlying documents",h:"#/?ev=reviewed"}
  ];
  $("stats").innerHTML=groups.map(g=>`<a class="stat" href="${g.h}"><span class="n">${g.n.toLocaleString("en-GB")}</span><span class="l">${g.l}</span><span class="d">${g.d}</span></a>`).join("");
}
/* Never round a real count down to 0%. */
function share(n){if(!DEALS.length||!n)return "0%";const p=n/DEALS.length*100;return p<1?"under 1%":Math.round(p)+"%";}

/* ============================ RAIL ============================ */
function buildRail(){
  const dl=upcomingDeadlines();
  $("raildl").innerHTML=dl.length?dl.map(x=>`<a class="raildl" href="#/regulatory"><span class="rdd">${x.date}</span><span class="rdt">${x.r.title}${x.label?`<small>${x.label}</small>`:""}</span></a>`).join(""):'<div class="note">No upcoming dates on file.</div>';
  const tally={};DEALS.forEach(d=>(d.firms||[]).forEach(f=>{if(firmKnown(f.name))tally[f.name]=(tally[f.name]||0)+1;}));
  const ranked=Object.entries(tally).filter(([,v])=>v>=2).sort((a,b)=>b[1]-a[1]).slice(0,8);
  $("league").innerHTML=ranked.length
    ?ranked.map((r,i)=>`<a class="lr" href="#/firm/${encodeURIComponent(r[0])}"><span class="fn">${r[0]}</span><span class="dl">${r[1]}</span></a>`).join("")+`<div class="note" style="margin-top:9px;font-size:11px">Records naming each firm. Not market share.</div>`
    :'<div class="note">Ranks build up as deals gain attributed counsel.</div>';
  const radar=sortList(DEALS.filter(d=>d.type==="reg")).slice(0,6);
  $("radar").innerHTML=(radar.map(d=>`<a class="reg" href="#/deal/${encodeURIComponent(d.id)}"><span class="when">${d.time}</span><span class="what">${d.headline}</span></a>`).join("")||'<div class="note">No regulatory records on file.</div>')+(radar.length?'<a class="railmore" href="#/?type=reg">All regulatory records →</a>':"");
  $("cov").innerHTML=`Bar &amp; Bench · LiveLaw · Mint · Economic Times · Business Standard · VCCircle · BSE / NSE · SEBI · CCI · IBBI · RBI · PIB<br><button type="button" class="linkbtn" onclick="openMeth()">How verification works →</button>`;
}

/* ============================ INTERACTIONS ============================ */
let _cardsDelegated=false;
function bindCards(){
  // ONE delegated listener on #main instead of 3 listeners per row. With 1,000+
  // rows that was thousands of bindings on every render. Also means lazily
  // appended rows work with no extra wiring.
  if(_cardsDelegated)return;
  const main=$("main"); if(!main)return;
  _cardsDelegated=true;
  main.addEventListener("click",function(e){
    const st=e.target.closest("[data-star]");
    if(st){e.stopPropagation();toggleStar(st.dataset.star);if(route.name==="watch")render();else paintToggles(st.dataset.star);return;}
    const cp=e.target.closest("[data-cmp]");
    if(cp){e.stopPropagation();toggleCmp(cp.dataset.cmp);paintToggles(cp.dataset.cmp);return;}
    if(e.target.closest("a"))return;
    const c=e.target.closest(".card[data-deal],.crow[data-deal]");
    if(c){go({name:"deal",id:c.dataset.deal});return;}
  });
}
/* Update the pressed buttons in place, so the list keeps its scroll position and focus. */
function paintToggles(id){const d=DEALS.find(x=>x.id===id);if(!d)return;const at=document.activeElement;
  document.querySelectorAll("#main [data-star],#main [data-cmp]").forEach(b=>{const star=b.dataset.star===id,c=b.dataset.cmp===id;if(!star&&!c)return;
    const t=document.createElement("div");t.innerHTML=star?starBtn(d):cmpBtn(d);const n=t.firstElementChild;if(b.getAttribute("style"))n.setAttribute("style",b.getAttribute("style"));b.replaceWith(n);if(at===b)n.focus();});}
function toggleStar(id){starred.has(id)?starred.delete(id):starred.add(id);lsSet("clt_starred",[...starred]);syncCounts();}
function toggleCmp(id){
  if(cmp.has(id))cmp.delete(id);
  else{if(cmp.size>=4){toast("You can compare up to four records. Remove one first.");return;}cmp.add(id);}
  lsSet("clt_cmp",[...cmp]);syncCounts();renderCmpBar();
}
function renderCmpBar(){
  let bar=$("cmpbar");
  if(!cmp.size||route.name==="compare"){if(bar)bar.remove();return;}
  if(!bar){bar=document.createElement("div");bar.id="cmpbar";bar.className="cmpbar";document.body.appendChild(bar);}
  bar.innerHTML=`<span>${cmp.size} deal${cmp.size>1?"s":""} selected</span><button class="go" ${cmp.size<2?"disabled style='opacity:.6'":""} onclick="go({name:'compare'})">${cmp.size<2?"Select one more to compare":"Compare side by side"}</button><button class="x" onclick="clearCmp()">Clear</button>`;
}
function clearCmp(){cmp.clear();lsSet("clt_cmp",[]);syncCounts();renderCmpBar();if(route.name==="compare")render();}

/* ============================ COMPARE ============================ */
const _cmpTried=new Set();
function renderCompare(){
  const list=[...cmp].map(id=>DEALS.find(d=>d.id===id)).filter(Boolean);
  if(list.length<2){
    $("main").innerHTML=`<div class="vh"><h2>Compare deals</h2></div><div class="empty">Choose <b>Compare</b> on two to four records, then return here to see their terms, counsel and approvals side by side.<br><br><a class="abtn primary" href="#/precedents">Find transactions to compare</a></div>`;
    return;
  }
  // The list view carries summaries only. Load each full record before comparing terms.
  const thin=list.filter(d=>d._thin&&!_cmpTried.has(d.id));
  if(thin.length){$("main").innerHTML='<div class="vh"><h2>Compare deals</h2></div><div class="empty" role="status">Loading the full records…</div>';
    thin.forEach(d=>_cmpTried.add(d.id));Promise.all(thin.map(d=>hydrateDeal(d.id))).then(()=>{if(route.name==="compare")renderCompare();});return;}
  const n=list.length;
  const row=(k,cells,hd)=>`<div class="cmprow ${hd?"hd":""}"><div class="cmpk">${k}</div>${cells.map(c=>`<div class="cmpv">${c}</div>`).join("")}</div>`;
  const sxs=list.map(d=>structOf(d));
  const html=
    row("Matter",list.map(d=>`<a class="h" href="#/deal/${encodeURIComponent(d.id)}">${d.headline}</a>`),true)+
    row("Type · stage",list.map(d=>`${typeBadge(d)} <span style="font-size:11.5px">${ST(d.stage).l}</span>`))+
    row("Value",list.map(d=>`<b style="font-family:var(--mono);color:var(--green)">${d.value||"—"}</b>`))+
    row("Verification",list.map(d=>trustBadge(d)))+
    row("Sector · geo",list.map(d=>`${d.sector} · ${CL(d.geo)}`))+
    row("Disclosed",list.map(d=>d.time))+
    row("Structure",list.map((d,i)=>sxs[i]&&sxs[i].consideration&&sxs[i].consideration!=="—"?sxs[i].consideration:"—"))+
    row("Approvals",list.map((d,i)=>sxs[i]&&sxs[i].approvals&&sxs[i].approvals.length&&sxs[i].approvals[0]!=="—"?sxs[i].approvals.join(" · "):"—"))+
    row("Counsel",list.map(d=>d.firms.length?d.firms.map(f=>`<b>${f.name}</b>${f.side?` <span style="color:var(--ink3);font-size:11px">(${f.side})</span>`:""}`).join("<br>"):"—"))+
    row("Framework",list.map(d=>{const fw=frameworkOf(d);return fw.length?fw.slice(0,4).map(x=>typeof x==="string"?x:x.ref).join("<br>")+(fw.length>4?`<br><span style="color:var(--ink3)">+${fw.length-4} more</span>`:""):"—";}))+
    row("Source",list.map(d=>{const s=primarySrc(d);return s?`<a href="${s.url}" target="_blank" rel="noopener">${s.name} ↗</a>`:"—";}));
  $("main").innerHTML=`
    <div class="vh"><h2>Compare deals</h2><span class="sub">${n} matters side-by-side</span>
      <span style="margin-left:auto;display:flex;gap:8px">
        <button class="abtn" id="cmpClear">Clear comparison</button></span></div>
    <div class="cmptbl" style="--cols:${n}">${html}</div>
    <div class="foot">“—” means our sources do not state the point. It does not mean the term is absent from the transaction.</div>`;
  $("cmpClear").onclick=()=>{clearCmp();};
}

/* ============================ ADVANCED SEARCH ============================ */
function buildAdv(){
  const firmOpts=`<option value="">Any firm</option>`+Object.keys(FIRMS).filter(n=>cntFirm(n)>0).sort().map(n=>`<option>${n}</option>`).join("");
  $("aFirm").innerHTML=firmOpts; $("aFirm2").innerHTML=firmOpts;
  $("aCity").innerHTML=`<option value="">Any city / region</option>`+Object.entries(CITYLABEL).map(([k,v])=>`<option value="${k}">${v}</option>`).join("");
  $("aSector").innerHTML=SECTORS.map(s=>`<option value="${s}">${s}</option>`).join("");
  $("aType").innerHTML=`<option value="">Any type</option>`+Object.entries(TYPES).filter(([k])=>DEALS.some(d=>d.type===k)).map(([k,v])=>`<option value="${k}">${v.label}</option>`).join("");
  $("aStage").innerHTML=`<option value="">Any stage</option>`+Object.entries(STAGES).filter(([k])=>DEALS.some(d=>d.stage===k)).map(([k,v])=>`<option value="${k}">${v.l}</option>`).join("");
  $("aEv").innerHTML=`<option value="">Any evidence</option>`+Object.entries(EVIDENCE).map(([k,v])=>`<option value="${k}">${v}</option>`).join("");
  $("advOpen").onclick=()=>{ovlOpen("adv");$("aEv").value=F.ev;$("aFrom").value=F.from;$("aTo").value=F.to;
    $("aFirm").value=F.firm;$("aFirm2").value=F.firm2;$("aCity").value=F.city;$("aSector").value=F.sector;$("aType").value=F.type||"";$("aStage").value=F.stage;$("aText").value=F.q;};
  $("adv").onclick=e=>{if(e.target.id==="adv")ovlClose("adv");};
  $("advReset").onclick=()=>{["aFirm","aFirm2","aCity","aType","aStage","aText","aEv","aFrom","aTo"].forEach(i=>$(i).value="");$("aSector").value="All Sectors";};
  $("advApply").onclick=()=>{
    F.firm=$("aFirm").value;F.firm2=$("aFirm2").value;F.city=$("aCity").value;F.sector=$("aSector").value;
    F.type=$("aType").value||null;F.stage=$("aStage").value;F.q=$("aText").value;F.geo="all";$("q").value=F.q;
    F.ev=$("aEv").value;F.from=$("aFrom").value;F.to=$("aTo").value;
    if(F.from&&F.to&&F.from>F.to)[F.from,F.to]=[F.to,F.from];
    ovlClose("adv");go({name:"feed"});};
}

/* ============================ ANALYTICS HELPERS ============================ */
function parseCr(v=""){v=v.replace(/,/g,"");let m=v.match(/₹\s?([\d.]+)\s?(cr|crore|bn|billion|lakh)?/i);
  if(m){let n=parseFloat(m[1]);const u=(m[2]||"cr").toLowerCase();if(/bn|billion/.test(u))n*=100;if(/lakh/.test(u))n/=100;return n;}
  m=v.match(/\$\s?([\d.]+)\s?(mn|million|bn|billion)?/i);
  if(m){let n=parseFloat(m[1]);const u=(m[2]||"mn").toLowerCase();return n*(/bn|billion/.test(u)?8300:8.3);}return 0;}
function fmtCr(n){if(!n)return "—";if(n>=100000)return "₹"+(n/100000).toFixed(1).replace(/\.0$/,"")+" lakh cr";if(n>=1000)return "₹"+Math.round(n).toLocaleString("en-IN")+" cr";return "₹"+Math.round(n)+" cr";}

/* ============================ PIPELINE ============================ */
function renderPipeline(){
  const order=[["rumoured","Rumoured"],["announced","Announced"],["review","In Regulatory Review"],["filed","Filed / Open"],["completed","Completed"]];
  const cols=order.map(([k,label])=>{
    const all=sortList(DEALS.filter(d=>d.stage===k)),items=all.slice(0,20);
    if(!items.length)return "";
    const st=ST(k);
    return `<div class="pcol"><h5><span class="sd" style="width:8px;height:8px;border-radius:50%;background:${st.c};display:inline-block"></span>${label}<span class="ct">${all.length.toLocaleString("en-GB")}</span></h5>
      ${items.map(d=>`<div class="pitem" data-deal="${d.id}"><div class="ph">${dealLink(d)}</div><div class="pm"><span class="ttype ${TY(d.type).cls}">${TY(d.type).label}</span>${d.value&&d.value!=="—"?`<span>${d.value}</span>`:""}<span>${d.time}</span></div></div>`).join("")}
      ${all.length>items.length?`<a class="railmore" href="#/?stage=${k}">All ${all.length.toLocaleString("en-GB")} →</a>`:""}
    </div>`;}).join("");
  $("main").innerHTML=`<div class="vh"><h2>Deal Pipeline</h2><span class="sub">Most recent records at each reported stage. Stages come from the source and may have moved on.</span></div><div class="pipe">${cols}</div>`;
  $("main").querySelectorAll(".pitem[data-deal]").forEach(c=>c.onclick=e=>{if(!e.target.closest("a"))go({name:"deal",id:c.dataset.deal});});
}

/* ============================ LEAGUE & ANALYTICS ============================ */
function barRows(pairs,fmt,onClickType){
  const max=Math.max(...pairs.map(p=>p[1]),1);
  return pairs.map((p,i)=>`<div class="anrow${onClickType?"":" flat"}" ${onClickType?`data-${onClickType}="${encodeURIComponent(p[0])}"`:""}>
    <span class="anrank">${i+1}</span><span class="anlabel">${p[0]}</span>
    <span class="antrack"><span class="anbar" style="width:${Math.max(2,Math.round(p[1]/max*100))}%"></span></span>
    <span class="anval">${fmt(p[1])}</span></div>`).join("");
}
function renderCoverage(){
  const total=DEALS.length;
  const verified=DEALS.filter(d=>isVerified(d)).length;
  const official=DEALS.filter(d=>dealHasOfficial(d)).length;
  const attributed=DEALS.filter(d=>(d.firms||[]).some(f=>firmKnown(f.name))).length;
  const pct=n=>total?Math.round(n/total*100):0;
  const lcd=(window.CLT_DATA&&window.CLT_DATA.LINKCHECK&&window.CLT_DATA.LINKCHECK.deals)||null;
  let lv=0,li=0,lu=0;
  if(lcd)DEALS.forEach(d=>{const s=lcd[d.id];if(s==="v")lv++;else if(s==="i")li++;else lu++;});
  let sOff=0,sPress=0,sTot=0;
  DEALS.forEach(d=>(d.sources||[]).forEach(s=>{sTot++;if(srcOfficial(s))sOff++;else sPress++;}));
  const ts=d=>Date.parse(d.time)||0;
  const recent=[...DEALS].sort((a,b)=>ts(b)-ts(a)).slice(0,12);
  const corrections=(window.CLT_DATA&&window.CLT_DATA.CORRECTIONS)||[];
  const upd=(window.CLT_DATA&&window.CLT_DATA.UPDATED)||"Updated recently";
  const metric=(n,l,d)=>`<div class="stat" style="cursor:default"><div class="n">${n}</div><div class="l">${l}</div><div class="d">${d}</div></div>`;
  $("main").innerHTML=`
    <div class="vh"><h2>Coverage &amp; Method</h2><span class="sub">${upd} · how this data is sourced, verified and kept honest</span></div>
    <div class="stats" style="margin-bottom:24px">
      ${metric(total.toLocaleString("en-GB"),"Transaction records","updated nightly")}
      ${metric(verified,"Document-reviewed","of "+total.toLocaleString("en-GB")+" records")}
      ${metric(pct(official)+"%","Official filing linked","a specific exchange or regulator document")}
      ${metric(lcd?Math.round(lv/Math.max(1,lv+li+lu)*100)+"%":"—","Source links working","on the last automated check")}
    </div>
    <div class="anwrap">
      <div class="sec"><h4>Source mix</h4><p style="font-size:13px;color:var(--ink2);line-height:1.65"><b>${sTot.toLocaleString("en-GB")}</b> source links across <b>${total.toLocaleString("en-GB")}</b> records. <b>${sOff.toLocaleString("en-GB")}</b> point to an exchange, regulator or government site and <b>${sPress.toLocaleString("en-GB")}</b> to press or other sites. <b>${attributed}</b> records name counsel.</p></div>
      <div class="sec"><h4>Link health</h4>${lcd?`<p style="font-size:13px;color:var(--ink2);line-height:1.65"><span style="color:var(--green);font-weight:700">${lv.toLocaleString("en-GB")}</span> records with a working source link and no dead ones · <span style="color:var(--amber);font-weight:700">${li}</span> with a dead link we need to replace · ${lu} not confirmed. A working link shows the page exists. It does not confirm the facts.</p>`:`<p style="font-size:13px;color:var(--ink2);line-height:1.65">The nightly link-checker pings every source URL and flags any that die or redirect. Results appear here after the first run.</p>`}</div>
      <div class="sec"><h4>The verification ladder</h4>
        <div class="fwitem"><div class="fwref">Official filing linked</div><div class="fwnote">Carries a specific official filing link; this does not establish that the summary or every claim has been reviewed.</div></div>
        <div class="fwitem"><div class="fwref">Document-reviewed</div><div class="fwnote">Dated editorial cross-check of transaction-specific documents; limitations remain.</div></div>
        <div class="fwitem"><div class="fwref">Reported</div><div class="fwnote">Press or exchange-feed source; not yet matched to a specific official document.</div></div>
      </div>
      <div class="sec"><h4>Most recent records</h4>${recent.map(d=>`<a class="lr" href="#/deal/${encodeURIComponent(d.id)}"><span class="fn" style="font-family:var(--sans)">${d.headline}</span><span class="dl" style="color:var(--ink3)">${d.time}</span></a>`).join("")}</div>
      <div class="sec"><h4>Corrections log</h4>${corrections.length?corrections.map(c=>`<div class="fwitem"><div class="fwref">${c.date||""}</div><div class="fwnote">${c.note||""}</div></div>`).join(""):`<div class="empty" style="text-align:left">No corrections are logged in this data build. See the <a href="/corrections.html">corrections policy</a> and the <a href="/changes.html">record change log</a>.</div>`}</div>
      <div class="sec"><h4>How we keep this honest</h4><p style="font-size:12.5px;color:var(--ink2);line-height:1.7">Deals are machine-collected nightly from primary disclosures (BSE/NSE filings, regulator and court orders) and named-counsel legal press, deduplicated, and scored. We tag each item by evidentiary strength rather than hiding uncertainty, retain source links, distinguish document review from link presence, and count only observed counsel mandates. Unknown or unestablished details are not treated as zero.</p></div>
    </div>`;
  $("main").querySelectorAll("[data-deal]").forEach(n=>n.onclick=()=>go({name:"deal",id:n.dataset.deal}));
}
function renderAnalytics(){
  const fc={},pc={},tc={},sc={};
  DEALS.forEach(d=>{
    d.firms.forEach(f=>{if(!firmKnown(f.name))return;fc[f.name]=(fc[f.name]||0)+1;
      (f.lead||[]).forEach(l=>pc[l.n]=(pc[l.n]||0)+1);});
    tc[TY(d.type).label]=(tc[TY(d.type).label]||0)+1;
    sc[d.sector]=(sc[d.sector]||0)+1;
  });
  const top=(o,n=8)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,n);
  const attributed=DEALS.filter(d=>(d.firms||[]).some(f=>firmKnown(f.name))).length;
  const MIN=2;
  const fcG=Object.fromEntries(Object.entries(fc).filter(([,v])=>v>=MIN));
  const enough=Object.keys(fcG).length>=3;
  $("main").innerHTML=`<div class="vh"><h2>Observed mandates</h2><span class="sub">${attributed} of ${DEALS.length} tracked records carry attributed counsel · firms with ≥${MIN} observed mandates · not market share</span></div>
    <div class="anwrap">
      ${enough?`<div class="sec"><h4>Firms · observed mandate counts</h4>${barRows(top(fcG),v=>v+" records","firm")}</div>
      <div class="sec"><h4>Financial comparability</h4><p>Aggregate deal-value rankings are not presented: the corpus includes different financial value bases, financing commitments and incomplete disclosures.</p></div>`
      :`<div class="sec"><h4>Top firms</h4><div class="empty">Not enough deals carry attributed counsel yet to rank firms reliably. This fills out as deals are enriched with their advising firms.</div></div>`}
      <div class="sec"><h4>Partners named in tracked records</h4>${barRows(top(pc),v=>v+(v>1?" deals":" deal"))}</div>
      <div class="sec"><h4>Deals by type</h4>${barRows(top(tc,9),v=>v+"")}</div>
      <div class="sec"><h4>Deals by sector</h4>${barRows(top(sc,12),v=>v+"")}</div>
      <div class="sec"><h4>How to read this · methodology</h4><p style="font-size:12.5px;color:var(--ink2);line-height:1.6">Observed counts cover <b>only records where counsel is named</b> (${attributed} of ${DEALS.length} tracked). Firms with <b>≥${MIN} recorded mandates</b> are shown. Public disclosure is selective; these figures are not market share, actual activity or firm quality. A record may involve multiple advisers. Click a firm to inspect its records.</p></div>
    </div>`;
  $("main").querySelectorAll("[data-firm]").forEach(n=>n.onclick=()=>go({name:"firm",id:decodeURIComponent(n.dataset.firm)}));
}

/* ============================ REGULATORY TRACKER ============================ */
let regQuery="";
function lawId(t){return t.toLowerCase().replace(/&/g," ").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");}
function findLaw(id){for(const A of REGLIB)for(const it of A.items)if(lawId(it.t)===id)return {it,area:A.area};return null;}
function dealChip(id){const d=DEALS.find(x=>x.id===id);if(!d)return "";const h=d.headline||"";const t=h.length>44?h.slice(0,44)+"…":h;return `<span class="dealchip" data-deal="${id}" title="${h.replace(/"/g,'&quot;')}">${t}</span>`;}
function lawChip(id){const f=findLaw(id);if(!f)return "";return `<span class="lawchip" data-law="${id}">§ ${f.it.t}</span>`;}
/* A plain list of outside links, long lists folded. */
function linkList(rows,open){
  const li=x=>x.s&&x.s.url?`<li><a href="${x.s.url}" target="_blank" rel="noopener">${x.t}</a> <span>${x.s.name||""}</span>${(x.laws||[]).map(lawChip).filter(Boolean).join("")}</li>`:"";
  const all=rows.map(li).filter(Boolean);
  return `<ul class="outlinks">${all.slice(0,open).join("")}</ul>${all.length>open?`<details class="morelinks"><summary>Show ${all.length-open} more</summary><ul class="outlinks">${all.slice(open).join("")}</ul></details>`:""}`;
}
function renderRegulatory(){
  const items=REGITEMS.filter(r=>r.status!=="Commentary"),opinion=REGITEMS.filter(r=>r.status==="Commentary");
  const trackerCards=items.map(r=>{
    const src=(r.sources||[]).map(s=>`<div class="srcitem"><div class="st"><span class="snm">${s.name}</span>${s.official?`<span class="otag" title="${escA(TIP_OFFICIAL)}">OFFICIAL</span>`:''}<a class="sgo" href="${s.url}" target="_blank" rel="noopener">Open ↗</a></div><div class="sblurb">${s.blurb}</div></div>`).join("");
    return `<div class="regc">
      <div class="rt">${r.title}</div>
      <div class="rmeta"><span class="rpill">${r.reg}</span><span class="rpill">${r.status}</span><span class="rpill">${r.published?`Published ${r.published} · effective date: see notification`:`Effective: ${r.effective}`}</span>${r.deadline&&r.deadline!=="—"?`<span class="rpill dead">⏱ ${r.deadline}</span>`:""}</div>
      <div class="rlab">What it changes</div><p>${r.impact}</p>
      <div class="rlab">Action for your documents</div><p class="ract">${r.action}</p>
      <div class="rlab" style="margin-bottom:8px">Sources</div>${src||`<p>No source link is recorded for this item. Check the regulator’s own text before relying on it.</p>`}
      ${(r.deals&&r.deals.length)?`<div class="rlab">Connected deals</div><div class="lawrefs">${r.deals.map(dealChip).filter(Boolean).join("")}</div>`:(r.linkDeal?`<div class="rlab">Connected deal</div><div class="lawrefs">${dealChip(r.linkDeal)}</div>`:"")}
      ${(r.laws&&r.laws.length)?`<div class="rlab">Connected law</div><div class="lawrefs">${r.laws.map(lawChip).filter(Boolean).join("")}</div>`:""}
    </div>`;}).join("");

  const q=regQuery.trim().toLowerCase();
  const match=it=>!q||norm(it.t+" "+it.governs+" "+(it.amended||"")+" "+it.key.map(k=>k.s+" "+k.n).join(" ")).includes(norm(q));
  const areasHtml=REGLIB.map((A,ai)=>{
    const items=A.items.filter(match); if(!items.length)return "";
    const cards=items.map(it=>{
      const keys=it.key.map(k=>`<div class="keyrow"><span class="keys">${k.s}</span><span class="keyn">${k.n}</span></div>`).join("");
      const amd=it.amended?`<div class="lawamd"><b>Recently amended ·</b> ${it.amended}</div>`:"";
      const deals=(it.deals||[]).map(dealChip).filter(Boolean).join("");
      const off=(it.official||[]).map(o=>`<a class="sgo" href="${o.u}" target="_blank" rel="noopener">${o.l} ↗</a>`).join("  ·  ");
      const hasDetail=!!LAWDETAIL[lawId(it.t)];
      return `<div class="lawcard" data-law="${lawId(it.t)}"><div class="lt"><a class="hl" href="#/law/${lawId(it.t)}">${it.t}</a> <span class="lawopen" aria-hidden="true">${hasDetail?"Open full guide →":"Open →"}</span></div><div class="lg">${it.governs}</div>
        <div class="lawkeylbl">Key provisions</div>${keys}${amd}
        ${deals?`<div class="lawkeylbl">Applies to deals on the tracker</div><div class="lawrefs">${deals}</div>`:""}
        ${off?`<div class="lawkeylbl">Official source</div><div class="lawrefs">${off}</div>`:""}</div>`;}).join("");
    return `<div class="regarea" id="regarea-${ai}"><h3>${A.area}</h3><div class="ai">${A.intro}</div>${cards}</div>`;}).join("");
  const nav=REGLIB.map((A,ai)=>`<span class="chip" data-jump="regarea-${ai}">${A.area}</span>`).join("");
  const total=REGLIB.reduce((n,a)=>n+a.items.length,0);

  $("main").innerHTML=`<div class="vh"><h2>Regulatory Radar</h2><span class="sub">${items.length} developments with the change, the date and the action for your documents</span></div>${trackerCards}
    ${opinion.length?`<div class="sec"><h4>Recent commentary</h4><p>Opinion and analysis published elsewhere. We have not reviewed or summarised these pieces.</p>${linkList(opinion.map(r=>({t:r.title,s:(r.sources||[])[0],laws:r.laws})),12)}</div>`:""}
    <div class="vh" style="margin-top:26px"><h2>Regulatory Library</h2><span class="sub">${total} statutes &amp; regulations · cross-referenced to tracked deals</span></div>
    <div class="search" style="max-width:none;margin-bottom:13px"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#8b93a3" stroke-width="2.2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4"/></svg><input id="regq" type="search" aria-label="Search the regulatory library" placeholder="Search the library - e.g. QIP, Section 230, angel tax, Press Note 3, leverage cap…" value="${regQuery.replace(/"/g,'&quot;')}"></div>
    <div class="regnav">${nav}</div>
    ${areasHtml||'<div class="empty">No provisions match your search.</div>'}
    <div class="foot">A study &amp; checklist aid for transactional review - not legal advice. Always read the current text of the law and the latest amendments.</div>`;
  $("main").querySelectorAll(".lawcard[data-law]").forEach(c=>c.onclick=e=>{if(e.target.closest("a,[data-deal],.lawchip"))return;go({name:"law",id:c.dataset.law});});
  $("main").querySelectorAll(".lawchip[data-law]").forEach(n=>n.onclick=e=>{e.stopPropagation();go({name:"law",id:n.dataset.law});});
  $("main").querySelectorAll("[data-deal]").forEach(n=>n.onclick=e=>{e.stopPropagation();go({name:"deal",id:n.dataset.deal});});
  $("main").querySelectorAll(".lawrefs a").forEach(a=>a.onclick=e=>e.stopPropagation());
  $("main").querySelectorAll("[data-jump]").forEach(n=>n.onclick=()=>document.getElementById(n.dataset.jump)?.scrollIntoView({behavior:"smooth",block:"start"}));
  const ri=$("regq");
  if(ri){ri.oninput=e=>{regQuery=e.target.value;const m=$("main"),y=m.scrollTop,w=window.scrollY;renderRegulatory();
      const n=$("regq");n.focus({preventScroll:true});n.setSelectionRange(n.value.length,n.value.length);m.scrollTop=y;window.scrollTo(0,w);};}
}

/* ============================ LAW DETAIL ============================ */
function renderLaw(id){
  const found=findLaw(id); if(!found){go({name:"regulatory"});return;}
  const it=found.it, area=found.area, D=LAWDETAIL[id]||{};
  const provs=(D.provisions&&D.provisions.length)?D.provisions:it.key.map(k=>({s:k.s,t:"",d:k.n}));
  const provHtml=provs.map(p=>`<div class="lpro"><div class="lpro-s">${p.s}</div><div class="lpro-b">${p.t?`<b>${p.t}.</b> `:""}${p.d}</div></div>`).join("");
  const amds=(D.amendments&&D.amendments.length)?D.amendments:(it.amended?[{date:"Recent",t:"",d:it.amended}]:[]);
  const amdHtml=amds.length?`<div class="sec"><h4>Recent amendments - what changed for deals</h4>${amds.map(a=>`<div class="amdc"><div class="amdc-d">${a.date}</div><div class="amdc-b">${a.t?`<b>${a.t}.</b> `:""}${a.d}</div></div>`).join("")}</div>`:"";
  const play=(D.playbook&&D.playbook.length)?`<div class="sec"><h4>Transactional playbook · practical insights</h4><ul class="play">${D.playbook.map(x=>`<li>${x}</li>`).join("")}</ul></div>`:"";
  const pit=(D.pitfalls&&D.pitfalls.length)?`<div class="sec"><h4>Common pitfalls &amp; drafting points</h4><ul class="play pit">${D.pitfalls.map(x=>`<li>${x}</li>`).join("")}</ul></div>`:"";
  const cs=casesFor(id);
  const casesHtml=cs.length?`<div class="sec"><h4>Leading cases</h4>${cs.map(c=>`<div class="casec"><div class="case-n">${c.name} <span class="case-c">${c.cite}</span></div><div class="case-h">${c.held}</div></div>`).join("")}</div>`:"";
  const deals=(it.deals||[]).map(dealChip).filter(Boolean).join("");
  const off=(it.official||[]).map(o=>`<a class="doc" href="${o.u}" target="_blank" rel="noopener"><span class="di" aria-hidden="true">§</span>${o.l}<span style="margin-left:auto;color:var(--ink3)" aria-hidden="true">↗</span></a>`).join("");
  $("main").innerHTML=`
    <a class="back" href="#/regulatory">← Regulatory Library</a>
    <div class="dd">
      <div class="dd-head"><span class="rpill" style="background:var(--accent-soft);color:var(--accent)">${area}</span>${D.amendments&&D.amendments.length?'<span class="official">RECENTLY AMENDED</span>':''}</div>
      <h1>${it.t}</h1>
      <div class="lede">${D.overview||it.governs}</div>
      <div class="actbar"><button class="abtn" id="lawLink">Copy link</button></div>
      <div class="dd-grid">
        <div>
          <div class="sec"><h4>Provisions that matter in practice <span style="font-weight:500;text-transform:none;letter-spacing:0;color:var(--ink4)">(${provs.length})</span></h4>${provHtml}</div>
          ${amdHtml}
          ${play}
          ${pit}
          ${casesHtml}
        </div>
        <div>
          <div class="sec"><h4>At a glance</h4><div class="side-meta">
            <div class="mrow"><span class="mk">Area</span><span class="mv">${area}</span></div>
            <div class="mrow"><span class="mk">Governs</span><span class="mv" style="text-align:right">${it.governs.length>60?it.governs.slice(0,60)+"…":it.governs}</span></div>
            <div class="mrow"><span class="mk">Provisions</span><span class="mv">${provs.length} key</span></div>
            <div class="mrow"><span class="mk">Status</span><span class="mv">${amds.length?"Recently amended":"In force"}</span></div>
          </div></div>
          ${deals?`<div class="sec"><h4>Where it shows up · tracked deals</h4><div class="lawrefs" style="flex-direction:column;align-items:stretch;gap:7px">${deals}</div></div>`:""}
          <div class="sec"><h4>Read the law</h4>${off||'<div class="note">Official link in the library.</div>'}</div>
        </div>
      </div>
    </div>`;
  $("main").querySelectorAll("[data-deal]").forEach(n=>n.onclick=()=>go({name:"deal",id:n.dataset.deal}));
  $("lawLink")&&($("lawLink").onclick=()=>copyText(location.origin+location.pathname+"#/law/"+encodeURIComponent(id),"Link copied"));
}

/* ============================ MOVES ============================ */
let moveType="";
function moveFilter(types){return `<label class="mvf">Show <select class="tsel" id="mvType"><option value="">All moves</option>${Object.keys(types).map(t=>`<option ${t===moveType?"selected":""}>${t}</option>`).join("")}</select></label>`;}
function renderMoves(){
  const tcol={"GC appointment":["var(--teal)","var(--teal-soft)"],"Promotion":["var(--green)","var(--green-soft)"],"Lateral move":["var(--accent)","var(--accent-soft)"],"Update":["var(--slate)","var(--slate-soft)"]};
  function initials(m){const n=(m.who||m.org||m.headline||"").replace(/^(the\s+)/i,"").trim();const p=n.split(/\s+/).filter(Boolean);return ((p[0]||" ")[0]+(p[1]||" ")[0]).toUpperCase();}
  const rows=MOVES.filter(m=>!moveType||m.type===moveType).map(m=>{const [c,bg]=tcol[m.type]||tcol["Update"];return `<a class="moverow" href="${m.url}" target="_blank" rel="noopener">
    <span class="mv-avatar" style="background:${bg};color:${c}">${initials(m)}</span>
    <div class="mv-main"><div class="mv-who">${m.who||m.headline}</div>${m.who?`<div class="mv-what">${m.what}${m.org?` · <span style="color:var(--ink3)">${m.org}</span>`:""}</div>`:""}</div>
    <div class="mv-right"><span class="mtype" style="background:${bg};color:${c}">${m.type}</span><span class="mv-date">${m.date}</span></div></a>`;}).join("");
  $("main").innerHTML=`<div class="vh"><h2>People Moves</h2><span class="sub">${MOVES.length} reported partner moves, promotions and general counsel appointments</span>${moveFilter(tcol)}<span hidden></span></div>${rows}
    <div class="foot">Reported by the linked publication. Confirm with the firm before relying on a move.</div>`;
  $("mvType").onchange=e=>{moveType=e.target.value;renderMoves();$("mvType").focus();};
}

/* ============================ MARKET THEMES ============================ */
function renderTrends(){
  // Most collected items are opinion columns with no summary. Keep those as plain links.
  const blank=t=>!t.summary||/^(Market commentary|Unable to)/i.test(t.summary);
  const items=TRENDS.filter(t=>!/^Not a transactional/i.test(t.summary||""));
  const full=items.filter(t=>!blank(t)),links=items.filter(blank);
  const onLaw=links.filter(t=>(t.laws||[]).length),other=links.filter(t=>!(t.laws||[]).length);
  const cards=full.map(t=>{
    const src=(t.sources||[]).map(s=>`<a class="sgo" href="${s.url}" target="_blank" rel="noopener">${s.name} ↗</a>`).join("  ·  ");
    const deals=(t.deals||[]).map(dealChip).filter(Boolean).join("");
    const laws=(t.laws||[]).map(lawChip).filter(Boolean).join("");
    return `<div class="trendcard"><div class="tt">${t.title}</div><div class="tsum">${t.summary}</div>
      ${deals?`<div class="lawkeylbl">Connected deals</div><div class="lawrefs">${deals}</div>`:""}
      ${laws?`<div class="lawkeylbl">Connected law</div><div class="lawrefs">${laws}</div>`:""}
      <div class="lawkeylbl">Sources</div><div class="lawrefs">${src}</div></div>`;}).join("");
  $("main").innerHTML=`<div class="vh"><h2>Market Commentary</h2><span class="sub">Analysis and opinion published elsewhere, linked to the law it concerns</span></div>${cards}
    ${onLaw.length?`<div class="sec"><h4>On specific statutes</h4>${linkList(onLaw.map(t=>({t:t.title,s:(t.sources||[])[0],laws:t.laws})),20)}</div>`:""}
    ${other.length?`<div class="sec"><h4>General legal commentary</h4>${linkList(other.map(t=>({t:t.title,s:(t.sources||[])[0]})),20)}</div>`:""}
    <div class="foot">Titles are collected automatically. CorpLawTracker has not reviewed or endorsed the linked pieces.</div>`;
  $("main").querySelectorAll("[data-deal]").forEach(n=>n.onclick=()=>go({name:"deal",id:n.dataset.deal}));
  $("main").querySelectorAll("[data-law]").forEach(n=>n.onclick=()=>go({name:"law",id:n.dataset.law}));
}

/* ============================ PRECEDENT SEARCH ============================ */
let P={type:"",sector:"All Sectors",bucket:""};
function bucketOk(d,b){if(!b)return true;const cr=parseCr(d.value);if(b==="mega")return cr>=5000;if(b==="large")return cr>=1000&&cr<5000;if(b==="mid")return cr>0&&cr<1000;return true;}
function renderPrecedents(){
  const list=sortList(DEALS.filter(d=>(!P.type||d.type===P.type)&&(P.sector==="All Sectors"||d.sector===P.sector)&&bucketOk(d,P.bucket)));
  const typeOpts=`<option value="">Any type</option>`+Object.entries(TYPES).filter(([k])=>DEALS.some(d=>d.type===k)).map(([k,v])=>`<option value="${k}" ${P.type===k?"selected":""}>${v.label}</option>`).join("");
  const secOpts=SECTORS.map(s=>`<option ${P.sector===s?"selected":""}>${s}</option>`).join("");
  const bucketOpts=[["","Any value"],["mega","≥ ₹5,000 cr"],["large","₹1,000–5,000 cr"],["mid","< ₹1,000 cr"]].map(([v,l])=>`<option value="${v}" ${P.bucket===v?"selected":""}>${l}</option>`).join("");
  const card=d=>{const sx=structOf(d);return `<div class="card" data-deal="${d.id}"><div class="r1">${typeBadge(d)}${d.value&&d.value!=="—"?`<span class="tag val">${d.value}</span>`:""}<span class="tag">${d.sector}</span><span class="stage"><span class="sd" style="background:${ST(d.stage).c}"></span>${ST(d.stage).l}</span>${trustBadge(d)}<span style="margin-left:auto"></span>${cmpBtn(d)}${starBtn(d)}</div><h3>${dealLink(d)}</h3>${sx&&sx.consideration&&sx.consideration!=="—"?`<div class="sum"><b>Structure:</b> ${sx.consideration}</div>`:""}${d.firms.length?`<div class="firms"><b>Counsel:</b> ${counselLine(d)}</div>`:""}<div class="srcrow"><span class="stime">${d.time}</span></div></div>`;};
  $("main").innerHTML=`<div class="vh"><h2>Precedent Transactions</h2><span class="sub">${list.length.toLocaleString("en-GB")} records · choose two to four to compare side by side</span></div>
    <div class="frow three">
      <div class="fld"><label for="pcType">Deal type</label><select id="pcType">${typeOpts}</select></div>
      <div class="fld"><label for="pcSector">Sector</label><select id="pcSector">${secOpts}</select></div>
      <div class="fld"><label for="pcBucket">Deal size</label><select id="pcBucket">${bucketOpts}</select></div></div>
    <p class="note" style="margin-bottom:14px">Deal size uses the first disclosed figure. US dollar amounts are converted at a flat ₹83 for sorting only. Records without a figure appear only under “Any value”.</p>
    ${feedHtml(list,card,"No matching precedents. Widen the filters.")}`;
  $("pcType").onchange=e=>{P.type=e.target.value;renderPrecedents();$("pcType").focus();};
  $("pcSector").onchange=e=>{P.sector=e.target.value;renderPrecedents();$("pcSector").focus();};
  $("pcBucket").onchange=e=>{P.bucket=e.target.value;renderPrecedents();$("pcBucket").focus();};
  bindCards();initFeedLazy();
}

