// Published facts corrected against a named document. Keyed by record id; each entry
// replaces only the fields it lists and cites what the correction rests on.
// Merchant bankers submit offer documents for the acquirer; early machine summaries read
// the submitting bank as the buyer.
const SEBI = "https://www.sebi.gov.in/sebi_data/commondocs/";
const RBL = { name: "SEBI: detailed public statement, RBL Bank open offer (27 Oct 2025)", url: SEBI + "oct-2025/RBL%20Bank%20Limited%20-%20DPS_p.pdf",
  blurb: "Names Emirates NBD Bank (P.J.S.C.) as acquirer and J.P. Morgan India Private Limited as manager to the offer." };
const KRONOX = { name: "SEBI: detailed public statement, Kronox Lab Sciences open offer (Aug 2026)", url: SEBI + "aug-2026/Kronox%20Lab%20Sciences%20Limited%20-%20DPS_p.pdf",
  blurb: "Names Indo Borax and Chemicals Limited as acquirer, with Zenrock Chemicals Private Limited acting in concert. Submitted by IIFL Capital Services Limited." };
const BLISS = { name: "SEBI: draft letter of offer, Bliss GVS Pharma (8 Jun 2026)", url: SEBI + "jun-2026/Bliss%20GVS%20Pharma%20Limited%20-%20DLOF_p.pdf",
  blurb: "Names Anupam Rasayan India Limited as acquirer and SBI Capital Markets Limited as manager to the offer; states the offer size and price." };
const NIRAJ = { name: "ScanX: Niraj Cement open offer report", url: "https://scanx.trade/stock-market-news/companies/open-offer-for-26-niraj-cement-shares-at-rs-29/43163573",
  blurb: "Reports Gulshankumar Vijaykumar Chopra as acquirer and Navigant Corporate Advisors Limited as manager to the offer." };
const blissTerms = "The draft letter of offer dated 8 June 2026 states an offer for up to 2,77,26,848 shares (26% of the expanded voting share capital) at ₹299 a share.";

