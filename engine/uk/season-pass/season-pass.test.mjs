import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createApp, appFromEnv, loadSample } from './app.mjs';
import { PassService } from './access.mjs';
import { MemoryStore, RedisRestStore, update } from './store.mjs';
import { mockProvider, paddleProvider, chooseProvider } from './payments.mjs';
import { Outbox } from './mail.mjs';
import { OFFER, passExpiry, readConfig } from './config.mjs';
import { packProblems } from './pack-schema.mjs';
import { countdown, changesSince } from './assets/plan.mjs';
import { testPack, testPacks } from './fixtures.mjs';

const SECRET = 's'.repeat(40), ADMIN = 'a'.repeat(40), ORIGIN = 'https://site.test', DAY = 86400000;
async function setup({ packs = testPacks(), sales = true, stage = 'live', start = '2027-02-15T12:00:00Z' } = {}) {
  let t = Date.parse(start); const now = () => t;
  const store = new MemoryStore(now), mailer = new Outbox(), provider = mockProvider({ secret: SECRET, hosted: false, now });
  const service = new PassService({ store, provider, mailer, secret: SECRET, origin: ORIGIN, sample: loadSample(), salesSwitch: sales, now });
  for (const p of packs) await service.savePack(p);
  const app = createApp({ service, stage, adminToken: ADMIN, testCheckout: true });
  const get = (path, cookie) => app(new Request(`${ORIGIN}/pass/${path}`, { headers: cookie ? { cookie } : {} }), path.split('?')[0]);
  const post = (path, form = {}, { cookie, origin = ORIGIN } = {}) => app(new Request(`${ORIGIN}/pass/${path}`, { method: 'POST', headers: { ...(origin && { origin }), ...(cookie && { cookie }), 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form).toString() }), path);
  const notify = async (type, orderId, extra) => { const m = provider.message(type, orderId, `mock_${orderId}`, extra); return { ...m, ...await service.handleNotification(m.body, m.signature) }; };
  const signIn = async () => { const link = mailer.sent.at(-1).url, r = await post('open', { t: new URL(link).searchParams.get('t') }); return r.headers.get('set-cookie')?.split(';')[0]; };
  const buy = async (email = 'buyer@example.com') => { const { orderId } = await service.startCheckout(email, true); const r = await notify('paid', orderId); return { orderId, r }; };
  return { store, mailer, provider, service, app, get, post, notify, signIn, buy, now, forward: ms => { t += ms; } };
}

test('purchase: pay, receive a link, sign in and read every pack', async () => {
  const s = await setup();
  const r = await s.post('buy', { email: ' Buyer@Example.com ', consent: 'yes' });
  assert.equal(r.status, 303);
  const order = new URL(r.headers.get('location'), ORIGIN).searchParams.get('order');
  assert.equal(await s.service.getPass('buyer@example.com'), null, 'no access before payment');
  await s.post('test-checkout', { order, outcome: 'paid' });
  assert.equal(s.mailer.sent.length, 1); assert.equal(s.mailer.sent[0].to, 'buyer@example.com');
  const cookie = await s.signIn(), page = await s.get('pack/test-firm-3', cookie);
  assert.equal(page.status, 200); assert.match(await page.text(), /PRIVATE-MARKER-3/);
  assert.match(page.headers.get('cache-control'), /no-store/); assert.match(page.headers.get('x-robots-tag'), /noindex/);
});

test('duplicate notification: one pass, one sale, one email', async () => {
  const s = await setup(), { orderId } = await s.service.startCheckout('b@example.com', true);
  const m = s.provider.message('paid', orderId, 'x');
  assert.equal((await s.service.handleNotification(m.body, m.signature)).result, 'granted');
  assert.equal((await s.service.handleNotification(m.body, m.signature)).result, 'duplicate');
  await s.notify('paid', orderId);
  assert.equal(s.mailer.sent.length, 1); assert.equal((await s.service.sales()).sold, 1);
});

test('failed payment: no pass, no email, place released, retry works', async () => {
  const s = await setup(), { orderId } = await s.service.startCheckout('b@example.com', true);
  await s.notify('failed', orderId);
  assert.equal(await s.service.getPass('b@example.com'), null); assert.equal(s.mailer.sent.length, 0);
  assert.deepEqual(JSON.parse(await s.store.getRaw('slots')).holds, {});
  await s.notify('paid', orderId);
  assert.ok(s.service.isActive(await s.service.getPass('b@example.com')));
  await s.notify('failed', orderId);
  assert.ok(s.service.isActive(await s.service.getPass('b@example.com')), 'a late failure cannot remove a paid pass');
});

