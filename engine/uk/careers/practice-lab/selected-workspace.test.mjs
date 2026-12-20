import test from 'node:test';
import assert from 'node:assert/strict';
import {selectedScenarios,restoreSelectedDraft} from './selected-workspace.mjs';
for (const [project,schema] of Object.entries(selectedScenarios)) {
 const valid={project,revision:schema.revision,answers:Object.fromEntries(schema.fields.map(f=>[f,'Draft candidate text']))};
 test(project+' round trip',()=>assert.deepEqual(restoreSelectedDraft(project,JSON.stringify(valid)),valid));
 test(project+' rejects incompatible revision',()=>assert.throws(()=>restoreSelectedDraft(project,JSON.stringify({...valid,revision:'old'}))));
 test(project+' rejects foreign field',()=>assert.throws(()=>restoreSelectedDraft(project,JSON.stringify({...valid,answers:{reference:'not candidate work'}}))));
 test(project+' rejects nonstring answer',()=>assert.throws(()=>restoreSelectedDraft(project,JSON.stringify({...valid,answers:{[schema.fields[0]]:42}}))));
 test(project+' rejects oversized answer',()=>assert.throws(()=>restoreSelectedDraft(project,JSON.stringify({...valid,answers:{[schema.fields[0]]:'x'.repeat(30001)}}))));
 test(project+' rejects malformed JSON',()=>assert.throws(()=>restoreSelectedDraft(project,'{')));
}
test('rejects unknown project',()=>assert.throws(()=>restoreSelectedDraft('PL-99','{}')));
test('rejects oversized payload',()=>assert.throws(()=>restoreSelectedDraft('PL-05',' '.repeat(200001))));
