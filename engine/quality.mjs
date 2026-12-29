// Evidence-first quality and market-entity hygiene.
// This module is applied deterministically to EVERY historical and incoming record
// at publication time; source items are not erased when removed from the deal feed.
import { scoreDeal } from "./score.mjs";
import { isHoldingDisclosure, isHoldingNotice, restateFiling } from "./filing-facts.mjs";
import { cleanText, isHousekeeping, namesOnlyItsLabel, withoutCommentary } from "./record-text.mjs";
import { PRESS_FIRMS, firmMatcher, restatePress } from "./press-text.mjs";
import { correct } from "./corrections.mjs";

const VERIFIED_FIRMS = [
 "Cyril Amarchand Mangaldas","Shardul Amarchand Mangaldas","Khaitan & Co",
 "JSA","Trilegal","AZB & Partners","S&R Associates","TT&A","CMS INDUSLAW",
 "Hogan Lovells","Linklaters","Latham & Watkins","A&O Shearman","DSK Legal",
 "Legacy Law Offices","Saraf and Partners","Vertices Partners","Dentons Link Legal",
 "Sidley Austin","Bharucha & Partners","SNG & Partners","DMD Advocates","NovoJuris",
 "Universal Legal","Economic Laws Practice","Cravath","Rajani Associates",
 "HSA Advocates","Kochhar & Co","Desai & Diwanji","Fox Mandal & Associates",
 "Sequitur","ALMT Legal","Greenberg Traurig","McDermott Will & Schulte",
 "Morgan Lewis","Agram Legal","TLH Advocates & Solicitors",
 "White & Case","Anagram Partners","Kanga & Co","Aritra Partners",
 "Vidhiśāstras","S&A Law Offices","Triumvir Law","Argus Partners",
 "Lexygen","Chamberlain Hrdlicka","Bradley Arant Boult Cummings",
 "Foley Hoag","Legalics","Gibson, Dunn & Crutcher",
 "Davis Polk & Wardwell","Freshfields","Crawford Bayley & Co",
 "Quillon Partners","FBT Gibbons","Vidhigya Associates","Pinac",
 "Luthra and Luthra","Talwar Thakore & Associates"
];
const FIRM_NAMES = new Map([...VERIFIED_FIRMS,...PRESS_FIRMS].map(x=>[key(x),x]));
const MATCHER = firmMatcher(VERIFIED_FIRMS);
function key(s){return String(s||"").normalize("NFKC").trim().toLowerCase().replace(/[.]/g,"").replace(/[\s–—-]+/g," ").replace(/\s*&\s*/g," & ").replace(/\s+/g," ");}
const ALIASES = {
 "jsa advocates & solicitors":"JSA","jsa advocates and solicitors":"JSA",
 "jsa (j sagar associates)":"JSA","j sagar associates (jsa)":"JSA",
 "j sagar associates":"JSA","jsa advocates & solicitors (jsa)":"JSA",
 "shardul amarchand mangaldas & co":"Shardul Amarchand Mangaldas",
 "shardul amarchand mangaldas & co (sam)":"Shardul Amarchand Mangaldas",
 "cyril amarchand mangaldas (cam)":"Cyril Amarchand Mangaldas",
 "khaitan & co (k&co)":"Khaitan & Co",
 "cms induslaw":"CMS INDUSLAW","induslaw":"CMS INDUSLAW",
 "talwar thakore & associates (tt&a)":"TT&A",
 "talwar thakore & associates":"TT&A",
 "vertices partners":"Vertices Partners",
 "latham & watkins llp":"Latham & Watkins",
 "white & case llp":"White & Case",
 "novojuris legal":"NovoJuris",
 "almt legal, bangalore":"ALMT Legal",
 "agram legal consultants":"Agram Legal",
 "sequitur advocates & legal consultants":"Sequitur",
 "tlh, advocates & solicitors":"TLH Advocates & Solicitors",
 "economic laws practice (elp)":"Economic Laws Practice",
 "kochhar & co":"Kochhar & Co",
 "mcd ermott will & emery":"McDermott Will & Schulte",
 "mcd ermott will & schulte":"McDermott Will & Schulte",
 "m c dermott will & emery":"McDermott Will & Schulte",
 "mcd ermott will & emery (also referred to as 'mcd ermott will & schulte')":"McDermott Will & Schulte",
 "freshfields bruckhaus deringer":"Freshfields"
};
for(const [name,canonical] of Object.entries(ALIASES)) FIRM_NAMES.set(key(name),canonical);
const BAD_FIRM = /^(?:[—–-]|unknown\b|not (?:disclosed|stated|identified)\b|bar\s*&\s*bench\b|nse\b|bse\b|insolvency professional|resolution professional|monitoring agency|scrutinizer|legal counsel to\b|(?:sbi ?caps|sbi capital markets|rothschild|jp morgan|investec)\b)/i;
const ENTITY = /\b(?:limited|private limited|ltd\.?|government|ministr(?:y|ies)|stock exchange|funds|capital market|advisor|advisors|investment banker|brokers)\b/i;

