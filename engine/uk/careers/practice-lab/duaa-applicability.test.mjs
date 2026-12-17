import test from 'node:test';
import assert from 'node:assert/strict';

// Editorial fixture only: SI 2026/82 reg 7, not a general legal decision engine.
// Receipt dates must be known, valid ISO calendar dates; no inferred scenario facts.
function complaintDuties(role, received) {
  if (!['controller','processor'].includes(role)) return 'unresolved';
  if (typeof received !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(received)) return 'unresolved';
  const date = new Date(received+'T00:00:00Z');
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0,10)!==received) return 'unresolved';
  if (role==='processor') return 'controller-duty-not-assigned';
  return received >= '2026-06-19' ? 'new-controller-duties' : 'previous-arrangements';
}
test('regulation 7 receipt-date boundary',()=>{
  assert.equal(complaintDuties('controller','2026-06-18'),'previous-arrangements');
  assert.equal(complaintDuties('controller','2026-06-19'),'new-controller-duties');
  assert.equal(complaintDuties('controller','2026-06-20'),'new-controller-duties');
});
test('processor is not automatically assigned controller duties',()=>{
  assert.equal(complaintDuties('processor','2026-06-19'),'controller-duty-not-assigned');
});
test('unknown roles and missing or invalid dates stay unresolved',()=>{
  for (const date of [null,'','2026-02-30','2026-6-19','2026-13-01']) assert.equal(complaintDuties('controller',date),'unresolved');
  assert.equal(complaintDuties('unknown','2026-06-19'),'unresolved');
});

 // SI 2026/1015 regs 2–3 and DUAA s119(2): editorial triage, not legal advice.
 function regulatorContinuity(date, historicalReference, pendingAtTransition) {
   if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'unresolved';
   const parsed = new Date(date+'T00:00:00Z');
   if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0,10)!==date) return 'unresolved';
   if (typeof historicalReference !== 'boolean' || typeof pendingAtTransition !== 'boolean') return 'unresolved';
   if (date < '2026-09-30') return 'pre-transition';
   if (pendingAtTransition) return 'continuity-review';
   return historicalReference ? 'interpretation-review' : 'post-transition';
 }
 test('regulator transition boundary and continuity are distinct from drafting defects',()=>{
   assert.equal(regulatorContinuity('2026-09-29',true,false),'pre-transition');
   assert.equal(regulatorContinuity('2026-09-30',true,true),'continuity-review');
   assert.equal(regulatorContinuity('2026-10-01',true,false),'interpretation-review');
   assert.equal(regulatorContinuity('2026-10-01',false,false),'post-transition');
   assert.equal(regulatorContinuity('2026-10-01',true,null),'unresolved');
   assert.equal(regulatorContinuity('2026-09-31',true,false),'unresolved');
 });
