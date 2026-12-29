/* One citation style for both editions: author, title, edition and review date, stable address.
   shared/cite.js adds the date of access and the copy and download buttons. */
const esc=s=>String(s??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const SITE="https://www.corplawtracker.com";
export const citation=({title,edition,date,path})=>`CorpLawTracker, ‘${title}’ (${edition} edition, ${date}) <${SITE}${path}>`;
export const citeHead='<link rel="stylesheet" href="/shared/cite.css?v=1"><script defer src="/shared/cite.js?v=1"></script>';
export const citeBlock=(r,note="")=>`<section class="cite" id="cite" data-cite-title="${esc(r.title)}" data-cite-date="${esc(r.iso)}" data-cite-url="${esc(SITE+r.path)}" aria-labelledby="cite-title"><h2 id="cite-title">Cite this page</h2><p class="cite-text">${esc(citation(r))}</p><p class="cite-note">${note}For the facts themselves, cite the original document listed under sources.</p></section>`;
