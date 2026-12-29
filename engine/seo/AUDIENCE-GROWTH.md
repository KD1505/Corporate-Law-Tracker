# CorpLawTracker audience growth — baseline 1 December 2026

**Owner:** founder. Keep acquisition measurement private; never publish account identifiers or private traffic data in the public health page. No paid credits, ads, subscriptions, bulk outreach or fake traffic without separate approval.

## Baseline and priorities
- Google Search Console connected, URL-prefix property verified. Finalised 28 Aug–28 Nov query returned no rows across date/page/query/country; not a claim that nobody visited. Sample inspection: root and UK archive indexed; India home, UK careers and McCormick/Unilever dossier discovered, not indexed. Sample is not sitewide coverage.
- Bing Webmaster Tools: founder reports both sitemaps submitted; processing and direct API connection not yet verified.
- Vercel: November query zero recorded visitors and pageviews; neither main homepage head includes a known Vercel analytics script. Confirm dashboard enablement and instrument at the generation/deployment layer, not one-off generated HTML. Verify same-origin script response, real browser event, privacy notice and redaction before production; avoid personal query parameters, user identifiers and custom events. Test visits must be labelled separately.
- IndexNow: this branch adds a public key and scheduled notification of only changed sitemap HTML whose production bytes match checkout. Unit tests, dry run, CI and actual production key verification required. Daily seven-day overlap, bounded 50 per run, persisted fingerprints for accepted submissions. No deletion notification in this tranche; cache expiry or lost cache may resubmit recently changed URLs. HTML transformed at deploy time may be deferred; use a separately tested production content verification strategy before changing deployment. HTTP acceptance does not mean indexed.
- Google: submit/verify both sitemaps, inspect representative canonical URLs weekly, prioritise meaningful internal links and unique source-backed editorial substance, audit canonical/robots/HTTP errors; no indiscriminate request-indexing or artificial freshness.

## Acquisition plan
Initial keyword hypotheses (not measured volume): UK M&A deals tracker; UK takeover panel deals; UK law firm M&A mandates; corporate law commercial awareness; UK merger control case tracker; UK legal due diligence checklist; India corporate M&A deals tracker. Map one canonical page to each intent; avoid thin duplicate landing pages. Validate using first-party query impressions and relevant public results before prioritising; no credit-funded keyword tools without permission.

Channels: source-linked dated briefings, transaction dossiers, searchable firm mandates, useful original career explainers; publish genuinely useful excerpts on founder-controlled LinkedIn only with author approval; seek relevant voluntary links from university law societies and practitioners without automated unsolicited messages. Use tagged campaign links; do not count development or synthetic testing as customer traction.

Daily private report: Google clicks, impressions, CTR, weighted position (final data with lag), top queries/pages; Vercel visits, pageviews, referrals (rolling 7/28 days), separate identified testing; Bing if connected, otherwise unavailable; representative index status; trend vs previous equal period, action and owner. Baseline zero is not evidence of lack of market demand. Track first verified organic click, first 10/100 clicks, returning usage only if supported by actual data; no invented targets or guarantees. Weekly review content priorities and crawl blockers.

Sources: https://vercel.com/docs/analytics/quickstart ; https://www.indexnow.org/documentation ; https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl .

## Activation, 29 December 2026

The owner approved visitor counting and IndexNow submissions on 29 December 2026.

- **Counting:** `/shared/analytics.js` loads Vercel Web Analytics on the production host only. It sends the page path without the query or fragment, respects Global Privacy Control and Do Not Track, and has an off switch on the privacy page. No custom events. India deal views opened through `#/` routes therefore count under `/india.html`.
- **IndexNow:** a page is announced only when its title or main text changed within seven days. Template edits and "Related deals" churn are ignored. UK pages go first, at most 50 a day, and only when production serves the exact committed bytes. A failed submission is not recorded, so it is retried the next day.
- An accepted submission is not evidence of indexing or traffic.
