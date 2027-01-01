# PL-09 — Contract lifecycle management: candidate draft
Draft only; fictional records; no legal advice or professional approval. As-of 5 December 2026. All amounts exclude VAT. You are a junior legal operations analyst at fictional Alder Circuit Services. The legal team needs a reliable migration from email and spreadsheets into a CLM register before 15 December. No actual personal data or contract uploads.

## Evidence
| ID | Record | Evidence |
|---|---|---|
| E01 | C101 executed supplier agreement | signed 1 Jan 2026; expires 31 Dec 2026; automatic 12-month renewal unless notice received at least 30 calendar days before expiry; £48,000 annual fee |
| E02 | C101 amendment signed 1 July | replaces fee with £54,000 annually; all other terms unchanged |
| E03 | C102 customer agreement | signed 1 April 2026; fixed expiry 31 March 2027; no automatic renewal; £90,000 revenue |
| E04 | C103 software order | unsigned PDF, proposed £24,000 annual fee; procurement email says approved but no execution evidence |
| E05 | C104 services agreement | signed 1 October 2026; expires 30 September 2027; 90 calendar days' received notice for nonrenewal; £72,000 annual fee |
| E06 | C104 draft amendment | proposes 60 days' notice; no signature; do not replace operative terms |
| E07 | C105 legacy contract | signed cover page only; missing terms and schedules; fee and expiry unknown |
| E08 | C101 email | operations requested cancellation 3 December; no evidence of notice to counterparty |
| E09 | internal policy | procurement owns supplier renewal; sales owns customer renewal; legal approves deviations; finance validates value; no automatic external messages |
| E10 | migration export | duplicate C101 rows; C104 date stored as 09/30/27; C103 marked executed; C105 expiry guessed as 31 Dec 2026 |

## Assignments
1. Build canonical register with contract ID, document version, execution evidence, owner role, status, currency, annual value, direction, expiry, notice rule, computed deadline, evidence IDs and uncertainty.
2. Produce exception log with severity, remediation, accountable role and due date; distinguish proposed from executed terms.
3. Calculate known executed annual supplier exposure and customer revenue separately; never treat missing values as zero.
4. Design lifecycle states and approval transitions from intake to archive, including amendments, renewal decision, evidence of receipt and failed delivery.
5. Specify migration acceptance tests for duplicates, date ambiguity, missing schedules, unsigned documents, access controls and audit trail.
6. Write a 250-word decision briefing for the legal operations lead, including C101 escalation and a no-send rule.
Use spreadsheet and memo; preserve original evidence; no external communications. Private portfolio: retain your own register, decision log and test results locally; label as fictional simulation, never claim client work.

## Interview questions
1. How do you identify the operative version?
2. Why is C103 not executed?
3. What does C101's missed deadline mean operationally?
4. How do you distinguish notice dispatch from receipt?
5. Why separate spend and revenue?
6. How do you handle missing dates?
7. What makes a migration reversible?
8. Who approves a deviation?
9. How would you test role-based access?
10. What metrics show data quality without overstating legal certainty?

## Source verification queue
Verify any legal claims about electronic execution, notice interpretation, retention and personal data against applicable legislation and official guidance before release. Contract-specific dates are fictional contractual assumptions, not statutory deadlines. No external source retrieval claimed.
