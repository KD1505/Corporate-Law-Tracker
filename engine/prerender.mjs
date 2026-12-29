/* ============================================================================
   prerender.mjs - make CorpLawTracker crawlable.

   The dashboard is a client-rendered SPA: a non-executing fetch (Googlebot,
   Bing, LLM crawlers, social scrapers) sees only the shell. This script emits a
   real, static, server-rendered HTML layer from data.js so the content is
   indexable - without changing the interactive app:

     • /d/<deal-id>.html   - one crawlable page per deal (content + meta + JSON-LD + links)
     • /firm/<slug>.html   - one page per law firm (its mandates + league position)
     • /deals.html         - crawlable index of every deal (link hub)
     • /firms.html         - crawlable index of every firm (link hub)
     • sitemap.xml + robots.txt
     • injects a static snapshot of the latest deals into india.html's #main
       (between <!--PRERENDER-START--> / <!--PRERENDER-END-->). The SPA overwrites
       #main on load, so JS users get the live app; crawlers keep the static HTML.
       This is progressive enhancement (same content), NOT cloaking.

   Run AFTER build.mjs / reenrich.mjs so pages carry the latest enrichment.
   USAGE:  node prerender.mjs
   ============================================================================ */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { attachEvidenceDossier } from "./deal-evidence.mjs";
import { groupPossibleRelatedFilings, pairCrossListed, foldRepeats } from "./transaction-threads.mjs";
import { sanitiseDeal, dossierCounts } from "./quality.mjs";
import { CORRECTED_ON, CORRECTIONS as RECORD_CORRECTIONS } from "./corrections.mjs";
import { renderSitemap } from "./sitemap.mjs";
import { buildAcademy } from "./academy.mjs";
import { citeBlock, citeHead } from "./cite.mjs";
import { mast, foot, mastHead, indiaSearch, ukSearch } from "./mast.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Location-robust: find the repo root by locating data.js, whether this file
// sits in engine/ or at the repo root (guards against mis-placed copies).
function findRoot() {
  for (const c of [path.resolve(__dirname, ".."), path.resolve(__dirname), process.cwd(), path.resolve(process.cwd(), "..")]) {
    try { if (fs.existsSync(path.join(c, "data.js"))) return c; } catch {}
  }
  return path.resolve(__dirname, "..");
}
const ROOT = findRoot();
const SITE = "https://www.corplawtracker.com";
const HOME_SNAPSHOT = 40; // deals baked into the homepage HTML

/* ---- load data ---- */
function loadData() {
  const src = fs.readFileSync(path.join(ROOT, "data.js"), "utf8");
  const window = {}; new Function("window", src)(window);
  const data = window.CLT_DATA || {};
  // Preserve separately curated primary-source deals in SEO pages, sitemap,
  // split search index and on-demand detail records on every nightly rebuild.
  const curatedPath = path.join(ROOT, "data", "curated-deals.json");
  if (fs.existsSync(curatedPath)) {
    const curated = JSON.parse(fs.readFileSync(curatedPath, "utf8"));
    if (!Array.isArray(curated)) throw new Error("curated-deals.json must be an array");
    const curatedIds = new Set(curated.map(d => d.id));
    data.DEALS = [...curated, ...(data.DEALS || []).filter(d => !curatedIds.has(d.id))];
  }
  return data;
}
const MONTHS = { Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,Jul:6,Aug:7,Sep:8,Oct:9,Nov:10,Dec:11 };
const pdate = t => { const m = String(t||"").match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/); return m ? new Date(+m[3],MONTHS[m[2]]??0,+m[1]) : new Date(0); };
const esc = s => String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const strip = s => String(s||"").replace(/<[^>]+>/g,"");
const clamp = (s,n) => { s=strip(s).trim(); return s.length>n ? s.slice(0,n-1).replace(/\s+\S*$/,"")+"…" : s; };
const slug = s => String(s||"").toLowerCase().replace(/&/g,"and").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80);

const TYPE = { ma:"M&A / JV", ipo:"IPO / ECM", pe:"PE / VC", ibc:"IBC", reg:"Regulatory", bank:"Banking & Finance", lit:"Disputes" };
const STAGE = { rumoured:"Rumoured", announced:"Announced", review:"In regulatory review", completed:"Completed", filed:"Filed / open", ruling:"Ruling", inforce:"In force" };

const dealPath = d => `/d/${d.id}.html`;
const firmPath = n => `/firm/${slug(n)}.html`;
const dealFirms = d => [...new Set((d.firms||[]).map(f=>f.name).filter(Boolean))];

