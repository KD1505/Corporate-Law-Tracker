// fetch.mjs — pulls the latest deals from the Bar & Bench Dealstreet API (the
// ingestion spine), plus recent regulatory/litigation items from the main feed.
// Returns normalised raw items: { id, url, headline, body, published }.
//
import { REGULATOR_FEEDS, readFeed } from "./feeds.mjs";

// No external dependencies — uses Node 20+ built-in fetch.

const UA = "CorporateLawTrackerBot/1.0 (+https://www.corplawtracker.com)";

// ONLY the Dealstreet section — these are curated corporate deals (M&A, ECM, PE,
// financings) with named law-firm teams. We deliberately do NOT ingest the general
// News section: in free (rule-based) mode there's no reliable way to separate
// corporate-relevant rulings from general criminal/political litigation, which would
// pollute the tracker. (AI mode can be extended to gate News items later.)
const DEALSTREET_API =
  "https://www.barandbench.com/api/v1/stories?section-id=14032&limit=30&fields=headline,slug,url,last-published-at";

// Additional spines so the tracker isn't single-origin. RSS; relevance-gated + de-duped downstream.
// (These may be blocked in some sandboxes but resolve fine from the GitHub Actions runner.)
const RSS_SPINES = [
  { name: "VCCircle", url: "https://www.vccircle.com/feed" },
];

