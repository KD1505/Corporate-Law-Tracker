import { createHmac, randomBytes } from 'node:crypto';
import { OFFER, passExpiry } from './config.mjs';
import { readJson, writeJson, update } from './store.mjs';
import { packProblems } from './pack-schema.mjs';

const DAY = 86400000, LINK_MINUTES = 20, SESSION_DAYS = 30;
export const normalEmail = v => String(v || '').trim().toLowerCase();
export const validEmail = v => v.length <= 254 && /^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[a-z0-9-]{2,}$/i.test(v);
const newToken = () => randomBytes(32).toString('base64url');

/** All rules about who may read what. It knows nothing about web pages. */
export class PassService {
  constructor({ store, provider, mailer, secret, origin, sample, salesSwitch = false, now = () => Date.now() }) {
    if (!secret || secret.length < 32) throw new Error('PASS_SECRET must be at least 32 characters');
    Object.assign(this, { store, provider, mailer, secret, origin, sample, salesSwitch, now });
  }
  // Emails and tokens are hashed with a server secret, so a leaked key list identifies nobody.
  hash(value) { return createHmac('sha256', this.secret).update(value).digest('hex'); }
  passKey(email) { return `pass:${this.hash(`email:${normalEmail(email)}`)}`; }
  isActive(pass) { return Boolean(pass && pass.status === 'active' && pass.expiresAt > this.now()); }
  getPass(email) { return readJson(this.store, this.passKey(email)); }

  // ---------- packs ----------
  async packs() {
    const rows = await Promise.all((await this.store.keys('pack:')).map(k => readJson(this.store, k)));
    return [this.sample, ...rows.filter(Boolean)].sort((a, b) => (a.access === 'sample' ? -1 : b.access === 'sample' ? 1 : a.firm.name.localeCompare(b.firm.name)));
  }
  async pack(id) { return id === this.sample.firm.id ? this.sample : /^[a-z0-9-]{1,60}$/.test(id) ? readJson(this.store, `pack:${id}`) : null; }
  async savePack(pack) {
    const problems = packProblems(pack);
    if (pack?.access !== 'paid') problems.push('Only paid packs belong in the private store');
    if (problems.length) throw new Error(problems.join('; '));
    await writeJson(this.store, `pack:${pack.firm.id}`, pack);
  }

