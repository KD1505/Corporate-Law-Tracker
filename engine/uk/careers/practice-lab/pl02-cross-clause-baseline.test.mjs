import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const agreement=readFileSync(new URL('./PL-02-AGREEMENT-V02-DRAFT.md',import.meta.url),'utf8');
const clauses=new Map([...agreement.matchAll(/^## (\d{2}) · ([^\n]+)\n([\s\S]*?)(?=^## |$)/gm)].map(m=>[Number(m[1]),m[2]]));
test('expanded agreement cross-references resolve to existing clauses',()=>{
 const refs=[...agreement.matchAll(/\bclauses? (\d{1,2})\b/gi)].map(m=>Number(m[1]));
 assert.ok(refs.length>=10);
 for(const id of refs) assert.ok(clauses.has(id),'Missing clause '+id);
});
test('commercial baseline is preserved without treating it as negotiated outcome',()=>{
 assert.match(agreement,/Implementation fee £30,000/);
 assert.match(agreement,/subscription £10,000 per month/);
 assert.match(agreement,/Initial term 36 months/);
 assert.equal(30000+10000*36,390000);
 assert.match(agreement,/three months immediately preceding the event/);
 assert.match(agreement,/subscription fees actually paid/);
 assert.match(agreement,/remaining initial-term fees become payable/);
});
test('deliberate exit and data tensions remain visible to candidates',()=>{
 assert.match(agreement,/Access ceases on the termination date/);
 assert.match(agreement,/delete Customer records seven days following termination/);
 assert.match(agreement,/perpetual worldwide royalty-free licence/);
 assert.match(agreement,/No separate processing schedule is supplied/);
 assert.match(agreement,/online policies, as updated periodically/);
});
