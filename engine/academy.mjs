/* Live material for the India Academy, built from the same cleaned records as the
   public pages. It states only what a record holds: no invented legal consequence,
   and no view of a firm's size, rank or strengths. */
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const when = t => { const m = String(t||"").match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\s+(\d{4})/), i = m ? MONTHS.indexOf(m[2]) : -1; return i < 0 ? 0 : Date.UTC(+m[3], i, +m[1]); };
const strip = s => String(s||"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
const firmsOf = d => [...new Set((d.firms||[]).map(f=>f.name).filter(Boolean))];
const slug = s => String(s||"").toLowerCase().replace(/&/g,"and").replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,80);
export const TYPE_LABEL = { ma:"M&A / JV", ipo:"IPO / ECM", pe:"PE / VC", ibc:"Insolvency", reg:"Regulatory", bank:"Banking & Finance", lit:"Disputes" };

/* Open questions that hold for any deal of the type, so none asserts a fact about the deal. */
export const PROMPTS = {
  ma: "What is being bought: shares, a business or assets? Which approvals would you check first, and what could stop the deal between signing and closing?",
  pe: "Does the money go to the company or to selling shareholders? Which investor rights would you expect to negotiate, and where must they be recorded?",
  ipo: "Who receives the proceeds, the company or its shareholders? Which route was used, and why might the issuer have preferred it?",
  bank: "What does the money pay for, and what would the lender want as security? What changes if the lender or the currency is foreign?",
  ibc: "Which stage of the insolvency process is this? Who decides next, and what is left for them to decide?",
  reg: "Who is caught by this, from when, and which document or approval on a live deal would change?",
  lit: "What was decided, and what remains open? How would you explain the practical effect to a client in two sentences?"
};

/* Finish on a whole sentence. Source text can be cut off mid-word. */
export function wholeSentences(text, max = 340) {
  const s = strip(text); let out = "";
  for (const m of s.matchAll(/.+?[.!?](?=\s+[A-Z“"‘(]|$)/g)) { if (/\b(?:Rs|Ltd|Pvt|No|Mr|Ms|Dr|Inc|Co|vs?|M\/s)\.$/.test(m[0]) || out.length + m[0].length > max) break; out += m[0]; }
  return out.trim();
}

const GENERIC = /^New \S+ issuance|^Commentary on a regulatory/i;

export function buildAcademy(deals, regulation, now = Date.now()) {
  const day = 864e5, recent = deals.filter(d => d.type !== "reg" && firmsOf(d).length && d.value && d.value !== "—" && when(d.time) && now - when(d.time) <= 60*day && when(d.time) <= now + day)
    .map(d => ({ d, text: wholeSentences(d.detail || d.sum) })).filter(x => x.text.length >= 80)
    .sort((a,b) => (b.d.score||0) - (a.d.score||0) || when(b.d.time) - when(a.d.time));
  // At most two of a type, so the list covers different kinds of work.
  const count = {}, picked = [];
  for (const x of recent) { const t = x.d.type; if ((count[t]||0) >= 2) continue; count[t] = (count[t]||0)+1; picked.push(x); if (picked.length === 6) break; }
  const byFirm = new Map();
  for (const d of deals) for (const f of firmsOf(d)) { if (!byFirm.has(f)) byFirm.set(f, []); byFirm.get(f).push(d); }
  const tally = list => { const n = new Map(); for (const v of list) if (v) n.set(v, (n.get(v)||0)+1); return [...n].sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0])).slice(0,4); };
  const firms = [...byFirm].filter(([,l]) => l.length >= 5).sort((a,b) => a[0].localeCompare(b[0], "en")).map(([name, list]) => ({
    name, path: `/firm/${slug(name)}.html`, records: list.length,
    types: tally(list.map(d => TYPE_LABEL[d.type] || "")), sectors: tally(list.map(d => d.sector)),
    deals: list.slice().sort((a,b) => when(b.time) - when(a.time)).slice(0,6).map(d => ({ headline: strip(d.headline), date: d.time, value: d.value && d.value !== "—" ? d.value : "", type: TYPE_LABEL[d.type] || "Deal", path: `/d/${d.id}.html` }))
  }));
  const rules = (regulation||[]).filter(r => r.published && when(r.published) && now - when(r.published) <= 90*day && (r.sources||[]).some(s => s.official && s.url))
    .sort((a,b) => when(b.published) - when(a.published)).slice(0,8)
    .map(r => ({ title: strip(r.title), regulator: r.reg, date: r.published, source: r.sources.find(s => s.official && s.url).url, note: GENERIC.test(r.impact||"") ? "" : wholeSentences(r.impact, 220) }));
  return {
    updated: new Date(now).toISOString().slice(0,10),
    deals: picked.map(({ d, text }) => ({ headline: strip(d.headline), date: d.time, type: TYPE_LABEL[d.type] || "Deal", value: d.value, firms: firmsOf(d).slice(0,4), summary: text, question: PROMPTS[d.type] || PROMPTS.ma, path: `/d/${d.id}.html` })),
    rules, firms
  };
}
