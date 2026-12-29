// Buys, signs in, practises and refunds in a real browser, on a phone, at 200% zoom and by keyboard.
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { startDev } from './dev.mjs';
import { testPacks } from './fixtures.mjs';

const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const real = process.env.PASS_PACKS ? readdirSync(process.env.PASS_PACKS).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(join(process.env.PASS_PACKS, f), 'utf8'))) : [];
const shots = process.env.PASS_SHOTS || 'ui-review'; mkdirSync(shots, { recursive: true });
const dev = await startDev({ packs: testPacks(), openSales: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const problems = [];
try {
  // 390px is a phone. 640px is what a 1280px window becomes at 200% zoom.
  for (const width of [390, 640, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 844 }, bypassCSP: true }), page = await context.newPage(); page.setDefaultTimeout(8000);
    page.on('pageerror', e => problems.push(`${width}: ${e.message}`));
    const check = async name => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} scrolls sideways at ${width}`);
      await page.addScriptTag({ content: axe });
      const bad = await page.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map(v => `${v.id}: ${v.nodes[0].target} ${v.nodes[0].failureSummary}`));
      assert.deepEqual(bad, [], `${name} at ${width}`);
      if (width !== 640) await page.screenshot({ path: `${shots}/pass-${name}-${width}.png` });
    };
    const email = `reader${width}@example.com`;
    await page.goto(`${dev.origin}/pass`); await check('offer');
    // Keyboard only from here to the payment page.
    await page.focus('#email'); await page.keyboard.type(email); await page.keyboard.press('Tab'); await page.keyboard.press('Space'); await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
    await page.waitForURL(/test-checkout/); await page.click('text=Pay £29'); await page.waitForURL(/thanks/);
    await page.goto(dev.mailer.sent.at(-1).url); await check('open'); await page.click('main button'); await page.waitForURL(/library/); await check('library');
    await page.goto(`${dev.origin}/pass/pack/linklaters`);
    const day = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
    await page.fill('#interview-date', day(6)); assert.ok(await page.locator('#plan-out .check').count() === 9);
    await page.locator('#plan-out input').first().check();
    await page.fill('#applied-date', '2026-12-01'); await page.check('[name=mentioned][value=nexfibre]');
    assert.equal(await page.locator('#changes li:visible').count(), 2);
    const q = page.locator('[data-question]').first(); await q.locator('textarea').fill('My notes'); await q.locator('summary').click(); await q.locator('[data-marks]').first().check(); assert.match(await q.locator('[data-score]').innerText(), /2 out of 10/);
    await q.locator('[data-timer]').click(); assert.match(await q.locator('[data-clock]').innerText(), /^(2:00|1:5\d)$/); await q.locator('[data-timer]').click();
    await page.reload(); assert.equal(await page.locator('#plan-out input').first().isChecked(), true); assert.equal(await page.locator('textarea').first().inputValue(), 'My notes');
    await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await check('pack');
    if (width !== 640) { for (const id of ['deals', 'questions']) { await page.locator(`#${id}`).scrollIntoViewIfNeeded(); await page.evaluate(i => document.getElementById(i).scrollIntoView(), id); await page.screenshot({ path: `${shots}/pass-pack-${id}-${width}.png` }); } }
    await page.goto(`${dev.origin}/pass/account`); await check('account'); await page.check('[name=confirm]'); await page.click('text=Request refund'); await page.waitForSelector('text=Refund confirmed');
    await page.goto(`${dev.origin}/pass/pack/test-firm-1`); assert.match(page.url(), /sign-in/); await check('sign-in');
    await page.goto(`${dev.origin}/pass/terms`); await check('terms');
    await dev.service.resume(); await context.close();
  }
  // Optional: the private packs on this machine, to check long text. Nothing is saved to the repository.
  for (const pack of real) {
    const reader = `${pack.firm.id}@example.com`; // One address may ask for only five links an hour.
    await dev.service.savePack(pack); await dev.service.grant(reader); await dev.service.requestLink(reader);
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } }); await page.goto(dev.mailer.sent.at(-1).url); await page.click('main button'); await page.waitForURL(/library/);
    await page.goto(`${dev.origin}/pass/pack/${pack.firm.id}`); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), pack.firm.name); await page.close();
  }
  assert.deepEqual(problems, []);
  console.log(`Season Pass browser checks passed${real.length ? `, with ${real.length} private packs` : ''}`);
} finally { await browser.close(); await dev.close(); }
