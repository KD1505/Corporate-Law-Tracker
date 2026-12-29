import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { build } from "../../../api/feed.mjs";
const axe = createRequire(import.meta.url).resolve("axe-core/axe.min.js"), root = fileURLToPath(new URL("../../../", import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
let updates = JSON.parse(await fs.readFile(root + "uk/updates.json", "utf8")), broken = false;
const server = createServer(async (req, res) => { const u = new URL(req.url, "http://localhost"); try {
  if (u.pathname === "/api/feed") { const r = build(u.search); res.writeHead(r.status, { "content-type": r.type }); return res.end(r.body); }
  if (u.pathname === "/uk/updates.json") { if (broken) throw 0; res.setHeader("content-type", "application/json"); return res.end(JSON.stringify(updates)); }
  const file = path.resolve(root, "." + (u.pathname === "/" ? "/index.html" : decodeURIComponent(u.pathname))); if (!file.startsWith(root)) throw 0; const body = await fs.readFile(file); res.setHeader("content-type", types[path.extname(file)] || "application/octet-stream"); res.end(body);
} catch { res.statusCode = 404; res.end("not found"); } });
await new Promise(r => server.listen(0, "127.0.0.1", r)); const base = "http://127.0.0.1:" + server.address().port; let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true, args: ["--no-sandbox"] });
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, permissions: ["clipboard-read", "clipboard-write"] }), page = await context.newPage(), errors = []; context.setDefaultTimeout(8000);
  page.on("pageerror", e => errors.push(e.message)); await context.route("**/*", r => r.request().url().startsWith(base) ? r.continue() : r.abort());
  const status = () => page.locator("#following-status").textContent();
  const shot = async name => { if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true }); };
  const accessible = async name => { await page.addScriptTag({ path: axe }); const bad = await page.evaluate(async () => (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] })).violations.map(v => v.id + " " + v.nodes[0].target)); assert.deepEqual(bad, [], name); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + " scrolls sideways"); };

  // Follow a firm from its page and a deal from the Following page.
  await page.goto(base + "/uk/firms/linklaters.html"); await page.getByRole("button", { name: "Follow Linklaters" }).click();
  assert.equal(await page.getByRole("button", { name: "Follow Linklaters" }).getAttribute("aria-pressed"), "true");
  await page.goto(base + "/uk/following.html"); await page.locator("#following").waitFor(); assert.match(await status(), /1 item followed\. Nothing new/);
  await page.locator("#follow-name").fill("ocs / mitie"); await page.keyboard.press("Enter"); assert.match(await status(), /Now following OCS/);
  await page.locator("#follow-name").fill("zzzz"); await page.keyboard.press("Enter"); assert.match(await status(), /No deal or firm matches/);
  await page.getByLabel("Label for Linklaters").fill("Applications"); await page.keyboard.press("Tab"); await page.getByRole("heading", { name: "Applications" }).waitFor();

  // A new change to a deal both items cover is one update, shown under each.
  const n = updates.latest + 1; updates = { ...updates, latest: n, changes: [{ n, on: "2027-01-20", id: "ocs-mitie", title: "OCS / Mitie", category: "Transactions", url: "/uk/deals/ocs-mitie.html", firms: ["linklaters"], items: [["Status", "Status is now “Cleared”.", "https://example.com/"]] }, ...updates.changes] };
  await page.reload(); await page.locator(".follow-row").first().waitFor(); assert.match(await status(), /2 items followed\. 1 unread update\./);
  assert.equal(await page.locator(".follow-row .new-tag").count(), 2); await shot("following"); await accessible("following");
  await page.locator('[data-copy="feed"]').click(); const feed = await page.evaluate(() => navigator.clipboard.readText()); assert.equal(feed, base + "/api/feed?follow=deal.ocs-mitie,firm.linklaters"); assert.equal((await page.request.get(feed)).status(), 200);

  // Reading the deal page clears that deal, and only that deal.
  await page.goto(base + "/uk/deals/ocs-mitie.html"); await page.getByRole("heading", { name: "New since you last looked" }).waitFor(); await shot("deal-notice"); await accessible("deal notice");
  await page.goto(base + "/uk/following.html"); await page.locator(".follow-row").first().waitFor(); assert.equal(await page.locator(".follow-row .new-tag").count(), 1);
  await page.getByRole("button", { name: "Mark Linklaters as read" }).click(); assert.match(await status(), /Nothing new/);

  // Another device: the link asks before adding.
  const other = await browser.newContext(), second = await other.newPage(); await second.goto(base + "/uk/following.html?follow=deal.ocs-mitie,firm.linklaters,firm.nobody");
  await second.getByRole("button", { name: "Follow 2 items" }).click(); assert.equal(await second.locator(".follow-row").count(), 2); await other.close();

  // Follows made before this version show the history on file; broken data says so.
  await page.evaluate(() => localStorage.setItem("clt-uk-follow-v1", JSON.stringify({ "firstcash-ramsdens": { snapshot: "old", group: "Kept" }, "gone-deal": { snapshot: "x" } }))); await page.reload(); await page.getByRole("heading", { name: "Kept" }).waitFor();
  assert.match(await status(), /unread/); assert(await page.getByText("no longer in the UK coverage").isVisible());
  broken = true; await page.reload(); await page.getByRole("alert").waitFor(); broken = false;

  await page.goto(base + "/uk/changes.html"); await page.locator("#change-kind").selectOption("followed"); assert.equal(await page.locator("[data-change]:not([hidden])").count(), updates.changes.filter(c => c.id === "firstcash-ramsdens").length);
  await page.locator("#change-kind").selectOption("Transactions"); await accessible("changes"); await shot("changes");
  for (const [name, url] of [["weekly", "/uk/weekly/index.html"], ["issue", "/uk/weekly/2026-12-29.html"], ["firm", "/uk/firms/linklaters.html"]]) { await page.goto(base + url); await accessible(name); await shot(name); }
  assert.deepEqual(errors, []); console.log("PASS following, updates, feeds and weekly brief");
} finally { await browser?.close(); server.close(); }
