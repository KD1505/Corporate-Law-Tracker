import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {cp, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {validatePack, findLeak, REQUIRED} from './pl02-pack.mjs';
import {nativeInputs} from './pl02-native-inputs.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const hasOffice = spawnSync('python3', ['-c', 'import docx, openpyxl']).status === 0;
// Skipping is only for laptops without the Office libraries. CI installs them and sets this flag.
const skip = !hasOffice && !process.env.REQUIRE_NATIVE_PACK && 'python-docx and openpyxl are not installed';

test('leak detection finds copied reference wording but permits shared source wording', () => {
  const ref = 'Hold signature until the supplier evidences its insurance and agrees a tested exit plan in writing';
  assert.ok(findLeak('Note: hold signature until the supplier evidences its insurance and agrees a plan', ref, ''));
  assert.equal(findLeak('The supplier shall configure the portal for eight hundred vehicles and train six users', ref, ''), null);
  assert.equal(findLeak(ref, ref, ref), null);
});

test('rendered pack validates, and every tampered pack is rejected', {skip}, async t => {
  const dir = await mkdtemp(join(tmpdir(), 'pl02-pack-')), pack = join(dir, 'pack');
  t.after(() => rm(dir, {recursive: true, force: true}));
  const built = spawnSync(process.execPath, [join(here, 'pl02-native-render.mjs'), pack], {encoding: 'utf8'});
  assert.equal(built.status, 0, built.stderr);
  assert.deepEqual(await validatePack(pack), []);

  let n = 0;
  const variant = async change => {
    const root = join(dir, 'v' + n++);
    await cp(pack, root, {recursive: true});
    const manifest = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8'));
    await change(root, manifest);
    await writeFile(join(root, 'manifest.json'), JSON.stringify(manifest));
    return validatePack(root);
  };
  const has = (errors, text) => assert.ok(errors.some(e => e.includes(text)), text + ' not in ' + JSON.stringify(errors));

  has(await variant((r, m) => { m.revision = 'PL-02-v0.1'; }), 'stale revision');
  has(await variant((r, m) => { m.source.blob = '0'.repeat(40); }), 'stale source');
  has(await variant((r, m) => { m.evidenceIds.pop(); }), 'evidence mismatch');
  has(await variant((r, m) => { m.release = true; }), 'unsupported claim: release');
  has(await variant((r, m) => { m.independentReview = true; }), 'unsupported claim: independentReview');
  has(await variant((r, m) => { delete m.commit; }), 'missing commit');
  has(await variant((r, m) => { m.artefacts[0].role = 'reference'; }), 'wrong role: candidate/agreement.docx');
  has(await variant((r, m) => { m.artefacts[0].path = '../outside.docx'; }), 'unsafe path');
  has(await variant((r, m) => { delete m.artefacts; }), 'missing artefacts');
  has(await variant(async r => writeFile(join(r, 'candidate/agreement.docx'), 'altered')), 'hash mismatch');
  has(await variant(async r => rm(join(r, 'candidate/review.xlsx'))), 'unreadable artefact: candidate/review.xlsx');
  has(await variant((r, m) => { m.artefacts = m.artefacts.filter(a => a.path !== 'candidate/evidence.docx'); }), 'missing required file: candidate/evidence.docx');
  has(await variant(async r => writeFile(join(r, 'candidate/notes.txt'), 'x')), 'unlisted file: candidate/notes.txt');
  has(await variant(async (r, m) => {
    const bytes = await readFile(join(r, 'editorial/reference.docx'));
    await writeFile(join(r, 'candidate/agreement.docx'), bytes);
    m.artefacts.find(a => a.path === 'candidate/agreement.docx').sha256 = createHash('sha256').update(bytes).digest('hex');
  }), 'reference text in candidate file');
  assert.ok((await validatePack(pack, {commit: 'f'.repeat(40)})).includes('not built from the tested commit'));
});

test('hidden sheets, comments, formulas and links are rejected in candidate files', {skip}, async t => {
  const dir = await mkdtemp(join(tmpdir(), 'pl02-office-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const {inspectOffice} = await import('./pl02-pack.mjs');
  const make = body => {
    const file = join(dir, 'x.xlsx');
    const r = spawnSync('python3', ['-c', 'import sys\nfrom openpyxl import Workbook\nfrom openpyxl.comments import Comment\nw=Workbook()\ns=w.active\n' + body + '\nw.save(sys.argv[1])', file], {encoding: 'utf8'});
    assert.equal(r.status, 0, r.stderr);
    return readFile(file).then(b => inspectOffice('x.xlsx', b).errors.join('\n'));
  };
  assert.equal(await make('s["A1"]="plain"'), '');
  assert.match(await make('w.create_sheet("a").sheet_state="veryHidden"'), /hidden worksheet/);
  assert.match(await make('s["A1"].comment=Comment("answer","x")'), /comments present/);
  assert.match(await make('s["A1"]="=1+1"'), /formula/);
  assert.match(await make('s["A1"].hyperlink="https://example.com"'), /external link/);
  assert.match(await make('s["A1"]=1\ns.row_dimensions[1].hidden=True'), /hidden rows/);
});

test('required inventory covers both roles and the full evidence set', () => {
  assert.deepEqual([...new Set(Object.values(REQUIRED))].sort(), ['candidate', 'reference']);
  const inputs = nativeInputs();
  assert.equal(inputs.evidence.length, 5);
  assert.match(inputs.evidence[0].text, /£390,000/);
  assert.match(inputs.brief, /Alder Vale/);
});
