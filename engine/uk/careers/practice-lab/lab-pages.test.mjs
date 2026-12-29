import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {outputs, parseEvidence, projects} from './build-lab.mjs';
import {selectedScenarios} from './selected-workspace.mjs';
import {findLeak} from './pl02-pack.mjs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const all = projects(), pages = outputs();
const visible = html => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"');

test('committed pages match their definitions and locked evidence', () => {
  for (const [name, html] of Object.entries(pages)) assert.equal(readFileSync(new URL('../../../../uk/careers/practice-lab/' + name, import.meta.url), 'utf8'), html, name + ' is out of date. Run build-lab.mjs.');
});
test('nine definitions are complete, unreleased and distinctly versioned', () => {
  assert.deepEqual(all.map(d => d.project), ['01', '03', '04', '05', '06', '07', '08', '09', '10'].map(n => 'PL-' + n));
  assert.equal(new Set(all.map(d => d.revision)).size, all.length);
  for (const d of all) {
    assert.deepEqual(d.release, {published: false, independentReview: false}, d.project);
    assert.equal(d.rubric.reduce((n, r) => n + r.points, 0), 100, d.project);
    assert.ok(d.questions.length >= 8 && d.questions.length <= 12, d.project);
    assert.equal(new Set(d.sections.map(s => s.id)).size, d.sections.length);
    assert.equal(d.sections.at(-1).id, 'declaration');
    for (const s of d.sections) {
      assert.ok(!!s.columns !== !!s.fields, d.project + ' ' + s.id);
      for (const c of Object.keys(s.options ?? {})) assert.ok(s.columns.includes(c), d.project + ' ' + c);
      if (s.calculate) assert.ok(s.columns.includes(s.calculate.from) && s.columns.includes(s.calculate.to));
    }
    for (const s of d.sources) assert.equal(new URL(s.url).protocol, 'https:');
  }
});
test('PL-05 and PL-06 keep the locked revisions and evidence IDs', () => {
  for (const [id, lock] of Object.entries(selectedScenarios)) {
    const d = all.find(x => x.project === id);
    assert.equal(d.revision, lock.revision); assert.deepEqual(d.evidenceIds, [...lock.evidence]);
  }
});
test('candidate pages carry no editorial wording and stay out of search', () => {
  for (const d of all) {
    const html = pages[d.project.toLowerCase() + '.html'];
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.match(html, /An independent lawyer has not reviewed this exercise yet/);
    const reference = d.project + '-REFERENCE-DRAFT.md';
    // The published marking criteria and official links are meant to be shared with candidates.
    const shared = [read(d.candidateSource), d.rubric.map(r => r.criterion + ' ' + r.points).join(' '), ...d.sources.map(s => s.label + ' ' + s.url)].join('\n');
    // References may already be held privately. When present, no nine-word run may reach the page.
    if (existsSync(new URL(reference, import.meta.url))) assert.equal(findLeak(visible(html) + JSON.stringify(d), read(reference), shared), null, d.project);
  }
});
test('evidence parser rejects gaps and keeps limitations', () => {
  assert.throws(() => parseEvidence('E1 — One\nE3 — Three', ['E1', 'E2', 'E3']), /do not match/);
  const [item] = parseEvidence('| ID | Evidence supplied | Limitation |\n|---|---|---|\n| E01 | Forecast: GBP 72k due | Forecast only |', ['E01']);
  assert.deepEqual(item, {id: 'E01', title: 'Forecast', paragraphs: ['£72k due', 'Limitation: Forecast only']});
});
