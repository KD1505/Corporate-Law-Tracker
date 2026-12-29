import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorkspace} from '../../../../uk/careers/practice-lab/lab/controller.mjs';
const schema=JSON.parse(readFileSync(new URL('./projects/pl-05.json',import.meta.url),'utf8'));
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
test('all sections editable and snapshots detached',()=>{
 const w=createWorkspace(schema,memory());
 for(const s of schema.sections){
  if(s.columns){w.addRow(s.id);w.setCell(s.id,0,0,'fictional');assert.equal(w.snapshot().sections[s.id][0][0],'fictional');w.removeRow(s.id,0);assert.equal(w.snapshot().sections[s.id].length,0);}
  else {w.setField(s.id,s.fields[0],'fictional');assert.equal(w.snapshot().sections[s.id][s.fields[0]],'fictional');}
 }
 const copy=w.snapshot();copy.sections.decision.recommendation='changed';assert.equal(w.snapshot().sections.decision.recommendation,'fictional');
});
test('invalid mutations preserve draft',()=>{
 const w=createWorkspace(schema,memory());w.addRow('ownership');const before=w.exportJSON();
 for(const fn of [()=>w.setCell('ownership',-1,0,'x'),()=>w.setCell('ownership',0,99,'x'),()=>w.setCell('ownership',0,0,123),()=>w.removeRow('ownership',1),()=>w.addRow('decision'),()=>w.setField('decision','unknown','x'),()=>w.setField('unknown','x','y')]){assert.throws(fn);assert.equal(w.exportJSON(),before);}
});
test('save and restore require explicit action and consent',()=>{
 const storage=memory(),w=createWorkspace(schema,storage);w.setField('decision','recommendation','saved');w.save();w.setField('decision','recommendation','unsaved');w.restore(false);assert.equal(w.snapshot().sections.decision.recommendation,'unsaved');w.restore(true);assert.equal(w.snapshot().sections.decision.recommendation,'saved');
});
test('import rejects incompatible revision and malformed data atomically',()=>{
 const w=createWorkspace(schema,memory());w.setField('decision','recommendation','current');const before=w.exportJSON();const other=JSON.parse(before);other.revision='alternate';
 w.importJSON(JSON.stringify(other),false);assert.equal(w.exportJSON(),before);
 assert.throws(()=>w.importJSON(JSON.stringify(other),true));assert.throws(()=>w.importJSON('{',true));assert.equal(w.exportJSON(),before);
});
test('JSON round trip and formula-safe CSV',()=>{
 const w=createWorkspace(schema,memory());w.setField('decision','recommendation','=1+1');const copy=createWorkspace(schema,memory());copy.importJSON(w.exportJSON(),true);assert.equal(copy.exportJSON(),w.exportJSON());assert.ok(copy.exportCSV('decision').includes("'=1+1"));assert.throws(()=>copy.exportCSV('unknown'));
});
test('blocked storage leaves working draft intact',()=>{
 const w=createWorkspace(schema,{getItem(){throw Error('blocked');},setItem(){throw Error('quota');}});w.setField('request','draft','fictional');const before=w.exportJSON();assert.throws(()=>w.save(),/quota/);assert.throws(()=>w.restore(true),/blocked/);assert.equal(w.exportJSON(),before);
});