test('refund: ends access on every device at once and cannot be undone by a repeated payment message', async () => {
  const s = await setup(), { orderId } = await s.buy(), cookie = await s.signIn();
  const r = await s.post('refund', { confirm: 'yes' }, { cookie });
  assert.match(await r.text(), /Refund confirmed/);
  assert.equal((await s.get('pack/test-firm-1', cookie)).headers.get('location'), '/pass/sign-in');
  assert.equal((await s.notify('paid', orderId)).result, 'already-refunded');
  assert.equal(s.service.isActive(await s.service.getPass('buyer@example.com')), false);
  assert.ok((await s.buy()).r.result === 'granted', 'the buyer may buy again');
});

test('refund arriving before the payment message still wins', async () => {
  const s = await setup(), { orderId } = await s.service.startCheckout('b@example.com', true);
  await s.notify('refunded', orderId); await s.notify('paid', orderId);
  assert.equal(await s.service.getPass('b@example.com'), null); assert.equal(s.mailer.sent.length, 0);
});

test('refund period is 30 days and refunds do not apply to free access', async () => {
  const s = await setup(); await s.buy();
  s.forward(30 * DAY); assert.ok(s.service.canRefund(await s.service.getPass('buyer@example.com')));
  s.forward(1); assert.equal((await s.service.requestRefund('buyer@example.com')).error, 'not-available');
  await s.service.grant('free@example.com'); assert.equal(s.service.canRefund(await s.service.getPass('free@example.com')), false);
});

test('a refund the provider rejects leaves access in place and can be tried again', async () => {
  const s = await setup(), { orderId } = await s.buy(), real = s.provider.requestRefund;
  s.provider.requestRefund = async () => { throw new Error('down'); };
  await assert.rejects(s.service.requestRefund('buyer@example.com'));
  assert.equal(JSON.parse(await s.store.getRaw(`order:${orderId}`)).status, 'paid');
  s.provider.requestRefund = real; assert.ok((await s.service.requestRefund('buyer@example.com')).ok);
});

test('expiry is set for each buyer', async () => {
  assert.equal(new Date(passExpiry(Date.parse('2027-01-10T00:00:00Z'))).toISOString(), '2027-08-31T22:59:59.999Z');
  assert.equal(new Date(passExpiry(Date.parse('2027-04-15T09:00:00Z'))).toISOString(), '2027-10-15T09:00:00.000Z');
  assert.equal(new Date(passExpiry(Date.parse('2027-08-31T09:00:00Z'))).toISOString(), '2028-02-29T09:00:00.000Z', 'month ends do not spill over');
  const s = await setup({ start: '2027-04-15T09:00:00Z' }); await s.buy(); let cookie = await s.signIn();
  s.forward(29 * DAY); assert.equal((await s.get('library', cookie)).status, 200);
  s.forward(140 * DAY); await s.service.requestLink('buyer@example.com'); cookie = await s.signIn();
  assert.equal((await s.get('library', cookie)).status, 200, 'still open after 31 August for a late buyer');
  s.forward(16 * DAY); assert.equal((await s.get('library', cookie)).status, 303, 'closed after six months');
  const sent = s.mailer.sent.length; await s.service.requestLink('buyer@example.com'); assert.equal(s.mailer.sent.length, sent);
});

test('lost link: a new one works, works once, expires, and never reveals who has a pass', async () => {
  const s = await setup(); await s.buy();
  const known = await (await s.post('sign-in', { email: 'BUYER@example.com' })).text(), unknown = await (await s.post('sign-in', { email: 'nobody@example.com' })).text();
  assert.equal(known, unknown); assert.equal(s.mailer.sent.length, 2);
  const t = new URL(s.mailer.sent[1].url).searchParams.get('t');
  assert.equal((await s.get(`open?t=${t}`)).status, 200, 'an email scanner opening the link does not use it up');
  assert.equal((await s.post('open', { t })).status, 303); assert.equal((await s.post('open', { t })).status, 400);
  await s.service.requestLink('buyer@example.com'); const late = new URL(s.mailer.sent.at(-1).url).searchParams.get('t');
  s.forward(21 * 60000); assert.equal((await s.post('open', { t: late })).status, 400);
});

