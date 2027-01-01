// Draft editorial boundary fixtures; not legal approval or a general GDPR rules engine.
// SI 2026/82 reg 7: https://www.legislation.gov.uk/uksi/2026/82/regulation/7/made
import test from 'node:test';
import assert from 'node:assert/strict';

function complaintDutyBoundary({role, received}) {
  if (!['controller','processor'].includes(role)) return 'unresolved';
  if (role === 'processor') return 'not-controller-duty';
  if (typeof received !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(received)) return 'unresolved';
  const date = new Date(received + 'T00:00:00Z');
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0,10) !== received) return 'unresolved';
  return received < '2026-06-19' ? 'previous-arrangements' : 'new-duty-date-boundary-met';
}
const cases = [
  [{role:'controller',received:'2026-06-18'},'previous-arrangements'],
  [{role:'controller',received:'2026-06-19'},'new-duty-date-boundary-met'],
  [{role:'controller',received:'2026-06-20'},'new-duty-date-boundary-met'],
  [{role:'processor',received:'2026-06-19'},'not-controller-duty'],
  [{role:'unknown',received:'2026-06-19'},'unresolved'],
  [{role:'controller'},'unresolved'],
  [{role:'controller',received:'2026-02-30'},'unresolved'],
  [{role:'controller',received:'2026-6-19'},'unresolved']
];
for (const [input, expected] of cases) {
  test(JSON.stringify(input), () => assert.equal(complaintDutyBoundary(input), expected));
}
