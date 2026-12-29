"use strict";(()=>{
/* Adds the access date and buttons to a server-rendered citation. The citation reads without this script. */
const box=document.querySelector(".cite");if(!box)return;
const text=box.querySelector(".cite-text"),now=new Date(),full=text.textContent.trim()+" accessed "+now.toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"});text.textContent=full;
const status=document.createElement("p"),row=document.createElement("div");status.setAttribute("role","status");status.className="cite-status";row.className="cite-actions";
const button=(label,fn)=>{const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;row.append(b)};
button("Copy citation",async()=>{try{await navigator.clipboard.writeText(full);status.textContent="Citation copied."}catch{getSelection().selectAllChildren(text);status.textContent="Copying is blocked in this browser. The citation is selected, so you can copy it yourself."}});
button("Download for Zotero or EndNote",()=>{const pad=n=>String(n).padStart(2,"0"),line=v=>String(v).replace(/[\r\n]+/g," "),slash=box.dataset.citeDate.replace(/-/g,"/"),ris=["TY  - ELEC","AU  - CorpLawTracker","TI  - "+line(box.dataset.citeTitle),"T2  - CorpLawTracker",...(slash?["PY  - "+slash.slice(0,4),"DA  - "+slash]:[]),"UR  - "+box.dataset.citeUrl,"Y2  - "+now.getFullYear()+"/"+pad(now.getMonth()+1)+"/"+pad(now.getDate()),"ER  - ",""].join("\r\n");
const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([ris],{type:"application/x-research-info-systems"}));a.download=(box.dataset.citeUrl.split("/").pop()||"record").replace(/\.html$/,"")+".ris";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);status.textContent="Reference file downloaded."});
box.append(row,status);
})();
