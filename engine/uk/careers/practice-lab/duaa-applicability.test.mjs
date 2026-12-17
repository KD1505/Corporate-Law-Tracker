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
