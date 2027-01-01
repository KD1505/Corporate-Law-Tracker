import { readFileSync } from 'node:fs';
import { OFFER, readConfig } from './config.mjs';
import { RedisRestStore, MemoryStore } from './store.mjs';
import { chooseProvider } from './payments.mjs';
import { PassService } from './access.mjs';
import { packProblems } from './pack-schema.mjs';
import * as v from './views.mjs';
import { timingSafeEqual } from 'node:crypto';

const file = name => readFileSync(new URL(name, import.meta.url), 'utf8');
export const loadSample = () => JSON.parse(file('./sample/linklaters.json'));
const ASSETS = { 'pass.css': ['text/css', () => file('./assets/pass.css')], 'client.mjs': ['text/javascript', () => file('./assets/client.mjs')], 'plan.mjs': ['text/javascript', () => file('./assets/plan.mjs')] };
// same-origin, not no-referrer: browsers send 'Origin: null' with no-referrer, which would break every form.
const COOKIE = '__Host-pass';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'";
const equal = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

const respond = (status, body, headers = {}) => new Response(body, { status, headers: { 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'same-origin', 'x-content-type-options': 'nosniff', 'content-security-policy': CSP, ...headers } });
const html = (status, options, headers) => respond(status, v.page(options), { 'content-type': 'text/html; charset=utf-8', ...headers });
const data = (status, value) => respond(status, JSON.stringify(value), { 'content-type': 'application/json' });
const go = (to, headers = {}) => respond(303, null, { location: to, ...headers });
const cookieOf = request => (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) || '';
const setCookie = (value, age) => `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;

/** Turns web requests into pages. `service` holds every access decision. */
export function createApp({ service, stage, adminToken = '', testCheckout = false }) {
  const offer = stage === 'live';
  const show = (status, title, body, extra = {}) => html(status, { title, body, offer, ...extra });
  const missing = () => show(404, 'Page not found', v.messageView('Page not found', 'Check the address, or sign in to see your packs.'));

  return async function handle(request, path) {
    if (stage === 'off') return respond(404, 'Not found', { 'content-type': 'text/plain' });
    const url = new URL(request.url), post = request.method === 'POST', route = path.replace(/^\/+|\/+$/g, '');
    if (!['GET', 'HEAD', 'POST'].includes(request.method)) return respond(405, null, { allow: 'GET, HEAD, POST' });

    if (route.startsWith('assets/')) {
      const a = ASSETS[route.slice(7)];
      return a && !post ? respond(200, a[1](), { 'content-type': `${a[0]}; charset=utf-8`, 'cache-control': 'public, max-age=300' }) : missing();
    }
    if (route === 'webhook') {
      if (!post || !service.provider) return missing();
      const r = await service.handleNotification(await request.text(), request.headers.get(service.provider.signatureHeader));
      return data(r.status, { result: r.result || 'rejected' });
    }
    if (route === 'admin') return post ? admin(request) : missing();

    // Every form is posted from our own page. Anything else is refused before it is read.
    if (post) {
      const from = request.headers.get('origin');
      if (!from || (from !== url.origin && from !== service.origin)) return show(403, 'Request refused', v.messageView('Request refused', 'Go back to the page and try again.'));
    }
    const form = post ? new URLSearchParams(await request.text()) : null;
    const session = cookieOf(request), reader = await service.reader(session);
    const caller = request.headers.get('x-vercel-forwarded-for') || request.headers.get('x-real-ip') || 'local';

    if (route === '' && !post && offer) return show(200, OFFER.name, v.offerView({ sales: await service.sales(), sample: service.sample }), { signedIn: Boolean(reader) });
    if (route === 'terms' && !post && offer) return show(200, 'Pass terms and privacy', v.termsView(), { signedIn: Boolean(reader) });
    if (route === 'buy' && post && offer) {
      if (await service.limited('buy', caller, 20, 3600)) return show(429, 'Please wait', v.messageView('Too many attempts', 'Please try again in an hour.'));
      const r = await service.startCheckout(form.get('email'), form.get('consent') === 'yes');
      if (r.url) return go(r.url);
      if (r.error === 'already') return show(200, 'You already have a pass', v.messageView('You already have a pass', 'We have emailed you a sign-in link. You have not been charged.'));
      const text = { email: 'Enter a full email address.', consent: 'Tick the box to get access straight away.', closed: '' }[r.error];
      return show(r.error === 'closed' ? 409 : 400, OFFER.name, v.offerView({ sales: await service.sales(), sample: service.sample, error: text }));
    }
    if (route === 'test-checkout' && testCheckout && service.provider?.name === 'mock') {
      if (!post) return show(200, 'Test checkout', v.testCheckoutView(url.searchParams.get('order')));
      const order = form.get('order'), message = service.provider.message(form.get('outcome') === 'paid' ? 'paid' : 'failed', order, `mock_${order}`);
      await service.handleNotification(message.body, message.signature);
      return go(form.get('outcome') === 'paid' ? '/pass/thanks' : '/pass/not-paid');
    }
    if (route === 'thanks' && offer) return show(200, 'Check your email', v.messageView('Check your email', 'When your payment is confirmed, we email you a sign-in link. This usually takes a minute.', '<p><a href="/pass/sign-in">Ask for another link</a></p>'));
    if (route === 'not-paid' && offer) return show(200, 'Payment not taken', v.messageView('Payment not taken', 'Your card was not charged and no pass was created.', '<p><a href="/pass">Try again</a></p>'));

    if (route === 'sign-in') {
      if (!post) return reader ? go('/pass/library') : show(200, 'Sign in', v.signInView());
      if (!await service.limited('sign-in', caller, 20, 3600)) await service.requestLink(form.get('email'));
      return show(200, 'Check your email', v.signInView({ sent: true }));
    }
    if (route === 'open') {
      if (!post) return show(200, 'Open your pass', v.openView(url.searchParams.get('t') || ''));
      const opened = await service.openLink(form.get('t'));
      return opened ? go('/pass/library', { 'set-cookie': setCookie(opened.session, opened.maxAge) }) : show(400, 'Sign in', v.signInView({ error: 'That link has expired or was already used. Ask for a new one.' }));
    }
    if (route === 'sign-out' && post) { await service.signOut(session); return go('/pass/sign-in', { 'set-cookie': setCookie('', 0) }); }

    const packId = route.match(/^pack\/([a-z0-9-]{1,60})$/)?.[1];
    if (packId && !post) {
      const free = offer && packId === service.sample.firm.id;
      // Same answer whether or not the pack exists, so addresses reveal nothing without a pass.
      if (!reader && !free) return go('/pass/sign-in');
      const pack = await service.pack(packId);
      return pack ? show(200, `${pack.firm.name} interview pack`, v.packView({ pack, corrections: await service.corrections(packId), buyer: Boolean(reader) }), { signedIn: Boolean(reader), script: true }) : missing();
    }
    if (['library', 'account', 'refund'].includes(route)) {
      if (!reader) return go('/pass/sign-in');
      if (route === 'library' && !post) return show(200, 'My packs', v.libraryView({ packs: await service.packs(), pass: reader }), { signedIn: true });
      let message = '';
      if (route === 'refund') {
        if (!post) return go('/pass/account');
        if (form.get('confirm') === 'yes') {
          const r = await service.requestRefund(reader.email);
          message = r.ok ? 'Refund requested. We will end your access when it is confirmed.' : 'This pass is outside the refund period.';
          if (r.ok && !service.isActive(await service.getPass(reader.email))) return show(200, 'Refund confirmed', v.messageView('Refund confirmed', `Your ${OFFER.priceLabel} is on its way back to your card. Your access has ended.`), { signedIn: false });
        }
      }
      return show(200, 'Account', v.accountView({ pass: reader, canRefund: service.canRefund(reader), deadline: service.refundDeadline(reader), message }), { signedIn: true });
    }
    return missing();
  };

  async function admin(request) {
    const given = (request.headers.get('authorization') || '').replace(/^Bearer /, '');
    if (adminToken.length < 32 || !equal(given, adminToken)) return missing();
    let b; try { b = await request.json(); } catch { return data(400, { error: 'Send JSON' }); }
    const actions = {
      status: async () => { const s = await service.sales(); return { open: s.open, reasons: s.reasons, sold: s.sold, active: (await service.activePasses()).length, packs: s.packs.map(p => ({ id: p.firm.id, status: p.status, problems: packProblems(p) })) }; },
      pause: async () => { await service.pause(b.reason); return { paused: true }; },
      resume: async () => { await service.resume(); return { paused: false }; },
      grant: () => service.grant(b.email, b.note),
      revoke: () => service.revoke(b.email),
      'save-pack': async () => { try { await service.savePack(b.pack); return { saved: b.pack.firm.id }; } catch (e) { return { error: e.message }; } },
      correction: () => service.announceCorrection(b),
      sales: () => service.salesRecords(),
    };
    if (!Object.hasOwn(actions, b?.action || '')) return data(400, { error: 'Unknown action', actions: Object.keys(actions) });
    const r = await actions[b.action]();
    return data(r.error ? 400 : 200, r);
  }
}

/** Builds the app from settings. Anything missing leaves the pass switched off rather than half open. */
export function appFromEnv(env = process.env, extra = {}) {
  const config = readConfig(env);
  if (config.stage === 'off') return createApp({ service: null, stage: 'off' });
  const store = extra.store || (config.hosted ? new RedisRestStore({ url: env.PASS_STORE_URL, token: env.PASS_STORE_TOKEN }) : new MemoryStore());
  if (!extra.mailer) throw new Error('No email sender is configured');
  if (!/^https?:\/\/[^/]+$/.test(config.origin)) throw new Error('PASS_ORIGIN is missing');
  const service = new PassService({ store, provider: chooseProvider(config), mailer: extra.mailer, secret: config.secret, origin: config.origin, sample: loadSample(), salesSwitch: config.salesSwitch });
  return createApp({ service, stage: config.stage, adminToken: config.adminToken, testCheckout: !config.hosted });
}
