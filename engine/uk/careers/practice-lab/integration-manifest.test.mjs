import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=n=>readFileSync(new URL(n,import.meta.url),'utf8');
const manifest=JSON.parse(read('./PL-02-V02-INTEGRATION-MANIFEST.json'));
const source=read('./'+manifest.agreement.path);
test('manifest pins exact agreement bytes and ordered clause titles',()=>{
 const bytes=Buffer.from(source,'utf8');
 const hash=createHash('sha1').update('blob '+bytes.length+'\x00').update(bytes).digest('hex');
 assert.equal(hash,manifest.agreement.blob);
 assert.deepEqual([...source.matchAll(/^## (\d{2}) · (.+)$/gm)].map(m=>({id:m[1],title:m[2]})),manifest.agreement.clauses);
 assert.equal(source.split(/<!-- proposed page \d+ -->/).length-1,manifest.agreement.proposedPages);
});
test('draft manifest cannot imply release or silently reuse legacy storage',()=>{
 assert.equal(manifest.release,false);
 assert.equal(manifest.editorial.independentReview,false);
 assert.equal(manifest.candidate.referenceIncluded,false);
 assert.notEqual(manifest.revision,manifest.legacy.revision);
 assert.match(manifest.legacy.migration,/no silent reuse/);
 for(const file of manifest.editorial.files) assert.ok(read('./'+file).length>0);
});
