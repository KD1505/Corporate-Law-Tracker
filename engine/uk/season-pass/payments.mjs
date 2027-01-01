import { createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { OFFER } from './config.mjs';

const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
const hmac = (secret, text) => createHmac('sha256', secret).update(text).digest('hex');

// Every provider turns its own messages into one shape:
// { id, type: 'paid' | 'failed' | 'refunded' | 'ignored', orderId, reference, amountPence, currency }

/** Pretend checkout for testing. No money moves. It hands out passes to anyone, so it refuses to load on any hosted site. */
export function mockProvider({ secret, hosted, now = () => Date.now() }) {
  if (hosted) throw new Error('The test payment provider only runs on a local machine');
  if (!secret) throw new Error('The test payment provider needs a secret');
  const sign = body => { const ts = Math.floor(now() / 1000); return `ts=${ts};h1=${hmac(secret, `${ts}:${body}`)}`; };
  return {
    name: 'mock',
    async startCheckout({ orderId }) { return { url: `/pass/test-checkout?order=${encodeURIComponent(orderId)}`, reference: `mock_${orderId}` }; },
    async requestRefund({ orderId, reference }) { return { notification: this.message('refunded', orderId, reference) }; },
    message(type, orderId, reference, overrides = {}) {
      const body = JSON.stringify({ id: `evt_${randomUUID()}`, type, orderId, reference, amountPence: OFFER.pricePence, currency: OFFER.currency, ...overrides });
      return { body, signature: sign(body) };
    },
    signatureHeader: 'x-mock-signature',
    readNotification(body, header) { if (!validSignature(body, header, secret, now(), 300)) return null; return JSON.parse(body); },
  };
}

/** Paddle Billing. Written from its public documentation. NOT yet run against a Paddle sandbox account. */
export function paddleProvider({ apiKey, webhookSecret, priceId, sandbox = true, fetchImpl = fetch, now = () => Date.now() }) {
  if (!apiKey || !webhookSecret || !priceId) throw new Error('Paddle is not configured');
  const base = sandbox ? 'https://sandbox-api.paddle.com' : 'https://api.paddle.com';
  const call = async (path, body) => {
    const r = await fetchImpl(base + path, { method: 'POST', headers: { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`Paddle returned ${r.status}`);
    return (await r.json()).data;
  };
  return {
    name: 'paddle',
    async startCheckout({ orderId }) {
      const t = await call('/transactions', { items: [{ price_id: priceId, quantity: 1 }], custom_data: { order_id: orderId }, collection_mode: 'automatic' });
      if (!t?.checkout?.url) throw new Error('Paddle did not return a checkout address');
      return { url: t.checkout.url, reference: t.id };
    },
    // Paddle may hold a refund for approval, so access ends only when its later message confirms it.
    async requestRefund({ reference }) { await call('/adjustments', { action: 'refund', type: 'full', transaction_id: reference, reason: 'Buyer asked for a refund within the refund period' }); return {}; },
    signatureHeader: 'paddle-signature',
    readNotification(body, header) {
      if (!validSignature(body, header, webhookSecret, now(), 5)) return null;
      const e = JSON.parse(body), d = e.data || {}, out = { id: e.event_id, type: 'ignored', reference: d.id };
      if (e.event_type === 'transaction.completed' || e.event_type === 'transaction.payment_failed') {
        return { ...out, type: e.event_type === 'transaction.completed' ? 'paid' : 'failed', orderId: d.custom_data?.order_id, currency: d.currency_code, amountPence: Number(d.details?.totals?.grand_total ?? d.details?.totals?.total) };
      }
      if (['adjustment.created', 'adjustment.updated'].includes(e.event_type) && d.action === 'refund' && d.type === 'full' && d.status === 'approved') return { ...out, type: 'refunded', reference: d.transaction_id };
      return out;
    },
  };
}

export function validSignature(body, header, secret, nowMs, toleranceSeconds) {
  const parts = String(header || '').split(';').map(p => p.split('='));
  const ts = parts.find(p => p[0] === 'ts')?.[1], hashes = parts.filter(p => p[0] === 'h1').map(p => p[1]);
  if (!/^\d+$/.test(ts || '') || !hashes.length || Math.abs(nowMs / 1000 - Number(ts)) > toleranceSeconds) return false;
  const expected = hmac(secret, `${ts}:${body}`);
  return hashes.some(h => same(h, expected));
}

export function chooseProvider(config, now) {
  const e = config.env;
  if (config.provider === 'mock') return mockProvider({ secret: config.secret, hosted: config.hosted, now });
  if (config.provider === 'paddle') return paddleProvider({ apiKey: e.PADDLE_API_KEY, webhookSecret: e.PADDLE_WEBHOOK_SECRET, priceId: e.PADDLE_PRICE_ID, sandbox: e.PADDLE_ENV !== 'live', now });
  return null;
}
