# PL-09 — CLM reference solution (editorial draft)
Separate from candidate pack; fictional simulation; no professional approval. As of 5 December 2026. Do not publish until source and technical gates pass.

## Canonical register
| ID | Operative evidence | Status | Owner | Annual GBP | Expiry | Received notice deadline |
|---|---|---|---|---:|---|---|
| C101 | E01 + E02 | executed; renewal risk | procurement | 54000 spend | 2026-12-31 | 2026-12-01 |
| C102 | E03 | executed; fixed expiry | sales | 90000 revenue | 2027-03-31 | not applicable |
| C103 | E04 | execution unverified | procurement | 24000 proposed spend | unknown | unknown |
| C104 | E05; E06 excluded | executed | procurement | 72000 spend | 2027-09-30 | 2027-07-02 |
| C105 | E07 | incomplete execution evidence | legal to assign | unknown | unknown | unknown |

E08 is internal intent, not receipt. E09 governs internal approvals; E10 is migration input, not authoritative evidence. C104 renewal mechanics beyond notice requirement need confirmation. Known executed supplier annual value £126,000; known customer annual revenue £90,000; proposed £24,000 separate; unknown C105 excluded, not zero. C101 potential additional 12-month exposure £54,000 at current fee, subject to operative terms and negotiated outcome; not an additional current annual run-rate item.

## Exception and decision log
| Issue | Priority | Owner | Internal target | Action |
|---|---|---|---|---|
| C101 deadline passed | critical | procurement + legal | 5 Dec | verify receipt history, escalate renewal exposure, seek approved negotiated options; no unilateral termination assertion |
| C103 execution unsupported | high | procurement | 8 Dec | obtain complete executed order or other reliable formation evidence; quarantine status |
| C104 unsigned amendment | high | legal | 8 Dec | retain 90-day rule; investigate approval/execution; do not activate draft |
| C105 missing schedules | high | legal | 9 Dec | recover full agreement and assign business owner; suppress guessed dates |
| E10 duplicates and dates | high | migration lead | 10 Dec | deduplicate by stable ID; normalize only against evidence; preserve raw values |
| financial values | medium | finance | 11 Dec | reconcile annual values and direction; record unknowns |

## Lifecycle and controls
Intake -> triage -> drafting -> internal approval -> execution evidence check -> active -> renewal decision -> approved notice or amendment -> receipt/execution evidence -> expired/terminated -> archive. Rejected or failed delivery returns to owner with escalation; no automatic external send. Legal approves deviations, finance validates value, procurement/sales own respective renewals. Version history immutable in audit log; changes require actor role, timestamp, evidence ID and reason. Access by least privilege; export and deletion separately authorised. Retention periods require approved policy and legal verification, not invented defaults.

## Acceptance tests
| Test | Expected result |
|---|---|
| duplicate C101 | one canonical ID, both raw rows preserved in staging |
| E02 fee | 54000, old value retained in history |
| C104 09/30/27 | 2027-09-30 only after E05 corroboration |
| C104 E06 | no deadline change |
| C103 approved email | execution unverified, no active renewal automation |
| C105 missing schedules | unknown dates and value, exception generated |
| C101 internal cancellation | no received-notice flag |
| unauthorized role | cannot approve deviation or send notice |
| rollback | restore prior snapshot and reconcile counts and evidence links |
| audit trail | every changed field traceable; failed import leaves prior register intact |

## Decision briefing
The migration can proceed to controlled staging, not unconditional production. Five canonical IDs are identifiable, but only three have sufficiently evidenced executed commercial terms. Known supplier annual exposure is £126,000 and customer revenue £90,000; the proposed software order and incomplete legacy agreement must remain outside these totals. C101 is the immediate priority: the contractual received-notice deadline was 1 December, and the 3 December internal email does not establish receipt. Procurement and legal should investigate delivery evidence and seek approved commercial options without asserting termination or sending an automated notice. C104 retains its 90-day notice rule until a valid amendment is established. C105 must remain quarantined for missing schedules and unknown financial and expiry data. Finance should reconcile values before migration sign-off. Release requires duplicate, date, access, audit and rollback tests, named role ownership and a documented exception disposition. No external communication should be triggered by migration.

## Rubric (100)
Register accuracy and evidence lineage 25; notice calculations and escalation 20; financial reconciliation 15; lifecycle and ownership 15; migration controls and tests 15; briefing and uncertainty 10. Provisional pass 70 plus every critical gate: no invented execution or dates, no automatic external send, C101 escalation, no unknown-as-zero, no draft amendment activation. Critical failure overrides score.

## Interview answer anchors
1. Compare signed originals and amendments, scope and effective dates; preserve lineage.
2. Approval email and unsigned PDF do not establish execution; investigate formation evidence.
3. Escalate potential renewal exposure, verify receipt and negotiate approved options.
4. Dispatch logs differ from receipt evidence; check operative notice clause.
5. Separate spend from revenue to avoid misleading net exposure.
6. Null plus reason, owner and remediation; never guess.
7. Preserve raw input, versioned snapshot, mapping and reconciliation.
8. Legal approves deviations under E09; finance validates value.
9. Test permitted and denied actions for each role, including export and approval.
10. Measure evidence coverage, unresolved exceptions, duplicates and verified deadlines; not legal certainty.

## Source and portfolio gates
Research queue (not retrieved): Law Commission electronic execution report, https://lawcom.gov.uk/project/electronic-execution-of-documents/ ; UK GDPR and Data Protection Act 2018, https://www.legislation.gov.uk/ukpga/2018/12/contents ; ICO retention guidance and applicable DUAA commencement. Verify applicability, currency and any legal claims before release. Candidate evidence consists only of their own fictional register, tests and briefing; never attribute this reference to candidate. Native workbook, workspace, independent review and browser/CI gates outstanding.
