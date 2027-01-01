import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
test('selected AML candidate evidence remains pinned to Alder Meridian', () => {
 const s = read('PL-05-CANDIDATE-DRAFT.md');
 for (const marker of ['Alder Meridian Trading','North Quay Holdings 60%','Fen Orchard Ventures 40%','80% of North Quay','GBP 72k','GBP 180k']) assert.ok(s.includes(marker), marker);
 assert.doesNotMatch(s,/GBP 95k|42\/18\/40/);
 for(let i=1;i<=8;i++) assert.match(s,new RegExp('\\| E0'+i+' \\|'));
});
test('selected Consumer Duty evidence remains pinned to Alder Fen', () => {
 const s = read('PL-06-CANDIDATE-DRAFT.md');
 for(const marker of ['Alder Fen Credit','12,000 active customers, 240 complaints','10,000 active customers, 150 complaints','1,200 customers, 96 complaints','10,800 customers, 144 complaints','£105 for 12 months','£30 mandatory']) assert.ok(s.includes(marker),marker);
 assert.doesNotMatch(s,/£1,140|800\/1000/);
 for(let i=1;i<=8;i++) assert.match(s,new RegExp('E'+i+' —'));
});