  // ---------- sales switch ----------
  async sales() {
    const reasons = [], flag = await readJson(this.store, 'sales:paused');
    if (!this.salesSwitch) reasons.push('Sales have not been opened');
    if (flag) reasons.push(`Paused: ${flag.reason}`);
    if (!this.provider) reasons.push('No payment provider');
    const packs = await this.packs(), ready = packs.filter(p => p.status === 'reviewed' && !packProblems(p).length);
    if (ready.length < OFFER.firmsRequired) reasons.push(`${ready.length} of ${OFFER.firmsRequired} packs are reviewed and complete`);
    const slots = this.#trim(await readJson(this.store, 'slots')), sold = slots.sold.length;
    if (sold + Object.keys(slots.holds).length >= OFFER.pilotCap) reasons.push('Every pilot place is taken');
    return { open: reasons.length === 0, reasons, sold, packs };
  }
  pause(reason) { return writeJson(this.store, 'sales:paused', { reason: String(reason || 'Paused by the owner').slice(0, 200), at: this.now() }); }
  async resume() { await this.store.take('sales:paused'); }
  #trim(slots) {
    const s = slots || { sold: [], holds: {} };
    return { sold: s.sold, holds: Object.fromEntries(Object.entries(s.holds).filter(([, until]) => until > this.now())) };
  }

  // ---------- buying ----------
  async startCheckout(emailInput, consent) {
    const email = normalEmail(emailInput);
    if (!validEmail(email)) return { error: 'email' };
    if (!consent) return { error: 'consent' };
    if (!(await this.sales()).open) return { error: 'closed' };
    if (this.isActive(await this.getPass(email))) { await this.requestLink(email); return { error: 'already' }; }
    const orderId = randomBytes(12).toString('hex');
    let held = false;
    await update(this.store, 'slots', raw => {
      const s = this.#trim(raw); held = s.sold.length + Object.keys(s.holds).length < OFFER.pilotCap;
      if (!held) return undefined;
      s.holds[orderId] = this.now() + OFFER.holdMinutes * 60000; return s;
    });
    if (!held) return { error: 'closed' };
    await writeJson(this.store, `order:${orderId}`, { id: orderId, email, status: 'pending', provider: this.provider.name, consent: { version: OFFER.consentVersion, at: this.now() }, createdAt: this.now() });
    try {
      const { url, reference } = await this.provider.startCheckout({ orderId });
      await writeJson(this.store, `ref:${reference}`, orderId);
      await update(this.store, `order:${orderId}`, o => ({ ...o, reference: o.reference || reference }));
      return { url, orderId };
    } catch (e) { await this.#releaseHold(orderId); throw e; }
  }
  #releaseHold(orderId) {
    return update(this.store, 'slots', raw => { const s = this.#trim(raw); if (!s.holds[orderId]) return undefined; delete s.holds[orderId]; return s; });
  }

  /**
   * Payment messages can arrive twice, late or out of order. Each step below is safe to repeat,
   * and a refund always beats a payment for the same order.
   */
  async handleNotification(body, header) {
    if (!this.provider) return { status: 503 };
    let event; try { event = this.provider.readNotification(body, header); } catch { return { status: 400 }; }
    if (!event) return { status: 401 };
    if (event.type === 'ignored') return { status: 200, result: 'ignored' };
    const orderId = event.orderId || await readJson(this.store, `ref:${event.reference}`);
    const order = orderId && await readJson(this.store, `order:${orderId}`);
    if (!order) return { status: 200, result: 'unknown-order' };
    if (event.type === 'paid') return this.#paid(orderId, event);
    if (event.type === 'refunded') return this.#refunded(orderId);
    if (event.type === 'failed') {
      await update(this.store, `order:${orderId}`, o => o.status === 'pending' ? { ...o, failedAt: this.now() } : undefined);
      await this.#releaseHold(orderId);
      return { status: 200, result: 'failed' };
    }
    return { status: 200, result: 'ignored' };
  }
  async #paid(orderId, event) {
    if (event.amountPence !== OFFER.pricePence || event.currency !== OFFER.currency) {
      await update(this.store, `order:${orderId}`, o => ({ ...o, problem: 'Payment amount did not match the price' }));
      return { status: 200, result: 'wrong-amount' };
    }
    const order = await update(this.store, `order:${orderId}`, o => o.status !== 'pending' ? undefined : { ...o, status: 'paid', paidAt: this.now(), reference: event.reference || o.reference });
    if (!['paid', 'refund-requested'].includes(order.status)) return { status: 200, result: 'already-refunded' };
    if (event.reference) await writeJson(this.store, `ref:${event.reference}`, orderId);
    // Someone paying twice (two tabs, say) keeps the first pass and gets the second payment back.
    const held = await this.getPass(order.email);
    if (this.isActive(held) && held.source === 'purchase' && held.orderId !== orderId) return this.#returnDuplicate(order);
    await update(this.store, 'slots', raw => { const s = this.#trim(raw); if (s.sold.includes(orderId) && !s.holds[orderId]) return undefined; delete s.holds[orderId]; if (!s.sold.includes(orderId)) s.sold.push(orderId); return s; });
    await update(this.store, this.passKey(order.email), p => {
      if (p?.orderId === orderId || p?.closedOrders?.includes(orderId)) return undefined;
      return { email: order.email, status: 'active', source: 'purchase', orderId, startedAt: order.paidAt, expiresAt: Math.max(passExpiry(order.paidAt), this.isActive(p) ? p.expiresAt : 0), closedOrders: p?.closedOrders || [] };
    });
    // A refund that landed while this message was being handled must win.
    const latest = await readJson(this.store, `order:${orderId}`);
    if (latest.status === 'refunded') { await this.#endAccess(order.email, orderId, 'refunded'); return { status: 200, result: 'already-refunded' }; }
    if (!latest.welcomedAt) {
      await this.sendLink(order.email, 'welcome'); // if sending fails, the provider retries and this runs again
      await update(this.store, `order:${orderId}`, o => ({ ...o, welcomedAt: this.now() }));
      return { status: 200, result: 'granted' };
    }
    return { status: 200, result: 'duplicate' };
  }
  async #returnDuplicate(order) {
    await this.#releaseHold(order.id);
    let first = false;
    await update(this.store, `order:${order.id}`, o => { first = !o.duplicate && o.status === 'paid'; return first ? { ...o, duplicate: true } : undefined; });
    if (!first) return { status: 200, result: 'duplicate-order' };
    try {
      const { notification } = await this.provider.requestRefund({ orderId: order.id, reference: order.reference });
      if (notification) await this.handleNotification(notification.body, notification.signature);
    } catch (e) { await update(this.store, `order:${order.id}`, o => ({ ...o, duplicate: false })); throw e; }
    return { status: 200, result: 'duplicate-order' };
  }
  async #refunded(orderId) {
    const order = await update(this.store, `order:${orderId}`, o => o.status === 'refunded' ? undefined : { ...o, status: 'refunded', refundedAt: this.now() });
    await this.#endAccess(order.email, orderId, 'refunded');
    await this.#releaseHold(orderId);
    if (!order.duplicate) await this.#stopRule(orderId);
    return { status: 200, result: 'refunded' };
  }
  #endAccess(email, orderId, status) {
    return update(this.store, this.passKey(email), p => p?.orderId === orderId && p.status === 'active' ? { ...p, status, endedAt: this.now(), closedOrders: [...(p.closedOrders || []), orderId] } : undefined);
  }
  // Counted when the buyer asks, so a slow refund cannot hide a problem.
  async #stopRule(orderId) {
    const list = await update(this.store, 'refunds', r => (r || []).includes(orderId) ? undefined : [...(r || []), orderId]);
    const first = (await readJson(this.store, 'slots'))?.sold.slice(0, OFFER.pilotCap) || [];
    if (list.filter(id => first.includes(id)).length >= OFFER.refundStop && !await readJson(this.store, 'sales:paused')) await this.pause(`${OFFER.refundStop} of the first ${OFFER.pilotCap} buyers asked for a refund`);
  }
  refundDeadline(pass) { return pass.startedAt + OFFER.refundDays * DAY; }
  canRefund(pass) { return this.isActive(pass) && pass.source === 'purchase' && this.now() <= this.refundDeadline(pass); }
  async requestRefund(email) {
    const pass = await this.getPass(email);
    if (!this.canRefund(pass)) return { error: 'not-available' };
    let first = false;
    const order = await update(this.store, `order:${pass.orderId}`, o => { first = o.status === 'paid'; return first ? { ...o, status: 'refund-requested', refundRequestedAt: this.now() } : undefined; });
    if (!first) return { ok: true, already: true };
    await this.#stopRule(order.id);
    try {
      const { notification } = await this.provider.requestRefund({ orderId: order.id, reference: order.reference });
      if (notification) await this.handleNotification(notification.body, notification.signature);
    } catch (e) {
      await update(this.store, `order:${order.id}`, o => o.status === 'refund-requested' ? { ...o, status: 'paid' } : undefined);
      throw e;
    }
    return { ok: true };
  }

  // ---------- signing in ----------
  async limited(name, value, max, seconds) {
    // Fixed windows: repeated attempts cannot keep somebody locked out for longer than one window.
    const key = `limit:${name}:${Math.floor(this.now() / (seconds * 1000))}:${this.hash(value)}`, row = await update(this.store, key, r => ({ n: (r?.n || 0) + 1 }), seconds);
    return row.n > max;
  }
  /** The caller always shows the same message, so nobody can use this to find out who bought a pass. */
  async requestLink(emailInput) {
    const email = normalEmail(emailInput);
    if (!validEmail(email) || await this.limited('link', email, 5, 3600)) return;
    if (this.isActive(await this.getPass(email))) await this.sendLink(email, 'sign-in');
  }
  async sendLink(email, kind) {
    const token = newToken();
    await writeJson(this.store, `link:${this.hash(token)}`, { email }, LINK_MINUTES * 60);
    // The token sits after '?t=' and the page needs a button press, so email scanners cannot use it up.
    await this.mailer.send({ to: email, kind, url: `${this.origin}/pass/open?t=${token}`, minutes: LINK_MINUTES });
  }
  async openLink(token) {
    if (!/^[\w-]{43}$/.test(token || '')) return null;
    const raw = await this.store.take(`link:${this.hash(token)}`);
    if (!raw) return null;
    const { email } = JSON.parse(raw);
    if (!this.isActive(await this.getPass(email))) return null;
    const session = newToken();
    await writeJson(this.store, `session:${this.hash(session)}`, { email, at: this.now() }, SESSION_DAYS * 86400);
    return { session, maxAge: SESSION_DAYS * 86400 };
  }
  /** Checked on every request, so a refund, removal or expiry takes effect at once on every device. */
  async reader(session) {
    if (!/^[\w-]{43}$/.test(session || '')) return null;
    const row = await readJson(this.store, `session:${this.hash(session)}`);
    if (!row) return null;
    const pass = await this.getPass(row.email);
    return this.isActive(pass) ? pass : null;
  }
  async signOut(session) { if (session) await this.store.take(`session:${this.hash(session)}`); }

  // ---------- owner actions ----------
  async grant(emailInput, note = '') {
    const email = normalEmail(emailInput);
    if (!validEmail(email)) return { error: 'email' };
    let created = false;
    const pass = await update(this.store, this.passKey(email), p => { created = !this.isActive(p); return created ? { email, status: 'active', source: 'free', note: String(note).slice(0, 200), startedAt: this.now(), expiresAt: passExpiry(this.now()), closedOrders: p?.closedOrders || [] } : undefined; });
    if (created) await this.sendLink(email, 'free');
    return { created, expiresAt: pass.expiresAt };
  }
  async revoke(email) { const p = await update(this.store, this.passKey(email), x => x?.source === 'free' && x.status === 'active' ? { ...x, status: 'removed', endedAt: this.now() } : undefined); return { removed: p?.status === 'removed' }; }
  async activePasses() { return (await Promise.all((await this.store.keys('pass:')).map(k => readJson(this.store, k)))).filter(p => this.isActive(p)); }
  /** Every pass includes every pack, so everyone with access is told. Repeating the same id only reaches people not yet told. */
  async announceCorrection({ id, firmId, text }) {
    if (!/^[a-z0-9-]{3,60}$/.test(id || '') || !text || !await this.pack(firmId)) return { error: 'Correction needs an id, a known firm and an explanation' };
    const key = `correction:${firmId}:${id}`;
    const row = await update(this.store, key, c => c ? undefined : { id, firmId, text: String(text).slice(0, 1000), at: this.now() });
    let sent = 0; const failed = [], firm = (await this.pack(firmId)).firm.name;
    for (const p of await this.activePasses()) {
      const told = `told:${firmId}:${id}:${this.hash(p.email)}`;
      if (!await this.store.compareAndSet(told, null, '1')) continue;
      try { await this.mailer.send({ to: p.email, kind: 'correction', firm, text: row.text, url: `${this.origin}/pass/pack/${firmId}` }); sent++; }
      catch { await this.store.take(told); failed.push(this.hash(p.email).slice(0, 8)); }
    }
    return { sent, failed: failed.length };
  }
  async corrections(firmId) { return (await Promise.all((await this.store.keys(`correction:${firmId}:`)).map(k => readJson(this.store, k)))).filter(Boolean).sort((a, b) => b.at - a.at); }
  async salesRecords() {
    const orders = await Promise.all((await this.store.keys('order:')).map(k => readJson(this.store, k)));
    return orders.filter(o => o?.paidAt).map(({ id, reference, status, paidAt, refundedAt, consent }) => ({ id, reference, status, paidAt: new Date(paidAt).toISOString(), refundedAt: refundedAt ? new Date(refundedAt).toISOString() : '', amountPence: OFFER.pricePence, consentVersion: consent.version }));
  }
}
