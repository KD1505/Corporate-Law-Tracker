import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const agreement = read('./PL-02-AGREEMENT-V02-DRAFT.md');
const replacement = read('./PL-02-V02-REPLACEMENT-DRAFT.md');
const ids = Array.from({length:15}, (_,i)=>String(i+1).padStart(2,'0'));
test('expanded agreement and editorial replacement have identical ordered clause IDs',()=>{
 assert.deepEqual([...agreement.matchAll(/^## (\d{2}) · /gm)].map(m=>m[1]),ids);
 assert.deepEqual([...replacement.matchAll(/^## (\d{2})$/gm)].map(m=>m[1]),ids);
});
test('expanded agreement retains eight proposed page boundaries, not verified pagination',()=>{
 assert.deepEqual([...agreement.matchAll(/<!-- proposed page (\d+) -->/g)].map(m=>+m[1]),[1,2,3,4,5,6,7,8]);
});
test('each original clause retains substantive expanded text',()=>{
 const sections=agreement.split(/^## \d{2} · /m).slice(1);
 for(const [i,section] of sections.entries()) assert.ok(section.trim().split(/\s+/).length>=120, 'Clause '+ids[i]+' unexpectedly shortened');
});
test('candidate source is unsigned and does not include editorial replacement headings',()=>{
 assert.match(agreement,/## Execution \(unsigned\)/);
 assert.doesNotMatch(agreement,/## Regression gates|Editorial negotiation draft only/);
});
test('cutover weekdays and commercial exposure fixtures',()=>{
 const days=[];for(let d=16;d<=31;d++){const date=new Date(Date.UTC(2027,0,d));if(date.getUTCDay()>0&&date.getUTCDay()<6)days.push(d);}
 assert.deepEqual(days,[18,19,20,21,22,25,26,27,28,29]);
 assert.equal(30000+36*10000,390000);
 assert.equal(Math.round(120000*(1.03+1.03**2-2)),10908);
});
