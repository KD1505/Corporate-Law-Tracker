# Career workspace release and remaining acceptance gates

Delivered 2026-11-24: five-section workspace; 34 source-linked recruitment records (including elapsed windows; not a claim of live vacancy count), 25 partial employer profiles, seven with additional original employer facts, 21 resource records, 40 total learning modules, 36 original assessment questions, 12 fictional skills simulations, local applications and experience notes, calendar/JSON export, import, QWE planning, plan generator, candidate briefings linked to live UK deal corpus. Existing root opportunity listings share the curated records; old application statuses migrate once. India untouched.

Nightly: 103 configured endpoints, including listings, resources and duplicated fact URLs; not 103 employers. Bounded metadata collection and Greenhouse discovery; no automated promotion. Review each source's access and reuse terms before additional adapters. Source health != availability. Check dates, employer-specific sponsorship, requirements, start date and closing state manually; update checked date only after substantive review.

Outstanding gates before 95/100: 100 actually monitored distinct employers and 100+ current confirmed suitable opportunities if available; 50 deep employer profiles with evidence per fact; materially improve sponsorship/experience/compensation completeness; comprehensive event calendar and pro bono current windows; 200 varied reviewed assessment questions; professional review of simulations and guidance, candidate usability studies, accessible and privacy-reviewed cross-device accounts and optional alerts, measurable learning and recruitment outcomes. No fabricated listings, employer acceptance scores, or unmoderated submissions. Do not certify product based on structural tests. Keep public resources free and maintain original content.

## Verified inventory and release backlog — 2026-12-06

Current main snapshot: 34 curated opportunity records (not confirmed live vacancies), 27 employer profiles (depth not certified), 21 resources and 105 discovery source entries. Both opportunity arrays were compared in full and match. The historical delivery paragraph above is retained as a dated baseline, not a current inventory. Assessment and simulation totals require a fresh source-file count before updating.

Release blocker: PR #39 is open and non-mergeable; its historical workflow run 45674466046 passed but is not fresh integration evidence. Reconcile its eight changed files against current main, preserve intervening editorial changes, reverify the six proposed vacancies and regenerate affected outputs before fresh CI and preview checks. Do not duplicate the recruitment tranche or overwrite India/UK transaction data. Keep Practice Lab PR #45 separate. Unknown sponsorship remains unknown; expired or unverified listings must not be promoted.

## Release triage — 2026-12-22

Pinned main snapshot `bd4ca5c2d21b3b98e4e18d7d1dda9634b038ffaf`: both complete opportunity arrays match (34 records). 10 recorded deadlines precede 22 December; these are elapsed recorded windows, not independently confirmed closures. IDs: `linklaters-tc-2026`, `linklaters-vs-2027`, `latham-vs-2027`, `cc-tc-2029`, `freshfields-tc-2026`, `slaughter-tc-2026`, `ao-gfm-pa-11504`, `farrer-vs-2027`, `akin-spring-2027`, `hlc-vs-2027`. Do not change verifiedOn or infer closure without employer evidence.

PR #39 is 78 commits behind and two ahead; historical CI 45674466046 passed. Rebuild generated opportunity blocks from current main, not stale HTML. Keep the existing PR history and reverify each proposed listing before promotion. Independent candidate for subsequent review: Duncan Lewis Court of Protection paralegals, reference 13952, deadline 6 January 2027, minimum 12 months relevant legal experience; sponsorship unknown. Employer source: https://www.duncanlewis.co.uk/Jobs/Court-of-Protection-Paralegals-x3-%E2%80%93-City-of-London13952.html . Application acceptance not independently tested; not promoted to opportunity arrays.

## Release triage: 2026-12-29

The six PR #39 adverts were rechecked and none could be confirmed open, so none is published. They are held as leads in `engine/uk/commercial/CAREERS-TRANCHE-11.md`. This supersedes the PR #39 release blocker above.

Duncan Lewis reference 13952 was seen on the employer's page in a copy dated 28 December: posted 16 December 2026, closing 6 January 2027, 12 months' relevant legal experience, sponsorship not mentioned. Application acceptance was not tested and the role is still not promoted to the opportunity arrays.

## Daily run: 2026-12-29

- Closed, in the employer's own words: `wise-legal-counsel-4365`, `cc-legal-tech-jr8002`, `entain-corporate-ma-counsel`. The new `closedObservedOn` field hides a closed vacancy by default without deleting it, so saved applications survive. Set it only when the employer's page says the vacancy has closed.
- Rechecked, still advertised: three GT Stewart paralegal roles and `burges-company-secretarial`. `gt-prison-paralegal` is no longer on the employer's list but is not stated to be closed, so it stays under recheck.
- Added from employer pages: `travers-vs-2027`, `travers-tc-2028`, `macfarlanes-insight-2027`, `klgates-placement-2027`, `klgates-tc-2029`, `duncan-lewis-cop-13952`, `gt-child-law-paralegal`.
- Not readable, unchanged: both Carta roles (one copy read was from October), `octopus-legacy-5018965101`, `gibson-secretary-4469300009`, `ao-corporate-10959`; the copy of `ao-belfast-inhouse-paralegal` was from November.
- Leads, not published. Legal 500 lists January deadlines for Stephenson Harwood and Morrison Foerster (4), HFW (7), RPC (11), Charles Russell Speechlys (15) and Fladgate (25), but the employer pages read did not state or could not be read for a 2027 date. Liberty's paralegal advert (CharityJob 1094058) gives two different closing dates, 15 and 18 January 2027.
- Second batch, 16 more from employer pages: Baker McKenzie (three), Gibson Dunn, Withers, Wedlake Bell, Penningtons Manches Cooper (two), Kingsley Napley, Russell-Cooke (two), Payne Hicks Beach, Mayer Brown, Sullivan & Cromwell, and Bindmans (two). Three are not open yet and carry `opensOn`.
- Lead: Duncan Lewis lists 12 further paralegal and caseworker roles closing 6 January 2027 at https://www.duncanlewis.co.uk/Jobs_Caseworker.html. Read each advert before adding it.
