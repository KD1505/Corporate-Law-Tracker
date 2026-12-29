/* One header and footer for every page of the UK desk, the careers area and the India edition.
   Styles: shared/mast.css. Hand-written pages are stamped by engine/uk/render.mjs. */
const esc=s=>String(s).replace(/&/g,"&amp;");
export const NAV={
 uk:[["Overview","/"],["Deals","/uk/deals/index.html"],["Law firms","/uk/firms/index.html"],["Briefings","/uk/briefings/index.html"],["Weekly brief","/uk/weekly/index.html"],["What changed","/uk/changes.html"],["Careers","/uk/careers/index.html"],["Academy","/#academy"]],
 in:[["Overview","/india.html"],["Deals","/deals.html"],["Law firms","/firms.html"],["Filings","/filings.html"],["Research changes","/changes.html"],["Academy","/academy.html"]]
};
/* Shown at the right-hand end of the navigation row. */
export const TOOLS={uk:'<a href="/uk/following.html">Following<span data-follow-count hidden></span></a>',in:""};
const FOOT={
 uk:[["Reading lists","/uk/reading/index.html"],["Research standards","/uk/coverage.html"],["Source library","/uk/sources.html"]],
 in:[["Methodology","/methodology.html"],["Coverage","/coverage.html"],["Brief RSS","/brief.xml"]]
};
const SHARED=[["About","/about.html"],["Corrections","/corrections.html"],["Contact","/contact.html"],["Terms","/terms.html"],["Privacy","/privacy.html"]];
const links=(rows,current)=>rows.map(([name,url])=>`<a href="${url}"${name===current?' aria-current="page"':""}>${esc(name)}</a>`).join("");
export const ukSearch='<form class="mast-search" role="search" action="/" method="get"><label class="sr-only" for="site-search">Search UK deals, firms, briefings and lessons</label><input id="site-search" name="q" type="search" autocomplete="off" placeholder="Search deals, firms, briefings"></form>';
export const indiaSearch='<form class="mast-search" role="search" action="/deals.html" method="get"><label class="sr-only" for="site-search">Search Indian transactions</label><input id="site-search" name="q" type="search" autocomplete="off" placeholder="Search Indian deals and law firms"></form>';
export function mast({edition="uk",current="",search="",before="",tools=TOOLS[edition]}={}){const uk=edition==="uk";
return `<header class="clt-mast" role="banner"><div class="clt-mast-row">${before}<a class="brand" href="${uk?"/":"/india.html"}" aria-label="CorpLawTracker ${uk?"UK":"India"} home"><img src="/brand/icon.svg" width="36" height="36" alt=""><span><img class="clt-wordmark" src="/brand/wordmark.svg" alt="CorpLawTracker" width="178" height="24"><small>LEGAL &amp; COMMERCIAL INTELLIGENCE</small></span></a>${search}<nav class="clt-editions" aria-label="Edition"><a href="/"${uk?' aria-current="true"':""}><span class="long">United Kingdom</span><span class="short">UK</span></a><a href="/india.html"${uk?"":' aria-current="true"'}>India</a></nav></div><nav class="clt-nav" aria-label="Main"><div class="clt-nav-in">${links(NAV[edition],current)}${tools?`<div class="clt-tools">${tools}</div>`:""}</div></nav><script>{const n=document.querySelector(".clt-nav-in"),a=n.querySelector("[aria-current]");if(a&&a.offsetLeft+a.offsetWidth>n.clientWidth)n.scrollLeft=a.offsetLeft-n.clientWidth/2+a.offsetWidth/2}</script></header>`}
export const foot=(edition="uk")=>`<footer class="clt-foot"><div><p><b>CorpLawTracker</b> · Independent research and current awareness for the United Kingdom and India. Not legal, financial or careers advice; check the linked source before you rely on it.</p><nav aria-label="Footer">${links([...FOOT[edition],...SHARED])}</nav></div></footer>`;
const HEAD='<link rel="stylesheet" href="/shared/mast.css?v=1">';
/* Replaces the header and footer of a hand-written page; idempotent. */
export function stamp(html,options){
 if(!html.includes("/shared/mast.css"))html=html.replace(/<\/head>/,HEAD+"</head>");
 html=html.replace(/<header[\s\S]*?<\/header>/,()=>mast(options));
 return options.footer===false?html:html.replace(/<footer[\s\S]*?<\/footer>/,()=>foot(options.edition));
}
export const mastHead=HEAD;
