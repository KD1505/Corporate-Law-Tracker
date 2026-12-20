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

 // SI 2026/1272 reg 2: commencement alone does not authorise disclosure.
 function section45Commencement(date, authority) {
   if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'unresolved';
   const parsed = new Date(date+'T00:00:00Z');
   if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0,10)!==date) return 'unresolved';
   if (date < '2026-12-04') return 'before-commencement';
   if (['HMRC','Welsh Revenue Authority','Revenue Scotland'].includes(authority)) return 'excluded-by-order';
   if (authority !== 'confirmed-other-public-authority') return 'unresolved';
   return 'commenced-conditions-still-required';
 }
 test('section 45 commencement boundary is not disclosure permission',()=>{
   assert.equal(section45Commencement('2026-12-03','confirmed-other-public-authority'),'before-commencement');
   assert.equal(section45Commencement('2026-12-04','confirmed-other-public-authority'),'commenced-conditions-still-required');
 });
 test('section 45 revenue exceptions and unknown facts remain distinct',()=>{
   for (const authority of ['HMRC','Welsh Revenue Authority','Revenue Scotland']) assert.equal(section45Commencement('2026-12-04',authority),'excluded-by-order');
   for (const authority of [null,'unknown','private-provider']) assert.equal(section45Commencement('2026-12-04',authority),'unresolved');
   for (const date of [null,'2026-12-32','2026-12-4']) assert.equal(section45Commencement(date,'confirmed-other-public-authority'),'unresolved');
 });

// Schedule 6 commencement annotation: SI 2026/82 reg 2(z8), subject to reg 5.
// Editorial routing only: do not infer the decision date from a complaint or review date.
// https://www.legislation.gov.uk/ukpga/2025/18/schedule/6/2026-12-04
function automatedDecisionTransition(decisionDate) {
  if (typeof decisionDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(decisionDate)) return 'unresolved';
  const parsed = new Date(decisionDate+'T00:00:00Z');
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0,10)!==decisionDate) return 'unresolved';
  return decisionDate < '2026-02-05' ? 'pre-commencement-transition-review' : 'post-commencement-scope-review';
}
test('automated decision transition routes by decision date without deciding legality',()=>{
  assert.equal(automatedDecisionTransition('2026-02-04'),'pre-commencement-transition-review');
  assert.equal(automatedDecisionTransition('2026-02-05'),'post-commencement-scope-review');
  assert.equal(automatedDecisionTransition('2026-02-06'),'post-commencement-scope-review');
  for (const date of [null,undefined,'','2026-02-30','2026-2-5']) assert.equal(automatedDecisionTransition(date),'unresolved');
});

// SI 2026/82 regulations 4 and 6, verified 2026-12-20.
// https://www.legislation.gov.uk/uksi/2026/82/made
// Scope must be established separately; these are editorial routing fixtures.
function savingProvision(date, scopeConfirmed) {
  if (scopeConfirmed !== true || typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'unresolved';
  const parsed = new Date(date+'T00:00:00Z');
  if (!Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0,10)!==date) return 'unresolved';
  return date < '2026-02-05' ? 'previous-provisions-review' : 'amended-provisions-scope-review';
}
test('regulation 4 uses controller receipt date for a qualifying rights request',()=>{
  assert.equal(savingProvision('2026-02-04',true),'previous-provisions-review');
  assert.equal(savingProvision('2026-02-05',true),'amended-provisions-scope-review');
  assert.equal(savingProvision('2026-02-06',true),'amended-provisions-scope-review');
  assert.equal(savingProvision('2026-02-04',false),'unresolved');
});
test('regulation 6 uses qualifying notice of intent date, not penalty date',()=>{
  assert.equal(savingProvision('2026-02-04',true),'previous-provisions-review');
  assert.equal(savingProvision('2026-02-05',true),'amended-provisions-scope-review');
  for (const date of [null,'','2026-02-30','2026-2-5']) assert.equal(savingProvision(date,true),'unresolved');
  assert.equal(savingProvision('2026-02-04',null),'unresolved');
});
