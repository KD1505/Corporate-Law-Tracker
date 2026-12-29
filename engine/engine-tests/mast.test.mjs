import {test} from "node:test";import assert from "node:assert/strict";import fs from "node:fs";
import {NAV,mast} from "../mast.mjs";
const root=new URL("../../",import.meta.url),read=p=>fs.readFileSync(new URL(p,root),"utf8");
test("the India dashboard carries the shared navigation and keeps its controls",()=>{const h=read("india.html").match(/<header class="clt-mast"[\s\S]*?<\/header>/)[0];for(const [name,url] of NAV.in)assert(h.includes(`href="${url}"`)&&h.includes(`>${name}</a>`),name);for(const id of ["navToggle","q","advOpen","updated","briefOpen","methOpen","theme"])assert.equal(h.split(`id="${id}"`).length,2,id)});
test("UK desk, careers and academy pages have one shared header and footer",()=>{for(const p of ["uk.html","uk/careers/index.html","uk/health.html","academy.html","uk/deals/index.html","uk/firms/index.html","uk/firms/latham.html"]){const h=read(p);assert.equal(h.split('class="clt-mast"').length,2,p);assert.equal(h.split('class="clt-foot"').length,2,p);assert(h.includes("/shared/mast.css"),p)}});
test("every navigation target exists",()=>{for(const rows of Object.values(NAV))for(const [,url] of rows){const f=url.split("#")[0];assert(fs.existsSync(new URL(f==="/"?"index.html":f.slice(1),root)),url)}});
test("only the current section is marked",()=>assert.equal(mast({current:"Deals"}).split('aria-current="page"').length,2));
