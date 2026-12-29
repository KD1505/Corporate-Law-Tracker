import test from "node:test";
import assert from "node:assert/strict";
import {completionStated,describeFiling,filingKey,filingValue,isHoldingDisclosure,magnitudeCr,restateFiling} from "../filing-facts.mjs";
import {sanitiseDeal} from "../quality.mjs";
import {scoreDeal} from "../score.mjs";
import {pairCrossListed} from "../transaction-threads.mjs";
const nse=(id,x)=>({id,type:"ma",stage:"completed",value:"—",time:"16 Dec 2026",firms:[],docs:[],enrichTier:"metadata",
 sources:[{name:"NSE RSS",url:"https://nsearchives.nseindia.in/corporate/"+id+".pdf"}],...x});

test("a filing's deal value is the total, never a face value, share price, fine or revenue",()=>{
 assert.equal(filingValue("Allotment of 50,000 Non convertible Debentures having a face value of Rs. 10,000/- each for an aggregate Principle Amount of Rs. 50,00,00,000/- on Private Placement basis."),"₹50 cr");
 assert.equal(filingValue("decided to issue equity shares on rights basis in the ratio of 51 : 290. Issue Price is Rs. 74 per share"),"—");
 assert.equal(filingValue("has received a demand order from the tax authority of Rs. 1,91,48,238"),"—");
 assert.equal(filingValue("Birla Estates enters JV with M S Ramaiah Realty, targets Rs 3000 cr revenue"),"—");
 assert.equal(filingValue("subscribing 2,43,400 equity shares at a price of Rs. 123.30 Per share aggregating to Rs. 3,00,11,220"),"₹3 cr");
 assert.equal(filingValue("executed a loan agreement for a Rupee Term Loan facility of Rs 100 crore"),"₹100 cr");
 assert.equal(filingValue("pursuant to Rs. , the scheme"),"—");
});
test("rupees written in full are not read as crores",()=>{
 assert.equal(magnitudeCr("₹1,19,170")<0.02,true);
 assert.equal(magnitudeCr("₹3000,00,00,000"),3000);
 assert.equal(magnitudeCr("₹2 lakh crore"),200000);
 assert.equal(magnitudeCr("₹500 million"),50);
 assert.ok(!scoreDeal({value:"₹10,000"}).reasons.some(r=>/Mega/.test(r)));
 assert.ok(scoreDeal({value:"₹15,000 cr"}).reasons.some(r=>/Mega/.test(r)));
});
test("completed requires words of completion in the filing",()=>{
 assert.ok(completionStated("has informed the Exchange about completion of acquisition of 100% stake in Vizag Mega Data Center Park Limited"));
 assert.ok(completionStated("Zydus announces the successful completion of acquisition of Assertio Holdings"));
 assert.ok(!completionStated("has informed the Exchange about Acquisition"));
 assert.ok(!completionStated("execution of a Letter of Intent for the proposed acquisition of the brand"));
 assert.ok(!completionStated("the transaction is expected to close after completion of the acquisition formalities"));
 assert.equal(restateFiling(nse("nse-A-1",{headline:"A Ltd: Acquisition",detail:"A Ltd has informed the Exchange about Acquisition"})).stage,"announced");
 assert.equal(restateFiling(nse("nse-A-2",{enrichTier:"deep",headline:"A",detail:"A"})).stage,"completed");
 assert.equal(restateFiling({id:"press-deal",stage:"completed",headline:"A",detail:"B"}).stage,"completed");
});
test("a company-name headline becomes a description of the filing",()=>{
 const f=describeFiling({title:"Health X Platform Ltd (533259)",description:"Receipt of Observation Letters in relation to Composite Scheme of Arrangement and Amalgamation."});
 assert.equal(f.company,"Health X Platform Ltd");assert.equal(f.head,"Scheme of arrangement");
 const old=restateFiling(nse("NSE-rss-1",{parties:"",headline:"GK Energy Limited",sum:"x",detail:"GK Energy Limited - GK Energy Limited has informed the Exchange about incorporation of its subsidiary |SUBJECT: Acquisition"}));
 assert.equal(old.headline,"GK Energy Limited: Acquisition");assert.equal(old.parties,"GK Energy Limited");
 assert.ok(!/SUBJECT/.test(old.detail));assert.match(old.sources[0].blurb,/NSE's official feed/);
});
test("takeover-code holding notices are not transactions",()=>{
 const text="The Exchange has received the disclosure under Regulation 29(1) of SEBI (Substantial Acquisition of Shares & Takeovers) Regulations, 2011 for Khushali Aniruddha Mehta";
 assert.ok(isHoldingDisclosure(text));
 assert.ok(!isHoldingDisclosure("Receipt of Letter of Offer in relation to Open Offer under Regulation 18"));
 assert.equal(sanitiseDeal(nse("BSE-rss-2",{parties:"",headline:"MRO-Tek Networks Ltd (532376)",detail:"MRO-Tek Networks Ltd (532376) - "+text})).quality.kind,"disclosure");
});
test("NSE filings on the exchange's current domain count as official",()=>{
 const d=sanitiseDeal(nse("nse-X-1",{headline:"X Limited: Scheme of Arrangement",detail:"The board approved a scheme of arrangement between X Limited and Y Limited."}));
 assert.equal(d.quality.directOfficialFiling,true);
 assert.equal(sanitiseDeal(nse("nse-X-2",{headline:"X Limited: Scheme of Arrangement",detail:"y",sources:[{url:"https://nseindia.in.example.com/a.pdf"}]})).quality.directOfficialFiling,false);
 assert.equal(filingKey("https://nsearchives.nseindia.in/corporate/a.pdf"),filingKey("https://nsearchives.nseindia.com/corporate/a.pdf"));
});
test("one announcement filed on both exchanges is published once with both documents",()=>{
 const text="receipt of Observation Letters from BSE Limited and NSE in relation to the Composite Scheme of Arrangement and Amalgamation";
 const make=()=>[nse("NSE-rss-9",{parties:"",headline:"Health X Platform Limited",detail:"Health X Platform Limited - "+text+" |SUBJECT: General Updates"}),
  nse("BSE-rss-9",{parties:"",headline:"Health X Platform Ltd (533259)",detail:"Health X Platform Ltd (533259) - "+text,sources:[{url:"https://www.bseindia.com/xml-data/corpfiling/AttachLive/z.pdf"}]})].map(sanitiseDeal);
 const two=make();assert.deepEqual(pairCrossListed(two),[["NSE-rss-9","BSE-rss-9"]]);
 assert.equal(two[0].quality.kind,"deal");assert.equal(two[0].sources.length,2);assert.equal(two[1].quality.kind,"disclosure");
 const other=make();other[1].detail="allotment of debentures on private placement basis to identified investors";
 assert.equal(pairCrossListed(other).length,0);
});