/* ---- shared shell ---- */
const navSection = u => /\/(d\/|deals\.html)/.test(u) ? "Deals" : /\/firms?[/.]/.test(u) ? "Law firms" : /\/filings\.html/.test(u) ? "Filings" : /\/changes\.html/.test(u) ? "Research changes" : "";
function page({ title, desc, canonical, jsonld, body, crumbs, noindex, edition="in", head="" }) {
  return `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="${noindex?"noindex,follow":"index,follow"}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${canonical}">
<meta property="og:site_name" content="CorpLawTracker"><meta property="og:image" content="${SITE}/brand/share.png">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta property="og:image:type" content="image/png">
<meta property="og:image:alt" content="CorpLawTracker — Legal and commercial intelligence">
<meta property="og:locale" content="en_IN">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${SITE}/brand/share.png">
<link rel="icon" type="image/png" sizes="96x96" href="/brand/favicon.png">
${jsonld?`<script type="application/ld+json">${JSON.stringify(jsonld)}</script>`:""}
<link rel="stylesheet" href="/shared/tokens.css?v=3">
<style>
:root{--ink:var(--clt-ink,#26353f);--ink2:var(--clt-muted,#53656e);--ink3:var(--clt-muted,#53656e);--line:var(--clt-line,#dce3e2);--accent:var(--clt-accent,#225c57);--soft:var(--clt-selected,#eaf2ef);--bg:var(--clt-paper,#f6f7f6)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.6 var(--clt-sans,system-ui,sans-serif)}
.wrap{max-width:960px;margin:0 auto;padding:28px 32px 20px}@media(max-width:780px){.wrap{padding:20px 16px 12px}}
.mark{width:26px;height:26px;background:var(--accent);border-radius:6px;flex:none}
.brand{font-weight:700;letter-spacing:-.01em;color:var(--accent);text-decoration:none;font-size:16px}
.brand span{color:var(--ink3);font-weight:500}
.crumbs{font-size:12.5px;color:var(--ink3);margin-bottom:14px}
.skiplink{position:absolute;left:8px;top:-44px;z-index:99;background:var(--accent);color:#fff;font-size:13px;font-weight:600;padding:9px 15px;border-radius:0 0 8px 8px;text-decoration:none;transition:top .16s ease}
.skiplink:focus{top:0}
main:focus{outline:none}
:focus-visible{outline:3px solid var(--clt-focus,#916217);outline-offset:2px;border-radius:3px}
.crumbs a{color:var(--ink2);text-decoration:none}
h1{font-family:var(--clt-serif);font-weight:450;font-size:clamp(28px,3.4vw,36px);line-height:1.18;letter-spacing:-.015em;margin:0 0 14px}
h2{font-family:var(--clt-serif);font-weight:500;font-size:22px;margin:30px 0 10px}
.meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 18px;font-size:12.5px;color:var(--ink2)}
.pill{display:inline-block;font:600 11px/1 -apple-system,sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#fff;background:var(--accent);padding:4px 8px;border-radius:4px}
.tag{color:var(--ink3)}.ok{color:var(--clt-positive,#24543d);font-weight:600}.rep{color:var(--clt-warning,#745518);font-weight:600}
.lead{font-size:16px;color:var(--ink);margin:0 0 18px}
.why{border-left:3px solid var(--accent);padding:6px 0 6px 15px;margin:0 0 20px;background:var(--soft);border-radius:0 6px 6px 0}
.why b{display:block;font:600 10px/1 sans-serif;letter-spacing:.09em;text-transform:uppercase;color:var(--accent);margin-bottom:6px;padding-top:6px}
.why span{display:block;padding-bottom:8px;padding-right:12px;color:#3a3f47;font-size:14.5px}
.kv{margin:0 0 18px;font-size:14px}.kv div{padding:6px 0;border-bottom:1px solid var(--line)}
.kv b{color:var(--ink3);font-weight:600;display:inline-block;min-width:120px}
.chips span{display:inline-block;font-size:12px;color:var(--ink2);background:#fff;border:1px solid var(--line);border-radius:20px;padding:3px 11px;margin:0 6px 6px 0}
ul.links{list-style:none;padding:0;margin:0}ul.links li{padding:7px 0;border-bottom:1px solid var(--line)}
table{border-collapse:collapse;width:100%;font-size:14px;margin:0 0 18px}caption{text-align:left;font-size:13px;color:var(--ink3);padding:0 0 6px}th,td{text-align:left;vertical-align:top;padding:9px 12px 9px 0;border-bottom:1px solid var(--line)}th{font-weight:600}
a{color:var(--accent)}a.card{text-decoration:none;color:inherit;display:block}
a.card:hover .ct{text-decoration:underline}
.ct{display:block;font-weight:600;color:var(--ink);line-height:1.45}.cs{display:block;font-size:13px;color:var(--ink3);margin-top:3px}
body{overflow-wrap:anywhere}ul.links li{content-visibility:auto;contain-intrinsic-size:auto 58px}
.finder{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;margin:0 0 8px}.finder label{font-size:13px;font-weight:600;grid-column:1/-1}
.finder input,.finder select{font:inherit;min-height:44px;padding:8px 12px;border:1px solid var(--clt-control,#75847f);border-radius:6px;background:#fff;color:var(--ink);min-width:0;width:100%}
.found{font-size:13px;color:var(--ink3);margin:0 0 12px}.more{font:inherit;font-weight:600;min-height:44px;padding:8px 18px;margin-top:18px;border:1px solid var(--clt-control,#75847f);border-radius:6px;background:#fff;color:var(--accent);cursor:pointer}
@media(max-width:620px){.finder{grid-template-columns:minmax(0,1fr)}.kv b{display:block}}
@media print{.crumbs,.cta,footer,.finder{display:none}body{background:#fff}}
.wrap:has(.record){max-width:1180px}.record{display:grid;grid-template-columns:minmax(0,1fr) 290px;gap:40px;align-items:start}.record-main>h2:first-child{margin-top:0}.glance{position:sticky;top:calc(var(--mast-height,105px) + 16px);background:#fff;border:1px solid var(--clt-card-line,#cbd5d8);border-top:3px solid var(--clt-brand,#16243f);border-radius:7px;padding:16px 18px;box-shadow:var(--clt-card-shadow)}.glance h2{margin:0 0 6px;font-size:20px}.glance dl{margin:0}.glance dl>div{padding:9px 0;border-top:1px solid var(--line)}.glance dt{font-size:12px;font-weight:600;color:var(--ink3)}.glance dd{margin:0;font-size:14px;font-weight:600}.glance small{font-weight:400;color:var(--ink3)}.glance .cta{display:block;margin:10px 0 0;text-align:center}.glance p{font-size:12.5px;margin:12px 0 0;color:var(--ink3)}
.cta.plain{background:#fff;color:var(--accent);border:1px solid var(--clt-control,#75847f)}.limits{margin:26px 0;border-block:1px solid var(--line);padding:12px 0}.limits summary{cursor:pointer;font-weight:600;min-height:28px}.limits ul{padding-left:20px;margin:0}.limits li{margin:4px 0}
@media(max-width:860px){.record{display:flex;flex-direction:column;align-items:stretch;gap:20px}.glance{position:static;order:-1}.glance dl{display:grid;grid-template-columns:1fr 1fr;gap:0 16px}}
.cta{display:inline-block;margin:22px 0 0;background:var(--accent);color:#fff;text-decoration:none;padding:11px 20px;border-radius:6px;font-weight:600;font-size:14px}

h1,h2{color:var(--clt-brand,#16243f)}
</style><script defer src="/shared/analytics.js?v=1"></script>${mastHead}${head}</head><body><a class="skiplink" href="#content">Skip to main content</a>${mast({edition,current:edition==="in"?navSection(canonical):"",search:edition==="in"?indiaSearch:ukSearch})}<div class="wrap">
${crumbs?`<nav class="crumbs" aria-label="Breadcrumb">${crumbs}</nav>`:""}
<main id="content" tabindex="-1">
${body}
</main>
</div>${foot(edition)}</body></html>`;
}

/* ---- deal page ---- */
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

/* Related records share counsel first, then sector and deal type; each one says why it is listed. */
function relatedTo(d, all, firms) {
  const out=[];
  for (const x of all) { if (x.id===d.id || x.quality?.kind!=="deal") continue;
    const shared=dealFirms(x).filter(f=>firms.includes(f)), sector=!!d.sector&&x.sector===d.sector, type=!!d.type&&x.type===d.type;
    if (!(shared.length || (sector&&type))) continue;
    out.push({x, s:Math.min(shared.length,2)*3+(sector?2:0)+(type?2:0), t:+pdate(x.time), why:[shared.length?"also "+shared.slice(0,2).join(" and "):"",sector?"same sector":"",type?"same deal type":""].filter(Boolean).join(", ")}); }
  return out.sort((a,b)=>b.s-a.s||b.t-a.t).slice(0,6);
}

function dealPage(d, all) {
  const firms = dealFirms(d);
  const why = clamp(d.implication, 600);
  const rel = relatedTo(d, all, firms);
  const verified = d.quality?.reviewed ? `<span class="ok">Reviewed against the documents</span>` : d.quality?.directOfficialFiling ? `<span class="ok">Official filing linked</span>` : `<span class="rep">Reported by the legal press</span>`;
  const known = v => v && v !== "—", first = (d.sources||[]).find(s=>s.official) || (d.sources||[])[0];
  const glance = [["Type",esc(TYPE[d.type]||d.type||"Deal")],known(d.value)?["Value",esc(d.value)]:null,STAGE[d.stage]?["Stage",esc(STAGE[d.stage])]:null,d.time?["Date",esc(d.time)]:null,d.sector?["Sector",esc(d.sector)]:null,
    firms.length?["Counsel named",firms.map(f=>`<a href="${firmPath(f)}">${esc(f)}</a>`).join(", ")]:null,["Evidence",verified]].filter(Boolean);
  const canonical = `${SITE}${dealPath(d)}`;
  const body = `
<h1>${esc(d.headline)}</h1>
${d.quality?.kind!=="deal"?`<p class="lead"><b>Disclosure archive · not counted as a separate transaction.</b> ${esc(d.quality?.reason||"Requires further research")}</p>`:""}
<p class="lead">${esc(clamp(d.detail||d.sum,700))}</p>
<div class="record"><div class="record-main">
${why?`<div class="why"><b>Why it matters</b><span>${esc(why)}</span></div>`:""}
${cltCuratedFacts(d)}
${(d.framework&&d.framework.length)?`<h2>Law to check</h2><ul class="links">${d.framework.map(f=>typeof f==="string"?{ref:f}:f).filter(f=>f&&f.ref).map(f=>`<li><b>${esc(f.ref)}</b>${f.note?`<span class="cs">${esc(f.note)}</span>`:""}</li>`).join("")}</ul><p class="cs">General review points, not legal advice. Check the current text against the facts of the matter.</p>`:""}
${d.evidenceDossier?.facts?.length && !d.transaction ? `<h2>What the documents show</h2><ul class="links">${d.evidenceDossier.facts.map(f=>`<li><b>${esc(f.label || "Documented fact")}</b>: ${esc(f.fact)} <a href="${esc(f.sourceUrl)}" rel="nofollow">Source</a> ${f.status?`(${esc(f.status)})`:""}</li>`).join("")}</ul>` : ""}
${(d.editorialCautions||[]).length?`<h2>Points to note</h2><ul class="links">${d.editorialCautions.map(c=>`<li>${esc(c)}</li>`).join("")}</ul>`:""}
${(d.possibleRelatedFilings||[]).length?`<h2>Possibly related filings</h2><p><b>Research lead, not a verified single transaction:</b> ${esc(d.relatedDisclosureCaution)}</p><ul class="links">${d.possibleRelatedFilings.map(f=>`<li><a href="/d/${encodeURIComponent(f.id)}.html">${esc(f.headline)}</a> · ${esc(f.time||"")}</li>`).join("")}</ul>`:""}
${(d.sources&&d.sources.length)?`<h2>Sources</h2><ul class="links">${d.sources.map(s=>`<li><a href="${esc(s.url)}" rel="nofollow">${esc(s.name)}</a>${s.official?" · official":""}</li>`).join("")}</ul>`:""}
${d.evidenceDossier && !d.transaction ? `<details class="limits"><summary>What this record does not confirm</summary><p>${esc(d.evidenceDossier.coverageStatement)}</p>${d.evidenceDossier.gaps?.length ? `<ul>${d.evidenceDossier.gaps.map(g=>`<li>${esc(g)}</li>`).join("")}</ul>` : ""}</details>` : ""}
${rel.length?`<h2>Related deals</h2><ul class="links">${rel.map(({x:r,why:w})=>`<li><a class="card" href="${dealPath(r)}"><span class="ct">${esc(r.headline)}</span><span class="cs">${esc(r.time||"")}${known(r.value)?" · "+esc(r.value):""} · ${esc(w)}</span></a></li>`).join("")}</ul>`:""}
${citeBlock({title:strip(d.headline),edition:"India",date:d.time||"undated",iso:pdate(d.time).getTime()?pdate(d.time).toISOString().slice(0,10):"",path:dealPath(d)},"The date is the date of the recorded event. ")}
</div><aside class="glance" aria-labelledby="glance-title"><h2 id="glance-title">Key facts</h2><dl>${glance.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
${first?`<a class="cta" href="${esc(first.url)}" rel="nofollow">${first.official?"Read the official filing":"Read the source"}</a>`:""}<a class="cta plain" href="/india.html#/deal/${encodeURIComponent(d.id)}">Save or compare in the dashboard</a>
<p><a href="${EMAIL_LIVE?`mailto:corrections@corplawtracker.com?subject=${encodeURIComponent("Source or factual correction: "+d.id)}&body=${encodeURIComponent("Deal: "+canonical+"\nPlease describe the correction and attach or link the primary evidence:")}`:esc(issueLink("Correction: "+d.id,"Page: "+canonical+"\nWhat is wrong:\nLink to the primary document:"))}" rel="noopener noreferrer">Report a factual error on this record</a>${EMAIL_LIVE?"":" (public form on GitHub)"}</p></aside></div>
`;
  const jsonld = { "@context":"https://schema.org", "@type":"NewsArticle", headline: strip(d.headline),
    datePublished: pdate(d.time).toISOString().slice(0,10), description: clamp(d.sum||d.detail,300), url: canonical,
    isAccessibleForFree:true, publisher:{ "@type":"Organization", name:"CorpLawTracker", url:SITE } };
  return page({ head:citeHead, noindex:d.quality?.kind!=="deal", title:`${strip(d.headline)} | CorpLawTracker`, desc:clamp(d.implication||d.sum||d.detail,300),
    canonical, jsonld, crumbs:`<a href="/india.html">India home</a> / <a href="/deals.html">Deals</a> / ${esc(clamp(d.headline,60))}`, body });
}