test('nobody without a pass can fetch paid text by any address', async () => {
  const s = await setup();
  const paths = ['', 'terms', 'library', 'account', 'refund', 'thanks', 'sign-in', 'pack', 'pack/', 'pack/test-firm-1', 'pack/test-firm-1/', 'pack/TEST-FIRM-1', 'pack/test-firm-1.json', 'pack/../pack/test-firm-1', 'packs/test-firm-1', 'assets/../sample/linklaters.json', 'assets/test-firm-1', 'admin', 'webhook', 'pack/pack:test-firm-1', 'test-firm-1'];
  for (const cookie of [undefined, '__Host-pass=', `__Host-pass=${'x'.repeat(43)}`, '__Host-pass=../../x'])
    for (const p of paths) assert.doesNotMatch(await (await s.get(p, cookie)).text(), /PRIVATE-MARKER/, p);
  assert.equal((await s.get('pack/test-firm-1')).headers.get('location'), (await s.get('pack/no-such-firm')).headers.get('location'));
  assert.equal((await s.get('pack/linklaters')).status, 200, 'the sample stays free');
});

test('forged, stale and wrong-value payment messages give nothing', async () => {
  const s = await setup(), { orderId } = await s.service.startCheckout('b@example.com', true), m = s.provider.message('paid', orderId, 'r');
  assert.equal((await s.service.handleNotification(m.body.replace('paid', 'paid '), m.signature)).status, 401);
  assert.equal((await s.service.handleNotification(m.body, null)).status, 401);
  assert.equal((await s.notify('paid', orderId, { amountPence: 1 })).result, 'wrong-amount');
  assert.equal((await s.notify('paid', orderId, { currency: 'INR' })).result, 'wrong-amount');
  s.forward(6 * 60000); assert.equal((await s.service.handleNotification(m.body, m.signature)).status, 401);
  assert.equal(await s.service.getPass('b@example.com'), null);
});

test('the pilot cap holds under simultaneous checkouts, and abandoned ones free their place', async () => {
  const s = await setup(), tries = await Promise.all(Array.from({ length: 40 }, (_, i) => s.service.startCheckout(`p${i}@example.com`, true).catch(() => ({ error: 'busy' }))));
  assert.ok(tries.filter(r => r.url).length <= OFFER.pilotCap);
  for (let i = 0; i < 40; i++) await s.service.startCheckout(`q${i}@example.com`, true);
  assert.equal(Object.keys(JSON.parse(await s.store.getRaw('slots')).holds).length, OFFER.pilotCap);
  assert.equal((await s.service.startCheckout('late@example.com', true)).error, 'closed');
  s.forward(31 * 60000); assert.ok((await s.service.startCheckout('late@example.com', true)).url);
});

test('paying twice keeps one pass and returns the second payment', async () => {
  const s = await setup(), a = await s.service.startCheckout('b@example.com', true), b = await s.service.startCheckout('b@example.com', true);
  await s.notify('paid', a.orderId); await s.notify('paid', b.orderId);
  assert.equal(JSON.parse(await s.store.getRaw(`order:${b.orderId}`)).status, 'refunded');
  const pass = await s.service.getPass('b@example.com'); assert.ok(s.service.isActive(pass)); assert.equal(pass.orderId, a.orderId);
  assert.equal((await s.service.sales()).sold, 1); assert.equal(await s.store.getRaw('refunds'), null, 'not counted as an unhappy buyer');
});

test('sales stay shut until switched on with ten reviewed packs, and can be paused', async () => {
  assert.match((await (await setup({ sales: false })).service.sales()).reasons.join(), /not been opened/);
  assert.match((await (await setup({ packs: testPacks(9) })).service.sales()).reasons.join(), /9 of 10/);
  assert.equal((await (await setup({ packs: testPacks(10, 'draft') })).service.startCheckout('b@example.com', true)).error, 'closed');
  const s = await setup(); assert.ok((await s.service.sales()).open);
  await s.service.pause('Checking a source'); assert.equal((await s.service.startCheckout('b@example.com', true)).error, 'closed');
  await s.service.resume(); assert.ok((await s.service.sales()).open);
});

test('three refunds among the first buyers pause sales', async () => {
  const s = await setup();
  for (const n of [1, 2, 3]) { await s.buy(`r${n}@example.com`); await s.service.requestRefund(`r${n}@example.com`); assert.equal((await s.service.sales()).open, n < 3); }
});

test('free access works while sales are closed and does not use a pilot place', async () => {
  const s = await setup({ sales: false, stage: 'testers' });
  assert.equal((await s.get('')).status, 404); assert.equal((await s.get('pack/linklaters')).status, 303);
  assert.equal((await s.service.grant('tester@example.com')).created, true); assert.equal((await s.service.grant('tester@example.com')).created, false);
  const cookie = await s.signIn(); assert.equal((await s.get('library', cookie)).status, 200); assert.equal((await s.service.sales()).sold, 0);
  await s.service.revoke('tester@example.com'); assert.equal((await s.get('library', cookie)).status, 303);
});

