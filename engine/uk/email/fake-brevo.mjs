// A stand-in for Brevo used by the tests. No request leaves the computer.
import fs from "node:fs";
const read = p => JSON.parse(fs.readFileSync(new URL("../../../" + p, import.meta.url), "utf8"));
export const updates = read("uk/updates.json"), data = read("uk/data.json"), issues = [read("engine/uk/follow/weekly/2026-12-29.json")];
export const env = { BREVO_API_KEY: "test", CRON_SECRET: "test-secret-that-is-long-enough", EMAIL_REPLY_TO: "replies@example.com" };
export function fakeBrevo() {
  const b = { contacts: new Map(), sent: [], campaigns: [], calls: [], attributes: [], lists: [], fail: null, requests: null };
  b.fetch = async (url, { method, body: raw }) => {
    const u = new URL(url), p = u.pathname.replace("/v3", ""), body = raw && JSON.parse(raw), ok = (x, s = 200) => new Response(s === 204 ? null : JSON.stringify(x), { status: s }); b.calls.push(method + " " + p);
    if (b.fail && p.startsWith(b.fail)) return ok({}, 500);
    const check = c => { for (const k of Object.keys(c.attributes || {})) if (!b.attributes.includes(k)) throw Error("Unknown field " + k); };
    if (p === "/senders") return ok({ senders: [{ email: "updates@corplawtracker.com", active: true }] });
    if (p === "/smtp/email") { b.sent.push(body); return ok({ messageId: "1" }, 201); }
    if (p.endsWith("aggregatedReport")) return ok({ requests: b.requests ?? b.sent.filter(m => !u.searchParams.get("tag") || m.tags.includes(u.searchParams.get("tag"))).length });
    if (p.endsWith("/events")) return ok({ events: b.sent.filter(m => m.to[0].email === u.searchParams.get("email")).map(m => ({ tag: m.tags[0] })) });
    if (p === "/contacts/attributes") return ok({ attributes: b.attributes.map(name => ({ name })) });
    if (p.startsWith("/contacts/attributes/normal/")) { b.attributes.push(p.split("/").pop()); return ok(null, 204); }
    if (p === "/contacts/folders") return ok({ folders: [{ id: 1 }] });
    if (p === "/contacts/lists") { if (method === "GET") return ok({ lists: b.lists }); const l = { id: b.lists.length + 1, name: body.name }; b.lists.push(l); return ok(l, 201); }
    if (/^\/contacts\/lists\/\d+\/contacts$/.test(p)) return ok({ contacts: [...b.contacts.values()].filter(c => c.listIds.includes(Number(p.split("/")[3]))) });
    if (p === "/contacts") { check(body); b.contacts.set(body.email, { id: b.contacts.size + 1, ...body }); return ok({ id: 1 }, 201); }
    if (p.startsWith("/contacts/")) {
      const e = decodeURIComponent(p.slice(10)), c = b.contacts.get(e); if (!c) return ok({}, 404);
      if (method === "GET") return ok(c); if (method === "DELETE") { b.contacts.delete(e); return ok(null, 204); }
      check(body); Object.assign(c.attributes, body.attributes); if ("emailBlacklisted" in body) c.emailBlacklisted = body.emailBlacklisted;
      c.listIds = [...new Set([...c.listIds, ...(body.listIds || [])])].filter(i => !body.unlinkListIds?.includes(i)); return ok(null, 204);
    }
    if (p === "/emailCampaigns") { if (method === "GET") return ok({ campaigns: b.campaigns }); const c = { id: b.campaigns.length + 1, status: "draft", ...body }; b.campaigns.push(c); return ok({ id: c.id }, 201); }
    if (/sendNow$/.test(p)) { b.campaigns.find(c => c.id === Number(p.split("/")[2])).status = "sent"; return ok(null, 204); }
    throw Error("Unexpected call " + method + " " + p);
  };
  return b;
}
