// Law-firm press reports: publish the facts, not the article. One sentence states the deal;
// the advisers and whom each acted for are held as data; the link goes to the report.
// Status and value are read from that sentence. The stored record is left as it is.
import { sentences } from "./record-text.mjs";

// Firms that a report itself describes as having advised, in the form it uses.
export const PRESS_FIRMS = ["Hogan Lovells Cadwalader","Luthra and Luthra","Touchstone Partners","IC RegFin Legal","Aequitas","Dua Associates",
  "Duane Morris & Selvam","Fox & Mandal","Phoenix Legal","GameChanger Law Advisors","Verist Law","Antares Legal","Resolüt Partners","Krishnamurthy & Co",
  "Sarvaank Associates","C&S Partners","Lex Consult","Mindspright Legal","Cooley","ThinkLaw","Anoma Legal","Morrison Foerster","Eversheds Sutherland",
  "Clove Legal","River Law","Chandhiok & Mahajan","KNM & Partners","Synapse","LexStart","AMM Law Offices","CMJ Law Offices","Begur & Partners","Aretha Legal",
  "Herbert Smith Freehills Kramer","Baker McKenzie","Nilaya Legal","S&T Legal","King Stubb & Kasiva","Ikigai Law","M. T. Miskita & Co","Kaizen Law","AMR Law",
  "Metalegal","Slaughter and May","EVA Law","Stratage Law Partners","Elarra Law Offices","MV Kini","Samisti Legal","Lakshmikumaran & Sridharan","Solicis Lex",
  "Mayer Brown","T&R Law Offices","Quadra Legal","Noerr","TRD Associates","Pioneer Legal","Emerge Legal","Goodwin","Troutman Pepper Locke","Paul Weiss",
  "Avisen Legal","Dhir & Dhir Associates","DFDL","Macfarlanes","Parinam Law Associates","Xander Law Associates","Khimani & Associates","Ascendus Law Partners",
  "Collyer Law","Lexapar","Watson Farley & Williams","Hengeler Mueller","Lowenstein Sandler","Addleshaw Goddard","Rise Legal","TMT Law Practice","Sarthak Advocates",
  "Alpha Legal Consultants","Marga Law","First Principles Law","Sidebar","Kanga & Co","Desai & Diwanji","Argus Partners","Anagram Partners"];
// Short forms and variants, matched as written.
const VARIANTS = { "CAM": "Cyril Amarchand Mangaldas", "SAM": "Shardul Amarchand Mangaldas", "ELP": "Economic Laws Practice", "AZB": "AZB & Partners", "Khaitan": "Khaitan & Co",
  "Saraf": "Saraf and Partners", "Saraf & Partners": "Saraf and Partners", "Luthra": "Luthra and Luthra", "Bharucha": "Bharucha & Partners", "K Law": "Krishnamurthy & Co",
  "Latham": "Latham & Watkins", "S&R": "S&R Associates", "Argus": "Argus Partners", "DSK": "DSK Legal", "Kanga & Company": "Kanga & Co", "GameChanger Law": "GameChanger Law Advisors",
  "Fox Mandal": "Fox & Mandal", "Baker & McKenzie": "Baker McKenzie", "Baker Mckenzie": "Baker McKenzie", "HSF Kramer": "Herbert Smith Freehills Kramer", "LKS": "Lakshmikumaran & Sridharan",
  "Thinklaw": "ThinkLaw", "Xander Law": "Xander Law Associates", "Stratage Law": "Stratage Law Partners", "BEGUR & PARTNERS": "Begur & Partners", "JSA Advocates & Solicitors": "JSA",
  "Duane Morris": "Duane Morris & Selvam", "Crawford Bayley": "Crawford Bayley & Co", "VERTICES PARTNERS": "Vertices Partners", "Agram": "Agram Legal", "Talwar Thakore & Associates": "TT&A", "IndusLaw": "CMS INDUSLAW", "INDUSLAW": "CMS INDUSLAW" };