test('a correction reaches everyone with access exactly once, even after a sending failure', async () => {
  const s = await setup(); await s.buy('a@example.com'); await s.buy('b@example.com'); await s.service.requestRefund('b@example.com'); await s.service.grant('c@example.com');
  const send = s.mailer.send.bind(s.mailer); s.mailer.send = async m => { if (m.to === 'c@example.com') throw new Error('down'); return send(m); };
  const note = { id: 'date-fix', firmId: 'test-firm-1', text: 'The completion date was wrong.' };
  assert.deepEqual(await s.service.announceCorrection(note), { sent: 1, failed: 1 });
  s.mailer.send = send; assert.deepEqual(await s.service.announceCorrection(note), { sent: 1, failed: 0 }); assert.deepEqual(await s.service.announceCorrection(note), { sent: 0, failed: 0 });
  assert.deepEqual(s.mailer.sent.filter(m => m.kind === 'correction').map(m => m.to).sort(), ['a@example.com', 'c@example.com']);
  await s.service.requestLink('a@example.com'); const cookie = await s.signIn();
  assert.match(await (await s.get('pack/test-firm-1', cookie)).text(), /completion date was wrong/);
});

test('forms from other sites and unauthorised owner actions are refused', async () => {
  const s = await setup();
  for (const origin of ['https://evil.test', 'null', undefined]) assert.equal((await s.post('sign-in', { email: 'a@example.com' }, { origin: origin ?? '' })).status, 403);
  const admin = (token, body) => s.app(new Request(`${ORIGIN}/pass/admin`, { method: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) }), 'admin');
  assert.equal((await admin('', { action: 'status' })).status, 404); assert.equal((await admin('b'.repeat(40), { action: 'status' })).status, 404);
  assert.equal((await (await admin(ADMIN, { action: 'status' })).json()).open, true); assert.equal((await admin(ADMIN, { action: 'constructor' })).status, 400);
  const open = createApp({ service: s.service, stage: 'live', adminToken: '' });
  assert.equal((await open(new Request(`${ORIGIN}/pass/admin`, { method: 'POST', headers: { authorization: 'Bearer ' }, body: '{}' }), 'admin')).status, 404, 'no token set means no owner access');
});

test('sign-in emails are limited, consent is required and typed text is escaped', async () => {
  const s = await setup(); await s.buy(); for (let i = 0; i < 9; i++) await s.service.requestLink('buyer@example.com');
  assert.equal(s.mailer.sent.length, 6);
  assert.equal((await s.post('buy', { email: 'x@example.com' })).status, 400); assert.equal((await s.post('buy', { email: 'bad', consent: 'yes' })).status, 400);
  assert.doesNotMatch(await (await s.get('open?t="><script>alert(1)</script>')).text(), /<script>alert/);
});

test('stored keys and session records do not expose tokens or addresses', async () => {
  const s = await setup(); await s.buy(); const token = new URL(s.mailer.sent[0].url).searchParams.get('t'), all = [...s.store.map.keys()].join();
  assert.ok(!all.includes('buyer@') && ![...s.store.map.entries()].flat().map(String).join().includes(token));
});

test('settings: off by default, test payments never load on a hosted site', async () => {
  const off = appFromEnv({}); for (const p of ['', 'library', 'pack/linklaters', 'assets/pass.css', 'admin']) assert.equal((await off(new Request(`${ORIGIN}/pass/${p}`), p)).status, 404);
  assert.throws(() => chooseProvider(readConfig({ PASS_STAGE: 'live', PASS_PAYMENT_PROVIDER: 'mock', PASS_SECRET: SECRET, VERCEL: '1' })), /local machine/);
  assert.throws(() => appFromEnv({ PASS_STAGE: 'live', VERCEL: '1', PASS_SECRET: SECRET }));
  assert.throws(() => new PassService({ secret: 'short' }), /32/);
});

