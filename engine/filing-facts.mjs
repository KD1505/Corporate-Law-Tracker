// What a single exchange disclosure can and cannot support, decided by rules.
// Used at ingestion and again at publication, so historical machine-written records
// are held to the same standard. Nothing here infers a term the text does not state.

// NSE serves the same site on nseindia.com and nseindia.in and now redirects the first
// to the second. Both are the exchange.
export const EXCHANGE_HOST = /(^|\.)(?:bseindia\.com|nseindia\.(?:com|in))$/i;
export function isExchangeUrl(url) {
  try { return EXCHANGE_HOST.test(new URL(url).hostname); } catch { return false; }
}
// One document, one key: host spelling, query order and case do not make a second filing.
export function filingKey(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^www\./, "").replace(/nseindia\.in$/, "nseindia.com");
    return host + u.pathname.replace(/\/$/, "") + u.search;
  } catch { return ""; }
}

const INR = String.raw`(?:₹|\bRs\.?|\bINR\b|\bRupees\b)\s*`;
const AMOUNT = new RegExp(INR + String.raw`(\d[\d,]*(?:\.\d+)?)\s*(?:\/-)?\s*(lakhs?\s+crores?|crores?|crs?\b|lakhs?|lacs?|millions?|mn\b|billions?|bn\b)?`, "gi");
// Rupee crore from a number and its unit. A bare figure is in rupees.
export function toCrore(number, unit = "") {
  const n = parseFloat(String(number).replace(/,/g, ""));
  if (!Number.isFinite(n)) return 0;
  const u = unit.toLowerCase().replace(/\s+/g, " ");
  if (/^(lakh|lac)s? cr/.test(u)) return n * 1e5;
  if (/^cr/.test(u)) return n;
  if (/^(lakh|lac)/.test(u)) return n / 100;
  if (/^(million|mn)/.test(u)) return n / 10;
  if (/^(billion|bn)/.test(u)) return n * 100;
  return n / 1e7;
}
// Magnitude of a stored display value, in ₹ crore, for ranking only.
export function magnitudeCr(value = "") {
  const v = String(value);
  AMOUNT.lastIndex = 0;
  const m = AMOUNT.exec(v);
  if (m) return toCrore(m[1], m[2] || "");
  const d = v.match(/\$\s?(\d[\d,]*(?:\.\d+)?)\s?(mn|million|bn|billion)?/i);
  if (!d) return 0;
  const n = parseFloat(d[1].replace(/,/g, "")), u = (d[2] || "").toLowerCase();
  return /^b/.test(u) ? n * 8300 : /^m/.test(u) ? n * 8.3 : n * 8.3 / 1e6;
}
function display(cr) {
  const f = (n) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  return cr >= 1 ? `₹${f(cr)} cr` : `₹${f(cr * 100)} lakh`;
}
const NOT_DEAL_BEFORE = /(?:face value|nominal value|par value|paid[- ]up|premium|issue price|exercise price|floor price|price band|price|revenues?|turnover|income|profits?|\bPAT\b|EBITDA|net ?worth|order book|penalt(?:y|ies)|fines?|tax(?:es)?|\bGST\b|demand|interest|dividend|dispute|litigation)[^.;₹]{0,45}$/i;
const NOT_DEAL_AFTER = /^\s*(?:\/-)?\s*(?:\(?[^)]{0,40}\)\s*)?(?:each\b|per\s+(?:equity\s+|preference\s+)?(?:share|warrant|unit|debenture|NCD)|a share)/i;
const TOTAL_BEFORE = /(?:aggregat\w*|total\w*|consideration|amounting|amount\w*|not exceeding|up ?to|worth|facility|facilities|loan|rais\w*|size|invest\w*|infus\w*|tranche)[^.;₹]{0,45}$/i;
// The one consideration, issue size or facility amount a filing states, or "—".
// Per-share prices, face values, penalties, tax demands and results are not deal values.
export function filingValue(text = "") {
  const s = String(text), found = [];
  for (const m of s.matchAll(AMOUNT)) {
    const before = s.slice(Math.max(0, m.index - 70), m.index), after = s.slice(m.index + m[0].length, m.index + m[0].length + 60);
    if (NOT_DEAL_AFTER.test(after) || /^\s*(?:\/-)?\s*(?:in |of )?(?:annual |consolidated |total )?(?:revenue|turnover|sales|profit|order)/i.test(after)) continue;
    const total = TOTAL_BEFORE.test(before);
    if (NOT_DEAL_BEFORE.test(before) && !/aggregat|total|consideration/i.test(before.slice(-40))) continue;
    const cr = toCrore(m[1], m[2] || "");
    if (cr < 0.1) continue; // under ₹10 lakh is a fee, a fine or a nominal subscription
    found.push({ cr, total });
  }
  const pick = found.find((x) => x.total) || (found.length === 1 ? found[0] : null);
  return pick ? display(pick.cr) : "—";
}

