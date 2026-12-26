import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const lock = read('SCENARIO-VERSION-LOCK.md');
test('PL-05 selected candidate evidence remains pinned', () => {
 const candidate = read('PL-05-CANDIDATE-DRAFT.md');
 assert.match(lock, /PL-05-CANDIDATE-DRAFT\.md/);
 for (const fact of ['Alder Meridian Trading', 'GBP 180,000 monthly', 'North Quay Holdings 60%', 'Fen Orchard Ventures 40%', '80% of North Quay', 'GBP 72k']) assert.ok(candidate.includes(fact), fact);
 for (const id of ['E01','E02','E03','E04','E05','E06','E07','E08']) assert.match(candidate, new RegExp('\\| '+id+' \\|'));
 assert.doesNotMatch(candidate, /GBP 95k/);
});
test('PL-06 selected candidate evidence remains pinned', () => {
 const candidate = read('PL-06-CANDIDATE-DRAFT.md');
 assert.match(lock, /PL-06-CANDIDATE-DRAFT\.md/);
 for (const fact of ['Alder Fen Credit','12,000 active customers, 240 complaints','10,000 active customers, 150 complaints','1,200 customers, 96 complaints','10,800 customers, 144 complaints','£105 for 12 months','£30 mandatory administration fee']) assert.ok(candidate.includes(fact), fact);
 for (let i=1;i<=8;i++) assert.match(candidate,new RegExp('^E'+i+' —','m'));
 assert.doesNotMatch(candidate, /£1,140/);
});
test('selected candidate and reference files are distinct', () => {
 for (const id of ['PL-05','PL-06']) {
  const candidate=read(id+'-CANDIDATE-DRAFT.md'), reference=read(id+'-REFERENCE-DRAFT.md');
  assert.notEqual(candidate,reference);
  assert.ok(reference.trim().length>0);
 }
});