const HEADLINE_ONLY = new Set(["CAM", "SAM", "ELP", "AZB", "Khaitan", "Saraf", "Luthra", "Bharucha", "Latham", "S&R", "Argus", "DSK", "LKS", "Agram"]);
const rx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const alternation = (names) => [...names].sort((a, b) => b.length - a.length).map(rx).join("|");
const plain = (s) => String(s || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const VERB = "(?:(?:has|have|had|also|is|are)\\s+)*(?:advised|advising|assisted|assisting|represented|representing|acted\\s+(?:as\\s+[^.]{0,60}?(?:counsel|advis[eo]rs?)\\s+(?:to|for)|for|on behalf of)|acting\\s+(?:as\\s+[^.]{0,60}?(?:counsel|advis[eo]rs?)\\s+(?:to|for)|for))";
const SUFFIX = "(?:\\s*(?:& Co\\b\\.?|LLP|Partners|Attorneys|\\([^)]{1,20}\\)|,?\\s*(?:Law Offices(?: India)?|Advocates(?: (?:&|and) Solicitors)?)))*";

export function firmMatcher(verified) {
  const all = new Map([...verified, ...PRESS_FIRMS].map((n) => [n, n]));
  for (const [k, v] of Object.entries(VARIANTS)) all.set(k, v);
  const body = [...all.keys()].filter((n) => !HEADLINE_ONLY.has(n));
  const B = "(?<![\\w&])", E = "(?![\\w])";
  return { all, head: new RegExp(`${B}(?:${alternation(all.keys())})${E}`, "g"),
    advised: new RegExp(`${B}(${alternation(body)})${SUFFIX},?\\s+${VERB}\\s+([^.;]*?(?:\\b(?:Ltd|Pte|Pvt|Inc|Co|Corp|p\\.l\\.c|A|N)\\.[^.;]*?)*)(?=\\s+(?:on|in|with|regarding|through|throughout|during|as per|as to|for the|for this|by)\\b|[,.;]|$)`, "g") };
}
const HEAD_VERB = /\b(?:acts?|acting|advises?|advised|advising|assists?|represents?|lays|guides|facilitates|connects|secures|help)\b/i;
export function pressAdvisers(d, m) {
  const out = new Map(), headline = plain(d.headline), cut = headline.search(HEAD_VERB);
  const tail = headline.match(/;\s*([^;]*\badvis\w*|advises? [^;]*)$/i);
  const named = (cut > 0 ? headline.slice(0, cut) : "") + " ; " + (tail ? tail[1] : "");
  for (const x of named.matchAll(m.head)) out.set(m.all.get(x[0]), "");
  for (const x of plain(d.detail).matchAll(m.advised)) {
    const name = m.all.get(x[1]), who = x[2].replace(/\s+/g, " ").replace(/^(?:the|its)\s+(?=[A-Z])/, "").replace(/^and (?:advised|assisted|represented) /, "").replace(/\s+(?:which|who|that)\s.*$/, "").replace(/\s+(?:i|e)$/, "").trim()
      + (/^,\s*(?!(?:Inc|LLC|LLP|L\.P)\b)[A-Z]/.test(plain(d.detail).slice(x.index + x[0].length)) ? " and others" : "");
    // A client is a name or a described party, not a clause.
    if (who.length > 1 && who.length <= 110 && /[A-Z]|\b(?:company|lenders?|lead managers?|promoters?|investors?|sellers?|shareholders?|issuer|founders?)\b/.test(who) && !out.get(name)) out.set(name, who);
    else if (!out.has(name)) out.set(name, "");
  }
  return out;
}

const CLOSED = /\b(?:has|have)\s+(?:successfully\s+|also\s+)?(?:raised|acquired|completed|closed|sold|listed|merged|allotted)\b|\b(?:has|have) made an? (?:\d[\d.]*% )?(?:acquisition|sale|investment)\b/i;
const OPEN = /\bpropos\w+|\bset to\b|\bto be (?:completed|acquired)\b|\bagreed to\b|\bwill\b|\bsubject to\b|\bexecuted binding\b|\bfiled\b/i;
const COURT = /\b(?:court|tribunal|judg(?:e)?ment|ruling|NCLT|NCLAT|appellate|arbitra\w+|quash\w*|held that|telegraph act)\b/i;
export function pressStage(stage, lead, headline = "") {
  if (/\bproposed\b[^.]{0,40}\bIPO\b/i.test(headline) && !CLOSED.test(lead)) return "filed";
  if (CLOSED.test(lead) && !OPEN.test(lead)) return "completed";
  if (stage === "completed" && /\bsanctioned\b/i.test(lead)) return "announced";
  if (stage === "ruling" && !COURT.test(lead)) return "announced";
  return stage;
}

// Values that the report states for something other than this deal, or states two ways.
export const VALUE_FIXES = {
  "saraf-and-partners-advises-brookfield-business-corporation-on-the-india-carve-out-and-restructuring-of-multiplex-group": { value: "—", note: "The $650 million in the report is the price of the global Multiplex sale, not of the Indian restructuring." },
  "dsk-legal-advises-symbio-on-20-million-fundraise": { value: "—", note: "The report gives $20 million in its headline and $30 million in its text, so no value is shown." },
  "khaitan-co-advises-on-vedantas-demerger-into-4-entities": { value: "—", note: "Market capitalisation and enterprise value are not a price for the demerger, so no value is shown." },
  "cms-induslaw-acts-on-axis-finance-45-million-ncd-issuance": { value: "$45 mn" },
  "cms-induslaw-acts-on-axis-finance-41-million-ncd-issuance": { value: "$41.75 mn" },
  "khaitan-co-jsa-act-on-iifl-finance-updating-its-1-billion-global-medium-term-note-programme": { value: "$1 bn", note: "The value is the size of the note programme, not an amount raised." },
  "alpha-legal-consultants-lays-legal-groundwork-for-sentraforge-ais-22634-crore-sovereign-ai-factory-in-odisha": { value: "—", note: "₹22,634 crore is the planned project cost, not the price of a transaction." },
  "khaitan-co-trilegal-act-on-spr-auto-technologies-1000-crore-qip": { value: "₹1,000 cr" },
};

// Records whose status, value and named advisers were read against the source text we hold.
export const CHECKED_ON = "29 Dec 2026";
export const CHECKED = new Set(`NSE-rss-1aeb6838951cb5d0af0080
cyril-amarchand-mangaldas-dsk-legal-act-on-skf-engineerings-acquisition-of-luberr
saraf-and-partners-advises-brookfield-business-corporation-on-the-india-carve-out-and-restructuring-of-multiplex-group
ic-regfin-legal-tta-aequitas-act-on-hocco-securing-460-crore-from-sofina-group
touchstone-partners-advises-nec-india-on-acquisition-of-a5e-consulting
shardul-amarchand-mangaldas-khaitan-co-sr-associates-act-on-oravel-stays-3350-crore-ipo
bharucha-kanga-co-act-on-swaraj-green-power-and-fuel-1100-crore-proposed-ipo
saraf-and-partners-advises-tr-capital-on-investment-in-vvdn-technologies
dsk-legal-advises-symbio-on-20-million-fundraise
desai-diwanji-tta-act-on-shapoorji-pallonji-groups-390-million-fundraise
khaitan-co-advises-lead-investor-unbound-on-tbx-30-million-series-c-fundraise
cyril-amarchand-mangaldas-tta-hogan-lovells-cadwalader-act-on-capri-loans-3500-crore-qip
kwality-walls-scoops-up-637-majority-stake-in-go-zero-anagram-partners-sr-associates-advise
cyril-amarchand-mangaldas-sr-associates-sidley-austin-act-on-fibe-1418-crore-ipo
khaitan-co-advises-megaport-on-acquisition-of-aryaka-networks
knm-partners-assists-piramal-finance-on-sanctioning-205-crore-to-logical-builders
dsk-legal-jsa-synapse-lexstart-act-on-creme-castle-series-a-fundraise
cyril-amarchand-mangaldas-jsa-khaitan-co-act-on-atomberg-1329-crore-ipo
cms-induslaw-advises-nabard-on-securing-200-million-financing-from-aiib
khaitan-co-azb-act-on-rafael-advanced-defense-systems-centum-electronics-joint-venture
cyril-amarchand-mangaldas-advises-elevation-capital-on-2000-crore-paytm-share-sale
luthra-advises-hudco-on-sanctioning-5000-crore-to-adani-urban-developers-for-dharavi-redevelopment-project
cam-trilegal-jsa-sidley-austin-act-on-veritas-finance-1183-crore-ipo
khaitan-co-trilegal-linklaters-act-on-incred-holding-1494-crore-ipo
anagram-partners-khaitan-co-act-on-brookfields-17-billion-acquisition-of-pgp-glass-from-blackstone
trilegal-dentons-link-legal-duane-morris-selvam-act-on-mahanadi-coalfields-8981-crore
jsa-advises-idfc-first-bank-on-7500-crore-fundraise
cam-advises-pv-krishna-reddy-on-raising-6700-crore-through-structured-ncd-financing-to-consolidate-his-ownership-in-meil
azb-shardul-amarchand-mangaldas-sidley-austin-act-on-au-small-finance-bank-6000-crore-qip
cyril-amarchand-mangaldas-trilegal-act-on-encube-2830-crore-ipo
cyril-amarchand-mangaldas-sr-associates-linklaters-act-on-integris-medtech-1112-crore-ipo
shardul-amarchand-mangaldas-tta-baker-mckenzie-act-on-british-american-tobaccos-complete-exit-from-itc-hotels`.split("\n"));

const MACHINE_ID = /^(?:nse|bse)-/i;
export function restatePress(d, matcher) {
  if (MACHINE_ID.test(d?.id || "") || d.transaction || d.editoriallyReviewed || !(d.sources || []).some((s) => /(^|\.)barandbench\.com/.test(hostOf(s?.url)))) return d;
  const out = { ...d }, detail = plain(d.detail);
  const written = !!d.implication || /<b>/.test(d.sum || ""); // a summary in our own words, not the report's
  const first = [...detail.matchAll(matcher.advised)][0]?.index ?? -1;
  let lead = sentences(first > 40 ? detail.slice(0, first) : detail)[0]?.trim() || "";
  if (lead.length > 330) lead = lead.slice(0, 329).replace(/\s+\S*$/, "") + "…";
  if (!written && lead.length > 40) { out.detail = lead; out.sum = lead; }
  const basis = written ? plain(d.sum) : lead;
  const stage = pressStage(d.stage, basis, plain(d.headline));
  if (stage !== d.stage) { out.stage = stage; out.restated = [...(d.restated || []), "stage"]; }
  if (d.type === "bank" && /\bacquisition of\b|\bacquires?\b/i.test(d.headline) && /\bhas acquired\b/i.test(basis) && !/financ|loan|debt|debenture|\bNCDs?\b|sanction/i.test(d.headline)) out.type = "ma";
  const fix = VALUE_FIXES[d.id];
  if (fix) { out.value = fix.value; out.restated = [...(out.restated || []), "value"]; if (fix.note) out.editorialCautions = [...(d.editorialCautions || []), fix.note]; }

  const found = pressAdvisers(d, matcher), have = new Set(), firms = [];
  for (const f of d.firms || []) {
    const e = typeof f === "string" ? { name: f } : f;
    let name = matcher.all.get(e.name) || e.name;
    if (name === "Hogan Lovells" && found.has("Hogan Lovells Cadwalader")) name = "Hogan Lovells Cadwalader";
    if (have.has(name)) continue;
    have.add(name);
    const unknown = !e.side || /^see source/i.test(e.side);
    firms.push({ ...e, note: e.lead?.length || e.team?.length ? e.note : undefined, name, side: unknown ? (found.get(name) ? "for " + found.get(name) : "client not stated") : e.side });
  }
  for (const [name, who] of found) if (!have.has(name)) firms.push({ name, side: who ? "for " + who : "client not stated", lead: [], team: [] });
  out.firms = firms;
  return out;
}
function hostOf(u) { try { return new URL(u).hostname; } catch { return ""; } }