/* ---- firm page ---- */
const tally = (list, show=esc) => { const n=new Map(); for (const v of list) if (v) n.set(v,(n.get(v)||0)+1); return [...n].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,5).map(([v,c])=>`${show(v)} <small>${c}</small>`).join("<br>"); };
function firmPage(name, deals, rank, total) {
  const list = deals.slice().sort((a,b)=>pdate(b.time)-pdate(a.time));
  const canonical = `${SITE}${firmPath(name)}`;
  const body = `
<h1>${esc(name)}</h1>
<p class="lead">${deals.length===1?"One deal":deals.length+" deals"} in the India edition ${deals.length===1?"names":"name"} ${esc(name)} as counsel. Coverage is selective, so this is not a ranking or a measure of market share.</p>
<div class="record"><div class="record-main"><h2>Mandates</h2>
<ul class="links">${list.map(d=>`<li><a class="card" href="${dealPath(d)}"><span class="ct">${esc(d.headline)}</span><span class="cs">${esc(d.time||"")}${d.value&&d.value!=="—"?" · "+esc(d.value):""}${d.sector?" · "+esc(d.sector):""}</span></a></li>`).join("")}</ul>
</div><aside class="glance" aria-labelledby="glance-title"><h2 id="glance-title">At a glance</h2><dl>${[["Deal types",tally(deals.map(x=>TYPE[x.type]||x.type))],["Sectors",tally(deals.map(x=>x.sector))],["Most often alongside",tally(deals.flatMap(x=>dealFirms(x).filter(f=>f!==name)),f=>`<a href="${firmPath(f)}">${esc(f)}</a>`)]].filter(r=>r[1]).map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl><a class="cta plain" href="/india.html#/firm/${encodeURIComponent(name)}">Open in the dashboard</a></aside></div>
`;
  const jsonld = { "@context":"https://schema.org", "@type":"Organization", name, url:canonical,
    description:`${name} - ${deals.length} corporate-law mandates tracked by CorpLawTracker.` };
  return page({ noindex: deals.length < 5,
    title:`${name} - observed corporate mandates | CorpLawTracker`,
    desc:`${name}: ${deals.length} observed corporate mandates in the India edition. Source coverage is selective.`,
    canonical, jsonld, crumbs:`<a href="/india.html">India home</a> / <a href="/firms.html">Firms</a> / ${esc(name)}`, body });
}

/* ---- hub pages ---- */
/* Search over a long static list. Without JavaScript the whole list stays visible. */
const finder=(label,options)=>`<form class="finder" role="search" hidden><label for="find">${label}</label><input id="find" type="search" autocomplete="off" placeholder="Company, law firm or words from the title">${options.length?`<select id="kind" aria-label="Filter by type"><option value="">All types</option>${options.map(o=>`<option>${esc(o)}</option>`).join("")}</select>`:""}</form><p class="found" role="status"></p>`;
const finderScript=`<script>(function(){var f=document.querySelector(".finder");if(!f)return;f.hidden=false;f.onsubmit=function(e){e.preventDefault()};
var q=document.getElementById("find"),k=document.getElementById("kind"),s=document.querySelector(".found"),rows=[].slice.call(document.querySelectorAll("#list>li")),step=100,limit=step;
function n(t){return t.toLowerCase().replace(/\\s*&\\s*/g," and ").replace(/\\s+/g," ")}
var text=rows.map(function(r){return n(r.textContent)}),b=document.createElement("button");b.type="button";b.className="more";document.getElementById("list").after(b);
var p=new URLSearchParams(location.search);q.value=p.get("q")||"";if(k&&p.get("type"))k.value=p.get("type");if(k&&k.selectedIndex<0)k.selectedIndex=0;
function run(){var w=q.value.trim().split(/\\s+/).map(n).filter(Boolean),t=k?k.value:"",hits=0;rows.forEach(function(r,i){var ok=(!t||r.dataset.k===t)&&w.every(function(x){return text[i].indexOf(x)>=0});if(ok)hits++;r.hidden=!ok||hits>limit});
var left=Math.max(0,hits-limit);b.hidden=!left;b.textContent="Show more ("+left.toLocaleString("en-GB")+" remaining)";s.textContent=hits?hits.toLocaleString("en-GB")+(hits===1?" record":" records"):"No records match. Try fewer words.";
var u=new URLSearchParams();if(q.value.trim())u.set("q",q.value.trim());if(t)u.set("type",t);history.replaceState(null,"",location.pathname+(u.toString()?"?"+u:""))}
var d;q.oninput=function(){clearTimeout(d);d=setTimeout(function(){limit=step;run()},120)};if(k)k.onchange=function(){limit=step;run()};b.onclick=function(){var from=limit;limit+=step;run();var v=rows.filter(function(r){return !r.hidden})[from];if(v)v.querySelector("a").focus()};run()})()</script>`;
function dealsIndex(all) {
  const body = `<h1>Corporate transaction intelligence</h1><p class="lead">${all.length.toLocaleString("en-GB")} source-linked Indian transaction records, newest first. Most have not been checked by an editor. Routine notices are in the <a href="/filings.html">disclosure archive</a>.</p>
${finder("Search transactions",[...new Set(all.map(d=>TYPE[d.type]||d.type||""))].filter(Boolean).sort())}
<ul class="links" id="list">${all.map(d=>`<li data-k="${esc(TYPE[d.type]||d.type||"")}"><a class="card" href="${dealPath(d)}"><span class="ct">${esc(d.headline)}</span><span class="cs">${[TYPE[d.type]||d.type,d.time,d.value&&d.value!=="—"?d.value:"",dealFirms(d).slice(0,4).join(", ")].filter(Boolean).map(esc).join(" · ")}</span></a></li>`).join("")}</ul>${finderScript}`;
  return page({ title:"All tracked deals | CorpLawTracker", desc:`${all.length} source-linked Indian corporate transaction records, evidence-labelled.`,
    canonical:`${SITE}/deals.html`, crumbs:`<a href="/india.html">India home</a> / Deals`, body });
}
function filingsIndex(records) {
 const list=records.slice().sort((a,b)=>pdate(b.time)-pdate(a.time));
 const body=`<h1>Disclosure archive</h1><p class="lead">${list.length.toLocaleString("en-GB")} routine filings and announcements with too little detail to count as a transaction. They are kept so you can trace the original document.</p>${finder("Search disclosures",[])}<ul class="links" id="list">${list.map(d=>`<li><a class="card" href="${dealPath(d)}"><span class="ct">${esc(d.headline)}</span><span class="cs">${esc(d.time||"")} · ${esc(d.quality.reason)}</span></a></li>`).join("")}</ul>${finderScript}`;
 return page({title:"Corporate disclosure archive | CorpLawTracker",desc:"Unverified or routine exchange disclosures kept separate from transaction intelligence.",canonical:`${SITE}/filings.html`,crumbs:`<a href="/india.html">India home</a> / Disclosure archive`,body});
}
function changesPage(events) {
 const list=events.slice(0,100);
 const body='<h1>What changed in the research database?</h1>'
  +'<p class="lead">This log covers new and revised <b>CorpLawTracker records</b>. A changed record does not, by itself, prove a newly completed transaction or regulatory decision.</p>'
  +(list.length?'<ul class="links">'+list.map(x=>'<li><b>'+esc(new Date(x.date).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}))+'</b> · <a href="'+dealPath(x)+'">'+esc(x.headline)+'</a>'
    +'<div class="cs">'+x.changes.map(esc).join("; ")+'</div></li>').join('')+'</ul>':
   '<p>No material database-field changes have yet been recorded. The log begins when an earlier generated index is available for comparison.</p>');
 return page({title:"Research database updates | CorpLawTracker",
 desc:"Transparent chronological record of newly published and materially revised transaction intelligence records.",
 canonical:SITE+"/changes.html",crumbs:'<a href="/india.html">India home</a> / Research updates',body});
}

