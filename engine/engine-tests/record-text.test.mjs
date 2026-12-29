import test from "node:test";
import assert from "node:assert/strict";
import {datedSteps,factualText,isHousekeeping,namesOnlyItsLabel,SUMMARY_NOTE} from "../record-text.mjs";
import {classifySource,sanitiseDeal} from "../quality.mjs";
import {foldRepeats} from "../transaction-threads.mjs";
import {CORRECTIONS} from "../corrections.mjs";
const pdf=id=>[{name:"NSE",url:"https://nsearchives.nseindia.in/corporate/"+id+".pdf",blurb:"Official filing."}];
const nse=(id,x)=>({id,type:"ma",stage:"announced",value:"—",time:"16 Dec 2026",parties:"Acme Limited",firms:[],docs:[],enrichTier:"standard",sources:pdf(id),...x});

test("search-citation markup never reaches a published field",()=>{
 const d=sanitiseDeal({id:"press-1",headline:'<cite index="1-3">Acme buys</cite> <b>Beta</b>',sum:'<b>Acme</b> <cite index="2">buys Beta in Mumbai</cite>.',detail:"Acme Limited buys Beta.",
  timeline:[{d:"1 Dec 2026",t:'<cite index="4">Signed</cite>'}],sources:[{name:"Report",url:"https://example.com/story"}]});
 assert.equal(d.headline,"Acme buys Beta");
 assert.equal(d.sum,"<b>Acme</b> buys Beta in Mumbai.");
 assert.ok(!JSON.stringify(d).includes("cite index"));
});
test("home pages, index pages and guessed links are not evidence",()=>{
 for(const u of ["https://www.barandbench.com","https://www.livelaw.in/","https://www.bseindia.com/issuers/","https://www.sebi.gov.in/legal/regulations.html"])assert.equal(classifySource(u),"portal",u);
 assert.equal(classifySource("https://www.barandbench.com/news/acme-buys-beta"),"secondary");
 const d=sanitiseDeal(nse("nse-A-1",{headline:"Acme acquires Beta",detail:"Acme Limited acquired 100% of Beta Private Limited.",
  sources:[...pdf("a"),{name:"BSE",url:"https://www.bseindia.com/x/abc.pdf",blurb:"Likely to contain the parallel notice."}]}));
 assert.equal(d.sources.length,1);
 assert.equal(d.researchPortals.length,1);
});
test("model commentary on an exchange notice is withheld and the summary is labelled",()=>{
 const d=sanitiseDeal(nse("nse-A-2",{headline:"Acme receives NCLT order for merger with Beta",implication:"Signals consolidation.",framework:[{ref:"Competition Act 2010, Section 6"}],structure:{conditions:["CCI approval (likely)"]},
  sum:"<b>Acme received the NCLT order</b>, signalling a structured consolidation.",detail:"Acme received the NCLT order on 12 December 2026. This indicates the merger may close soon."}));
 assert.equal(d.implication,undefined);assert.equal(d.structure,undefined);assert.deepEqual(d.framework,[]);
 assert.equal(d.sum,"<b>Acme received the NCLT order</b>.");
 assert.equal(d.detail,"Acme received the NCLT order on 12 December 2026.");
 assert.ok(d.editorialCautions.includes(SUMMARY_NOTE));
 const press=sanitiseDeal({id:"press-2",headline:"Acme buys Beta",implication:"Note the earn-out.",detail:"Acme buys Beta in Mumbai.",sources:[{name:"R",url:"https://example.com/a"}]});
 assert.equal(press.implication,"Note the earn-out.");
 const deep=sanitiseDeal(nse("nse-A-3",{headline:"Acme buys Beta",enrichTier:"deep",implication:"Kept.",detail:"Acme Limited acquired 100% of Beta."}));
 assert.equal(deep.implication,"Kept.");
});
test("abbreviations do not split sentences",()=>assert.equal(factualText("Acme Ltd. The Beta unit was sold. It may close."),"Acme Ltd. The Beta unit was sold."));
test("a notice that only repeats its category is not a deal; one with any fact is",()=>{
 assert.ok(namesOnlyItsLabel(nse("nse-A-4",{headline:"Acme Limited: Amalgamation/Merger",detail:"Amalgamation/Merger - Acme Limited has informed the Exchange about Amalgamation/Merger"})));
 assert.ok(!namesOnlyItsLabel(nse("nse-A-5",{headline:"Acme Limited: Sale or disposal",detail:"Sale or disposal - Acme Limited has informed the Exchange about partial divestment of investment in Jammu Pigments Limited."})));
 assert.ok(!namesOnlyItsLabel(nse("nse-A-6",{headline:"Acme Limited: Corporate Insolvency Resolution Process",detail:"Acme Limited has informed the Exchange about Approval of Resolution plan by Tribunal"})));
 assert.ok(isHousekeeping(nse("nse-A-7",{headline:"Acme Limited: Timely Interest Payment",detail:"Paid."})));
 assert.ok(!isHousekeeping(nse("nse-A-8",{headline:"Acme defaults on debenture interest",detail:"Acme has reported a default."})));
 assert.equal(sanitiseDeal(nse("nse-A-9",{headline:"Acme acquires Beta",detail:"Acme acquired Beta.",sources:[]})).quality.kind,"needs-research");
});
test("word-for-word repeats are published once with every copy cited",()=>{
 const t="Acme Limited has informed the Exchange about sale of its cement unit to Beta Limited";
 const a=sanitiseDeal(nse("nse-A-10",{headline:"Acme Limited: Sale",detail:"Sale - "+t})),b=sanitiseDeal(nse("nse-A-11",{headline:"Acme Limited: Sale",detail:t})),c=sanitiseDeal(nse("nse-A-12",{headline:"Acme Limited: Sale",detail:t+" for Rs. 40 crore"}));
 assert.deepEqual(foldRepeats([a,b,c]),[["nse-A-10","nse-A-11"]]);
 assert.equal(a.sources.length,2);assert.equal(b.quality.kind,"disclosure");assert.equal(c.quality.kind,"deal");
});
test("each correction cites a document and never names the submitting bank as acquirer",()=>{
 for(const [id,c] of Object.entries(CORRECTIONS)){
  assert.match(c.source.url,/^https:\/\//,id);
  assert.ok(!/(?:Morgan|IIFL|SBI Capital|Navigant)[^|]*acquirer/.test(c.parties),id);
  const d=sanitiseDeal(nse(id,{headline:"JP Morgan India launches open offer",implication:"x",sum:"y",detail:"JP Morgan has crossed 25%."}));
  assert.equal(d.quality.kind,"deal",id);assert.ok(d.sources.some(s=>s.url===c.source.url));
  assert.ok(!d.detail.includes("crossed 25%"));
 }
});
test("forecast timeline steps and statute texts are not evidence of a deal",()=>{
 assert.deepEqual(datedSteps([{d:"1 May 2026",t:"Board approved"},{d:"- (expected)",t:"Allotment"},{d:"—",t:"Offer opens"},{d:"Dec 2026",t:"Closing expected"}]).map(x=>x.t),["Board approved"]);
 const law={name:"SEBI (SAST) Regulations, 2011 (as amended)",url:"https://www.sebi.gov.in/sebi_data/attachdocs/1330073127948.pdf"};
 assert.equal(sanitiseDeal(nse("nse-A-20",{headline:"Acme acquires Beta",detail:"Acme acquired Beta.",sources:[...pdf("x"),law]})).sources.length,1);
 assert.equal(sanitiseDeal({id:"sebi-rule",type:"reg",headline:"SEBI amends rules",detail:"SEBI amended the rules.",sources:[law]}).sources.length,1);
});
