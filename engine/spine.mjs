// spine.mjs: the MANDATED-DISCLOSURE SPINE.
//
// Every listed company in India must disclose material events to the exchanges under
// SEBI LODR Reg. 30. NSE and BSE each publish those announcements as an RSS feed.
//
// Both feeds hold ONE Indian calendar day and restart at midnight IST. The nightly build
// regularly starts after midnight IST, when the day's filings have already gone, so most
// days are incomplete and source-health.json says so. collect-feeds.mjs can read the feeds
// through the day into an inbox, but it is NOT scheduled: see "Exchange feeds" in README.md.
//
// The BSE and NSE website JSON endpoints are no longer called: BSE refuses automated
// requests (HTTP 403) and NSE's website terms prohibit automated collection.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EXCHANGE_FEEDS, EMPTY_INBOX, readFeed, mergeInbox, dayCoverage } from "./feeds.mjs";
import { describeFiling, filingKey, filingValue, isHoldingDisclosure, magnitudeCr, withoutCitations } from "./filing-facts.mjs";
const HERE=path.dirname(fileURLToPath(import.meta.url));
const SOURCE_HEALTH=path.resolve(HERE,"../data/source-health.json");
const INBOX=process.env.CLT_FEED_INBOX||path.join(HERE,".feed-inbox","inbox.json");

// ---- deal taxonomy ---------------------------------------------------------
// First match wins. [type, regex, baseWeight]. Weight feeds the materiality score
// so structurally bigger events (M&A, schemes) get prioritised for deep enrichment.
const TAX = [
  ["ma",  /scheme of (arrangement|amalgamation)|amalgamation|de-?merger|\bmerger\b|slump sale|business transfer agreement|\bBTA\b|acquisition|acquir(e|es|ed|ing)|controlling stake|majority stake|open offer|takeover|buy-?out|joint venture|\bJV\b|strategic (investment|partnership|alliance)|divest|hive[- ]?off|sale of (business|undertaking|stake|shares)/i, 32],
  ["ipo", /\bQIP\b|qualified institution(s|al)? placement|offer for sale|\bOFS\b|rights issue|\bIPO\b|draft red herring|\bDRHP\b|red herring prospectus|further public offer|\bFPO\b|listing of (equity|shares|securities)|public issue|initial public/i, 26],
  ["ibc", /insolvency|\bCIRP\b|\bNCLT\b|\bNCLAT\b|resolution plan|resolution professional|liquidation|moratorium|\bIBC\b|one[- ]time settlement|\bOTS\b|debt resolution/i, 24],
  ["bank",/non[- ]convertible deb|\bNCD\b|debenture|bond issue|issue of bonds|term loan|external commercial borrowing|\bECB\b|refinanc|credit facility|\bloan\b|sanctioned? (a )?facility|fund ?rais(e|ing) (via|through|by way of) (debt|bonds?|ncds?|debentures?)/i, 16],
  ["pe",  /preferential (issue|allotment)|private placement|series [a-h]\b|allotment of (equity|shares|warrants|securities)|\bwarrants?\b|raising of funds|fund ?rais(e|ing)|capital infusion|primary infusion|subscription to (equity|shares)/i, 18],
  ["reg", /\bSEBI\b|\bRBI\b|\bCCI\b|penalt|adjudicat(e|ion|ing)|show cause|settlement order|consent order|regulatory (action|order)/i, 12],
];
export function classify(text = "") {
  for (const [type, re, w] of TAX) if (re.test(text)) return { type, weight: w };
  return null; // not a deal event
}

function materiality(weight, value, ageDays) {
  let s = weight;
  const cr = magnitudeCr(value);
  if (cr >= 5000) s += 45; else if (cr >= 1000) s += 30; else if (cr >= 250) s += 18; else if (cr >= 50) s += 8;
  if (ageDays <= 2) s += 6; else if (ageDays <= 7) s += 3;
  return Math.round(s);
}
function ageDaysOf(ts) { return Math.max(0, (Date.now() - ts) / 864e5); }


export function toCandidate(x) {
  const { company, head, body } = describeFiling({ title: x.title, description: x.description });
  if (!body || isHoldingDisclosure(body)) return null;
  const cl = classify(withoutCitations(`${head} ${body}`));
  if (!cl) return null;
  const value = filingValue(body);
  return {
    id: x.id, url: x.link, source: x.source, official: true, company,
    headline: `${company}: ${head}`.slice(0, 200),
    dealType: cl.type, category: cl.type, value, body: body.slice(0, 1200),
    published: x.published,
    material: materiality(cl.weight, value, ageDaysOf(x.published)),
  };
}

export function readInbox(file = INBOX) {
  try { const j = JSON.parse(fs.readFileSync(file, "utf8")); return { ...EMPTY_INBOX, ...j }; } catch { return { ...EMPTY_INBOX }; }
}

