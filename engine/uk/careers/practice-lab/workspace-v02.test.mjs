async function checkWorkspace(js,reference){
const assert=(condition,msg)=>{if(!condition)throw Error(msg);};
const ids=new Map(),all=[],storage=new Map(),downloads=[],results=[];let confirm=true,blocked=false,failFetch=false,delayResolve=null;
class Elem{
constructor(tag){this.tag=tag;this.children=[];this.listeners={};this.value="";this.textContent="";this.dataset={};this.disabled=false;all.push(this);}
set id(v){this._id=v;ids.set(v,this);}get id(){return this._id;}
append(...xs){for(const x of xs){x.parent=this;this.children.push(x);}}
addEventListener(e,f){this.listeners[e]=f;}
querySelectorAll(sel){let found=[];for(const x of this.children){if(sel.startsWith(".")?String(x.className||"").split(/\s+/).includes(sel.slice(1)):x.tag===sel)found.push(x);found.push(...x.querySelectorAll(sel));}return found;}
querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
click(){downloads.push(this.download);}
}
const nodes=Array.from({length:15},(_,i)=>{const a=new Elem("article");a.dataset.clause=String(i+1).padStart(2,"0");const heading=new Elem("h3");heading.textContent=a.dataset.clause;const original=new Elem("p");original.className="original";original.textContent="Original clause";const review=new Elem("div");review.className="review";a.append(heading,original,review);return a;});
for(const id of ["outputs","progress","storage","reference"]){const e=new Elem("div");e.id=id;}
const doc={getElementById:id=>ids.get(id),querySelectorAll:()=>nodes,createElement:t=>new Elem(t),body:new Elem("body")};
storage.set("clt-practice-lab-pl02","legacy sentinel");
const localStorage={getItem:k=>storage.get(k),setItem:(k,v)=>{if(blocked)throw Error("blocked");storage.set(k,v);},removeItem:k=>{if(blocked)throw Error("blocked");storage.delete(k);}};
const fetch=async()=>{if(failFetch)return {ok:false};if(delayResolve)await new Promise(resolve=>{delayResolve.resolve=resolve;});return{ok:true,json:async()=>reference};};
const run=new Function("document","localStorage","window","fetch","Blob","URL","setTimeout",js);
run(doc,localStorage,{confirm:()=>confirm},fetch,class{constructor(parts){this.parts=parts;}},{createObjectURL:b=>{downloads.push(b.parts.join(""));return "blob:test";},revokeObjectURL:()=>{}},()=>{});
const $=id=>ids.get(id),btn=label=>all.find(e=>e.tag==="button"&&e.textContent===label),event=(node,name)=>node.listeners[name](),backup={version:"PL-02-v0.2",rows:Object.fromEntries(nodes.map(n=>[n.dataset.clause,{risk:"Risk",evidence:"E1",priority:"Essential",amendment:"=1+1",fallback:"Fallback"}])),briefing:"Brief",negotiation:"Negotiation",reflection:"",contribution:"",assistance:""};
async function restore(data,size=100){$("restore-pl02").files=[{size,text:async()=>typeof data==="string"?data:JSON.stringify(data)}];await event($("restore-pl02"),"change");}
function ok(name,c){assert(c,name);results.push(name);}
ok("blank draft locks reference",$("reveal").disabled);
await restore(backup);ok("valid backup restores all rows and keeps reference locked",$("01-amendment").value==="=1+1"&&$("reveal").disabled&&$("progress").textContent.startsWith("15 / 15"));
await restore({...backup,version:"wrong"});ok("wrong version preserves existing draft",$("01-risk").value==="Risk"&&$("storage").textContent.includes("Restore failed"));
await restore({...backup,rows:{...backup.rows,"99":{risk:"x"}}});ok("unknown clause rejected",$("01-risk").value==="Risk"&&$("storage").textContent.includes("Restore failed"));
await restore("{bad");ok("malformed JSON rejected",$("01-risk").value==="Risk"&&$("storage").textContent.includes("Restore failed"));
await restore(backup,3000001);ok("oversize file rejected",$("storage").textContent.includes("too large"));
confirm=false;await restore({...backup,briefing:"Other"});confirm=true;ok("cancel retains current draft",$("briefing").value==="Brief");
await event(btn("Export review matrix (CSV)"),"click");ok("CSV formula injection neutralised",downloads.some(x=>x.includes("\"'=1+1\"")));
await restore({...backup,version:"PL-02-v0.1"});ok("legacy backup rejected",$("storage").textContent.includes("Restore failed"));
await restore({...backup,briefing:"x".repeat(10000)});ok("maximum narrative accepted",$("briefing").value.length===10000);
await restore({...backup,briefing:"x".repeat(10001)});ok("oversize narrative rejected",$("briefing").value.length===10000&&$("storage").textContent.includes("Restore failed"));
await event($("reveal"),"click");ok("editorial gate remains closed", $("reveal").disabled&&!$("reference").querySelector(".reference-body"));
blocked=true;await event(btn("Clear this project’s saved draft"),"click");ok("clear reports storage deletion failure",$("storage").textContent.includes("could not be removed")&&$("reveal").disabled&&$("01-risk").value==="");
blocked=false;await restore(backup);await event(btn("Clear this project’s saved draft"),"click");ok("clear removes saved data and relocks reference",!storage.has("clt-practice-lab-pl02-v02")&&$("reveal").disabled&&!$("reference").querySelector(".reference-body"));
ok("legacy storage preserved",storage.get("clt-practice-lab-pl02")==="legacy sentinel");
return results;
}

import test from 'node:test';
import {readFileSync} from 'node:fs';
const base=new URL('../../../../uk/careers/practice-lab/',import.meta.url);
test('expanded workspace restore, export, quarantine and legacy isolation', async()=>{await checkWorkspace(readFileSync(new URL('contract-v02.js',base),'utf8'),null);});
