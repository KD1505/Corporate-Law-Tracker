import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { emailService } from "./service.mjs";
import { emailPages } from "./pages.mjs";
import { OPEN, LIMITS } from "./config.mjs";
import { seal, open } from "./token.mjs";
import { fakeBrevo, env, updates, data, issues } from "./fake-brevo.mjs";

const root = new URL("../../../", import.meta.url), site = "https://www.corplawtracker.com";
const start = Date.parse("2026-12-30T09:00:00Z");
function setup(extra = {}) {
  const b = fakeBrevo(), clock = { t: start }, u = structuredClone(updates);
  const make = over => emailService({ env, updates: u, data, issues, isOpen: true, now: () => clock.t, fetchImpl: b.fetch, log: () => {}, ...extra, ...over });
  const service = make();
  const post = async (body, headers = {}, s = service) => { const r = await s.post(new Request(site + "/api/email", { method: "POST", headers: { host: "www.corplawtracker.com", origin: site, "x-forwarded-for": "192.0.2.1", ...headers }, body: JSON.stringify(body) })); return { status: r.status, ...await r.json() }; };
  const daily = async (s = service, auth = "Bearer " + env.CRON_SECRET) => { const r = await s.daily(new Request(site + "/api/email-daily", { headers: { authorization: auth } })); return { status: r.status, ...await r.json() }; };
  const code = m => /#([\w-]+)/.exec(m.textContent)[1];
  const join = async (over = {}) => { await post({ do: "subscribe", email: "reader@example.com", choices: ["alerts", "brief"], follows: ["deal.ocs-mitie"], ...over }); return post({ do: "confirm", token: code(b.sent.at(-1)) }); };
  return { b, clock, u, make, post, daily, code, join };
}
const change = (u, id = "ocs-mitie", firms = ["linklaters"]) => { u.latest++; u.changes.unshift({ n: u.latest, on: "2026-12-30", id, title: "OCS / Mitie", category: "Transactions", url: `/uk/deals/${id}.html`, firms, items: [["Status", "Status is now “<Cleared>”.", "https://example.com/a"]] }); };