export function sourceHealth(receipts, candidates, prior = {}, now = Date.now()) {
  const iso = new Date(now).toISOString();
  const monitors = EXCHANGE_FEEDS.map(({ source }) => {
    const mine = receipts.filter((r) => r.source === source), good = mine.filter((r) => r.ok);
    const last = mine.at(-1), previous = prior.monitors?.find((m) => m.source === source) || {};
    const lastSuccess = good.reduce((a, r) => (a > r.at ? a : r.at), "") || previous.lastSuccess || null;
    // Reads made by earlier builds live only in the last report, so carry their days forward.
    const days = dayCoverage(receipts, source, { now }).map((d, i) => {
      const past = previous.days?.find((x) => x.date === d.date);
      if (!past || (past.readThroughIST || "") <= (d.readThroughIST || "") && past.reads <= d.reads) return d;
      return i || past.status !== "in progress" ? { ...past, status: past.status === "in progress" ? (!past.readThroughIST ? "failed" : past.readThroughIST >= "23:00" ? "read to close of day" : "partial") : past.status } : past;
    });
    const stale = !lastSuccess || now - Date.parse(lastSuccess) > 24 * 36e5;
    const gaps = days.slice(1).filter((d) => d.status !== "read to close of day");
    const records = candidates.filter((c) => c.source === source).length;
    return { source, kind: "official announcement RSS feed (current day only)",
      status: stale ? "failed" : gaps.length ? "responding; earlier days incomplete" : "responding",
      lastAttempt: last?.at || previous.lastAttempt || null, lastSuccess,
      newestAnnouncement: good.reduce((a, r) => (a > (r.newest || "") ? a : r.newest || ""), "") || null,
      recentQualifyingRecords: records, recordsInBatch: records,
      contentFreshnessProven: !stale && good.some((r) => r.newest && now - Date.parse(r.newest) < 72 * 36e5),
      error: last && !last.ok ? last.error : null, days };
  });
  return { version: 2, asOf: iso, monitors, limitations: [
    "Each exchange feed lists one Indian calendar day and restarts at midnight IST. Filings made after a day's last successful read are missing and are shown as a gap.",
    "A failed or partial day must not be read as a day without disclosures.",
    "The feeds are headlines and links. A listed filing has not been checked fact by fact."] };
}

/**
 * Candidate deals from the feed inbox plus one read of each feed now.
 * @param {Set<string>} existing  ids already in the site
 * @param {object} opts  { limit, existingFilings:Set<filingKey>, inbox, readFeedImpl, healthFile }
 */
export async function fetchPublicDeals(existing, opts = {}) {
  const limit = opts.limit ?? 60, log = (m) => console.log(`  [spine] ${m}`);
  const read = opts.readFeedImpl || readFeed, known = opts.existingFilings || new Set();
  const healthFile = opts.healthFile || SOURCE_HEALTH;
  const polls = await Promise.all(EXCHANGE_FEEDS.map((f) => read(f)));
  for (const { receipt: r } of polls) log(`${r.source} feed: ${r.ok ? `${r.items} announcements listed` : `not read (${r.error})`}.`);
  const { inbox } = mergeInbox(opts.inbox || readInbox(), polls);

  const seenKeys = new Set(known), out = [];
  for (const x of inbox.items) {
    const key = filingKey(x.link);
    if (existing.has(x.id) || (key && seenKeys.has(key))) continue;
    const c = toCandidate(x);
    if (c) { out.push(c); if (key) seenKeys.add(key); }
  }
  out.sort((a, b) => (b.material - a.material) || (b.published - a.published));
  log(`${inbox.items.length} announcements held, ${out.length} new candidate(s); taking ${Math.min(limit, out.length)}${out.length > limit ? `, ${out.length - limit} wait in the inbox` : ""}.`);

  let prior = {}; try { prior = JSON.parse(fs.readFileSync(healthFile, "utf8")); } catch {}
  const health = sourceHealth(inbox.receipts, out, prior);
  health.monitors.push(...(prior.monitors || []).filter((m) => /^(RBI|SEBI)$/.test(m.source) && m.lastAttempt),
    { source: "CCI / IBBI / MCA / NCLT", kind: "occasional supporting documents", status: "not comprehensively monitored" });
  fs.mkdirSync(path.dirname(healthFile), { recursive: true });
  fs.writeFileSync(healthFile, JSON.stringify(health, null, 2) + "\n");
  return out.slice(0, limit);
}

// Regulator receipts are produced later in the same build; keep them in the one report.
export function recordRegulatorHealth(receipts, healthFile = SOURCE_HEALTH) {
  let h; try { h = JSON.parse(fs.readFileSync(healthFile, "utf8")); } catch { return; }
  for (const r of receipts) {
    const i = h.monitors.findIndex((m) => m.source === r.source), old = i >= 0 ? h.monitors[i] : {};
    const row = { source: r.source, kind: "official RSS feed", status: r.ok ? "responding" : "failed", lastAttempt: r.at,
      lastSuccess: r.ok ? r.at : old.lastSuccess || null, newestAnnouncement: r.newest || old.newestAnnouncement || null, error: r.error };
    if (i >= 0) h.monitors[i] = row; else h.monitors.splice(Math.max(0, h.monitors.length - 1), 0, row);
  }
  fs.writeFileSync(healthFile, JSON.stringify(h, null, 2) + "\n");
}
