// A personal feed or calendar for the deals and firms named in the address. No account, nothing stored.
// /api/feed?follow=deal.ocs-mitie,firm.linklaters            Atom feed of changes
// /api/feed?follow=deal.ocs-mitie&format=calendar            next recorded dates
import fs from "node:fs";
import { atom, calendar, changeEntry, origin } from "../engine/uk/follow/pages.mjs";

const updates = JSON.parse(fs.readFileSync(new URL("../uk/updates.json", import.meta.url), "utf8"));

export function build(search, data = updates) {
  const params = new URLSearchParams(search), wanted = [...new Set((params.get("follow") || "").split(",").filter(Boolean))].slice(0, 200).sort();
  const deals = new Set(), firms = new Set();
  for (const w of wanted) { const m = /^(deal|firm)\.([a-z0-9-]{1,80})$/.exec(w); if (m) (m[1] === "deal" ? deals : firms).add(m[2]); }
  if (!deals.size && !firms.size) return { status: 400, type: "text/plain; charset=utf-8", body: "Name at least one deal or firm, for example ?follow=deal.ocs-mitie,firm.linklaters\n" };
  const known = [...deals].filter(id => data.deals[id]), changes = data.changes.filter(c => (c.category === "Transactions" && deals.has(c.id)) || c.firms.some(f => firms.has(f)));
  if (params.get("format") === "calendar") {
    const ids = [...new Set([...known, ...Object.keys(data.deals).filter(id => data.dealFirms[id].some(f => firms.has(f)))])];
    return { status: 200, type: "text/calendar; charset=utf-8", body: calendar("CorpLawTracker: deals you follow", ids.filter(id => data.deals[id].d).map(id => ({ uid: id, date: data.deals[id].d[0], checked: data.deals[id].e, summary: `${data.deals[id].t}: ${data.deals[id].d[1]}`, description: "Dates can move, so check the source on the deal page.", url: `${origin}/uk/deals/${id}.html` }))) };
  }
  return { status: 200, type: "application/atom+xml; charset=utf-8", body: atom({ path: `/api/feed?follow=${wanted.filter(w => /^(deal|firm)\.[a-z0-9-]{1,80}$/.test(w)).join(",")}`, title: "CorpLawTracker: deals and firms you follow", subtitle: "Changes to the items in this address", page: "/uk/following.html", entries: changes.slice(0, 100).map(changeEntry) }) };
}

export function GET(request) {
  const r = build(new URL(request.url, origin).search);
  return new Response(r.body, { status: r.status, headers: { "content-type": r.type, "cache-control": r.status === 200 ? "public, max-age=0, s-maxage=900" : "no-store", "x-robots-tag": "noindex" } });
}
