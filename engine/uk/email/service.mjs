// Sign-up, choices and the daily send. The mailing provider holds the only copy of any address.
import { OPEN, SENDER, WORDING, CHOICES, LIMITS } from "./config.mjs";
import { seal, open as unseal } from "./token.mjs";
import { Brevo } from "./brevo.mjs";
import { confirmation, alert, brief } from "./messages.mjs";
import { origin } from "../follow/pages.mjs";

const FIELDS = ["CLT_CHOICES", "CLT_FOLLOWS", "CLT_FIRMS", "CLT_CONSENT", "CLT_SEEN", "CLT_MANAGE"];
const LISTS = { all: "CorpLawTracker: everyone", brief: "CorpLawTracker: weekly brief" };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const address = s => { const e = String(s || "").trim().toLowerCase(); return e.length <= 200 && /^[^\s@<>"(),:;\\]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(e) ? e : null; };
const masked = e => e.replace(/^(.)[^@]*/, "$1…");
const words = s => String(s || "").split(",").filter(Boolean);
const failed = m => { throw Object.assign(Error(m), { reader: true }); };

export function emailService({ env, updates, issues = [], data, isOpen = OPEN, now = () => Date.now(), fetchImpl = fetch, log = console.error }) {
  const configured = Boolean(env.BREVO_API_KEY && env.EMAIL_REPLY_TO && (env.CRON_SECRET || "").length >= 24), secret = env.CRON_SECRET;
  const brevo = new Brevo({ key: env.BREVO_API_KEY, fetchImpl });
  const visits = new Map(); let prepared, status;
  const lists = () => prepared ||= brevo.prepare(FIELDS, LISTS).catch(e => { prepared = null; throw e; });
  const mail = (to, message, tag, id) => brevo.send({ sender: SENDER, replyTo: { email: env.EMAIL_REPLY_TO, name: SENDER.name }, to: [{ email: to }], tags: [tag], ...message, ...(id ? { headers: { IdempotencyKey: id } } : {}) });

  /** Keeps only choices, firms and follows this site knows about. */
  function wishes(b) {
    const choices = Object.keys(CHOICES).filter(c => Array.isArray(b.choices) && b.choices.includes(c));
    const follows = [...new Set(Array.isArray(b.follows) ? b.follows : [])].filter(k => { const m = /^(deal|firm)\.([a-z0-9-]{1,80})$/.exec(k); return m && Object.hasOwn(m[1] === "deal" ? updates.deals : updates.firms, m[2]); }).slice(0, LIMITS.follows);
    const firms = [...new Set(Array.isArray(b.firms) ? b.firms : [])].filter(f => typeof f === "string" && Object.hasOwn(updates.firms, f)).slice(0, LIMITS.firms);
    if (!choices.length) failed("Choose at least one kind of email.");
    if (choices.includes("alerts") && !follows.length) failed("Follow at least one deal or firm before asking for alerts.");
    return { choices, follows: choices.includes("alerts") ? follows : [], firms: choices.includes("testing") ? firms : [] };
  }
  const consent = (w, at) => `${new Date(at).toISOString()} | wording ${WORDING} | ${w.choices.join(",")}`;
  const attributes = w => ({ CLT_CHOICES: w.choices.join(","), CLT_FOLLOWS: w.follows.join(","), CLT_FIRMS: w.firms.join(",") });

  const actions = {
    async subscribe(b, visitor) {
      const reply = { ok: true };
      if (b.website) return reply;                       // a field people cannot see, so only robots fill it in
      const email = address(b.email); if (!email) failed("Enter an email address, for example name@example.com.");
      const w = wishes(b), hour = now() - 36e5, recent = (visits.get(visitor) || []).filter(t => t > hour);
      if (recent.length >= LIMITS.perVisitorPerHour) failed("Too many requests. Try again in an hour.");
      if (visits.size > 5000) visits.clear();
      visits.set(visitor, [...recent, now()]);
      if (await brevo.sentToday("confirm") >= LIMITS.confirmPerDay) failed("We have reached today's limit for new sign-ups. Please try again tomorrow.");
      if (await brevo.sentTo(email, "confirm") >= LIMITS.confirmPerAddress) return reply;   // same answer, so nobody can learn who has signed up
      const token = seal(secret, "confirm", { e: email, ...w, expires: now() + LIMITS.confirmHours * 36e5 });
      await mail(email, confirmation(`${origin}/uk/email/confirm.html#${token}`, w.choices, LIMITS.confirmHours), "confirm");
      return reply;
    },
    async confirm(b) {
      const t = unseal(secret, "confirm", b.token, now()); if (!t) failed("This link has expired or is incomplete. Please sign up again.");
      const ids = await lists(), before = await brevo.contact(t.e), manage = seal(secret, "manage", { e: t.e });
      const body = { attributes: { ...attributes(t), CLT_CONSENT: consent(t, now()), CLT_SEEN: String(updates.latest), CLT_MANAGE: manage }, listIds: [ids.all, ...(t.choices.includes("brief") ? [ids.brief] : [])], emailBlacklisted: false };
      if (before) await brevo.update(t.e, { ...body, ...(t.choices.includes("brief") ? {} : { unlinkListIds: [ids.brief] }) });
      else await brevo.create({ email: t.e, ...body });
      return { ok: true, choices: t.choices, manage };
    },
    async choices(b) {
      const [t, c] = await holder(b);
      return { ok: true, email: masked(t.e), choices: words(c.attributes?.CLT_CHOICES), follows: words(c.attributes?.CLT_FOLLOWS), firms: words(c.attributes?.CLT_FIRMS) };
    },
    async save(b) {
      const [t, c] = await holder(b), w = wishes(b), ids = await lists(), hadAlerts = words(c.attributes?.CLT_CHOICES).includes("alerts");
      const wantsBrief = w.choices.includes("brief");
      await brevo.update(t.e, { attributes: { ...attributes(w), CLT_CONSENT: consent(w, now()), ...(hadAlerts ? {} : { CLT_SEEN: String(updates.latest) }) }, listIds: [ids.all, ...(wantsBrief ? [ids.brief] : [])], ...(wantsBrief ? {} : { unlinkListIds: [ids.brief] }) });
      return { ok: true, choices: w.choices };
    },
    async stop(b) {
      const t = unseal(secret, "manage", b.token, now()); if (!t) failed("This link is incomplete. Open it again from the email.");
      await brevo.remove(t.e);
      return { ok: true };
    },
  };
  async function holder(b) {
    const t = unseal(secret, "manage", b.token, now()); if (!t) failed("This link is incomplete. Open it again from the email.");
    const c = await brevo.contact(t.e); if (!c || c.emailBlacklisted) failed("This address is not getting any emails from us.");
    return [t, c];
  }

  return {
    /** Says whether setup is finished. It reveals nothing about anyone who has signed up. */
    async status() {
      if (!status || status.until < now()) {
        let sender = false; if (configured) try { sender = await brevo.senderActive(SENDER.email); } catch (e) { log(e.message); }
        status = { until: now() + 3e5, body: { open: isOpen && configured, configured, sender } };
      }
      return json(200, status.body);
    },
    async post(request) {
      const h = request.headers; let from = ""; try { from = new URL(h.get("origin")).host; } catch {}
      if (!from || from !== (h.get("host") || new URL(request.url).host)) return json(403, { error: "Please use the form on corplawtracker.com." });
      let b; try { const raw = await request.text(); if (raw.length > 12000) throw 0; b = JSON.parse(raw); } catch { return json(400, { error: "That request could not be read." }); }
      const act = b && Object.hasOwn(actions, b.do) ? b.do : null; if (!act) return json(400, { error: "That request could not be read." });
      // People must be able to stop emails even while sign-up is closed.
      if (!configured || (!isOpen && act !== "stop")) return json(503, { error: "Email updates are not open yet." });
      try { return json(200, await actions[act](b, (h.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown")); }
      catch (e) { if (e.reader) return json(422, { error: e.message }); log(e.message); return json(502, { error: "Our email service did not answer. Please try again later." }); }
    },
    async daily(request) {
      if (!configured || request.headers.get("authorization") !== `Bearer ${secret}`) return json(401, { error: "Not allowed" });
      if (!isOpen) return json(200, { open: false });
      const ids = await lists(), result = { alerts: 0, waiting: 0, failed: 0, brief: "none" };
      const people = (await brevo.members(ids.all)).filter(c => !c.emailBlacklisted);
      const due = people.filter(c => words(c.attributes?.CLT_CHOICES).includes("alerts")).map(c => {
        const seen = Number(c.attributes.CLT_SEEN) || 0, f = new Set(words(c.attributes.CLT_FOLLOWS));
        return { c, seen, changes: updates.changes.filter(x => x.n > seen && ((x.category === "Transactions" && f.has("deal." + x.id)) || x.firms.some(id => f.has("firm." + id)))) };
      }).filter(x => x.changes.length).sort((a, b) => a.seen - b.seen);

      const issue = [...issues].sort((a, b) => b.date.localeCompare(a.date))[0], today = new Date(now()).toISOString().slice(0, 10);
      const readers = people.filter(c => words(c.attributes?.CLT_CHOICES).includes("brief"));
      let room = LIMITS.daily - LIMITS.reserve - await brevo.sentToday();
      // Only a new brief goes out, once. The campaign name is the record that it was sent.
      if (issue && readers.length && issue.date <= today && now() - Date.parse(issue.date) < 4 * 864e5) {
        const name = "Weekly brief " + issue.date; let c = await brevo.campaign(name);
        if (c && c.status !== "draft") result.brief = "already sent";
        else if (readers.length > room) { result.brief = "too many readers for the plan"; log(`${name} not sent: ${readers.length} readers, room for ${room}`); }
        else { c ||= await brevo.createCampaign({ name, sender: SENDER, replyTo: env.EMAIL_REPLY_TO, ...brief(issue, data), recipients: { listIds: [ids.brief] } }); await brevo.sendCampaign(c.id); result.brief = "sent"; room -= readers.length; }
      }
      const queue = due.slice(0, Math.max(0, room)); result.waiting = due.length - queue.length;
      await Promise.all(Array.from({ length: 5 }, async () => {
        for (let x; (x = queue.shift());) try {
          await mail(x.c.email, alert(x.changes, `${origin}/uk/email/manage.html#${x.c.attributes.CLT_MANAGE || seal(secret, "manage", { e: x.c.email })}`), "alert", `alert-${x.c.id}-${updates.latest}`);
          await brevo.update(x.c.email, { attributes: { CLT_SEEN: String(updates.latest) } }); result.alerts++;
        } catch (e) { result.failed++; log(e.message); }
      }));
      return json(result.failed ? 500 : 200, result);
    },
  };
}
