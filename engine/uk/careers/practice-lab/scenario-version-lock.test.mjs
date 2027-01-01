import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name => readFileSync(new URL(name, import.meta.url),'utf8');
test('selected AML candidate evidence stays on locked revision',()=>{
 const s=read('PL-05-CANDIDATE-DRAFT.md');
 assert.match(s,/Alder Meridian Trading/);
 assert.match(s,/North Quay Holdings 60%, Fen Orchard Ventures 40%/);
 assert.match(s,/Person A owns 80%/);
 assert.match(s,/GBP 72k payable/);
 assert.doesNotMatch(s,/GBP 95k/);
 for(let i=1;i<=8;i++) assert.match(s,new RegExp('\\| E0'+i+' \\|'));
});
test('selected Consumer Duty evidence stays on locked revision',()=>{
 const s=read('PL-06-CANDIDATE-DRAFT.md');
 assert.match(s,/Alder Fen Credit/);
 assert.match(s,/12,000 active customers, 240 complaints/);
 assert.match(s,/1,200 customers, 96 complaints/);
 assert.match(s,/£105 for 12 months/);
 assert.match(s,/£30 mandatory/);
 assert.doesNotMatch(s,/£1,140/);
 for(let i=1;i<=8;i++) assert.match(s,new RegExp('^E'+i+' —','m'));
});
test('version lock preserves separate reference paths',()=>{
 const s=read('SCENARIO-VERSION-LOCK.md');
 for(const id of ['PL-05','PL-06']){
  assert.ok(s.includes(id+'-CANDIDATE-DRAFT.md'));
  assert.ok(s.includes(id+'-REFERENCE-DRAFT.md'));
  assert.ok(read(id+'-REFERENCE-DRAFT.md').length>0);
 }
});