// Citations of regulations name the subject of the rule, not the event in the filing.
export function withoutCitations(text = "") {
  return String(text)
    .replace(/(?:SEBI|Securities and Exchange Board of India)?\s*\(\s*(?:Substantial Acquisition|Listing Obligations|Issue of Capital|Prohibition of Insider|Insolvency Resolution|Delisting|Buy-?back|Depositories)[^)]*\)\s*(?:\(?\w+ Amendment\)?\s*)?(?:Regulations?|Rules)?(?:,?\s*\d{4})?/gi, " ")
    .replace(/\bSEBI (?:LODR|SAST|ICDR|PIT|Takeover)\b[^.;,]{0,30}Regulations?(?:,?\s*\d{4})?/gi, " ")
    .replace(/\s+/g, " ").trim();
}
// Notices of who holds what under the takeover code. They evidence a holding, not a transaction.
export function isHoldingDisclosure(text = "") {
  return /(?:disclosures?|intimation|report)[^.]{0,60}\bReg(?:ulation|\.)?s?\s*(?:10\s*\(\s*[567]\s*\)|29\s*\(\s*[123]\s*\)|31\s*\(\s*[1245]\s*\))/i.test(text)
    && !/open offer|public announcement|letter of offer|share purchase agreement/i.test(text);
}

// The same notices as paraphrased by a model, which rarely keeps the exchange's wording.
export function isHoldingNotice(headline = "", body = "") {
  return !/open offer|letter of offer/i.test(headline)
    && /takeover|\bSAST\b|substantial acquisition|\breg/i.test(headline)
    && /\bReg(?:ulation|\.)?s?\s*(?:10\s*\(\s*[567]\s*\)|29\s*\(\s*[123]\s*\)|31\s*\(\s*[1245]\s*\))/i.test(headline + ". " + body);
}

const EVENTS = [
  ["Open offer", /\bopen offer\b/i],
  ["Scheme of arrangement", /\bscheme of (?:arrangement|amalgamation|merger|demerger)\b|composite scheme|\bamalgamation\b/i],
  ["Qualified institutional placement", /\bQIP\b|qualified institution(?:s|al)? placement/i],
  ["Rights issue", /\brights issue\b|\bon rights basis\b/i],
  ["Preferential issue", /\bpreferential (?:issue|allotment|basis)\b/i],
  ["Insolvency proceedings", /corporate insolvency resolution|\bCIRP\b|\bresolution plan\b/i],
  ["Slump sale", /\bslump sale\b|business transfer agreement/i],
  ["Joint venture", /\bjoint venture\b/i],
  ["Debenture issue", /non[- ]convertible debentures?|\bNCDs?\b/i],
  ["Disposal", /\bdivest\w*|\bsale of (?:the )?(?:entire |its )?(?:stake|shareholding|investment|undertaking|subsidiary)|sale or disposal/i],
  ["Acquisition", /\bacqui(?:re[sd]?|ring|sition)\b/i],
  ["Subsidiary incorporated", /\bincorporat\w+ (?:of )?[^.]{0,40}(?:subsidiar|compan)/i],
];
export function eventLabel(text = "") {
  const t = withoutCitations(text);
  return (EVENTS.find(([, re]) => re.test(t)) || [""])[0];
}

