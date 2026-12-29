import test from "node:test";
import assert from "node:assert/strict";
import {CHECKED,PRESS_FIRMS,VALUE_FIXES,firmMatcher,pressAdvisers,pressStage} from "../press-text.mjs";
import {sanitiseDeal} from "../quality.mjs";
const src=[{name:"Bar & Bench",url:"https://www.barandbench.com/law-firms/dealstreet/x"}];
const rec=x=>({id:"x",type:"ma",stage:"announced",value:"—",time:"24 Dec 2026",sum:"",firms:[],docs:[],sources:src,...x});
test("a press record publishes one sentence, not the article, and keeps the advisers' clients",()=>{
 const d=sanitiseDeal(rec({headline:"Trilegal, Dua Associates act on Acme's acquisition of Beta India",stage:"ruling",
  detail:"Acme Pte. Ltd. has acquired 100% of Beta Private Limited from its founders in Mumbai. Trilegal advised Acme on this acquisition. The transaction team consisted of A B (Partner) and C D (Associate). Dua Associates advised the sellers.",
  firms:[{name:"Trilegal",side:"See source for role"}]}));
 assert.equal(d.detail,"Acme Pte. Ltd. has acquired 100% of Beta Private Limited from its founders in Mumbai.");
 assert.equal(d.stage,"completed");
 assert.deepEqual(d.firms.map(f=>[f.name,f.side]),[["Trilegal","for Acme"],["Dua Associates","for the sellers"]]);
});
test("a firm named only in the headline is listed without a guessed client",()=>{
 const m=firmMatcher(["Trilegal"]);
 const a=pressAdvisers({headline:"Trilegal, Hogan Lovells Cadwalader act on Acme QIP",detail:"Trilegal advised Citigroup Limited, Jefferies Limited and UBS Limited on the QIP."},m);
 assert.deepEqual([...a],[["Trilegal","Citigroup Limited and others"],["Hogan Lovells Cadwalader",""]]);
});
test("status follows the report's own words",()=>{
 assert.equal(pressStage("filed","Acme has raised ₹10 crore from an initial public offering."),"completed");
 assert.equal(pressStage("completed","Bank has sanctioned a loan of ₹10 crore to Acme."),"announced");
 assert.equal(pressStage("ruling","Acme has entered into an agreement to buy land."),"announced");
 assert.equal(pressStage("ruling","The Supreme Court quashed the levy."),"ruling");
 assert.equal(pressStage("announced","Acme has agreed to sell its unit; the buyer has raised funds."),"announced");
 assert.equal(pressStage("ruling","Acme is preparing a listing.","Trilegal acts on Acme's proposed IPO"),"filed");
});
test("records from other sources and exchange filings are untouched",()=>{
 const d=sanitiseDeal(rec({headline:"Acme buys Beta in India",detail:"One. Two. Three.",sources:[{name:"R",url:"https://example.com/a"}]}));
 assert.equal(d.detail,"One. Two. Three.");
 assert.ok(CHECKED.size>=25&&PRESS_FIRMS.length&&Object.values(VALUE_FIXES).every(v=>v.value));
});
