import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8');
const agreement=read('./PL-02-AGREEMENT-V02-DRAFT.md');
const replacement=read('./PL-02-V02-REPLACEMENT-DRAFT.md');
test('native candidate page groups preserve all clauses without editorial material',()=>{
 const pages=agreement.split(/<!-- proposed page \d+ -->/).slice(1);
 assert.equal(pages.length,8);
 const ids=pages.flatMap(p=>[...p.matchAll(/^## (\d{2}) · /gm)].map(m=>m[1]));
 assert.deepEqual(ids,Array.from({length:15},(_,i)=>String(i+1).padStart(2,'0')));
 for(const p of pages) assert.doesNotMatch(p,/Editorial negotiation draft only|## Regression gates/);
 assert.match(pages[7],/Execution \(unsigned\)/);
});
test('replacement drafting flags unresolved schedules and review rather than claiming completion',()=>{
 assert.match(replacement,/Schedules, notice addresses/);
 assert.match(replacement,/Subject to legal and insurance review/);
 assert.match(replacement,/DUAA commencement verification/);
});
test('candidate source and editorial source remain physically separate',()=>{
 assert.notEqual(agreement,replacement);
 assert.doesNotMatch(agreement,/Separate proposed £240,000 aggregate cap/);
 assert.match(replacement,/Separate proposed £240,000 aggregate cap/);
});
