# Practice Lab — scenario version lock and release quarantine (10 December 2026)

Draft engineering control; no legal approval or publication. The PR contains two incompatible versions of PL-05 and PL-06. Do not combine their evidence, calculations or rubrics.

| Project | Selected integration baseline | Matching editorial reference | Quarantined alternate |
|---|---|---|---|
| PL-05 | PL-05-CANDIDATE-DRAFT.md | PL-05-REFERENCE-DRAFT.md | PL-05-aml-kyc-draft.md |
| PL-06 | PL-06-CANDIDATE-DRAFT.md | PL-06-REFERENCE-DRAFT.md | PL-06-consumer-duty-draft.md |

Selection rationale: existing physically separate candidate/reference pairs, rather than combined files containing answers. Preserve alternate drafts for later independent exercises; do not expose them in candidate navigation. No deletion or rewriting of previous work.

## Acceptance fixtures
PL-05 baseline: Alder Meridian Trading; 60% x 80% = 48%; 60% x 20% = 12%; unknown chain 40%; annualised receipts GBP 2.16m; third-party payment GBP 72k. Alternate: 42/18/40 ownership, GBP 95k payment. Reject cross-version mixing.
PL-06 baseline: Alder Fen Credit; September 150/10000, October 240/12000, phone cohort 96/1200, other 144/10800; total payable 105 x 12 + 30 = GBP 1290; cost GBP 90. Alternate: application completion 800/1000 and 700/1000, GBP 1140 repayment. Reject cross-version mixing.
PL-02: expanded v0.2 agreement, paragraph review, reconciliation and replacement draft exist; workspace remains v0.1 until migration. Never label compact export as full agreement.

## Integration contract
Pin candidate and reference to same scenario revision; require evidence IDs and version in exported candidate artefacts. Candidate downloads must not contain editorial answers. UI reveal is not access control. Do not silently migrate saved answers across incompatible scenarios. Require explicit choice, preserve original export, reject mismatched imports. Native documents and browser integration remain outstanding.

## Release gates
All ten projects have draft authoring files in PR #45; presence is not completion. No project is cleared for publication. Verify legal sources and applicability, native deliverables, candidate workspace, rubric, accessibility, CI and exact preview per project. Independent qualified review remains required; founder approval is not a substitute. No public portfolio without explicit consent. No personal data.
