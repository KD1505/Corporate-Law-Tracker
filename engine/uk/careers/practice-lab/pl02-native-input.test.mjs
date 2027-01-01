import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./PL-02-AGREEMENT-V02-DRAFT.md',import.meta.url),'utf8');
const groups=source.split(/^<!-- proposed page (\d+) -->\s*/m).slice(1);
test('native input has eight ordered substantive page groups',()=>{
 assert.equal(groups.length,16);
 groups.forEach((value,i)=>i%2?assert.ok(value.trim().length>500):assert.equal(Number(value),i/2+1));
});
test('native input retains all fifteen clauses and unsigned execution',()=>{
 assert.deepEqual([...source.matchAll(/^## (\d{2}) · /gm)].map(x=>Number(x[1])),Array.from({length:15},(_,i)=>i+1));
 assert.match(groups[15],/## Execution \(unsigned\)/);
 assert.match(source,/Original fictional training material\. Unsigned\. Not legal advice\./);
});
