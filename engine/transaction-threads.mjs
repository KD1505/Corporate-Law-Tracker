// Conservative, reversible grouping of exchange disclosures that could concern
// one transaction. Grouping is a RESEARCH HINT, not a conclusion of legal identity.
const CATEGORY = /^(.*?)\s*:\s*(Open Offer|Qualified Institutional Placement|Scheme of Arrangement|Rights Issue)$/i;
function companyKey(s){return String(s||"").normalize("NFKC").toLowerCase().replace(/\b(?:limited|ltd|private|pvt)\b\.?/g,"").replace(/[^a-z0-9]+/g," ").trim();}
function stamp(s){const t=Date.parse(s||"");return Number.isFinite(t)?t:0;}
function keyOf(d){
 const m=String(d?.headline||"").match(CATEGORY);
 if(!m)return null;
 const c=companyKey(m[1]);if(c.length<5)return null;
 return {key:c+"|"+m[2].toLowerCase(),company:m[1].trim(),category:m[2]};
}
export function groupPossibleRelatedFilings(deals, maxDayGap=45){
 const bins=new Map();
 for(const d of deals){
  const k=keyOf(d);if(!k||!stamp(d.time))continue;
  if(!bins.has(k.key))bins.set(k.key,{company:k.company,category:k.category,records:[]});
  bins.get(k.key).records.push(d);
 }
 const groups=[];
 for(const b of bins.values()){
  const sorted=b.records.sort((a,z)=>stamp(a.time)-stamp(z.time));
  let part=[];
  const flush=()=>{
   if(part.length<2)return;
   const ids=[...new Set(part.map(d=>d.id))];
   if(ids.length<2)return;
   const group={company:b.company,category:b.category,
    windowStart:part[0].time,windowEnd:part[part.length-1].time,ids,
    note:"Potentially related public announcements. Grouped by company, disclosure label and date proximity only; may represent distinct transactions or obligations."};
   groups.push(group);
   for(const d of part){
     d.possibleRelatedFilings=part.filter(x=>x.id!==d.id).slice(0,16).map(x=>({
       id:x.id,headline:x.headline,time:x.time,sourceUrl:(x.sources||[])[0]?.url||null}));
     d.relatedDisclosureCaution=group.note;
   }
  };
  for(const d of sorted){
   if(part.length && stamp(d.time)-stamp(part[part.length-1].time)>maxDayGap*864e5){flush();part=[];}
   part.push(d);
  }
  flush();
 }
 return groups;
}

// Dual-listed companies file the same announcement on both exchanges. Publish it once, on
// the NSE record (which states the subject), with the BSE document cited alongside. The BSE
// page stays reachable in the disclosure archive.
const exchangeOf=d=>/^nse-/i.test(d.id)?"NSE":/^bse-/i.test(d.id)?"BSE":"";
const tokens=s=>new Set(String(s||"").toLowerCase().replace(/[^a-z0-9]+/g," ").split(" ")
 .filter(w=>w.length>3&&!/^(?:limited|informed|exchange|regarding|about|regulations?|sebi|listing|obligations|disclosure|requirements|pursuant|read|with|schedule|company|this|that|have|from)$/.test(w)));
function sameText(a,b){
 const x=tokens(a),y=tokens(b),small=Math.min(x.size,y.size);if(small<3)return false;
 let n=0;for(const w of x)if(y.has(w))n++;
 return n/small>=0.6;
}
export function pairCrossListed(records){
 const nse=new Map();
 for(const d of records)if(exchangeOf(d)==="NSE"&&d.parties){
  const k=companyKey(d.parties)+"|"+d.time;if(!nse.has(k))nse.set(k,[]);nse.get(k).push(d);
 }
 const pairs=[],used=new Set();
 for(const b of records){
  if(exchangeOf(b)!=="BSE"||!b.parties)continue;
  const n=(nse.get(companyKey(b.parties)+"|"+b.time)||[]).find(x=>!used.has(x.id)&&x.type===b.type&&sameText(x.detail,b.detail));
  if(!n)continue;
  used.add(n.id);pairs.push([n.id,b.id]);
  const have=new Set((n.sources||[]).map(s=>s.url));
  n.sources=[...(n.sources||[]),...(b.sources||[]).filter(s=>!have.has(s.url))];
  b.quality={...b.quality,kind:"disclosure",reason:"Same announcement as the NSE filing "+n.headline+"; published once"};
  b.sameFilingAs=n.id;
 }
 return pairs;
}

// A company often files one announcement several times in a day. Word-for-word repeats are
// published once, on the earliest listed record, which cites every copy.
export function foldRepeats(records){
 const seen=new Map(),folded=[];
 for(const d of records){
  const ex=exchangeOf(d);if(!ex||!d.parties||d.quality?.kind!=="deal"||d.corrected)continue;
  const label=String(d.headline).replace(/^.*?:\s*/,"").toLowerCase();
  let text=String(d.detail||"").toLowerCase().replace(/\s+/g," ").trim();
  if(text.startsWith(label+" - "))text=text.slice(label.length+3);
  if(text.length<40)continue;
  const k=[ex,companyKey(d.parties),d.time,text].join("|"),first=seen.get(k);
  if(!first){seen.set(k,d);continue;}
  const have=new Set((first.sources||[]).map(s=>s.url));
  first.sources=[...(first.sources||[]),...(d.sources||[]).filter(s=>!have.has(s.url))];
  d.quality={...d.quality,kind:"disclosure",reason:"Repeats the wording of another filing the same day, "+first.headline+"; published once"};
  d.sameFilingAs=first.id;folded.push([first.id,d.id]);
 }
 return folded;
}
