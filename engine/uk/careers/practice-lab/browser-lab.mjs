// Real browser checks for every Practice Lab workspace. Set CHROME_PATH if Chrome is elsewhere.
import {chromium} from 'playwright-core';
import {createServer} from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {readZip, xmlText} from './zip-read.mjs';
import {projects} from './build-lab.mjs';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png'};
const server = createServer(async (req, res) => {
  try {
    const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(root)) throw Error('path');
    const body = await fs.readFile(file);
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream'); res.end(body);
  } catch { res.statusCode = 404; res.end('Not found'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`, lab = base + '/uk/careers/practice-lab/';
const axe = await fs.readFile(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const all = projects();
let browser;
try {
  browser = await chromium.launch({executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox']});
  const errors = [];
  const open = async (viewport = {width: 1280, height: 900}) => {
    const context = await browser.newContext({viewport, acceptDownloads: true, reducedMotion: 'reduce'}), page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text() + ' ' + (m.location().url ?? '')); });
    return {context, page};
  };
  const audit = async (page, name) => {
    await page.evaluate(axe);
    const found = await page.evaluate(() => globalThis.axe.run(document, {runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']}));
    assert.deepEqual(found.violations.map(v => v.id + ': ' + v.nodes.map(n => n.target).join(' | ')), [], name);
  };
  const fits = async (page, name) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' scrolls sideways');
  const saved = page => page.waitForFunction(() => document.querySelector('#lab-status').textContent === 'Saved in this browser.');
  const grab = async (page, id) => { const [d] = await Promise.all([page.waitForEvent('download'), page.locator(id).click()]); return {name: d.suggestedFilename(), bytes: await fs.readFile(await d.path())}; };

  // Every project: opens, accepts work in every section, saves, reloads, exports, on desktop and phone.
  for (const d of all) {
    const {context, page} = await open();
    await page.goto(lab + d.project.toLowerCase() + '.html');
    for (const s of d.sections) if (s.columns) await page.locator('#add-' + s.id).click();
    await page.locator('#body-' + d.sections[0].id + ' textarea').first().fill('Checked against ' + d.evidenceIds[0]);
    await saved(page);
    assert.match(await page.locator('#lab-progress').textContent(), /^1 of /);
    assert.ok(!(await page.locator('#lab-uncited').textContent()).includes(d.evidenceIds[0] + ','));
    await audit(page, d.project);
    await page.reload();
    assert.equal(await page.locator('#body-' + d.sections[0].id + ' textarea').first().inputValue(), 'Checked against ' + d.evidenceIds[0]);
    const report = await grab(page, '#export-report'), book = await grab(page, '#export-workbook');
    assert.equal(report.name, d.project.toLowerCase() + '-report.docx');
    assert.ok(xmlText(readZip(report.bytes).get('word/document.xml').toString()).includes(d.title));
    assert.ok(readZip(book.bytes).has('xl/workbook.xml'));
    await page.setViewportSize({width: 360, height: 740});
    await fits(page, d.project);
    await context.close();
  }

  // Full behaviour on one workspace.
  const {context, page} = await open();
  const url = lab + 'pl-05.html', key = 'clt.practice-lab.PL-05.alder-meridian-v1';
  await page.goto(url);
  await page.locator('#add-calculations').press('Enter');
  const row = page.locator('#body-calculations fieldset');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.field), 'measure', 'focus moves to the new row');
  await row.locator('[data-field=working]').fill('(200 + 100) / 4');
  assert.equal(await row.locator('[data-field=result]').inputValue(), '75');
  assert.equal(await row.locator('[data-field=result]').getAttribute('readonly'), '');
  await saved(page);
  const live = readZip((await grab(page, '#export-workbook')).bytes);
  assert.ok([...live].some(([n, b]) => n.includes('worksheets') && b.toString().includes('<f>(200+100)/4</f><v>75</v>')));
  await row.locator('[data-field=working]').fill('see note');
  assert.equal(await row.locator('[data-field=result]').inputValue(), '');
  await row.locator('[data-field=result]').fill('about 75');
  // Remove and undo.
  await row.getByRole('button', {name: 'Remove calculation 1'}).click();
  assert.equal(await row.count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Undo');
  await page.keyboard.press('Enter');
  assert.equal(await row.locator('[data-field=result]').inputValue(), 'about 75');
  // Evidence lookup by keyboard, with focus returned.
  const chip = page.locator('[data-evidence=E05]');
  await chip.focus(); await page.keyboard.press('Enter');
  assert.match(await page.locator('#evidence-text').textContent(), /£72k/);
  await audit(page, 'evidence dialog');
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.evidence), 'E05');
  // Backup, clear, undo, restore, wrong file.
  await page.locator('#body-decision [data-field=recommendation]').fill('My view');
  await saved(page);
  const backup = await grab(page, '#export-backup');
  await page.locator('#clear').click();
  assert.equal(await page.locator('#body-decision [data-field=recommendation]').inputValue(), '');
  await page.getByRole('button', {name: 'Undo'}).click();
  assert.equal(await page.locator('#body-decision [data-field=recommendation]').inputValue(), 'My view');
  await page.locator('#clear').click();
  await page.locator('#restore').setInputFiles({name: 'b.json', mimeType: 'application/json', buffer: backup.bytes});
  await page.waitForFunction(() => document.querySelector('#body-decision [data-field=recommendation]').value === 'My view');
  for (const bad of ['{', JSON.stringify({...JSON.parse(backup.bytes), revision: 'alder-fen-v1'})]) {
    await page.locator('#restore').setInputFiles({name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(bad)});
    await page.waitForFunction(() => document.querySelector('#lab-status').textContent.includes('not a backup'));
    assert.equal(await page.locator('#body-decision [data-field=recommendation]').inputValue(), 'My view');
    await page.locator('#body-decision [data-field=rationale]').fill('r' + bad.length); await saved(page);
  }
  // Two tabs: an idle tab follows, a tab with unsaved typing asks.
  const other = await context.newPage();
  await other.goto(url);
  await other.locator('#body-decision [data-field=recommendation]').fill('Second tab'); await saved(other);
  await page.waitForFunction(() => document.querySelector('#body-decision [data-field=recommendation]').value === 'Second tab');
  await page.evaluate(k => { const f = document.querySelector('#body-decision [data-field=recommendation]'); f.value = 'Mine'; f.dispatchEvent(new Event('input', {bubbles: true})); dispatchEvent(new StorageEvent('storage', {key: k, newValue: localStorage.getItem(k)})); }, key);
  await page.getByRole('button', {name: 'Keep this version'}).click(); await saved(page);
  assert.ok((await page.evaluate(k => localStorage.getItem(k), key)).includes('Mine'));
  await other.close();
  // Typing then leaving at once must not lose work.
  await page.locator('#body-decision [data-field=recommendation]').fill('Last words');
  await page.goto(lab + 'projects.html'); await page.goto(url);
  assert.equal(await page.locator('#body-decision [data-field=recommendation]').inputValue(), 'Last words');
  // Unreadable saved work is preserved until the person decides.
  await page.goto(lab + 'projects.html');
  await page.evaluate(k => localStorage.setItem(k, '{broken'), key);
  await page.goto(url);
  await page.locator('#body-decision [data-field=recommendation]').fill('New work');
  await page.waitForTimeout(600);
  assert.equal(await page.evaluate(k => localStorage.getItem(k), key), '{broken');
  await page.getByRole('button', {name: 'Start again'}).click(); await saved(page);
  assert.ok((await page.evaluate(k => localStorage.getItem(k), key)).includes('New work'));
  await context.close();

  // Blocked storage: the exercise still works and says so.
  const blocked = await open();
  await blocked.page.addInitScript(() => Object.defineProperty(window, 'localStorage', {get() { throw new DOMException('blocked', 'SecurityError'); }}));
  await blocked.page.goto(url);
  await blocked.page.locator('#body-decision [data-field=recommendation]').fill('Unsaved');
  await blocked.page.waitForFunction(() => document.querySelector('#lab-status').textContent.includes('not saving your work'));
  assert.ok((await grab(blocked.page, '#export-backup')).bytes.toString().includes('Unsaved'));
  await blocked.context.close();

  // PL-02: tracked changes come from the candidate's own redraft.
  const contract = await open();
  await contract.page.goto(lab + 'expanded-draft.html');
  const before = (await contract.page.locator('[data-clause="03"] .original').textContent()).trim();
  await contract.page.locator('[id="03-amendment"]').fill(before.replace('within 14 days', 'within 30 days'));
  const named = async name => { const [d] = await Promise.all([contract.page.waitForEvent('download'), contract.page.getByRole('button', {name, exact: true}).click()]); return readZip(await fs.readFile(await d.path())); };
  const tracked = (await named('Word agreement with tracked changes')).get('word/document.xml').toString();
  assert.match(tracked, /<w:del [^>]*>.*?<w:delText[^>]*>14<\/w:delText>.*?<\/w:del><w:ins [^>]*>.*?>30<\/w:t>/s);
  assert.equal(tracked.match(/<w:del /g).length, 1);
  assert.ok(!/<w:(?:ins|del) /.test((await named('Word agreement, clean')).get('word/document.xml').toString()));
  assert.ok((await named('Excel review matrix')).has('xl/worksheets/sheet1.xml'));
  assert.ok((await named('Word briefing')).has('word/document.xml'));
  await audit(contract.page, 'PL-02');
  await contract.page.setViewportSize({width: 360, height: 740}); await fits(contract.page, 'PL-02');
  // Catalogue: ten working links.
  await contract.page.goto(lab + 'projects.html');
  const links = await contract.page.locator('.lab-cards a').evaluateAll(a => a.map(x => x.href));
  assert.equal(new Set(links).size, 10);
  for (const link of links) assert.equal((await contract.page.request.get(link)).status(), 200, link);
  await audit(contract.page, 'catalogue'); await fits(contract.page, 'catalogue');
  await contract.context.close();
  assert.deepEqual(errors, []);
  console.log('Practice Lab browser checks passed for ' + (all.length + 1) + ' exercises.');
} finally { await browser?.close(); server.close(); }