function parseRSS(xml) {
  const items = [];
  const blocks = xml.split(/<item[ >]/i).slice(1);
  for (const b of blocks) {
    const pick = (tag) => {
      const m = b.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i"));
      if (!m) return "";
      return m[1].replace(/<!\\[CDATA\\[|\\]\\]>/g, "").replace(/<[^>]+>/g, "").trim();
    };
    const title = pick("title");
    const link = (b.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || "";
    const pub = pick("pubDate");
    if (title && link) items.push({ title, link: link.trim(), pub });
  }
  return items;
}

async function fetchSpine(spine, existingIds, max = 8) {
  try {
    const r = await fetch(spine.url, { headers: { "User-Agent": UA }, redirect: "follow" });
    if (!r.ok) return [];
    const xml = await r.text();
    const out = [];
    for (const it of parseRSS(xml).slice(0, 20)) {
      const id = idFromSlug(it.link.split(/[?#]/)[0]);
      if (!id || existingIds.has(id) || out.some((x) => x.id === id)) continue;
      out.push({ id, url: it.link, headline: it.title, published: Date.parse(it.pub) || Date.now(), spine: spine.name });
      if (out.length >= max) break;
    }
    return out;
  } catch { return []; }
}

async function getJSON(url) {
  const r = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow" });
  if (!r.ok) throw new Error(`Fetch failed ${r.status} for ${url}`);
  return r.json();
}

// Strip the Bar & Bench HTML wrapper down to readable article text.
function extractArticleText(html) {
  // The article body sits after "Listen to this article" and before the
  // "If you would like your Deals…" footer on Dealstreet posts.
  let txt = html;
  const start = txt.indexOf("Listen to this article");
  if (start !== -1) txt = txt.slice(start + "Listen to this article".length);
  const cut = txt.indexOf("If you would like your Deals");
  if (cut !== -1) txt = txt.slice(0, cut);
  // Remove tags, collapse whitespace.
  txt = txt
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#8377;|&#x20B9;/g, "₹")
    .replace(/\s+/g, " ")
    .trim();
  return txt.slice(0, 6000); // keep prompt size sane
}

async function fetchArticleBody(url) {
  try {
    const r = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow" });
    if (!r.ok) return "";
    const html = await r.text();
    return extractArticleText(html);
  } catch {
    return "";
  }
}

function idFromSlug(slug) {
  // slug like "dealstreet/khaitan-co-acts-on-hfcl-555-crore-preferential-issue"
  return slug.split("/").pop().slice(0, 120);
}

// ---- REGULATORS ----
// Official RSS feeds listed in feeds.mjs. Each read leaves a receipt, so a silent or
// refused feed is visible in the source report instead of looking like a quiet week.
// (The previous RBI address was a web page about feeds, and the PIB feed returns undated
// Hindi releases from every ministry, so neither ever produced an item.)
export async function fetchRegulators(existing, max = 12, read = readFeed) {
  const out = [], receipts = [];
  for (const f of REGULATOR_FEEDS) {
    const { receipt, items } = await read(f);
    receipts.push(receipt);
    let mine = 0;
    for (const it of items) {
      if (f.allow && !f.allow.test(it.link)) continue;
      const u = new URL(it.link), ref = u.searchParams.get("Id") || u.searchParams.get("id");
      const id = (ref ? `${f.reg.toLowerCase()}-${ref}` : idFromSlug(u.pathname.replace(/\.html$/, ""))).slice(0, 100);
      if (!id || existing.has(id) || out.some((x) => x.id === id)) continue;
      out.push({ id, url: it.link, headline: it.title, published: it.published, regulator: f.reg });
      if (++mine >= Math.ceil(max / REGULATOR_FEEDS.length)) break;
    }
  }
  return { items: out, receipts };
}

// ---- COMMENTARY / ANALYSIS ----
// Columns, viewpoints and analysis. We take Bar & Bench's analytical sections off the latest feed
// (URLs under /view-point/, /columns/, /latest-legal-news/). Add LiveLaw / firm-blog feeds similarly.
export async function fetchCommentary(existing, max = 10) {
  const j = await getJSON("https://www.barandbench.com/api/v1/stories?limit=40&fields=headline,slug,url,last-published-at").catch(() => ({ stories: [] }));
  const out = [];
  for (const s of j.stories || []) {
    const url = s.url || "";
    if (!/\/(view-point|columns|latest-legal-news)\//.test(url)) continue;
    const id = idFromSlug(s.slug || url);
    if (!id || existing.has(id) || out.some((x) => x.id === id)) continue;
    out.push({ id, url, headline: s.headline, published: s["last-published-at"] || Date.now(), source: "Bar & Bench" });
    if (out.length >= max) break;
  }
  for (const it of out) it.body = await fetchArticleBody(it.url);
  return out;
}

// Lateral moves & GC appointments from Bar & Bench "Corporate & In-House" (section 14024).
const MOVES_API =
  "https://www.barandbench.com/api/v1/stories?section-id=14024&limit=25&fields=headline,slug,url,last-published-at";
const MOVE_RE = /elevat|appoint|promot|joins|hires|general counsel|\bGC\b|named|moves to|strengthens|onboards|inducts|re-?designat/i;
export async function fetchMoves(existingMoveIds, max = 10) {
  const j = await getJSON(MOVES_API).catch(() => ({ stories: [] }));
  const out = [];
  for (const s of j.stories || []) {
    const id = idFromSlug(s.slug || s.url || "");
    const h = s.headline || "";
    if (!id || existingMoveIds.has(id) || out.some((x) => x.id === id)) continue;
    if (!MOVE_RE.test(h)) continue;
    const type = /general counsel|\bGC\b/i.test(h) ? "GC appointment"
      : /elevat|promot|re-?designat/i.test(h) ? "Promotion"
      : /joins|hires|moves to|onboards|inducts/i.test(h) ? "Lateral move" : "Update";
    out.push({ id, headline: h, type,
      date: new Date(s["last-published-at"] || Date.now()).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
      url: s.url });
    if (out.length >= max) break;
  }
  return out;
}

/**
 * @param {Set<string>} existingIds  ids already present in the site (skip these)
 * @param {number} maxNew            cap on number of new items to enrich per run
 */
export async function fetchNewItems(existingIds, maxNew = 12) {
  const ds = await getJSON(DEALSTREET_API).catch(() => ({ stories: [] }));
  const stories = [...(ds.stories || [])];
  const seen = new Set();
  const candidates = [];
  for (const s of stories) {
    const id = idFromSlug(s.slug || s.url || "");
    if (!id || seen.has(id) || existingIds.has(id)) continue;
    seen.add(id);
    candidates.push({
      id,
      url: s.url,
      headline: s.headline,
      published: s["last-published-at"] || Date.now(),
      source: "Bar & Bench - Dealstreet",
    });
  }
  // pull additional spines (multi-origin), respecting existing + already-seen this run
  for (const spine of RSS_SPINES) {
    const more = await fetchSpine(spine, new Set([...existingIds, ...seen]));
    for (const it of more) { if (seen.has(it.id)) continue; seen.add(it.id); candidates.push({ ...it, source: spine.name }); }
  }

  // newest first, cap
  candidates.sort((a, b) => b.published - a.published);
  const batch = candidates.slice(0, maxNew);

  // fetch article body only for Bar & Bench (exchange/RSS items have no parseable article body)
  for (const item of batch) {
    item.body = /barandbench\.com/.test(item.url) ? await fetchArticleBody(item.url) : "";
  }
  return batch;
}
