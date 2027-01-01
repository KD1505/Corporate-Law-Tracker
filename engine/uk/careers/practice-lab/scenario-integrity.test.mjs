import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const ids = text => [...new Set([...text.matchAll(/\bE\d{1,2}\b/g)].map(m=>m[0]))].sort();
test('PL-05 selected candidate evidence is complete and excludes alternate payment',()=>{
 const s=read('./PL-05-CANDIDATE-DRAFT.md');
 assert.deepEqual(ids(s),['E01','E02','E03','E04','E05','E06','E07','E08']);
 for(const value of ['Alder Meridian Trading','GBP 72k','GBP 180k','60%','80%','40%']) assert.ok(s.includes(value),value);
 assert.doesNotMatch(s,/GBP 95k/);
});
test('PL-06 selected candidate evidence is complete and excludes alternate repayment',()=>{
 const s=read('./PL-06-CANDIDATE-DRAFT.md');
 assert.deepEqual(ids(s),['E1','E2','E3','E4','E5','E6','E7','E8']);
 for(const value of ['Alder Fen Credit','12,000','10,800','£105','£30','£1,200']) assert.ok(s.includes(value),value);
 assert.doesNotMatch(s,/£1,140/);
});
test('candidate and editorial files remain physically distinct for all nine parallel drafts',()=>{
 for(const id of ['01','03','04','05','06','07','08','09','10']){
  const candidate=read('./PL-'+id+'-CANDIDATE-DRAFT.md');
  const reference=read('./PL-'+id+'-REFERENCE-DRAFT.md');
  assert.notEqual(candidate,reference);
  assert.ok(candidate.length>500 && reference.length>500,id);
 }
});
