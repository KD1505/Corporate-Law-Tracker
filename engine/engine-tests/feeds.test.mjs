import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {EXCHANGE_FEEDS,REGULATOR_FEEDS,dayCoverage,mergeInbox,readFeed} from "../feeds.mjs";
import {feedDate,parseFeed} from "../rss-fallback.mjs";
import {fetchPublicDeals,recordRegulatorHealth,sourceHealth,toCandidate} from "../spine.mjs";
import {fetchRegulators} from "../fetch.mjs";
const item=(t,l,d,p)=>`<item><title>${t}</title><link>${l}</link><description>${d}</description><pubDate>${p}</pubDate></item>`;
const rss=(...i)=>`<?xml version="1.0"?><rss version="2.0"><channel>${i.join("")}</channel></rss>`;
const reply=(status,body="")=>({ok:status<400,status,text:async()=>body});
const fast={backoffMs:1};

test("exchange times without a zone are Indian time",()=>{
 assert.equal(new Date(feedDate("29-Dec-2026 07:00:00")).toISOString(),"2026-12-29T01:30:00.000Z");
 assert.equal(new Date(feedDate("Thu, 24 Dec 2026 16:50:00")).toISOString(),"2026-12-24T11:20:00.000Z");
 assert.equal(new Date(feedDate("24 Dec, 2026 +0530")).toISOString(),"2026-12-23T18:30:00.000Z");
 assert.equal(new Date(feedDate("Thu, 19 Nov 2026 10:35:00 GMT")).toISOString(),"2026-11-19T10:35:00.000Z");
 assert.equal(feedDate(""),null);
});
test("deals listed after hundreds of fund prices are still read",()=>{
 const navs=Array.from({length:1900},(_,i)=>item("Some ETF ("+i+")","https://www.bseindia.com/n"+i+".pdf","NAV as on 28.12.2026","29-Dec-2026 03:20:41"));
 const f=parseFeed(rss(...navs,item("JK Paper Ltd (532162)","https://www.bseindia.com/a.pdf","Completion of acquisition of Borkar Packaging","29-Dec-2026 00:04:06")),"BSE");
 assert.equal(f.count,1901);assert.equal(f.items.filter(toCandidate).length,1);
});
test("a refusal is recorded and not retried; a server fault is retried with a limit",async()=>{
 let n=0;const no=await readFeed(EXCHANGE_FEEDS[1],{...fast,fetchImpl:async()=>(n++,reply(403))});
 assert.equal(n,1);assert.equal(no.receipt.ok,false);assert.equal(no.receipt.error,"HTTP 403");
 n=0;const yes=await readFeed(EXCHANGE_FEEDS[0],{...fast,fetchImpl:async()=>++n<3?reply(503):reply(200,rss(item("A Ltd","https://x.in/a.pdf","Acquisition","29-Dec-2026 07:00:00")))});
 assert.equal(n,3);assert.equal(yes.receipt.ok,true);assert.equal(yes.receipt.items,1);
 n=0;await readFeed(EXCHANGE_FEEDS[0],{...fast,fetchImpl:async()=>(n++,reply(503))});assert.equal(n,3);
 const page=await readFeed(EXCHANGE_FEEDS[0],{...fast,fetchImpl:async()=>reply(200,"<html>captcha</html>")});
 assert.equal(page.receipt.ok,false);
 const empty=await readFeed(EXCHANGE_FEEDS[0],{...fast,fetchImpl:async()=>reply(200,rss())});
 assert.equal(empty.receipt.ok,true,"an empty feed just after midnight is a successful read");
});
test("no reader pretends to be a browser or calls the exchanges' website endpoints",()=>{
 const dir=new URL("../",import.meta.url);
 for(const f of fs.readdirSync(dir).filter(x=>x.endsWith(".mjs"))){
  const s=fs.readFileSync(new URL(f,dir),"utf8");
  assert.doesNotMatch(s,/Mozilla\/5\.0/,f);assert.doesNotMatch(s,/BseIndiaAPI|nseindia\.com\/api\//,f);
 }
});
test("day coverage reports the hours that were not collected",()=>{
 const now=Date.parse("2026-12-29T06:00:00Z"),r=(at,ok=true)=>({source:"NSE",at,ok,items:5});
 const d=dayCoverage([r("2026-12-28T18:15:00Z"),r("2026-12-27T09:00:00Z"),r("2026-12-26T09:00:00Z",false)],"NSE",{now,days:5});
 assert.deepEqual(d.map(x=>x.status),["in progress","read to close of day","partial","failed","not collected"]);
 assert.equal(d[2].readThroughIST,"14:30");
});
test("an outage keeps the inbox and shows as a failure, not as an empty market",async()=>{
 const now=Date.now(),old={id:"NSE-rss-a",title:"A Limited",description:"scheme of amalgamation between A Limited and B Limited |SUBJECT: Scheme of Arrangement",link:"https://nsearchives.nseindia.in/a.pdf",published:now-864e5,source:"NSE"};
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),"feeds-")),healthFile=path.join(dir,"h.json");
 const down=async f=>({receipt:{source:f.source,at:new Date(now).toISOString(),ok:false,http:403,items:0,error:"HTTP 403"},items:[]});
 const inbox={items:[old],receipts:[{source:"NSE",at:new Date(now-40*36e5).toISOString(),ok:true,items:9,newest:null}]};
 const got=await fetchPublicDeals(new Set(),{inbox,readFeedImpl:down,healthFile});
 assert.equal(got.length,1);assert.equal(got[0].headline,"A Limited: Scheme of Arrangement");
 const h=JSON.parse(fs.readFileSync(healthFile));
 for(const s of ["NSE","BSE"]){const m=h.monitors.find(x=>x.source===s);assert.equal(m.status,"failed");assert.equal(m.error,"HTTP 403");assert.equal(m.contentFreshnessProven,false);}
 assert.equal((await fetchPublicDeals(new Set(),{inbox,readFeedImpl:down,healthFile,existingFilings:new Set(["nsearchives.nseindia.com/a.pdf"])})).length,0);
 recordRegulatorHealth([{source:"SEBI",ok:true,at:"2026-12-29T00:00:00Z",newest:null,error:null}],healthFile);
 recordRegulatorHealth([{source:"SEBI",ok:false,at:"2026-12-30T00:00:00Z",error:"HTTP 503"}],healthFile);
 const sebi=JSON.parse(fs.readFileSync(healthFile)).monitors.filter(m=>m.source==="SEBI");
 assert.equal(sebi.length,1);assert.equal(sebi[0].status,"failed");assert.equal(sebi[0].lastSuccess,"2026-12-29T00:00:00Z");
});
test("items over the nightly ceiling wait in the inbox",async()=>{
 const items=[1,2,3].map(i=>({id:"NSE-rss-"+i,title:"C"+i+" Limited",description:"scheme of amalgamation of subsidiary number "+i,link:"https://nsearchives.nseindia.in/"+i+".pdf",published:Date.now()-i*1000,source:"NSE"}));
 const quiet=async f=>({receipt:{source:f.source,at:new Date().toISOString(),ok:true,items:0,newest:null},items:[]});
 const o={inbox:{items,receipts:[]},readFeedImpl:quiet,limit:2,healthFile:path.join(fs.mkdtempSync(path.join(os.tmpdir(),"feeds-")),"h.json")};
 const first=await fetchPublicDeals(new Set(),o);assert.equal(first.length,2);
 const second=await fetchPublicDeals(new Set(first.map(x=>x.id)),o);assert.equal(second.length,1);
});
test("the inbox deduplicates and drops old entries",()=>{
 const now=Date.now(),x={id:"a",published:now},{inbox,added}=mergeInbox({items:[x,{id:"old",published:now-20*864e5}],receipts:[]},[{receipt:{source:"NSE",at:new Date(now).toISOString(),ok:true},items:[x]}],{now});
 assert.equal(added,0);assert.deepEqual(inbox.items.map(i=>i.id),["a"]);assert.equal(inbox.receipts.length,1);
});
test("RBI items keep separate ids and SEBI notices naming individuals are left out",async()=>{
 const xml={RBI:rss(item("<![CDATA[Directions One]]>","https://rbi.org.in/Scripts/NotificationUser.aspx?Id=1&amp;Mode=0","x","Thu, 24 Dec 2026 16:50:00"),item("<![CDATA[Directions Two]]>","https://rbi.org.in/Scripts/NotificationUser.aspx?Id=2&amp;Mode=0","x","Thu, 24 Dec 2026 16:50:00")),
  SEBI:rss(item("Recovery certificate against a person","https://www.sebi.gov.in/enforcement/recovery-proceedings/dec-2026/x_1.html","x","24 Dec, 2026 +0530"),item("Review of call records","https://www.sebi.gov.in/legal/circulars/dec-2026/review_2.html","x","24 Dec, 2026 +0530"))};
 const read=async f=>({receipt:{source:f.reg,ok:true,items:2},items:parseFeed(xml[f.reg],f.reg).items});
 const {items,receipts}=await fetchRegulators(new Set(),12,read);
 assert.deepEqual(items.map(i=>i.id),["rbi-1","rbi-2","review_2"]);assert.equal(items[0].headline,"Directions One");
 assert.equal(receipts.length,REGULATOR_FEEDS.length);
});
test("days read by earlier builds stay on record without an inbox",()=>{
 const t=Date.parse("2026-12-28T17:50:00Z"),r=(at)=>({source:"NSE",at:new Date(at).toISOString(),ok:true,items:4,newest:null});
 const first=sourceHealth([r(t)],[],{},t),next=sourceHealth([r(t+864e5)],[],first,t+864e5);
 const d=next.monitors.find(m=>m.source==="NSE").days;
 assert.equal(d[0].status,"in progress");assert.equal(d[1].status,"read to close of day");assert.equal(d[1].readThroughIST,"23:20");assert.equal(d[2].status,"not collected");
});
test("the exchange collector is not scheduled while permission is outstanding",()=>{
 const dir=new URL("../../.github/workflows/",import.meta.url);
 for(const f of fs.readdirSync(dir))assert.doesNotMatch(fs.readFileSync(new URL(f,dir),"utf8"),/collect-feeds/,f);
});
