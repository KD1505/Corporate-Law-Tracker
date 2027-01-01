import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const cases = [
 ['PL-05','Alder Meridian Trading',/GBP 72k/,/GBP 95k/,8],
 ['PL-06','Alder Fen Credit',/£105 for 12 months/,/£1,140/,8],
];
for (const [id,company,selected,alternate,count] of cases) {
 test(id+' selected candidate evidence stays pinned',()=>{
  const candidate=read(id+'-CANDIDATE-DRAFT.md');
  assert.ok(candidate.includes(company));
  assert.match(candidate,selected);
  assert.doesNotMatch(candidate,alternate);
  const ids=new Set([...candidate.matchAll(/(?:\|\s*|^)(E0?\d+)\s*(?:\||—)/gm)].map(m=>Number(m[1].slice(1))));
  assert.deepEqual([...ids].sort((a,b)=>a-b),Array.from({length:count},(_,i)=>i+1));
  assert.ok(read(id+'-REFERENCE-DRAFT.md').length>100);
 });
}
test('PL-01 price bridge sensitivities remain internally consistent',()=>{
 const base=25+1.2-3.4+(1.6-2);
 for(const [tax,bonus,expected] of [[0,0,22.4],[.3,0,22.1],[0,.5,21.9],[.3,.5,21.6]]) assert.ok(Math.abs(base-tax-bonus-expected)<1e-9);
 const candidate=read('PL-01-CANDIDATE-DRAFT.md');
 assert.match(candidate,/£25m/);
 assert.match(candidate,/£3\.4m/);
 assert.match(candidate,/£0\.5m/);
});