function firmsIndex(firms) {
  const body = `<h1>Law firms</h1><p class="lead">${firms.length} firms named as counsel in the tracked Indian corpus, ordered by observed mandate count. This is not a market-share or quality ranking.</p>
${finder("Search law firms",[])}<ul class="links" id="list">${firms.map((f,i)=>`<li><a class="card" href="${firmPath(f.name)}"><span class="ct">${esc(f.name)}</span><span class="cs">${f.deals.length} observed mandate${f.deals.length===1?"":"s"}</span></a></li>`).join("")}</ul>${finderScript}`;
  return page({ title:"Law firms - observed mandates | CorpLawTracker", desc:`${firms.length} Indian corporate law firms with observed mandates in the tracked corpus.`,
    canonical:`${SITE}/firms.html`, crumbs:`<a href="/india.html">India home</a> / Firms`, body });
}

/* ---- homepage snapshot (injected into #main) ---- */
function homeSnapshot(all) {
  const recent=all.filter(d=>pdate(d.time).getTime()<=Date.now()&&Date.now()-pdate(d.time).getTime()<15*864e5);
  const latest=(recent.length>=HOME_SNAPSHOT?recent:all.slice(0,HOME_SNAPSHOT*3)).sort((a,b)=>(b.score||0)-(a.score||0)).slice(0,HOME_SNAPSHOT).sort((a,b)=>pdate(b.time)-pdate(a.time));
  // NOTE: homepage snapshot links use the SPA hash route, which ALWAYS resolves even if
  // the static /d/ pages haven't been committed yet. Crawlers reach the static deal pages
  // via sitemap.xml and the /deals.html hub instead. This makes india.html safe to deploy
  // on its own - it can never produce a 404.
  const items = latest.map(d=>`<article style="padding:14px 0;border-bottom:1px solid var(--clt-line,#dce3e2)">
<a href="/india.html#/deal/${encodeURIComponent(d.id)}" style="text-decoration:none;color:var(--clt-ink,#26353f)"><h3 style="font:600 17px/1.3 Georgia,serif;margin:0 0 5px">${esc(d.headline)}</h3></a>
<div style="font-size:13px;color:var(--clt-muted,#53656e);margin-bottom:6px">${esc(TYPE[d.type]||d.type||"")} · ${esc(d.time||"")}${d.value&&d.value!=="—"?" · "+esc(d.value):""}${dealFirms(d).length?" · "+esc(dealFirms(d).slice(0,2).join(", ")):""}</div>
<p style="font-size:14px;color:var(--clt-ink,#26353f);margin:0">${esc(clamp(d.implication||d.sum||d.detail,220))}</p></article>`).join("");
  const jsonld = { "@context":"https://schema.org", "@type":"ItemList", name:"Latest Indian corporate deals | CorpLawTracker",
    itemListElement: latest.map((d,i)=>({ "@type":"ListItem", position:i+1, url:`${SITE}${dealPath(d)}`, name:strip(d.headline) })) };
  return `<!--PRERENDER-START--><section id="seo-snapshot" style="max-width:820px;margin:0 auto;padding:16px 4px">
<h1 style="font:600 22px/1.25 Georgia,serif;margin:0 0 4px">Source-linked corporate transaction intelligence for India</h1>
<p style="color:var(--clt-muted,#53656e);font-size:14px;margin:0 0 6px">Important transactions, named counsel where disclosed, and the evidence behind each claim. <a href="/deals.html">Transactions</a> · <a href="/filings.html">Disclosure archive</a> · <a href="/firms.html">Law firms</a>.</p>
${items}
<script type="application/ld+json">${JSON.stringify(jsonld)}</script></section>
<!-- Keep the source-linked snapshot visible until the live app replaces it. --><!--PRERENDER-END-->`;
}


/* ---- Governance pages (Red-Line 3 / Task 2.1) ----
   A partner must be able to find the operator, the editor, how to report an
   error, and what happens to their email - without asking anyone. These are
   generated so they are crawlable, not trapped in a modal. */
const EDITOR = "Kush Desai";                       // named, accountable editor
/* The domain has no mail (MX) record, checked 29 Dec 2026, so these addresses cannot receive
   mail. Set EMAIL_LIVE to true once a test message to each address has arrived. */
