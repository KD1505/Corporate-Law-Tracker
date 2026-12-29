// The few Brevo calls this site needs. Errors never include an address or the key.
export class Brevo {
  constructor({ key, fetchImpl = fetch }) { this.key = key; this.fetchImpl = fetchImpl; }
  async call(method, path, body, { allow = [], headers } = {}) {
    const r = await this.fetchImpl("https://api.brevo.com/v3" + path, { method, headers: { "api-key": this.key, accept: "application/json", ...(body ? { "content-type": "application/json" } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
    if (!r.ok) { if (allow.includes(r.status)) return null; throw Error(`Brevo ${method} ${path.split(/[?]/)[0].replace(/contacts\/[^/]*(@|%40)[^/]*/, "contacts/…")} returned ${r.status}`); }
    const text = await r.text();
    return text ? JSON.parse(text) : {};
  }
  send(message) { return this.call("POST", "/smtp/email", message); }
  async senderActive(email) { return ((await this.call("GET", "/senders")).senders || []).some(s => s.email === email && s.active); }
  async sentToday(tag) { return (await this.call("GET", "/smtp/statistics/aggregatedReport?days=1" + (tag ? "&tag=" + tag : ""))).requests || 0; }
  async sentTo(email, tag) { return ((await this.call("GET", `/smtp/statistics/events?limit=50&days=1&event=requests&email=${encodeURIComponent(email)}`)).events || []).filter(e => e.tag === tag || e.tag?.includes?.(tag)).length; }
  contact(email) { return this.call("GET", "/contacts/" + encodeURIComponent(email), null, { allow: [404] }); }
  remove(email) { return this.call("DELETE", "/contacts/" + encodeURIComponent(email), null, { allow: [404] }); }
  update(email, body) { return this.call("PUT", "/contacts/" + encodeURIComponent(email), body); }
  create(body) { return this.call("POST", "/contacts", body); }
  async members(list) {
    const out = [];
    for (let offset = 0; ; offset += 500) { const { contacts = [] } = await this.call("GET", `/contacts/lists/${list}/contacts?limit=500&offset=${offset}`); out.push(...contacts); if (contacts.length < 500) return out; }
  }
  /** Creates the fields and lists the first time, so nobody has to set them up by hand. Brevo ignores unknown fields silently. */
  async prepare(fields, names) {
    const have = new Set(((await this.call("GET", "/contacts/attributes")).attributes || []).map(a => a.name));
    for (const f of fields) if (!have.has(f)) await this.call("POST", "/contacts/attributes/normal/" + f, { type: "text" });
    const lists = (await this.call("GET", "/contacts/lists?limit=50")).lists || [], ids = {};
    let folder;
    for (const [k, name] of Object.entries(names)) {
      let id = lists.find(l => l.name === name)?.id;
      if (!id) { folder ||= (await this.call("GET", "/contacts/folders?limit=10")).folders?.[0]?.id || (await this.call("POST", "/contacts/folders", { name: "CorpLawTracker" })).id; id = (await this.call("POST", "/contacts/lists", { name, folderId: folder })).id; }
      ids[k] = id;
    }
    return ids;
  }
  async campaign(name) { return ((await this.call("GET", "/emailCampaigns?limit=50&sort=desc")).campaigns || []).find(c => c.name === name) || null; }
  createCampaign(body) { return this.call("POST", "/emailCampaigns", body); }
  sendCampaign(id) { return this.call("POST", `/emailCampaigns/${id}/sendNow`); }
}