test('Paddle messages: signature, payment, approved refund and pending refund', async () => {
  const t = 1800000000000, p = paddleProvider({ apiKey: 'k', webhookSecret: 'w', priceId: 'pri', now: () => t });
  const sign = (b, ts = t / 1000) => `ts=${ts};h1=${createHmac('sha256', 'w').update(`${ts}:${b}`).digest('hex')}`;
  const read = e => { const b = JSON.stringify(e); return p.readNotification(b, sign(b)); };
  assert.deepEqual(read({ event_id: 'e', event_type: 'transaction.completed', data: { id: 'txn', currency_code: 'GBP', custom_data: { order_id: 'o' }, details: { totals: { grand_total: '2900' } } } }), { id: 'e', type: 'paid', reference: 'txn', orderId: 'o', currency: 'GBP', amountPence: 2900 });
  const adj = status => read({ event_id: 'e', event_type: 'adjustment.updated', data: { id: 'adj', action: 'refund', type: 'full', status, transaction_id: 'txn' } });
  assert.equal(adj('approved').type, 'refunded'); assert.equal(adj('approved').reference, 'txn'); assert.equal(adj('pending_approval').type, 'ignored');
  assert.equal(p.readNotification('{}', sign('{}', t / 1000 - 6)), null); assert.equal(p.readNotification('{}', `ts=${t / 1000};h1=00`), null);
});

test('the Redis store sends the expected commands and compares before writing', async () => {
  const calls = [], store = new RedisRestStore({ url: 'https://r.test', token: 't', fetchImpl: async (_, o) => { calls.push(JSON.parse(o.body)); return Response.json({ result: calls.at(-1)[0] === 'EVAL' ? 1 : null }); } });
  await update(store, 'k', v => (assert.equal(v, null), { a: 1 }), 60);
  assert.deepEqual(calls[0], ['GET', 'k']); assert.deepEqual(calls[1].slice(2), ['1', 'k', '0', '', '{"a":1}', '60']);
  await store.take('k'); assert.deepEqual(calls[2], ['GETDEL', 'k']);
});

test('the pack format rejects exchange copies, missing sources, thin packs and wrong marks', () => {
  assert.deepEqual(packProblems(loadSample()), []);
  const broken = change => { const p = testPack(1); change(p); return packProblems(p).join('; '); };
  assert.match(broken(p => { p.sources.seg_ll.url = 'https://www.londonstockexchange.com/news/x'; }), /exchange announcement/);
  assert.match(broken(p => { p.sources.seg_ll.url = 'https://data.fca.org.uk/artefacts/NSM/RNS/x.html'; }), /exchange announcement/);
  assert.match(broken(p => { p.mandates[0].claims[0].locator = ''; }), /no page/); assert.match(broken(p => { p.mandates.pop(); }), /Only 3 mandates/);
  assert.match(broken(p => { p.questions.pop(); }), /Only 9 questions/); assert.match(broken(p => { p.questions[0].marking[0].marks = 9; }), /do not add up/);
  assert.match(broken(p => { p.mandates[0].commercialPoint = 'word '.repeat(121); }), /121 words/);
});

test('countdown plan covers every step once, ends the day before and handles short notice', () => {
  for (const [day, left] of [['2027-02-17', 2], ['2027-02-20', 5], ['2027-03-10', 23]]) {
    const p = countdown('2027-02-15', day), steps = p.days.flatMap(d => d.steps.map(x => x.id));
    assert.equal(p.left, left); assert.equal(new Set(steps).size, 9); assert.equal(steps.length, 9); assert.equal(p.days.at(-1).steps[0].id, 'final');
    assert.ok(p.days.every(d => d.date >= '2027-02-15' && d.date < day)); assert.deepEqual(p.days.map(d => d.date), p.days.map(d => d.date).sort());
  }
  assert.equal(countdown('2027-02-15', '2027-02-16').state, 'soon'); assert.equal(countdown('2027-02-15', '2027-02-15').state, 'soon');
  assert.equal(countdown('2027-02-15', '2027-02-14').state, 'past'); assert.equal(countdown('2027-02-15', '').state, 'invalid');
});

test('what changed: only later developments on the chosen deals', () => {
  const c = loadSample().changes; assert.equal(changesSince(c, '').length, c.length);
  assert.deepEqual(changesSince(c, '2026-12-01', ['nexfibre']).map(x => x.date), ['2026-12-14', '2026-12-23']); assert.deepEqual(changesSince(c, '2026-12-01', ['segro']), []);
});

test('no paid pack is committed to this public repository', () => {
  const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8', cwd: new URL('../../../', import.meta.url) }).split('\n').filter(f => /\.(json|m?js|html|md)$/.test(f) && !f.startsWith('node_modules/') && !f.endsWith('fixtures.mjs'));
  for (const f of files) { let text; try { text = readFileSync(new URL(`../../../${f}`, import.meta.url), 'utf8'); } catch { continue; } assert.doesNotMatch(text, /"access":\s*"paid"/, f); }
});
