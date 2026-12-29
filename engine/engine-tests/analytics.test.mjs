import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=p=>fs.readFileSync(new URL("../../"+p,import.meta.url),"utf8");
const TAG='<script defer src="/shared/analytics.js?v=1"></script>';
function load({host="www.corplawtracker.com",stored={},nav={}}={}){
  const added=[],window={},store={...stored};
  const ctx={window,navigator:nav,location:{hostname:host},URL,Object,localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v},removeItem:k=>{delete store[k]}},
    document:{readyState:"complete",getElementById:()=>null,createElement:()=>({}),head:{appendChild:s=>added.push(s.src)}}};
  vm.runInNewContext(read("shared/analytics.js"),ctx);
  return {added,window,store};
}
test("every published page type loads the counter exactly once",()=>{for(const p of ["index.html","uk.html","india.html","academy.html","privacy.html","deals.html","uk/health.html","uk/careers/index.html","uk/deals/index.html","uk/deals/mccormick-unilever.html","uk/firms/latham.html"])assert.equal(read(p).split(TAG).length,2,p);for(const p of ["engine/prerender.mjs","prerender.mjs"])assert.equal(read(p).split(TAG).length,2,p);});
test("counter runs on production only and respects opt-outs",()=>{assert.deepEqual(load().added,["/_vercel/insights/script.js"]);for(const o of [{host:"127.0.0.1"},{host:"preview.vercel.app"},{stored:{"clt-no-analytics":"1"}},{nav:{globalPrivacyControl:true}},{nav:{doNotTrack:"1"}}])assert.equal(load(o).added.length,0);});
test("searches and filters never leave the page address",()=>{const {window,store}=load();const [name,send]=window.vaq[0];assert.equal(name,"beforeSend");assert.equal(send({type:"pageview",url:"https://www.corplawtracker.com/india.html?q=private#/deal/x"}).url,"https://www.corplawtracker.com/india.html");store["clt-no-analytics"]="1";assert.equal(send({url:"https://www.corplawtracker.com/"}),null);});
test("both governance generators describe the counting and offer a way out",()=>{for(const p of ["privacy.html","engine/prerender.mjs","prerender.mjs"]){const s=read(p);assert(s.includes("Vercel Web Analytics"));assert(s.includes('id="analytics-choice"'));}});
