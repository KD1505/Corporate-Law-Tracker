import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
const ROOT=path.resolve("..");
const read=f=>fs.readFileSync(path.join(ROOT,f),"utf8");
const cut=(src,start,end)=>{const a=src.indexOf(start);assert.ok(a>=0,`missing ${start}`);const b=src.indexOf(end,a+1);assert.ok(b>a,`missing ${end}`);return src.slice(a,b);};
const app4=read("app4.js"),build=read("engine/prerender.mjs");

test("the build refreshes the token that the India loader actually uses",()=>{
 const m=build.match(/const vre = \/(.+)\/;/);
 assert.ok(m);assert.match(read("india.html"),new RegExp(m[1]));
});
test("page titles are escaped once, not twice",()=>{
 assert.doesNotMatch(build,/govPage\("[^"]*","[^"]*&amp;/);
});
test("a press report is not labelled as an official filing",()=>{
 const src=cut(read("app3.js"),"function srcAction","\nfunction primarySrc");
 const run=(official,specific)=>new Function("primarySrc","specificOfficial","srcOfficial",src+"\nreturn srcAction({}).open;")(()=>({url:"x"}),()=>specific,()=>official);
 assert.equal(run(false,false),"Open source report");
 assert.equal(run(true,false),"Open official source page");
 assert.equal(run(true,true),"Open official filing");
});
test("only dates still ahead are offered as deadlines",()=>{
 const next=new Function(cut(app4,"const MON=","\nfunction upcomingDeadlines")+"\nreturn nextDeadline;")();
 assert.equal(next({deadline:"File return by 1 Jan 2020"}),null);
 assert.equal(next({deadline:"First stage by 1 Jan 2020; Second stage by 5 Mar 2999"}).date,"5 Mar 2999");
});
test("search ignores word order and treats an ampersand as the word and",()=>{
 const api=new Function("window","TY","ST","CL",cut(app4,"const _hay=","\nfunction matchesFilters")+"\nreturn {hayOf,searchTerms};")({}, ()=>({label:"IPO / ECM"}),()=>({l:"Filed"}),()=>"India");
 const hay=api.hayOf({headline:"Khaitan &amp; Co acts on Oravel Stays offer",firms:[]});
 const hit=q=>api.searchTerms(q).terms.every(t=>hay.includes(t));
 for(const q of ["oravel khaitan","Khaitan and Co","khaitan & co","ipo oravel",'"oravel stays"'])assert.ok(hit(q),q);
 for(const q of ["oravel trilegal",'"stays oravel"'])assert.ok(!hit(q),q);
});
test("the list search written into static pages is valid JavaScript",()=>{
 const literal=cut(build,"const finderScript=`","</script>`");
 const js=new Function("return "+literal.slice(literal.indexOf("`"))+"`")().replace("<script>","");
 assert.doesNotThrow(()=>new Function(js));
 assert.match(js,/\\s\+/);
});
test("a publication date is never shown as an effective date",()=>{
 assert.match(read("app6.js"),/check the notification for its effective date/);
 assert.match(read("app5.js"),/r\.published\?`Published/);
});