export const CORRECTED_ON = "29 Dec 2026";
export const CORRECTIONS = {
  "nse-RBLBANK-19-Jun-2026183926": { wrong: "Named J.P. Morgan India, the manager to the offer, as the acquirer.",
    source: RBL,
    headline: "RBL Bank Limited: open offer update filed for Emirates NBD Bank's offer",
    parties: "Emirates NBD Bank (P.J.S.C.) (acquirer) | RBL Bank Limited (target)",
    sum: "J.P. Morgan India Private Limited, manager to the open offer, submitted an update to the NSE on <b>Emirates NBD Bank's open offer for RBL Bank Limited</b>.",
    detail: "J.P. Morgan India Private Limited, manager to the open offer, submitted an issue summary to the NSE on 19 June 2026. The acquirer is Emirates NBD Bank (P.J.S.C.). The detailed public statement of 27 October 2025 set out an offer for up to 41,55,86,443 shares (26% of the expanded voting share capital) at ₹280 a share." },
  "nse-RBLBANK-19-Jun-2026185229": { wrong: "Speculated about outstanding CCI and RBI approvals that the filing notice does not mention.",
    source: RBL,
    headline: "RBL Bank Limited: post-offer advertisement for Emirates NBD Bank's open offer",
    parties: "Emirates NBD Bank (P.J.S.C.) (acquirer) | RBL Bank Limited (target)",
    sum: "The post-offer advertisement for <b>Emirates NBD Bank's open offer for RBL Bank Limited</b> was filed with the NSE on 19 June 2026.",
    detail: "The post-offer advertisement for Emirates NBD Bank's open offer for RBL Bank Limited was filed with the NSE on 19 June 2026. The linked filing gives the final acceptances and shareholding." },
  "nse-KRONOX-20-Aug-2026184352": { wrong: "Named IIFL Capital Services, the merchant banker, as one of three acquirers.",
    source: KRONOX,
    headline: "Indo Borax and Chemicals makes open offer for Kronox Lab Sciences",
    parties: "Indo Borax and Chemicals Limited (acquirer) | Zenrock Chemicals Private Limited (person acting in concert) | Kronox Lab Sciences Limited (target)",
    sum: "<b>Indo Borax and Chemicals Limited, with Zenrock Chemicals Private Limited acting in concert, announced an open offer for Kronox Lab Sciences Limited.</b>",
    detail: "The public announcement was submitted to the NSE on 20 August 2026 by IIFL Capital Services Limited, a merchant banker. SEBI's copy of the detailed public statement names Indo Borax and Chemicals Limited as the acquirer and Zenrock Chemicals Private Limited as a person acting in concert." },
  "nse-BLISSGVS-20-Jul-2026125409": { wrong: "Misread PAC, a person acting in concert, as a pharmaceutical asset category.",
    source: BLISS,
    headline: "Bliss GVS Pharma Limited: person acting in concert added to Anupam Rasayan's open offer",
    parties: "Anupam Rasayan India Limited (acquirer) | Bliss GVS Pharma Limited (target)",
    sum: "SBI Capital Markets Limited, manager to the offer, filed an addendum adding a <b>person acting in concert</b> to Anupam Rasayan India Limited's open offer for Bliss GVS Pharma Limited.",
    detail: "SBI Capital Markets Limited, manager to the offer, filed an addendum to the public announcement and detailed public statement with the NSE. It concerns the addition of a person acting in concert (PAC) with Anupam Rasayan India Limited. " + blissTerms },
  "nse-BLISSGVS-19-Jul-2026204713": { wrong: "Misread PAC, a person acting in concert, as a public announcement committee.",
    source: BLISS,
    headline: "Bliss GVS Pharma Limited: addendum to Anupam Rasayan's open offer documents",
    parties: "Anupam Rasayan India Limited (acquirer) | Bliss GVS Pharma Limited (target)",
    sum: "An addendum to the public announcement and detailed public statement was filed for <b>Anupam Rasayan India Limited's open offer for Bliss GVS Pharma Limited</b>, adding a person acting in concert.",
    detail: "The addendum was notified to the NSE on 19 July 2026. It concerns the addition of a person acting in concert (PAC) with the acquirer. " + blissTerms },
  "nse-NIRAJ-16-Jun-2026183518": { wrong: "Named Navigant Corporate Advisors, the manager to the offer, as the acquirer.",
    source: NIRAJ,
    parties: "Gulshankumar Vijaykumar Chopra (reported acquirer) | Niraj Cement Structurals Limited (target)",
    sum: "Navigant Corporate Advisors Limited, manager to the offer, filed the <b>public announcement of an open offer for Niraj Cement Structurals Limited</b>.",
    detail: "Navigant Corporate Advisors Limited, manager to the offer, filed the public announcement with the NSE on 16 June 2026. Press reports name Gulshankumar Vijaykumar Chopra as the acquirer, offering ₹29 a share for up to 26% of the company." },
  "nse-NIRAJ-20-Aug-2026122221": { wrong: "Said the acquirer could not be identified.",
    source: NIRAJ,
    headline: "Niraj Cement Structurals Limited: post-offer advertisement filed",
    parties: "Gulshankumar Vijaykumar Chopra (reported acquirer) | Niraj Cement Structurals Limited (target)",
    sum: "Navigant Corporate Advisors Limited, manager to the offer, filed the <b>post-offer advertisement for the open offer for Niraj Cement Structurals Limited</b>.",
    detail: "Navigant Corporate Advisors Limited, manager to the offer, filed the post-offer advertisement with the NSE on 20 August 2026 under Regulation 18(12) of the SEBI takeover regulations. Press reports name Gulshankumar Vijaykumar Chopra as the acquirer, offering ₹29 a share for up to 26% of the company." },
};
export function correct(d) {
  const c = CORRECTIONS[d?.id];
  if (!c) return d;
  const { source, wrong, ...fields } = c, { implication, framework, structure, ...rest } = d;
  return { ...rest, ...fields, framework: [], timeline: [{ d: d.time, t: fields.headline || d.headline }], corrected: CORRECTED_ON,
    // Machine-written descriptions of the filing carried the same mistake.
    sources: [...(d.sources || []).map((s) => ({ ...s, blurb: undefined })), source] };
}
