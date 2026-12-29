import test from "node:test";import assert from "node:assert/strict";import fs from "node:fs";
import {lessons,validateLessons,lessonPath,words} from "./pages.mjs";
const root=new URL("../../../",import.meta.url),data=JSON.parse(fs.readFileSync(new URL("uk/data.json",root),"utf8"));
test("ten lessons, each complete, sourced and published",()=>{validateLessons(data);assert.equal(lessons.length,10);const sitemap=fs.readFileSync(new URL("uk/sitemap.xml",root),"utf8"),index=fs.readFileSync(new URL("uk/academy/index.html",root),"utf8");
 for(const l of lessons){const html=fs.readFileSync(new URL("."+lessonPath(l),root),"utf8");assert(words(l)>=650,l.id);for(const s of ["Not yet reviewed by a lawyer","Worked example",'id="sources"','rel="canonical"'])assert(html.includes(s),l.id+" "+s);assert(!/model answer|Your task|<form class="lesson/i.test(html),l.id+": exercises are held for a lawyer");assert(!html.includes("**"),l.id+" has unrendered emphasis");assert(sitemap.includes(lessonPath(l)));assert(index.includes(lessonPath(l)));assert(fs.readFileSync(new URL("uk/deals/"+l.deal+".html",root),"utf8").includes(lessonPath(l)))}});
/* Bank holidays published on gov.uk for the periods used in the lessons. */
const EW=["2026-12-25","2026-12-28","2027-01-01","2027-03-26","2027-03-29","2027-05-03","2027-05-31"],UK=[...EW,"2026-11-30","2027-01-04","2027-03-17"];
const nth=(from,n,off)=>{const d=new Date(from+"T00:00:00Z");for(;;d.setUTCDate(d.getUTCDate()+1)){const s=d.toISOString().slice(0,10);if(d.getUTCDay()%6&&!off.includes(s)&&!--n)return s}};
const text=id=>JSON.stringify(lessons.find(l=>l.id===id));
test("merger dates agree with the statute and with dates the CMA published",()=>{
 assert.equal(nth("2026-11-19",40,UK),"2027-01-20");assert.equal(nth("2026-12-23",5,UK),"2026-12-31");
 assert.deepEqual([10,50,90].map(n=>nth("2026-12-23",n,UK)),["2027-01-11","2027-03-08","2027-05-07"]);
 for(const s of ["11 January 2027","8 March 2027","7 May 2027","21 June 2027"])assert(text("phase-1-undertakings").includes(s),s)});
test("FSMA dates use English bank holidays only",()=>{assert.deepEqual([50,60,80].map(n=>nth("2027-02-01",n,EW)),["2027-04-13","2027-04-27","2027-05-26"]);assert.deepEqual([60,80].map(n=>nth("2027-03-31",n,EW)),["2027-06-24","2027-07-22"]);for(const s of ["13 April 2027","27 April 2027","26 May 2027"])assert(text("insurance-change-in-control").includes(s),s)});
test("the section 58 order lapses unless approved by the date shown",()=>{const day=s=>Date.parse(s+"T00:00:00Z")/864e5;let d=day("2026-12-14"),n=0;for(;;d++){if(!(d>=day("2026-12-18")&&d<=day("2027-01-04"))&&++n===28)break}
 assert.equal(new Date(d*864e5).toISOString().slice(0,10),"2027-01-28");assert.equal(new Date((day("2026-11-04")+167)*864e5).toISOString().slice(0,10),"2027-04-20");for(const s of ["28 January 2027","20 April 2027"])assert(text("public-interest-intervention").includes(s),s)});
test("share figures recompute",()=>{const offer=958293475-264138365;assert.equal(offer,694155110);assert.equal(Math.round(offer*.9),624739599);assert.equal((503071725/offer*100).toFixed(2),"72.47");assert.equal(((503071725+264138365)/958293475*100).toFixed(2),"80.06");
 const against=.1457*40.02;assert.equal(against.toFixed(2),"5.83");assert.equal(((.25*40.02-against)/.75).toFixed(2),"5.57");
 const p=1031.7/.092;assert.equal(Math.round(p),11214);assert.deepEqual([.9,1.1].map(k=>[(.092*p*k).toFixed(1),(258+.069*p*k).toFixed(1)]),[["928.5","954.4"],["1134.9","1109.2"]]);assert.equal(Math.round(258/.023),11217)});

test("lessons do not cite stock exchange news pages or copies of them",()=>{
 const pages=JSON.stringify(lessons);
 assert.doesNotMatch(pages,/londonstockexchange\.com|investegate\.co\.uk|lse\.co\.uk/i);
});
