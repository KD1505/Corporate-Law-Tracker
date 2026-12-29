// Local copy of the Season Pass with a pretend checkout. Never used on a hosted site.
//   node engine/uk/season-pass/dev.mjs [folder of private packs] [port]
import http from 'node:http';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createApp, loadSample } from './app.mjs';
import { PassService } from './access.mjs';
import { MemoryStore } from './store.mjs';
import { mockProvider } from './payments.mjs';
import { Outbox } from './mail.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const TYPES = { '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json' };

export async function startDev({ packs = [], port = 0, openSales = false } = {}) {
  const secret = 'local-only-secret-local-only-secret', mailer = new Outbox(), store = new MemoryStore();
  let origin = '';
  const service = new PassService({ store, provider: mockProvider({ secret, hosted: false }), mailer, secret, origin, sample: loadSample(), salesSwitch: openSales });
  for (const p of packs) await service.savePack(p);
  const app = createApp({ service, stage: 'live', adminToken: 'local-admin-token-local-admin-token', testCheckout: true });
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, origin);
    if (!/^\/pass(\/|$)/.test(url.pathname)) {
      const f = join(ROOT, normalize(url.pathname));
      if (!f.startsWith(ROOT) || !extname(f) || !existsSync(f)) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }).end(readFileSync(f)); return;
    }
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await app(new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), url.pathname.replace(/^\/pass/, ''));
    res.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
  });
  await new Promise(done => server.listen(port, '127.0.0.1', done));
  origin = service.origin = `http://localhost:${server.address().port}`;
  return { origin, service, mailer, close: () => new Promise(done => server.close(done)) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dir = process.argv[2], packs = dir ? readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(join(dir, f), 'utf8'))) : [];
  const dev = await startDev({ packs, port: Number(process.argv[3] || 8090) });
  await dev.service.grant('reader@example.com');
  console.log(`${dev.origin}/pass\nSign in as reader@example.com: ${dev.mailer.sent[0].url}`);
}