const DONE = /\b(?:(?:has|have|had|been|is|was|were|stands?|now)\s+(?:been\s+|now\s+|successfully\s+|duly\s+)*(?:completed|consummated|concluded|allotted|acquired|closed)|completion of (?:the |its |said |an? |proposed )*(?:\d[\d.]*% )?(?:acquisition|sale|divestment|transaction|merger|transfer|allotment|disposal|buy-?back)|completes? (?:the |its |an? )?(?:[\w%.]+ ){0,3}(?:acquisition|sale|divestment|merger|transaction)|successful(?:ly)? complet\w+|allotment of [\d,]+|(?:allotted|acquired) [\d,]+|scheme [^.]{0,80}(?:has become|became|becomes|made|is) effective|effective date of the scheme|merged with and into|ceased to be (?:a|the)[^.]{0,30}subsidiary)\b/i;
const NOT_DONE = /\b(?:propos\w+|to be completed|expected to|will be|would be|intend\w*|letter of intent|subject to|yet to|in[- ]principle|update on|to acquire)\b/i;
const FINISHED = /\b(?:successful(?:ly)? complet\w+|has been completed|have been completed|has completed|have completed|stands? completed|completion of (?:the |its )*(?:acquisition|sale|divestment|transaction))\b/i;
// "Completed" needs words of completion. An intimation that names a deal is an announcement.
export function completionStated(text = "") {
  const t = withoutCitations(text);
  return FINISHED.test(t) && !/\b(?:expected|proposed|upon|after|subject to|pending|post|following|until|prior to)\b[^.]{0,30}completion of/i.test(t)
    || DONE.test(t) && !NOT_DONE.test(t);
}

// Exchange feed titles carry only the company name; NSE appends "|SUBJECT: ...".
const GENERIC_SUBJECT=/^(?:general updates?|updates?|others?|press release|outcome of board meeting|news verification|corporate announcement|)$/i;
export function describeFiling({ title = "", description = "" }) {
  const company = title.replace(/\s*\(\d{5,7}\)\s*$/, "").trim();
  const [text, subjectRaw = ""] = description.split(/\|\s*SUBJECT:\s*/i);
  const subject = subjectRaw.replace(/-XBRL$/i, "").replace(/^Update-(?=\w)/i, "").trim(), body = text.trim();
  const label = GENERIC_SUBJECT.test(subject) ? eventLabel(body) : subject;
  return { company, subject, body, head: label || subject || "Exchange announcement" };
}

const MACHINE_ID = /^(nse|bse)-/i;
const BARE_VALUE = /^(?:₹|Rs\.?|INR)\s*[\d,.]*\s*(?:cr|crore|lakh|billion|bn)?$/i;
const MONEY = new RegExp(INR + "\\d", "i");
// Hold a machine-written exchange record to what its own filing text supports. Records a
// person or the deep-research step has worked on keep their stated terms.
export function restateFiling(d) {
  if (!MACHINE_ID.test(d?.id || "") || d.enrichTier === "deep" || d.transaction || d.editoriallyReviewed) return d;
  const out = { ...d }, changes = [];
  const rss = String(d.id).match(/^(NSE|BSE)-rss-/);
  // Early feed records were published with the company name as the whole headline.
  if (rss && !d.parties && !d.headline.includes(":")) {
    const prefix = d.headline + " - ", raw = String(d.detail || "");
    const f = describeFiling({ title: d.headline, description: raw.startsWith(prefix) ? raw.slice(prefix.length) : raw });
    Object.assign(out, { headline: `${f.company}: ${f.head}`, parties: f.company, detail: f.body,
      sum: f.body.length > 240 ? f.body.slice(0, 239).replace(/\s+\S*$/, "") + "…" : f.body,
      timeline: (d.timeline || []).map((t) => (t.t === d.headline ? { ...t, t: `${f.company}: ${f.head}` } : t)),
      sources: (d.sources || []).map((s, i) => (i ? s : { ...s, name: `${rss[1]} filing - ${f.company}`, blurb: `Announcement listed in ${rss[1]}'s official feed.` })) });
    changes.push("headline");
  }
  const text = [d.headline, d.sum, d.detail].filter(Boolean).join(". ");
  const value = String(d.value || "").trim();
  if (value && value !== "—" && BARE_VALUE.test(value) && (MONEY.test(String(d.detail || "")) || !/\d/.test(value))) {
    const restated = filingValue(d.detail || "");
    if (restated === "—" || Math.abs(magnitudeCr(restated) - magnitudeCr(value)) > magnitudeCr(restated) * 0.005) { out.value = restated; changes.push("value"); }
  }
  if (d.stage === "completed" && !completionStated(text)) { out.stage = "announced"; changes.push("stage"); }
  if (changes.length) out.restated = changes;
  return out;
}
