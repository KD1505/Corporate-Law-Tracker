// RSS/XML parser for official announcement feeds.
// These are *feed announcements*, not independently verified company PDFs.
import {createHash} from "node:crypto";
function decode(s){
 return String(s||"").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi,"$1")
  .replace(/&lt;/g,"<").replace(/&gt;/g,">")
  .replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'")
  .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Math.min(0x10ffff,Number(n))))
  .replace(/&nbsp;/g," ").replace(/&ndash;|&mdash;/g,"-").replace(/&amp;/g,"&")
  .replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
}
function field(item,name){
 const re=new RegExp("<(?:[\\w-]+:)?"+name+"(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w-]+:)?"+name+">","i");
 return decode(item.match(re)?.[1]||"");
}
// Indian feeds print local time without a zone ("29-Dec-2026 07:00:00"). Read as UTC that
// is five and a half hours in the future, so a missing zone means IST.
export function feedDate(s){
 const t=String(s||"").trim().replace(/^(\d{1,2} [A-Za-z]{3}),/,"$1");if(!t)return null;
 const zone=t.match(/(?:\s(?:GMT|UTC?)|Z|\s[+-]\d{2}:?\d{2})$/i)?.[0].trim();
 const m=t.match(/(\d{1,2})[- ]([A-Za-z]{3})[a-z]*[- ,]+(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
 if(!m)return Number.isFinite(Date.parse(t))?Date.parse(t):null;
 const day=m[1]+" "+m[2]+" "+m[3]+" "+(m[4]||"00").padStart(2,"0")+":"+(m[5]||"00")+":"+(m[6]||"00");
 const offset=!zone?"+0530":/^[+-]/.test(zone)?zone.replace(":",""):"GMT";
 const v=Date.parse(day+" "+offset);return Number.isFinite(v)?v:null;
}
export function parseFeed(xml,label,max=20000){
 if(typeof xml!=="string"||xml.length>40_000_000||!/<rss\b|<rdf:RDF\b/i.test(xml))return {isFeed:false,count:0,items:[]};
 const parts=xml.match(/<item\b[^>]*>[\s\S]*?<\/item>/gi)||[];
 const items=parts.slice(0,max).map(node=>{
  const title=field(node,"title"),description=field(node,"description");
  const link=field(node,"link")||field(node,"guid");
  // Exchange titles are only the company name, so short titles are normal.
  if(title.length<3||!/^https?:\/\//i.test(link))return null;
  const pubDate=field(node,"pubDate")||field(node,"date");
  const published=feedDate(pubDate);if(!published)return null; // an undated item cannot be shown as new
  const id=label+"-rss-"+createHash("sha256").update(title+"|"+link+"|"+String(pubDate)).digest("hex").slice(0,22);
  return {id,title,description:description.slice(0,900),link,published,
    source:label,feedKind:"official-exchange-rss-item"};
 }).filter(Boolean);
 return {isFeed:true,count:parts.length,items};
}
export function parseRss(xml,label,max=20000){return parseFeed(xml,label,max).items;}
