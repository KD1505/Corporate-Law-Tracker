/* In-depth Academy lessons. Content lives in lessons-*.mjs; this file validates and renders it. */
import one from "./lessons-1.mjs";
import two from "./lessons-2.mjs";
export const lessons=[...one,...two];
export const CHECKED="2026-12-29";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const inline=s=>esc(s).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>");
const date=s=>new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(s+"T00:00:00Z"));
const blocks=ps=>ps.map(p=>typeof p==="string"?"<p>"+inline(p)+"</p>":"<ul>"+p.ul.map(x=>"<li>"+inline(x)+"</li>").join("")+"</ul>").join("");
const strings=x=>typeof x==="string"?[x]:x&&typeof x==="object"?Object.values(x).flatMap(strings):[];
export const words=l=>strings([l.standfirst,l.outcomes,l.sections,l.worked,l.mistake]).join(" ").split(/\s+/).length;
export const minutes=l=>Math.max(5,Math.ceil(words(l)/180));
export const lessonPath=l=>"/uk/academy/"+l.id+".html";
export const lessonForDeal=id=>lessons.find(l=>l.deal===id);
export function validateLessons(data){const ids=new Set();for(const l of lessons){const fail=m=>{throw Error("Lesson "+l.id+": "+m)};
 if(!/^[a-z0-9-]+$/.test(l.id)||ids.has(l.id))fail("invalid or repeated id");ids.add(l.id);
 if(!data.records.some(r=>r.id===l.deal&&r.category==="Transactions"))fail("unknown deal");
 for(const f of l.facts)if(f.length!==4||!/^https:\/\//.test(f[3]))fail("fact without a source");
 if(!l.law.length||l.law.some(x=>!x.url.startsWith("https://www.legislation.gov.uk/")||!x.note))fail("law without a source");
 if(l.outcomes.length<3||l.worked.steps.length<4||!l.limits)fail("incomplete");
 if(words(l)<650)fail("too short: "+words(l));}}
const notice='<p class="lesson-notice"><strong>Not yet reviewed by a lawyer.</strong> Written for study from the sources listed on this page. It is not legal advice.</p>';
function lessonBody(l,data,i){const deal=data.records.find(r=>r.id===l.deal),newer=deal.eventDate>CHECKED,next=lessons[(i+1)%lessons.length];
 return '<nav class="dossier-breadcrumb" aria-label="Breadcrumb"><a href="/">UK</a> / <a href="/uk/academy/index.html">Deal lessons</a> / '+esc(l.title)+'</nav><article class="lesson" data-lesson="'+esc(l.id)+'"><p class="meta">'+esc(l.area)+' · '+esc(l.level)+' · about '+minutes(l)+' minutes to read</p><h1>'+esc(l.title)+'</h1><p class="lesson-standfirst">'+inline(l.standfirst)+'</p>'+notice+
 (newer?'<p class="lesson-update"><strong>The deal has moved on.</strong> Our record has an event dated '+esc(date(deal.eventDate))+', after this lesson was written. <a href="/uk/deals/'+esc(deal.id)+'.html">Read the current position</a>.</p>':"")+
 '<nav class="dossier-nav" aria-label="Lesson sections"><a href="#deal">The deal</a><a href="#law">The law</a><a href="#worked">Worked example</a><a href="#mistake">Common mistake</a><a href="#sources">Sources</a></nav>'+
 '<section><h2>What you will be able to do</h2><ul>'+l.outcomes.map(x=>"<li>"+inline(x)+"</li>").join("")+'</ul></section>'+
 '<section id="deal"><h2>The deal</h2><dl class="profile-facts lesson-facts">'+l.facts.map(([k,v,n,u])=>"<dt>"+esc(k)+"</dt><dd>"+inline(v)+' <a href="'+esc(u)+'" rel="noopener noreferrer">'+esc(n)+"</a></dd>").join("")+'</dl><p class="meta">Checked '+esc(date(CHECKED))+'. <a href="/uk/deals/'+esc(deal.id)+'.html">Full deal page: '+esc(deal.title)+'</a></p></section>'+
 '<section id="law">'+l.sections.map(s=>"<h2>"+esc(s.h)+"</h2>"+blocks(s.p)).join("")+'</section>'+
 '<section id="worked" class="lesson-box"><h2>'+esc(l.worked.h)+'</h2>'+blocks(l.worked.p)+'<ol>'+l.worked.steps.map(([a,b])=>"<li><strong>"+esc(a)+"</strong> "+inline(b)+"</li>").join("")+'</ol><p class="lesson-point">'+inline(l.worked.conclusion)+'</p></section>'+
 '<section id="mistake"><h2>Common mistake</h2><p><strong>'+esc(l.mistake[0])+'.</strong> '+inline(l.mistake[1])+'</p></section>'+
 '<section id="sources"><h2>Sources</h2><h3>Law</h3><ul>'+l.law.map(x=>'<li><a href="'+esc(x.url)+'" rel="noopener noreferrer">'+esc(x.name)+'</a> <span class="meta">'+esc(x.note)+"</span></li>").join("")+'</ul><h3>Deal documents and reports</h3><ul>'+[...new Map(l.facts.map(f=>[f[3],f[2]]))].map(([u,n])=>'<li><a href="'+esc(u)+'" rel="noopener noreferrer">'+esc(n)+"</a></li>").join("")+'</ul><h3>What we could not confirm</h3><p>'+inline(l.limits)+'</p><p><a href="/corrections.html">Report a mistake</a></p></section><p class="lesson-next">Next lesson: <a href="'+lessonPath(next)+'">'+esc(next.title)+'</a></p></article>'}
const assets='<link rel="stylesheet" href="/uk/academy/lesson.css?v=1">';
export function lessonPages(data,standalone,jsonLd){validateLessons(data);const wrap=(path,title,description,body,extra="")=>standalone(path,title,description,body).replace("</head>",assets+extra+"</head>");
 const pages=new Map([["/uk/academy/index.html",wrap("/uk/academy/index.html","Deal lessons: UK corporate law from live transactions","Ten free, in-depth lessons on UK corporate law, each built on a real deal with a worked example and linked sources.",'<nav class="dossier-breadcrumb" aria-label="Breadcrumb"><a href="/">UK</a> / Deal lessons</nav><h1>Learn corporate law from real deals</h1><p class="lesson-standfirst">Each lesson takes one UK deal and one legal question. It explains the rule, works through an example with real or clearly invented figures, and shows the mistake people often make.</p>'+notice+'<ol class="lesson-list">'+lessons.map(l=>{const d=data.records.find(r=>r.id===l.deal);return '<li class="entry"><p class="meta">'+esc(l.area)+" · "+esc(l.level)+" · about "+minutes(l)+' minutes</p><h2><a href="'+lessonPath(l)+'">'+esc(l.title)+"</a></h2><p>"+inline(l.standfirst)+'</p><p class="meta">Deal: '+esc(d.title)+'</p></li>'}).join("")+'</ol><p><a href="/#academy">Short practice questions</a> · <a href="/uk/careers/index.html">Careers workspace</a></p>')]]);
 lessons.forEach((l,i)=>pages.set(lessonPath(l),wrap(lessonPath(l),l.title,l.standfirst.slice(0,155).replace(/\s+\S*$/,"")+"…",lessonBody(l,data,i),jsonLd({"@context":"https://schema.org","@type":"LearningResource",name:l.title,description:l.standfirst,url:"https://www.corplawtracker.com"+lessonPath(l),inLanguage:"en-GB",isAccessibleForFree:true,learningResourceType:"Lesson",educationalLevel:l.level,teaches:l.outcomes,dateModified:CHECKED}))));
 return pages}