export function canonicalFirm(name) {
 const raw=String(name||"").trim();
 if(!raw||BAD_FIRM.test(raw))return null;
 const firm=FIRM_NAMES.get(key(raw));
 return firm || null; // non-registered names go to review, never into a league table
}
export function cleanCounsel(firms=[]) {
 const seen=new Set(),accepted=[],quarantined=[];
 for(const f of Array.isArray(firms)?firms:[]) {
   if(!f)continue;
   const entry=typeof f==="string"?{name:f}:f;
   const original=String(entry.name||"").trim();
   const canonical=canonicalFirm(original);
   if(!canonical) {if(original)quarantined.push({name:original,reason:BAD_FIRM.test(original)||ENTITY.test(original)?"not a verified external legal adviser":"firm name requires validation"});continue;}
   const side=String(entry.side||"").trim();
   // Do not populate fabricated buyer/seller side information.
   const dedupe=canonical+"|"+side.toLowerCase();
   if(seen.has(dedupe))continue;
   seen.add(dedupe);
   accepted.push({...entry,name:canonical,originalName:original!==canonical?original:undefined});
 }
 return {accepted,quarantined};
}
const GENERIC_URL = /\/stock-share-price\/|\/get-quotes\/|\/content\/RSS\/|\/rss-feed\/?$|\/sitemap\/|\/corporates\/ann\.html|\/companies-listing\/corporate-filings|\/combination\/orders\/?$|\/public-issues\.html\/?$|\/sebiweb\/home\/|\/BS_ViewMasDirections\.aspx|\/AllReleasem\.aspx|\/order-judgement-date-wise\/?$|\/en\/orders\/?$|\/corporates\/?$|\/corporate\/?$|\/legal\/regulations(?:\.html)?\/?$|\/issuers\/?$|\/corporates\/(?:annindex|ann|corporate_announcements|ShowAnnouncements)\.(?:html|aspx)|\/issuers\/companyfacts\.aspx|\/investor(?:s|-relations)\/?$/i;
// A source described by what it might hold was never opened.
const GUESSED = /\b(?:(?:likely|expected|believed) to (?:contain|carry|host|report|include|provide)|(?:may|might|would|should) (?:contain|provide|report|carry|host|include|confirm|also)|(?:concurrent|parallel) (?:coverage|disclosure) if|if (?:concurrent coverage )?available|pending (?:BSE|NSE|a)? ?search|specific URL pending|typically hosts)\b/i;
const OFFICIAL_HOST = /(^|\.)(?:sebi\.gov\.in|rbi\.org\.in|cci\.gov\.in|ibbi\.gov\.in|mca\.gov\.in|bseindia\.com|nseindia\.(?:com|in)|nclt\.gov\.in|nclat\.gov\.in|sci\.gov\.in|pib\.gov\.in|gov\.in|nic\.in)$/i;
export function classifySource(url) {
 try {
  const u=new URL(url);
  if(!/^https?:$/.test(u.protocol))return "invalid";
  const host=u.hostname.toLowerCase().replace(/^www\./,"");
  if(!u.pathname||/^\/(?:en\/?)?$/.test(u.pathname)||GENERIC_URL.test(u.pathname))return "portal"; // a home or index page evidences nothing
  if(!OFFICIAL_HOST.test(host))return "secondary";
  return "official-filing-link";  // URL not yet fetched: claim-level validation is separate
 }catch {return "invalid";}
}
// The text of a statute explains the rules; it says nothing about whether a deal happened.
const LAW_TEXT = /\b(?:Regulations?|Acts?|Code|Rules|Directions?|Guidelines?)\b[^|]{0,60}(?:19|20)\d\d|\b(?:LODR|SAST|ICDR|SCAT)\b|\b(?:19|20)\d\d\b[^|]{0,20}\bRegulations?\b/i;
const DEAL_DOC = /nsearchives|archives\.nseindia|xml-data|commondocs|\/filings\//i;
const isLawText=s=>LAW_TEXT.test(s.name||"")&&classifySource(s.url)!=="secondary"&&!DEAL_DOC.test(s.url);
function sourceList(sources=[],exchangeRecord=false) {
 const seen=new Set(),specific=[],portals=[],invalid=[];
 for(const source of Array.isArray(sources)?sources:[]) {
   if(!source||!source.url)continue;
   const url=String(source.url).trim().split("#")[0],base=classifySource(url),kind=base!=="invalid"&&(GUESSED.test(source.blurb||"")||/\(expected\)/i.test(source.name||"")||exchangeRecord&&isLawText(source))?"portal":base;
   if(seen.has(url))continue;seen.add(url);
   const tagged={...source,url,official:kind==="official-filing-link",sourceKind:kind};
   (kind==="portal"?portals:kind==="invalid"?invalid:specific).push(tagged);
 }
 return {specific,portals,invalid};
}
// A routine filing is not itself a transaction. These filters are intentionally
// narrow; ambiguous records are visible in a separate archive, never destroyed.
const ROUTINE_TITLE = /\b(?:monitoring agency report|general updates|copy of newspaper publication|newspaper publication|intimation of (?:board|committee) meeting|scrutinizer(?:'s)? report|trading window closure|regulation 74\(5\)|regulation 31\(4\)|shareholding pattern|book closure|outcome of board meeting|quarterly compliance certificate|news verification|suspension of trading)\b/i;
const THIN_HEADLINE = /:\s*(?:updates|others|press release|acquisition|general update|corporate announcement)$/i;
const REG31 = /\bregulation\s*31\s*\(\s*4\s*\)/i;
export function recordQuality(d) {
 const headline=String(d?.headline||""),body=String(d?.detail||d?.sum||"");
 // Reject player/UI metadata and incomplete monetary extraction before publication.
 const payload=[d.headline,d.sum,d.detail,d.implication].map(x=>String(x||"")).join(" ");
 if(/\b(?:playBackSpeedTitle|playbackRateMenu|videoPlayerConfig|playerControlsConfig)\b/i.test(payload))
  return {kind:"needs-research",reason:"Scraped player metadata; editorial review required"};
 const rawValue=String(d.value||"").trim();
 if(d.id==="NSE-rss-dfc550b85c71fdb64a7176"&&/^₹\s*2$/.test(rawValue))return {kind:"needs-research",reason:"Extracted amount lacks established transaction value basis; review source"};
 if(/^(?:₹|INR|Rs\.?|\$|USD|£|GBP|€)\s*[,.;:\-–—]*$/i.test(rawValue))
  return {kind:"needs-research",reason:"Malformed extracted financial value; editorial review required"};
 // Corporate Law Tracker is India-focused. A global IPO or financing without
 // Indian counsel, India nexus, or a source from Indian regulators is out of scope.
 const india=/\b(?:India|Indian|Mumbai|Delhi|Bengaluru|Hyderabad|GIFT City|NSE|BSE|SEBI|RBI|FEMA|CCI|Maharashtra|Gujarat|Rupees|INR)\b|₹/i;
 const officialIndia=(d.sources||[]).some(x=>/nseindia\.(?:com|in)|bseindia\.com|sebi\.gov\.in|cci\.gov\.in|rbi\.org\.in|mca\.gov\.in/i.test(x.url||""));
 const indiaFirm=(d.firms||[]).some(x=>/\b(?:Khaitan|Trilegal|Amarchand|JSA|Sagar Associates|AZB|IndusLaw|DSK Legal|S&R Associates|TT&A|Bharucha|Saraf|Quillon|ELP|Economic Laws Practice|Vertices Partners|Dentons Link Legal|Argus Partners)\b/i.test(x.name||""));
 if(d.geo==="global"&&!india.test([headline,body,d.parties||""].join(" "))&&!officialIndia&&!indiaFirm)
   return {kind:"needs-research",reason:"Global transaction lacks a documented Indian market, client or legal-adviser connection"};
 const personnel=/\b(?:lateral move|joins? .{2,65} as (?:partner|senior associate|general counsel)|appointed as (?:retained |equity |senior )?partner|elevated to (?:equity |senior )?partner|promoted to partner|moves? from .{3,70} to .{3,70}|hired? .{2,45} as (?:partner|general counsel))\b/i;
 if(personnel.test(headline)&&!/acquires?|merger|purchase of shares|fundrais|investment in/i.test(headline))
   return {kind:"disclosure",reason:"Law-firm appointment or professional move is not an economic corporate transaction"};
 if(/:\s*(?:Updates|Others|Press Release|General Update|Corporate Announcement)$/i.test(headline)
     && !/\b(?:executed a (?:share|business|loan)|completed (?:its|the) acquisition|signed (?:a|the) (?:share purchase|definitive)|allotted [0-9,]+ shares|scheme (?:of|for) (?:amalgamation|merger)|approved resolution plan)\b/i.test(body))
   return {kind:"needs-research",reason:"Broad exchange update lacks a specific evidenced economic transaction or closing"};
 if(ROUTINE_TITLE.test(headline)||REG31.test(body))return {kind:"disclosure",reason:"Routine compliance/disclosure, not proof of a new economic transaction"};
 if(isHousekeeping(d))return {kind:"disclosure",reason:"Compliance notice filed under a transaction category"};
 if(namesOnlyItsLabel(d))return {kind:"needs-research",reason:"The filing notice names a type of event but gives no details of it"};
 if(THIN_HEADLINE.test(headline) && body.length<210)
  return {kind:"needs-research",reason:"Generic filing headline without material transaction facts"};
 if(/^(nse|bse)-/i.test(d.id||"")&&!d.corrected&&(isHoldingDisclosure(headline+". "+body)||isHoldingNotice(headline,body)))
  return {kind:"disclosure",reason:"Takeover-code notice of a holding, not evidence of a separate transaction"};
 if(/disclosure under sebi takeover regulations/i.test(headline)&&!/open offer|share purchase|acqui(?:red|sition|re|ring)|transaction|sale of\b/i.test(body))
  return {kind:"disclosure",reason:"Ownership disclosure is not automatically M&A"};
 return {kind:"deal",reason:""};
}
function evidenceStage(d,q) {
 if(q.kind!=="deal")return "filed";
 const stage=d.stage||"announced";
 const combined=String(d.headline||"")+" "+String(d.sum||"");
 // Narrow downgrade for a filing with no actual closing evidence.
 if(stage==="completed" && /:\s*Acquisition$/i.test(d.headline||"") && /has informed the Exchange about (?:Acquisition|allotment)/i.test(combined)
     && !/\b(?:completed the acquisition|acquisition has been completed|completion of acquisition|has acquired|acquired an? \d|fully consummated)\b/i.test(combined))
   return "filed";
 return stage;
}
export function sanitiseDeal(record) {
 // Quality rules read the record's full stored text; commentary is dropped afterwards.
 const full=restateFiling(cleanText(record)),d=withoutCommentary(restatePress(correct(full),MATCHER));
 const firm=cleanCounsel(d.firms||[]),machine=/^(nse|bse)-/i.test(d.id||""),sources=sourceList(d.sources||[],machine),docs=sourceList((d.docs||[]).map(x=>({name:x.label,url:x.url})),machine);
 let q=recordQuality(d===full?d:{...full,headline:d.headline});
 if(q.kind==="deal"&&!sources.specific.length&&!docs.specific.length&&!d.editoriallyReviewed)q={kind:"needs-research",reason:"No source document is linked to this record"};
 // Historical curated verified flags are *not* discarded, but the public badge
 // distinguishes editorial review from merely having a linked filing.
 const direct=[...sources.specific,...docs.specific].some(s=>s.sourceKind==="official-filing-link");
 const reviewed=!!((d.transaction&&d.openOffer&&d.verifiedAsOf) || (d.editoriallyReviewed===true && d.verifiedAsOf && (d.research?.facts||[]).length>=3 && direct));
 const cleanDocs=docs.specific.map(x=>({label:x.name||"Document",url:x.url}));
 const rating=scoreDeal({...d,verified:false,firms:firm.accepted,sources:sources.specific,docs:cleanDocs});
 return {...d,stage:evidenceStage(d,q),firms:firm.accepted,
   score:reviewed?Math.max(d.score||0,rating.score):rating.score,imp:reviewed?(d.imp||rating.imp):rating.imp,
   sources:sources.specific,docs:cleanDocs,
   researchPortals:[...sources.portals,...docs.portals],sourceQuarantine:[...sources.invalid,...docs.invalid],
   quality:{...q,counselQuarantine:firm.quarantined.map(x=>x.name),
     directOfficialFiling:direct,reviewed,reviewStatus:reviewed?"editorial-document-review":direct?"filing-linked":"reported"},
   verified:reviewed||direct};
}
export function dossierCounts(records=[]) {
 const counts={total:records.length,deal:0,disclosure:0,needsResearch:0,verified:0,withCounsel:0,fullyCurated:0};
 for(const d of records){
  if(d.quality?.kind==="deal")counts.deal++;
  else if(d.quality?.kind==="disclosure")counts.disclosure++;
  else counts.needsResearch++;
  if(d.verified)counts.verified++;
  if(d.firms?.length)counts.withCounsel++;
  if(d.transaction&&d.openOffer)counts.fullyCurated++;
 }
 return counts;
}