const EMAIL_LIVE = false;
const ISSUE = "https://github.com/KD1505/Corporate-Law-Tracker/issues/new";
const issueLink = (title,body) => `${ISSUE}?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
const PUBLIC_FORM = `<a href="${issueLink("Correction: ","Page address:\nWhat is wrong:\nLink to the primary document:").replace(/&/g,"&amp;")}" rel="noopener noreferrer">public correction form on GitHub</a>`;
const mailNote = EMAIL_LIVE ? "" : `<p><b>Our email addresses are not receiving messages yet.</b> Until they are, please use the ${PUBLIC_FORM}. It needs a free GitHub account and anyone can read it, so leave out personal or confidential information.</p>`;
const CONTACT = "editor@corplawtracker.com";
const CORRECTIONS = "corrections@corplawtracker.com";
const correctionRows = () => Object.entries(RECORD_CORRECTIONS).map(([id, c]) => {
  const d = publishedRecords.find(x => x.id === id);
  return d ? `<tr><td>${esc(CORRECTED_ON)}</td><td><a href="${dealPath(d)}">${esc(d.headline)}</a></td><td>${esc(c.wrong)}</td><td>${esc(strip(c.sum))} <a href="${esc(c.source.url)}" rel="nofollow">Source</a></td></tr>` : "";
}).join("");

function govPage(slug,title,desc,body){
  return { slug, html: page({ title:`${title} | CorpLawTracker`, desc,
    canonical:`${SITE}/${slug}.html`, edition:/^(about|contact|corrections|terms|privacy)$/.test(slug)?"uk":"in", crumbs:/^(about|contact|corrections|terms|privacy)$/.test(slug)?`<a href="/">Home</a> / ${esc(title)}`:`<a href="/india.html">India home</a> / ${esc(title)}`,
    body:`<h1>${esc(title)}</h1>${body}` }) };
}

function governancePages(all, firms, updated){
  const verified = all.filter(d=>d.quality?.reviewed).length;
  const official = all.filter(d=>d.quality?.directOfficialFiling).length;
  const pcto = all.length?Math.round(official/all.length*100):0;
  const dates = all.map(d=>pdate(d.time)).filter(d=>+d>0).sort((a,b)=>a-b);
  const range = dates.length?`${dates[0].toDateString().slice(4)} - ${dates[dates.length-1].toDateString().slice(4)}`:"—";

  return [
  govPage("about","About CorpLawTracker",
    "Who operates CorpLawTracker, what it tracks, and how it is built.",
    `<p class="lead">CorpLawTracker is an evolving legal and commercial intelligence service covering the United Kingdom and India. It records publicly reported transactions, counsel where attributed, source documents and the limitations of available evidence.</p>
     <h2>Who operates it</h2><p>CorpLawTracker is operated and edited by <b>${esc(EDITOR)}</b>. Editorial responsibility for verification decisions and corrections rests with the named editor.</p>
     <h2>Who it is for</h2><p>Legal candidates, students, transactional lawyers, in-house counsel, business-development teams and advisers researching deals, firms and regulatory developments in the UK and India.</p>
     <h2>How it is built</h2><p>The India edition structures publicly reported transactions and filings. The UK edition combines curated transaction dossiers and original commercial-awareness material with separate official-source discovery archives. Source-linked records do not imply complete document review. See the <a href="/#method">UK methodology</a> for UK coverage. Items are then classified against the verification standard set out in the <a href="/methodology.html">methodology</a>.</p>
     <h2>What it is not</h2><p>It is a research and current-awareness tool. It is <b>not legal advice</b>, and it is not a substitute for reading the primary filing and the current text of the law.</p>
     <p><a href="/contact.html">Contact</a> · <a href="/corrections.html">Report an error</a></p>`),

  govPage("contact","Contact",
    "How to reach CorpLawTracker, including corrections and editorial queries.",
    `<p class="lead">For editorial enquiries and corrections, use the addresses below. Please do not send confidential client information.</p>${mailNote}
     <h2>Editorial and general</h2><p><a href="mailto:${CONTACT}">${CONTACT}</a> - include a clear question and supporting public link.</p>
     <h2>Corrections</h2><p><a href="mailto:${CORRECTIONS}">${CORRECTIONS}</a> - please include the item URL and the primary document. See the <a href="/corrections.html">corrections policy</a>.</p>
     <h2>Editor</h2><p>${esc(EDITOR)}</p>`),

  govPage("methodology","Methodology & verification standards",
    "How items reach CorpLawTracker, what each verification label asserts, coverage scope and known gaps.",
    `<p class="lead">Our evidence tiers explain source coverage, not a guarantee that every fact has been manually audited.</p>
     <h2>What CorpLawTracker is</h2><p>A research database of Indian corporate transactions and regulation. Records are collected automatically each night from legal press and exchange feeds. Most have not been checked by an editor, and each one shows the evidence behind it.</p>
     <h2>Pipeline &amp; cadence</h2><p>An automated pipeline ingests Indian corporate-law trade press and regulator feeds nightly, deduplicates, structures each item, and links it to the statutes engaged. The "last run" date is the date of the last successful pipeline run. There is no intraday updating.</p>
     <h2>Document-reviewed case study</h2><p>An editor has independently cross-checked transaction-specific materials and recorded limitations; review is dated. This status never follows merely from a successful URL response.</p>
     <h2>Official filing linked</h2><p>At least one transaction-specific official filing URL is recorded. This is <b>not</b> a fact-by-fact validation of the summary. Source availability is separately monitored.</p>
     <h2>Summaries of exchange filings</h2><p>Many exchange records were summarised by software from the title of a filing, not from the document. Those records say so. We do not publish legal commentary or lists of statutes on them, and a notice that only names a type of event is kept in the <a href="/filings.html">disclosure archive</a> rather than counted as a deal.</p>
     <h2>Reported</h2><p>Sourced to credible trade press but a specific primary filing has not yet been matched. Treat as press-level reliability and open the source before relying on it.</p>
     <h2>OFFICIAL filing link</h2><p>The source points to a specific government, exchange, regulator or court disclosure; generic portals are excluded from corroboration. We verify claim-level accuracy separately.</p>
     <h2>Coverage &amp; known gaps</h2>
     <p>Corpus at last build: <b>${all.length.toLocaleString()}</b> transaction records · <b>${verified}</b> document-reviewed · <b>${pcto}%</b> carrying a specific official link · <b>${firms.length}</b> firms with attributed mandates · date range ${esc(range)}.</p>
     <p><b>Known gaps, stated plainly:</b> coverage is drawn from trade press and regulator feeds, so <b>firms that do not publicise mandates are systematically undercounted</b>. Private transactions with no filing obligation and no press release will not appear at all. Counsel attribution reflects what the source states; where a source names only one side, only that side is recorded. Exchange filings are ingested above a materiality threshold, so routine disclosures may be omitted.</p>
     <h2>Editorial responsibility</h2><p>Editor: <b>${esc(EDITOR)}</b>. Errors: <a href="/corrections.html">corrections policy</a>.</p>
     <h2>Limits</h2><p>Research and current-awareness only - <b>not legal advice</b>. Always read the primary filing and the current text of the law before advising.</p>`),

  govPage("corrections","Corrections",
    "CorpLawTracker's corrections policy and public corrections log. We do not silently edit.",
    `<p class="lead">We get things wrong. When we do, we fix the record and say so.</p>
     <p>Email <a href="mailto:${CORRECTIONS}">${CORRECTIONS}</a> with the item URL and the primary document. Please provide the original document and a concise explanation. Corrections are reviewed against available public evidence; no fixed turnaround is guaranteed.</p>${mailNote}
     <p>Substantive corrections made against a named document are recorded in the public log below. Automated research-record changes are separately recorded in <a href="/changes.html">Research changes</a>. These are different from corrections to factual errors.</p>
     <h2>Corrections log</h2>
     <table><caption>Published corrections</caption>
     <thead><tr><th scope="col">Date</th><th scope="col">Item</th><th scope="col">What was wrong</th><th scope="col">What it now says</th></tr></thead>
     <tbody>${correctionRows()}</tbody></table>`),

  govPage("coverage","Coverage & method",
    "What CorpLawTracker covers, how much is verified, and where the known gaps are.",
    `<p class="lead">Live coverage statistics, and an honest account of what is missing.</p>
     <h2>Corpus</h2>
     <table><caption>Coverage at last build</caption>
     <tbody>
     <tr><th scope="row">Items tracked</th><td>${all.length.toLocaleString()}</td></tr>
     <tr><th scope="row">Document-reviewed case studies</th><td>${verified.toLocaleString("en-GB")}</td></tr>
     <tr><th scope="row">Transaction-specific official document link</th><td>${official.toLocaleString()} (${pcto}%)</td></tr>
     <tr><th scope="row">Routine/low-information disclosures kept outside deal feed</th><td>${filingArchive.length.toLocaleString()}</td></tr>
     <tr><th scope="row">Firms with attributed mandates</th><td>${firms.length}</td></tr>
     <tr><th scope="row">Date range</th><td>${esc(range)}</td></tr>
     <tr><th scope="row">Last successful run</th><td>${esc(updated)}</td></tr>
     </tbody></table>
     <h2>Sources monitored</h2><p>Collected automatically: the public announcement feeds of NSE and BSE, notifications from the RBI, circulars, regulations and consultation papers from SEBI, and Bar & Bench trade reporting. <b>CCI, IBBI, MCA and NCLT are not monitored as feeds</b>; their documents appear only where a matter led us to them. We read each exchange feed when the site is rebuilt, normally once a night. The feeds list only the current day, so <b>most exchange announcements are not collected at present</b>. The tables below show what was read.</p>
     ${sourceTables()}
     <h2>Known gaps</h2>
     <p>These are real and we would rather state them than have you discover them:</p>
     <ul class="links">
       <li>Firms that do not publicise mandates are <b>systematically undercounted</b>. Any ranking here measures our coverage, not market share.</li>
       <li>Private transactions with no filing obligation and no press coverage do not appear.</li>
       <li>Counsel attribution reflects what the source states. Where only one side is named, only that side is recorded.</li>
       <li>Dual-listed companies often file the same announcement on both exchanges. We publish it once and cite both documents.</li>
       <li>An exchange record is marked completed only where the filing says so. Otherwise it is marked announced.</li>
       <li>Exchange filings are ingested above a materiality threshold; routine periodic disclosures may be omitted by design.</li>
     </ul>
     <p><a href="/methodology.html">Full methodology →</a></p>`),

  govPage("privacy","Privacy notice",
    "What CorpLawTracker collects, why, and how to exercise your rights.",
    `<p class="lead">Email subscription is not currently enabled. The public RSS brief does not require sign-up. Saved records, saved searches, followed-record snapshots, optional collection labels, tracked applications and learning progress may be stored locally in your browser. Following detects publication-record revisions on return; no server-side monitoring or email alerts are provided. This notice covers both the UK and India editions.</p>
     <h2>Who is responsible</h2><p>CorpLawTracker, operated by <b>${esc(EDITOR)}</b>. Contact: <a href="mailto:${CONTACT}">${CONTACT}</a>.</p>
     <h2>What we collect</h2><ul class="links"><li>No email is collected for the inactive brief subscription; a future email service will require updated notice and a functioning unsubscribe mechanism.</li><li>Standard server logs (IP address, user-agent) generated by our host in the ordinary course of serving the site.</li><li>Page-view counts through Vercel Web Analytics: the time, page path, referring page, approximate location, and browser, operating system and device type. We remove search terms, filters and other query details from the page address before it is sent. This analytics service sets no cookies. It recognises repeat page views using a hash created from the request, which Vercel says is discarded after 24 hours.</li></ul><p id="analytics-status" role="status"></p><p><button id="analytics-choice" type="button" hidden>Stop visit counting in this browser</button></p>
     <h2>Why, and on what basis</h2><p>To operate and secure the public site, understand which pages are useful, and respond to correspondence you initiate. Visit counting is off when your browser sends a Global Privacy Control or Do Not Track signal, or when you turn it off above. That choice is stored in your browser. No email brief subscription is currently active.</p>
     <h2>Who processes it</h2><p>Our hosting provider (Vercel) processes requests to serve the website and provides the page-view counts. If you email us, the email services used to transmit and receive that message may also process it.</p>
     <h2>How long we keep it</h2><p>Browser-stored preferences remain until you clear the site's stored data. Hosting logs are subject to the hosting provider's applicable retention arrangements. We have not published a fixed retention period for editorial correspondence.</p>
     <h2>Your rights</h2><p>You can contact us about access to, correction of or deletion of personal data, subject to applicable law. You can remove local preferences by clearing this site's stored data in your browser. Email <a href="mailto:${CONTACT}">${CONTACT}</a>.</p>${mailNote}
     <h2>International transfers</h2><p>Hosting and correspondence services may process data outside your country.</p>
     <h2>Grievances</h2><p>Email <a href="mailto:${CONTACT}">${CONTACT}</a> with your enquiry. Response times are not guaranteed.</p>`),

  govPage("terms","Terms of use",
    "Terms on which CorpLawTracker is made available, including limitation of reliance.",
    `<p class="lead">These terms cover the UK desk, the careers area and the India edition. By using the site you agree to them.</p>
     <h2>What the site is</h2><p>CorpLawTracker is a research, current-awareness and study tool. It is free to use at present. If a paid service is introduced, its price and terms will be shown before you buy, and nothing you use now will be charged for without your agreement.</p>
     <h2>Not legal, financial or careers advice</h2><p>Nothing here is advice, and using the site does not create a lawyer and client relationship. <b>Read the primary document and the current law before you act.</b> Listings and deadlines are set by employers and can change, so confirm them on the employer’s own page before you apply.</p>
     <h2>Accuracy</h2><p>We link facts to their sources and publish <a href="/corrections.html">corrections</a>. We do not promise that every record is complete, current or free from error. Labels such as “reported” describe the evidence we hold; they are not a guarantee.</p>
     <h2>What you may do</h2><p>You may read, print, download and quote reasonable extracts for study, teaching, journalism and professional work, with a link to the page. Do not republish the database as your own product, or copy it automatically at a rate that slows the site for others.</p>
     <h2>Other people’s material</h2><p>Headlines and short extracts identify and link to the original source. Rights in that material stay with its owners. To raise a concern, use the <a href="/contact.html">contact page</a>.</p>
     <h2>Information you save</h2><p>Saved deals, searches, notes and applications stay in your browser. Clearing browser data deletes them, so export anything you need to keep. See the <a href="/privacy.html">privacy notice</a>.</p>
     <h2>Our responsibility to you</h2><p>The site is provided as it is. We are not responsible for loss caused by relying on it without checking the source. Nothing in these terms limits liability that cannot be limited by law, or your rights as a consumer.</p>
     <h2>Changes</h2><p>We may update these terms. The current version is always on this page.</p>`)
  ];
}


/* ---- STAGE 1 of the data split (Task 1.3) -------------------------------
   Emits a lightweight search/filter index next to the existing data.js.
   data.js is left untouched, so the live app keeps working exactly as now.
   Stage 2 will switch the app to fetch this index instead of the 9.9 MB file.

   /data/index.json  - one compact row per deal: everything the feed, the
                       filters, the league table and search actually need.
                       Full prose (detail, timeline, docs) is deliberately
                       excluded; the deal page already carries it.          */
function writeDataIndex(all, firms, updated){
  const dir = path.join(ROOT, "data");
  fs.mkdirSync(dir, { recursive: true });
  const rows = all.map(d => ({
    id: d.id,
    u: dealPath(d),                                  // canonical page
    h: d.headline || "",
    s: clamp(d.sum || d.detail, 180),                // short summary only
    w: clamp(d.implication, 180) || undefined,       // why it matters
    t: d.type || "", g: d.geo || "", sec: d.sector || "",
    st: d.stage || "", v: d.value || "", d: d.time || "",
    i: d.imp || "", ver: d.quality?.reviewed ? 1 : 0, q: d.quality?.reviewStatus||"reported",
    off: d.quality?.directOfficialFiling ? 1 : 0,
    f: dealFirms(d),                                 // counsel
    sc: d.score || 0,
    fw: undefined, // full framework loads with the full deal JSON on demand
    // trimmed sources: name/url/official only. The feed needs these for the
    // verification chip and confidence meter; full prose lives in the per-deal file.
    src: (d.sources || []).slice(0,3).map(x => ({ n: x.name, u: x.url, o: x.official ? 1 : 0 }))
  }));
  // Append-only publication event log for meaningful deal-record changes.
  // Editorial record changes are labelled as such; do not imply a new transaction.
  const historyFile=path.join(dir,"deal-changes.json");
  const previousIndex=path.join(dir,"index.json");
  let previous=[],history=[];
  try{previous=JSON.parse(fs.readFileSync(previousIndex,"utf8")).deals||[];}catch{}
  try{history=JSON.parse(fs.readFileSync(historyFile,"utf8")).events||[];}catch{}
  if(previous.length){
    const old=new Map(previous.map(d=>[d.id,d]));
    const runDate=new Date().toISOString();
    const additions=[];
    for(const row of rows){
      const before=old.get(row.id);
      if(!before){additions.push({id:row.id,headline:row.h,date:runDate,kind:"record-added",changes:["New transaction record published"]});continue;}
      const changes=[];
      if(before.st!==row.st)changes.push("Recorded status changed: "+String(before.st||"unspecified")+" → "+String(row.st||"unspecified"));
      if(before.v!==row.v)changes.push("Reported consideration updated: "+String(before.v||"undisclosed")+" → "+String(row.v||"undisclosed"));
      if((before.f||[]).join("|")!==(row.f||[]).join("|"))changes.push("Named legal advisers updated");
      if((before.src||[]).map(x=>x.u).join("|")!==(row.src||[]).map(x=>x.u).join("|"))changes.push("Source document links updated");
      if((before.q||"")!==(row.q||""))changes.push("Evidence-review classification updated");
      if(changes.length)additions.push({id:row.id,headline:row.h,date:runDate,kind:"record-updated",changes});
    }
    const known=new Set(history.map(x=>x.date.slice(0,10)+"|"+x.id+"|"+x.changes.join("|")));
    history=[...additions.filter(x=>!known.has(x.date.slice(0,10)+"|"+x.id+"|"+x.changes.join("|"))),...history].slice(0,300);
  }
  fs.writeFileSync(historyFile,JSON.stringify({updatedAt:new Date().toISOString(),events:history,
    meaning:"This is an editorial record-change log. Changes do not necessarily represent new legal events or transaction milestones."},null,2)+"\n");
  const payload = {
    updated, count: rows.length,
    firms: firms.map(f => ({ n: f.name, c: f.deals.length, u: firmPath(f.name) })),
    deals: rows,
    // small collections carried whole - together these are a few KB
    moves: DATA.MOVES || [], reg: DATA.REGITEMS || [],
    commentary: DATA.COMMENTARY || [], trends: DATA.TRENDS || [],
    linkcheck: DATA.LINKCHECK || null
  };
  const out = path.join(dir, "index.json");
  fs.writeFileSync(out, JSON.stringify(payload));

  /* Per-deal records, fetched on demand when a card is opened. These carry the
     fields the index deliberately omits (detail, sources, docs, timeline,
     framework), so the detail view loses nothing while the initial payload
     stays small. ~4 KB each; only ever one is fetched at a time. */
  const ddir = path.join(dir, "deals");
  fs.mkdirSync(ddir, { recursive: true });
  let wrote = 0;
  for (const d of all) {
    fs.writeFileSync(path.join(ddir, `${d.id}.json`), JSON.stringify(d));
    wrote++;
  }
  // A record moved to the archive keeps its address, so its file must not keep the old text.
  for (const d of filingArchive) {
    const file = path.join(ddir, `${d.id}.json`);
    if (fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(d));
  }
  console.log(`  data/deals/: ${wrote} per-deal records`);
  const kb = (fs.statSync(out).size / 1024).toFixed(0);
  const srcKb = (fs.statSync(path.join(ROOT, "data.js")).size / 1024).toFixed(0);
  console.log(`  data/index.json: ${kb} KB for ${rows.length} deals (data.js is ${srcKb} KB)`);
  return { kb, srcKb };
}

/* ============================ MAIN ============================ */
const DATA = loadData();
const sanitised = (DATA.DEALS||[]).map(sanitiseDeal);
pairCrossListed(sanitised);
foldRepeats(sanitised);
const publishedRecords = sanitised.map(attachEvidenceDossier);
const filingArchive = publishedRecords.filter(d=>d.quality.kind!=="deal");
const auditStats = dossierCounts(publishedRecords);
const all = publishedRecords.filter(d=>d.quality.kind==="deal").sort((a,b)=>pdate(b.time)-pdate(a.time));
const candidateFilingThreads=groupPossibleRelatedFilings(publishedRecords);
fs.writeFileSync(path.join(ROOT,"data","related-filings.json"),JSON.stringify({updatedAt:new Date().toISOString(),candidates:candidateFilingThreads,disclaimer:"Candidate groupings by company/label/time only; not verified as one economic transaction."},null,2)+"\n");
console.log("possible related filing threads:",candidateFilingThreads.length);
console.log("quality gate: "+JSON.stringify(auditStats));
fs.mkdirSync(path.join(ROOT,"data"),{recursive:true});
fs.writeFileSync(path.join(ROOT,"data","filings.json"),JSON.stringify(filingArchive.map(d=>({id:d.id,headline:d.headline,time:d.time,reason:d.quality.reason,source:d.sources[0]?.url||""})))+"\n");

const dossierSummary = {
  generatedAt: new Date().toISOString(),
  totalDeals: all.length,
  rawRecords:publishedRecords.length,
  excludedFromDealFeed:filingArchive.length,
  primaryFilingLinked: all.filter(d=>d.evidenceDossier?.specificOfficialDocuments>0).length,
  documentaryCaseStudies: all.filter(d=>d.evidenceDossier?.depth==="Document-intensive case study").length,
  substantiveRecords: all.filter(d=>d.evidenceDossier?.depth==="Substantive source-linked record").length,
  officialLinkOnly: all.filter(d=>d.evidenceDossier?.depth==="Primary-filing linked record").length,
  pressLevel: all.filter(d=>d.evidenceDossier?.depth==="Reported-source record").length,
  quoteAuditedRecords: all.filter(d=>(d.research?.facts||[]).some(f=>!!f.evidenceSha256)).length,
  quoteAuditedFacts: all.reduce((n,d)=>n+(d.research?.facts||[]).filter(f=>!!f.evidenceSha256).length,0),
  editorialClaimReferencedRecords: all.filter(d=>d.quality?.reviewed&&(d.research?.facts||[]).length>0).length,
  editorialClaimReferences: all.reduce((n,d)=>n+(d.quality?.reviewed?(d.research?.facts||[]).length:0),0),
  statement: "A link to an official filing is not equivalent to a fact-by-fact audit. Only facts with cited source excerpts are marked quote-validated."
};
fs.mkdirSync(path.join(ROOT,"data"),{recursive:true});
fs.writeFileSync(path.join(ROOT,"data","research-status.json"),JSON.stringify(dossierSummary,null,2)+"\n");
console.log("research coverage:",JSON.stringify(dossierSummary));


// Conservative duplicate/exception review queue. Never auto-merge based on title
// similarity: the same company can make multiple legally distinct filings.
const dupGroups=new Map();
for(const d of publishedRecords){
 const normalized=String(d.headline||"").toLowerCase().replace(/&amp;/g,"&")
  .replace(/[^\p{L}\p{N}]+/gu," ").replace(/\s+/g," ").trim();
 if(normalized.length<24)continue;
 if(!dupGroups.has(normalized))dupGroups.set(normalized,[]);
 dupGroups.get(normalized).push(d);
}
const duplicates=[...dupGroups.entries()].filter(([,arr])=>arr.length>=2)
 .map(([normalized,arr])=>({headlineKey:normalized,count:arr.length,
   entries:arr.slice(0,15).map(d=>({id:d.id,headline:d.headline,time:d.time,
     kind:d.quality.kind,source:d.sources?.[0]?.url||""}))}))
 .sort((a,b)=>b.count-a.count).slice(0,350);
fs.writeFileSync(path.join(ROOT,"data","duplicate-review.json"),JSON.stringify({
 generatedAt:new Date().toISOString(),groups:duplicates,
 interpretation:"Potential duplicate titles, not confirmation of a common legal transaction. Editor must check parties, document dates, securities and separate milestone events before merging."},null,2)+"\n");
const qualityExceptions=[];
for(const d of publishedRecords){
 const reasons=[];
 if(d.quality.counselQuarantine?.length)reasons.push("Unverified purported legal adviser: "+d.quality.counselQuarantine.slice(0,3).join(", "));
 if(d.quality.kind==="needs-research")reasons.push(d.quality.reason);
 if(d.quality.kind==="deal"&&!d.quality.directOfficialFiling&&d.imp==="hi")reasons.push("High-impact record without a matched specific official filing");
 if(d.quality.kind==="deal"&&(d.sources||[]).length===0)reasons.push("No published source attached");
 if(reasons.length)qualityExceptions.push({id:d.id,headline:d.headline,
  kind:d.quality.kind,importance:d.imp||"lo",score:d.score||0,reasons});
}
qualityExceptions.sort((a,b)=>Number(b.kind==="deal")-Number(a.kind==="deal")||
  Number(b.importance==="hi")-Number(a.importance==="hi")||b.score-a.score);
fs.writeFileSync(path.join(ROOT,"data","editorial-review-queue.json"),JSON.stringify({
 generatedAt:new Date().toISOString(),
 totalExceptions:qualityExceptions.length,queued:Math.min(500,qualityExceptions.length),
 note:"A bounded editor review queue, not a claim that all flagged entries have been manually checked.",
 items:qualityExceptions.slice(0,500)},null,2)+"\n");
console.log("editorial QA:",duplicates.length,"possible duplicate title groups;",
 qualityExceptions.length,"source/counsel/research exceptions");

// firms aggregate
const firmMap = new Map();
for (const d of all) for (const f of dealFirms(d)) { if(!firmMap.has(f)) firmMap.set(f,[]); firmMap.get(f).push(d); }
const firms = [...firmMap.entries()].map(([name,deals])=>({name,deals})).filter(f=>f.name && f.deals.length)
  .sort((a,b)=>b.deals.length-a.deals.length);

// Publicly accessible source-repair queue: preserve flagged URLs instead of
// silently deleting evidence or assuming every failed automated request is a 404.
let linkReport={};
try{linkReport=JSON.parse(fs.readFileSync(path.join(ROOT,"engine","link-report.json"),"utf8"));}catch{}
const suspect=new Map();
for(const d of all){
 for(const s of [...(d.sources||[]),...(d.docs||[])]){
   const u=s.url;if(!u||linkReport.urls?.[u]?.status!=="dead")continue;
   const item=suspect.get(u)||{url:u,httpStatus:linkReport.urls[u]?.code||null,affectedRecords:[],maxPriority:0};
   if(item.affectedRecords.length<8)item.affectedRecords.push(d.id);
   item.maxPriority=Math.max(item.maxPriority,(d.score||0)+(d.quality?.reviewed?200:0));
   suspect.set(u,item);
 }
}
const repairQueue=[...suspect.values()].sort((a,b)=>b.maxPriority-a.maxPriority).slice(0,500);
fs.writeFileSync(path.join(ROOT,"data","link-repair-queue.json"),JSON.stringify({
 generatedAt:new Date().toISOString(),sourceCheckAt:linkReport.lastRun||null,
 flaggedURLs:suspect.size,queuedURLs:repairQueue.length,
 note:"Historical automated 404/410 observations require independent reconfirmation, especially on regulator websites.",
 items:repairQueue},null,2)+"\n");
console.log("link-repair queue:",suspect.size,"flagged unique URLs");
// write deal pages
const dDir = path.join(ROOT,"d"); fs.mkdirSync(dDir,{recursive:true});
for (const d of publishedRecords) fs.writeFileSync(path.join(dDir,`${d.id}.html`), dealPage(d, all));
// write firm pages
const fDir = path.join(ROOT,"firm"); fs.mkdirSync(fDir,{recursive:true});
// Remove obsolete generated firm pages: old aliases and non-law-firm entries
// must not remain indexable after being removed from the new league table.
const approvedFirmFiles=new Set(firms.map(f=>slug(f.name)+".html"));
for(const name of fs.readdirSync(fDir))if(name.endsWith(".html")&&!approvedFirmFiles.has(name))fs.unlinkSync(path.join(fDir,name));
firms.forEach((f,i)=>fs.writeFileSync(path.join(fDir,`${slug(f.name)}.html`), firmPage(f.name, f.deals, i+1, firms.length)));
// hubs
fs.writeFileSync(path.join(ROOT,"deals.html"), dealsIndex(all));
fs.writeFileSync(path.join(ROOT,"filings.html"), filingsIndex(filingArchive));
fs.writeFileSync(path.join(ROOT,"firms.html"), firmsIndex(firms));
// governance pages - operator, editor, corrections, coverage, privacy, terms
// What we managed to read, by source and by day, from the build's own receipts.
function sourceTables() {
  let h; try { h = JSON.parse(fs.readFileSync(path.join(ROOT,"data","source-health.json"),"utf8")); } catch { return ""; }
  const when = t => t ? new Date(new Date(t).getTime()+5.5*36e5).toISOString().replace("T"," ").slice(0,16)+" IST" : "Not recorded";
  const ex = (h.monitors||[]).filter(m=>Array.isArray(m.days));
  const rows = (h.monitors||[]).map(m=>`<tr><th scope="row">${esc(m.source)}</th><td>${esc(m.status)}${m.error?` (${esc(m.error)})`:""}</td><td>${m.lastSuccess?when(m.lastSuccess):"Not recorded"}</td></tr>`).join("");
  const cell = d => !d ? "Not recorded" : d.readThroughIST ? `${d.status==="read to close of day"?"Read to close of day":"Read to "+esc(d.readThroughIST)+" IST"}` : d.status==="failed"?"Could not be read":"Not collected";
  const days = ex[0]?.days?.map((d,i)=>`<tr><th scope="row">${esc(d.date)}</th>${ex.map(m=>`<td>${cell(m.days[i])}</td>`).join("")}</tr>`).join("")||"";
  return `<table><caption>Source status at the last build</caption><thead><tr><th scope="col">Source</th><th scope="col">Status</th><th scope="col">Last read</th></tr></thead><tbody>${rows}</tbody></table>`
   +(days?`<table><caption>Exchange announcements held, by day</caption><thead><tr><th scope="col">Day</th>${ex.map(m=>`<th scope="col">${esc(m.source)}</th>`).join("")}</tr></thead><tbody>${days}</tbody></table><p>Each exchange feed lists one day and restarts at midnight. Anything filed after the time shown was not collected, so a quiet day here is not proof of a quiet market. The same data is available as a <a href="/data/source-health.json">source report</a>.</p>`:"");
}

fs.writeFileSync(path.join(ROOT,"data","academy-updates.json"),JSON.stringify(buildAcademy(all,DATA.REGITEMS),null,1)+"\n");
const GOV = governancePages(all, firms, (DATA.UPDATED||"").replace(/^Updated\s+/,""));
writeDataIndex(all, firms, DATA.UPDATED || "");
try{fs.writeFileSync(path.join(ROOT,"changes.html"),changesPage(JSON.parse(fs.readFileSync(path.join(ROOT,"data","deal-changes.json"),"utf8")).events||[]));}catch(e){console.warn("changes hub failed: "+e.message);}
for (const g of GOV) fs.writeFileSync(path.join(ROOT, g.slug + ".html"), g.html);

// Real machine-readable RSS brief; no claim of email delivery.
const briefItems=all.slice(0,40);
const rss=(x)=>esc(String(x||"")).replace(/'/g,"&apos;");
const rssDoc='<?xml version="1.0" encoding="UTF-8"?>\n'
 +'<rss version="2.0"><channel><title>CorpLawTracker · Indian Corporate Deals</title>'
 +'<link>'+SITE+'/</link><description>Indian corporate transaction research with source links. Not legal advice.</description>'
 +'<language>en-in</language><lastBuildDate>'+new Date().toUTCString()+'</lastBuildDate>'
 +briefItems.map(d=>'<item><title>'+rss(d.headline)+'</title><link>'+SITE+dealPath(d)
   +'</link><guid isPermaLink="true">'+SITE+dealPath(d)+'</guid><pubDate>'+pdate(d.time).toUTCString()+'</pubDate>'
   +'<description>'+rss(clamp(d.implication||d.sum||d.detail,360))+'</description></item>').join('')
 +'</channel></rss>\n';
fs.writeFileSync(path.join(ROOT,"brief.xml"),rssDoc);
// Publishing should remain honest even if telemetry has never run.
const healthPath=path.join(ROOT,"data","source-health.json");
if(!fs.existsSync(healthPath))fs.writeFileSync(healthPath,JSON.stringify({
 asOf:new Date().toISOString(),
 monitors:[{source:"BSE / NSE",status:"monitor check not reported"},
 {source:"RBI / PIB RSS",status:"best-effort fetch; no per-source receipt audited"},
 {source:"SEBI / CCI / IBBI / MCA / NCLT",status:"not comprehensively monitored"}],
 limitations:["Build success is not proof of full market coverage." ]},null,2)+"\n");

// sitemap + robots
const urls = [ `${SITE}/`, `${SITE}/india.html`, `${SITE}/deals.html`, `${SITE}/filings.html`, `${SITE}/changes.html`, `${SITE}/firms.html`, `${SITE}/academy.html`,
  ...GOV.map(g=>`${SITE}/${g.slug}.html`),
  ...all.map(d=>`${SITE}${dealPath(d)}`), ...firms.filter(f=>f.deals.length>=5).map(f=>`${SITE}${firmPath(f.name)}`) ];
fs.writeFileSync(path.join(ROOT,"sitemap.xml"), renderSitemap(urls));
fs.writeFileSync(path.join(ROOT,"robots.txt"),
  `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\nSitemap: ${SITE}/uk/sitemap.xml\n`);

// inject homepage snapshot between markers in india.html
const idxPath = path.join(ROOT,"india.html");
let idx = fs.readFileSync(idxPath,"utf8");
const snap = homeSnapshot(all);
idx=idx.replace(/<span id="updated">[^<]*<\/span>/,'<span id="updated">'+esc(DATA.UPDATED||"Date not confirmed")+'</span>');
const re = /<!--PRERENDER-START-->[\s\S]*?<!--PRERENDER-END-->/;
let idxChanged = false;
if (re.test(idx)) { idx = idx.replace(re, snap); idxChanged = true; }
else console.warn("prerender: PRERENDER markers not found in india.html - homepage snapshot NOT injected.");

/* Cache-bust the app bundle.
   app1..app6.js are served with a one-hour max-age, and the loader in
   india.html requests them at a fixed "?v=N". That meant a code change stayed
   invisible to anyone with a warm cache until the hour expired. Stamping the
   token on every run ties the URL to the deploy, so a new build is always
   picked up immediately and an unchanged one still caches normally. */
const stamp = new Date().toISOString().replace(/[-:TZ.]/g,"").slice(0,14) + "-" + all.length;
const vre = /(fetch(?:Bounded)?\(f\+"\?v=)[^"]*(")/;
if (vre.test(idx)) {
  const next = idx.replace(vre, `$1${stamp}$2`);
  if (next !== idx) { idx = next; idxChanged = true; }
  console.log(`prerender: app cache token set to ${stamp}`);
} else console.warn("prerender: app version token not found in india.html - app cache NOT busted.");

if (idxChanged) fs.writeFileSync(idxPath, idx);

console.log(`prerender: ${all.length} deal pages, ${firms.length} firm pages, ${GOV.length} governance pages, hubs, sitemap (${urls.length} urls), robots. Homepage snapshot: ${re.test(fs.readFileSync(idxPath,"utf8"))?"injected":"MISSING"}.`);
