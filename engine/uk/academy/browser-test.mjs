import {chromium} from "playwright-core";import http from "node:http";import fs from "node:fs";import path from "node:path";import assert from "node:assert/strict";import {createRequire} from "node:module";
import {lessons,lessonPath} from "./pages.mjs";
const root=path.resolve(new URL("../../../",import.meta.url).pathname),types={".html":"text/html",".js":"text/javascript",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".woff2":"font/woff2"};
const server=http.createServer((q,r)=>{const f=path.join(root,decodeURIComponent(new URL(q.url,"http://x").pathname));if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{"content-type":types[path.extname(f)]||"text/plain"});r.end(fs.readFileSync(f))});
await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port,axe=createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",headless:true,args:["--no-sandbox"]});
try{const context=await browser.newContext({viewport:{width:360,height:740}}),page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
 for(const p of ["/uk/academy/index.html",...lessons.map(lessonPath)]){await page.goto(base+p);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"sideways scroll: "+p);await page.evaluate(()=>document.querySelectorAll("details").forEach(d=>d.open=true));await page.addScriptTag({path:axe});const bad=await page.evaluate(async()=>(await axe.run(document,{runOnly:["wcag2a","wcag2aa","wcag21aa"]})).violations.map(v=>v.id+": "+v.nodes[0].target));assert.deepEqual(bad,[],p)}
 assert.deepEqual(errors,[]);console.log("Academy lessons pass: "+lessons.length+" pages at 360px and accessibility")}
finally{await browser.close();server.close()}
