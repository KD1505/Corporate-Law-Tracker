import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {calculate} from '../../../../uk/careers/practice-lab/lab/arithmetic.mjs';
import {redline} from '../../../../uk/careers/practice-lab/lab/redline.mjs';
import {wordDocument, workbook} from '../../../../uk/careers/practice-lab/lab/office.mjs';
import {progress} from '../../../../uk/careers/practice-lab/lab/progress.mjs';
import {reportDocument, workbookFile} from '../../../../uk/careers/practice-lab/lab/deliverables.mjs';
import {emptyDraft} from '../../../../uk/careers/practice-lab/lab/storage.mjs';
import {readZip, xmlText} from './zip-read.mjs';
import {projects} from './build-lab.mjs';

const hasOffice = spawnSync('python3', ['-c', 'import docx, openpyxl']).status === 0;
const skip = !hasOffice && !process.env.REQUIRE_NATIVE_PACK && 'python-docx and openpyxl are not installed';
const python = async (t, bytes, code) => {
  const dir = await mkdtemp(join(tmpdir(), 'lab-office-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  const file = join(dir, 'f'); await writeFile(file, bytes);
  const r = spawnSync('python3', ['-c', 'import sys, json, io\nb=io.BytesIO(open(sys.argv[1],"rb").read())\n' + code, file], {encoding: 'utf8'});
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};

test('arithmetic follows normal precedence and accepts written forms', () => {
  for (const [text, value] of [['2 + 3 * 4', 14], ['(1,200 + 300) / 12', 125], ['60% × 80%', .48], ['£10 − 4', 6], ['=-2*-3', 6], ['100/4/5', 5], ['10-4-3', 3], ['0.1+0.2', .3], ['50%', .5]]) assert.equal(calculate(text)?.value, value, text);
});
test('arithmetic refuses anything that is not a sum', () => {
  for (const text of ['', '12', 'E01', 'SUM(A1:A9)', '1/0', '2+', '(1+2', '1..2+1', '=cmd|calc', '1+1;2', 'alert(1)', '9'.repeat(201) + '+1', null]) assert.equal(calculate(text), null, String(text));
});
test('redline rebuilds both versions exactly', () => {
  for (const [a, b] of [['Supplier may suspend access.', 'Supplier shall not suspend access without notice.'], ['', 'new'], ['old', ''], ['same', 'same'], ['a b\n c', 'a c']]) {
    const parts = redline(a, b);
    assert.equal(parts.filter(p => p.type !== 'insert').map(p => p.text).join(''), a);
    assert.equal(parts.filter(p => p.type !== 'delete').map(p => p.text).join(''), b);
  }
  assert.deepEqual(redline('pay in 14 days', 'pay in 30 days').map(p => p.type), ['same', 'delete', 'insert', 'same']);
});
test('citations are recognised in every written form, and other codes are ignored', () => {
  const schema = projects().find(d => d.project === 'PL-05'), draft = emptyDraft(schema);
  assert.equal(progress(schema, draft).uncited.length, 8);
  draft.sections.decision.rationale = 'See E1, E02/E03 and E05-E07. Contract C104 and PRE08 are not evidence.';
  const p = progress(schema, draft);
  assert.deepEqual(p.uncited, ['E04', 'E08']);
  assert.equal(p.started, 1);
  assert.equal(p.sections.find(s => s.id === 'decision').state, 'In progress');
});
test('workbook opens in Excel tooling with text kept as text and working kept live', {skip}, async t => {
  const bytes = workbook({title: 'T', sheets: [
    {name: 'A/B: long name that is far beyond the limit', columns: ['working', 'result', 'note'], rows: [['1200+300', 'ignored', '=HYPERLINK("http://x")'], ['not a sum', 'typed', 'a & <b> "c"\nline\u0000']], formulaFrom: 'working', formulaTo: 'result'},
    {name: 'a b  long name that is far beyond the limit', columns: ['x'], rows: []}]});
  const r = await python(t, bytes, 'from openpyxl import load_workbook\nw=load_workbook(b);s=w.worksheets[0]\nprint(json.dumps([len(w.sheetnames),[len(n) for n in w.sheetnames],s["B2"].value,s["B2"].data_type,s["B3"].value,s["C2"].value,s["C2"].data_type,s["C3"].value]))');
  assert.equal(r[0], 2); assert.ok(r[1].every(n => n <= 31));
  assert.deepEqual(r.slice(2, 5), ['=1200+300', 'f', 'typed']);
  assert.equal(r[6] === 'f', false, 'candidate text must never become a formula');
  assert.equal(r[7], 'a & <b> "c"\nline');
});
test('word document opens with tracked changes that accept and reject cleanly', {skip}, async t => {
  const bytes = wordDocument({title: 'T & Co', footer: 'F', date: new Date(0), blocks: [{type: 'heading', text: 'H'}, {type: 'text', text: 'One\ntwo\n\nThree 😀'}, {type: 'landscape'}, {type: 'table', columns: ['A', 'B'], rows: [['1', '<2>']]}, {type: 'redline', before: 'pay in 14 days', after: 'pay in 30 days'}]});
  const r = await python(t, bytes, 'from docx import Document\nd=Document(b);x=d.element.xml\nprint(json.dumps([d.paragraphs[0].text,d.paragraphs[3].text,d.tables[0].cell(1,1).text,x.count("<w:ins "),x.count("<w:del "),len(d.sections),d.sections[1].page_width>d.sections[1].page_height,d.sections[0].page_width<d.sections[0].page_height]))');
  assert.deepEqual(r, ['T & Co', 'Three 😀', '<2>', 1, 1, 2, true, true]);
});
test('every project exports a report and workbook carrying its own version', () => {
  for (const schema of projects()) {
    const draft = emptyDraft(schema), marker = 'Candidate wording for ' + schema.project;
    for (const s of schema.sections) if (s.columns) draft.sections[s.id].push(s.columns.map(c => s.options?.[c] ? s.options[c][0] : marker)); else for (const f of s.fields) draft.sections[s.id][f] = marker;
    const word = xmlText([...readZip(reportDocument(schema, draft))].map(([, v]) => v.toString()).join('\n'));
    const sheets = readZip(workbookFile(schema, draft)), excel = [...sheets].map(([, v]) => v.toString()).join('\n');
    for (const text of [word, excel]) { assert.ok(text.includes(marker), schema.project); assert.ok(text.includes(schema.revision), schema.project); }
    assert.equal([...sheets.keys()].filter(k => k.startsWith('xl/worksheets/')).length, schema.sections.length + 1);
  }
});
