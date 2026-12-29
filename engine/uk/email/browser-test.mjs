// Opens the email pages in memory only, against a stand-in for Brevo, and walks through the whole journey.
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { emailPages } from "./pages.mjs";
import { emailService } from "./service.mjs";
import { fakeBrevo, env, updates, data } from "./fake-brevo.mjs";
const axe = createRequire(import.meta.url).resolve("axe-core/axe.min.js"), root = fileURLToPath(new URL("../../../", import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const shell = await fs.readFile(root + "uk/weekly/index.html", "utf8"), pages = emailPages({ data, isOpen: true, standalone: (p, title, d, body) => shell.replace(/<title>.*?<\/title>/, `<title>${title}</title>`).replace(/(<main[^>]*>)[\s\S]*<\/main>/, (_, m) => m + body + "</main>") });
const brevo = fakeBrevo(), service = emailService({ env, updates, data, isOpen: true, fetchImpl: brevo.fetch });
const server = createServer(async (req, res) => { const u = new URL(req.url, "http://localhost"); try {
  if (u.pathname === "/api/email") { let raw = ""; for await (const c of req) raw += c; const r = await service.post(new Request("http://" + req.headers.host + "/api/email", { method: "POST", headers: { host: req.headers.host, origin: req.headers.origin }, body: raw })); res.writeHead(r.status, { "content-type": "application/json" }); return res.end(await r.text()); }
  if (pages.has(u.pathname)) { res.setHeader("content-type", types[".html"]); return res.end(pages.get(u.pathname)); }
  const file = path.resolve(root, "." + decodeURIComponent(u.pathname)); if (!file.startsWith(root)) throw 0; const body = await fs.readFile(file); res.setHeader("content-type", types[path.extname(file)] || "application/octet-stream"); res.end(body);
} catch { res.statusCode = 404; res.end("not found"); } });
await new Promise(r => server.listen(0, "127.0.0.1", r)); const base = "http://127.0.0.1:" + server.address().port; let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" }), page = await context.newPage(), errors = []; context.setDefaultTimeout(8000);
  page.on("pageerror", e => errors.push(e.message)); await context.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  const says = text => page.locator("#email-status", { hasText: text }).waitFor().catch(async () => { throw Error(`Expected "${text}", page said "${await page.locator("#email-status").textContent()}"`); });
  const accessible = async name => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); await page.addScriptTag({ path: axe }); assert.deepEqual(await page.evaluate(async () => (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] })).violations.map(v => v.id + " " + v.nodes[0].target)), [], name); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " scrolls sideways"); };
  const button = name => page.getByRole("button", { name });

  await page.goto(base + "/uk/deals/ocs-mitie.html"); await button(/Follow/).first().click();
  await page.goto(base + "/uk/email/index.html"); await page.locator("#email-signup").waitFor();
  assert.equal(await page.locator("[name=choices]:checked").count(), 0); await button("Send me the link").click(); await says("Choose at least one");
  await page.getByLabel("Changes to deals and firms I follow").check(); await page.getByLabel("Try new features first").check(); await page.locator("#email-follows", { hasText: "1 deal or firm" }).waitFor(); await page.getByLabel(/Firms you are applying to/).selectOption("linklaters");
  await button("Send me the link").click(); await says("Enter an email address"); await accessible("email-signup");
  await page.getByLabel("Email address").fill("reader@example.com"); await button("Send me the link").click(); await says("Check your inbox"); assert.equal(brevo.contacts.size, 0);

  const link = /https:\/\/www\.corplawtracker\.com(\S+)/.exec(brevo.sent[0].textContent)[1];
  await page.goto(base + link); await button("Start my emails").waitFor(); assert(!page.url().includes("#")); assert.equal(brevo.contacts.size, 0, "opening the link alone must not confirm"); assert.equal(await page.locator('script[src*="analytics"]').count(), 0);
  await accessible("email-confirm"); await button("Start my emails").click(); await says("Your emails are on"); assert.equal(brevo.contacts.get("reader@example.com").attributes.CLT_FIRMS, "linklaters");
  await page.getByRole("link", { name: "Change your choices" }).click(); await page.locator("#email-who", { hasText: "r…@example.com" }).waitFor(); assert(await page.getByLabel("Try new features first").isChecked()); await accessible("email-choices");
  await page.getByLabel("The weekly brief").check(); await button("Save my choices").click(); await says("Saved"); assert.equal(brevo.contacts.get("reader@example.com").attributes.CLT_CHOICES, "alerts,brief,testing");
  await button("Stop all emails and delete my details").click(); await says("we have deleted your details"); assert.equal(brevo.contacts.size, 0);
  await page.goto(base + "/uk/email/confirm.html"); await says("opens from the link in our email");
  assert.deepEqual(errors, []); console.log("PASS email sign-up, confirmation, choices and stop");
} finally { await browser?.close(); server.close(); }
