// Official feeds that publishers offer for automated readers, and how to read them.
//
// Rules: only published feeds, one request per feed per poll, and an open identity.
// No browser impersonation, cookies, or JSON endpoints that sit behind a website. If a
// feed refuses us we record the refusal and show the gap.
import { parseFeed } from "./rss-fallback.mjs";

export const FEED_AGENT = "IndiaFilingsFeedReader/1.0 (automated RSS reader)";
export const EXCHANGE_FEEDS = [
  // Both feeds restart at midnight IST and list the current day only.
  { source: "NSE", url: "https://nsearchives.nseindia.com/content/RSS/Online_announcements.xml" },
  { source: "BSE", url: "https://www.bseindia.com/data/xml/announcements.xml" },
];
export const REGULATOR_FEEDS = [
  { reg: "RBI", url: "https://rbi.org.in/notifications_rss.xml" },
  // The feed also carries recovery and enforcement notices that name private individuals
  // and print their tax numbers. Only rule-making and consultation pages are admitted.
  { reg: "SEBI", url: "https://www.sebi.gov.in/sebirss.xml", allow: /sebi\.gov\.in\/(?:legal\/(?:circulars|master-circulars|regulations|rules|acts|general-orders|guidelines|gazette-notification)|reports-and-statistics\/reports)\//i },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Retry only faults that can clear by themselves. A 401, 403 or 451 is an answer.
const TRANSIENT = new Set([408, 425, 429, 500, 502, 503, 504]);
export async function readFeed(feed, { fetchImpl = fetch, attempts = 3, timeoutMs = 25000, backoffMs = 3000, max = 20000 } = {}) {
  const receipt = { source: feed.source || feed.reg, at: new Date().toISOString(), ok: false, http: null, items: 0, newest: null, oldest: null, attempts: 0, error: null };
  for (let n = 1; n <= attempts; n++) {
    receipt.attempts = n;
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let retry = false;
    try {
      const r = await fetchImpl(feed.url, { signal: ctrl.signal, redirect: "follow",
        headers: { "User-Agent": FEED_AGENT, "Accept": "application/rss+xml, application/xml, text/xml" } });
      receipt.http = r.status;
      if (!r.ok) { receipt.error = `HTTP ${r.status}`; retry = TRANSIENT.has(r.status); }
      else {
        const parsed = parseFeed(await r.text(), receipt.source, max);
        if (!parsed.isFeed) receipt.error = "Response was not an RSS feed";
        else {
          const times = parsed.items.map((x) => x.published).filter(Boolean);
          const iso = (t) => (times.length ? new Date(t).toISOString() : null);
          return { receipt: { ...receipt, ok: true, error: null, items: parsed.count,
            newest: iso(times.reduce((a, b) => Math.max(a, b), 0)), oldest: iso(times.reduce((a, b) => Math.min(a, b), Infinity)) }, items: parsed.items };
        }
      }
    } catch (e) { receipt.error = e.name === "AbortError" ? "Timed out" : String(e.message).slice(0, 120); retry = true; }
    finally { clearTimeout(timer); }
    if (!retry || n === attempts) break;
    await sleep(backoffMs * 2 ** (n - 1));
  }
  return { receipt, items: [] };
}

const DAY = 864e5, IST = 5.5 * 36e5;
export const istDate = (t) => new Date(new Date(t).getTime() + IST).toISOString().slice(0, 10);
export const istClock = (t) => new Date(new Date(t).getTime() + IST).toISOString().slice(11, 16);

export const EMPTY_INBOX = { version: 1, updatedAt: null, items: [], receipts: [] };
export function mergeInbox(inbox, polls, { now = Date.now(), keepDays = 14 } = {}) {
  const cutoff = now - keepDays * DAY, items = new Map((inbox.items || []).map((x) => [x.id, x]));
  let added = 0;
  for (const { items: fresh } of polls) for (const x of fresh) if (!items.has(x.id)) { items.set(x.id, x); added++; }
  return { added, inbox: { version: 1, updatedAt: new Date(now).toISOString(),
    items: [...items.values()].filter((x) => x.published >= cutoff).sort((a, b) => b.published - a.published || (a.id < b.id ? -1 : 1)),
    receipts: [...(inbox.receipts || []), ...polls.map((p) => p.receipt)].filter((r) => Date.parse(r.at) >= cutoff) } };
}
// For each Indian calendar day: up to what time did we hold the exchange's list?
// The feed restarts at midnight, so anything filed after the day's last good read is a gap.
export function dayCoverage(receipts, source, { now = Date.now(), days = 7 } = {}) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const date = istDate(now - i * DAY);
    const polls = receipts.filter((r) => r.source === source && istDate(r.at) === date), good = polls.filter((r) => r.ok);
    const last = good.reduce((a, r) => (a && a > r.at ? a : r.at), null);
    const through = last ? istClock(last) : null;
    out.push({ date, reads: polls.length, succeeded: good.length, readThroughIST: through,
      announcementsListed: good.reduce((n, r) => Math.max(n, r.items || 0), 0),
      status: i === 0 ? "in progress" : !polls.length ? "not collected" : !last ? "failed" : through >= "23:00" ? "read to close of day" : "partial" });
  }
  return out;
}