test("while closed, nothing is collected or sent, even with every key set", async () => {
  const x = setup({ isOpen: false });
  assert.equal((await x.post({ do: "subscribe", email: "reader@example.com", choices: ["brief"] })).status, 503);
  assert.deepEqual(await x.daily(), { status: 200, open: false });
  assert.equal(x.b.calls.length, 0);
  const s = await (await x.make().status()).json(); assert.deepEqual(s, { open: false, configured: true, sender: true });
  assert.equal(emailPages({ data, standalone: () => "", isOpen: false }).size, 0);
});
test("opening without keys still refuses", async () => {
  const x = setup({ env: {} }); assert.equal((await x.post({ do: "subscribe", email: "a@example.com", choices: ["brief"] })).status, 503); assert.equal((await x.daily()).status, 401);
});
test("the published switch, pages and privacy notice agree", () => {
  const privacy = fs.readFileSync(new URL("privacy.html", root), "utf8");
  assert.equal(OPEN, fs.existsSync(new URL("uk/email/index.html", root)));
  assert.equal(OPEN, privacy.includes("stores email sign-ups"));
  assert.equal(OPEN, !privacy.includes("Email subscription is not currently enabled"));
});
test("an address is stored only after the emailed link is confirmed", async () => {
  const x = setup(); assert.equal((await x.post({ do: "subscribe", email: " Reader@Example.com ", choices: ["alerts", "testing"], follows: ["deal.ocs-mitie", "firm.linklaters", "deal.made-up", "deal.__proto__"], firms: ["linklaters", "made-up"] })).status, 200);
  assert.equal(x.b.contacts.size, 0); const m = x.b.sent[0]; assert.equal(m.to[0].email, "reader@example.com"); assert(!m.textContent.includes("reader@"));
  assert.equal(m.replyTo.email, env.EMAIL_REPLY_TO); assert.equal((await x.post({ do: "confirm", token: x.code(m) })).status, 200);
  const a = x.b.contacts.get("reader@example.com").attributes;
  assert.equal(a.CLT_FOLLOWS, "deal.ocs-mitie,firm.linklaters"); assert.equal(a.CLT_FIRMS, "linklaters"); assert.match(a.CLT_CONSENT, /^2026-12-30T09:00:00\.000Z \| wording .* \| alerts,testing$/); assert.equal(a.CLT_SEEN, String(x.u.latest));
});
test("altered, expired and wrong-purpose links are refused", async () => {
  const x = setup(); await x.post({ do: "subscribe", email: "reader@example.com", choices: ["brief"] }); const t = x.code(x.b.sent[0]);
  for (const token of ["", "abc", t.slice(0, -3) + "AAA", seal(env.CRON_SECRET, "manage", { e: "reader@example.com" })]) assert.equal((await x.post({ do: "confirm", token })).status, 422);
  x.clock.t += LIMITS.confirmHours * 36e5; assert.equal((await x.post({ do: "confirm", token: t })).status, 422); assert.equal(x.b.contacts.size, 0);
  assert.equal(open("another-secret-of-enough-length", "confirm", t, 0), null);
});
test("bad requests, other sites, robots and floods send nothing", async () => {
  const x = setup(), good = { do: "subscribe", email: "reader@example.com", choices: ["brief"] };
  assert.equal((await x.post(good, { origin: "https://evil.example" })).status, 403);
  for (const bad of [{ email: "nope" }, { email: "a@b.com,c@d.com" }, { choices: [] }, { choices: ["everything"] }, { choices: ["alerts"], follows: [] }]) assert.equal((await x.post({ ...good, ...bad })).status, 422);
  for (const act of ["constructor", "__proto__", undefined]) assert.equal((await x.post({ do: act })).status, 400);
  assert.equal((await x.post({ ...good, website: "x" })).status, 200); assert.equal(x.b.sent.length, 0);
  // The same address gets at most two confirmations a day, and the answer never changes.
  for (let i = 0; i < 4; i++) assert.deepEqual(await x.post(good, { "x-forwarded-for": "192.0.2." + (10 + i) }), { status: 200, ok: true }); assert.equal(x.b.sent.length, LIMITS.confirmPerAddress);
  let last; for (let i = 0; i < 7; i++) last = await x.post({ ...good, email: `r${i}@example.com` }); assert.equal(last.status, 422); assert.match(last.error, /hour/);
});
test("alerts go only to followers of what changed, once", async () => {
  const x = setup({ issues: [] }); await x.join(); await x.join({ email: "other@example.com", follows: ["deal.lseg-octus"] }); await x.join({ email: "firm@example.com", follows: ["firm.linklaters"] }); x.b.sent.length = 0;
  assert.equal((await x.daily()).alerts, 0); change(x.u); const r = await x.daily(); assert.equal(r.alerts, 2);
  assert.deepEqual(x.b.sent.map(m => m.to[0].email).sort(), ["firm@example.com", "reader@example.com"]);
  const m = x.b.sent[0]; assert.match(m.subject, /OCS \/ Mitie/); assert(m.htmlContent.includes("&lt;Cleared&gt;")); assert(m.htmlContent.includes("/uk/email/manage.html#")); assert.equal((await x.daily()).alerts, 0);
});
test("a failed alert is tried again the next day; the daily limit holds", async () => {
  const x = setup({ issues: [] }); await x.join(); change(x.u); x.b.fail = "/smtp/email"; assert.equal((await x.daily()).status, 500); x.b.fail = null; assert.equal((await x.daily()).alerts, 1);
  change(x.u); x.b.requests = LIMITS.daily - LIMITS.reserve; assert.deepEqual(await x.daily(), { status: 200, alerts: 0, waiting: 1, failed: 0, brief: "none" });
});
test("the weekly brief is sent once per issue, never late, and only to its readers", async () => {
  const x = setup(); assert.equal((await x.daily()).brief, "none"); await x.join(); assert.equal((await x.daily()).brief, "sent"); assert.equal((await x.daily()).brief, "already sent"); assert.equal(x.b.campaigns.length, 1);
  const c = x.b.campaigns[0]; assert(c.htmlContent.includes("{{ unsubscribe }}")); assert(!/href="\//.test(c.htmlContent)); assert.equal(c.recipients.listIds.length, 1);
  const late = setup(); await late.join(); late.clock.t += 5 * 864e5; assert.equal((await late.daily()).brief, "none");
});
test("readers can change their choices, and stopping deletes them", async () => {
  const x = setup({ issues: [] }), { manage: token } = await x.join(); assert.deepEqual(await x.post({ do: "choices", token }), { status: 200, ok: true, email: "r…@example.com", choices: ["alerts", "brief"], follows: ["deal.ocs-mitie"], firms: [] });
  await x.post({ do: "save", token, choices: ["alerts"], follows: ["firm.linklaters"] }); const c = x.b.contacts.get("reader@example.com"); assert.equal(c.attributes.CLT_FOLLOWS, "firm.linklaters"); assert.equal(c.listIds.length, 1);
  assert.equal((await x.post({ do: "stop", token }, {}, x.make({ isOpen: false }))).status, 200); assert.equal(x.b.contacts.size, 0); change(x.u); assert.equal((await x.daily()).alerts, 0); assert.equal((await x.post({ do: "stop", token })).status, 200);
});
test("someone who unsubscribed through Brevo gets nothing", async () => {
  const x = setup(); await x.join(); x.b.contacts.get("reader@example.com").emailBlacklisted = true; change(x.u); const r = await x.daily(); assert.equal(r.alerts, 0); assert.equal(r.brief, "none");
});
test("the daily send needs its secret, and errors never show an address", async () => {
  const seen = [], x = setup({ log: m => seen.push(m) }); assert.equal((await x.daily(undefined, "Bearer wrong")).status, 401); await x.join(); x.b.fail = "/contacts/"; const r = await x.post({ do: "stop", token: seal(env.CRON_SECRET, "manage", { e: "reader@example.com" }) }); assert.equal(r.status, 502); assert.match(seen[0], /Brevo DELETE/); assert(!seen.join().includes("reader"));
});
