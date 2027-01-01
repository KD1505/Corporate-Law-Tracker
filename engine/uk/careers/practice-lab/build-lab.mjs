import {readFileSync, readdirSync, writeFileSync, existsSync} from 'node:fs';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Builds the candidate pages from the project definitions and the locked candidate evidence.
// Reads candidate files only. Usage: node build-lab.mjs [--check]
const here = new URL('./', import.meta.url), site = new URL('../../../../uk/careers/practice-lab/', import.meta.url);
const read = name => readFileSync(new URL(name, here), 'utf8');
const esc = v => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const upper = s => s.charAt(0).toUpperCase() + s.slice(1);
const VERSION = 1;

export function parseEvidence(markdown, ids) {
  const items = [];
  let headers = [];
  for (const line of markdown.split('\n')) {
    if (/^\|\s*ID\s*\|/.test(line)) { headers = line.split('|').slice(1, -1).map(s => s.trim()); continue; }
    const row = line.match(/^\|\s*(E\d{1,2})\s*\|(.+)\|\s*$/), plain = line.match(/^(?:- )?(E\d{1,2})(?::| —)?\s+(\S.*)$/);
    if (row) {
      const cells = row[2].split('|').map(s => s.trim()), titled = headers[1] === 'Record';
      items.push({id: row[1], title: titled ? upper(cells[0]) : '', paragraphs: titled ? [upper(cells[1])] : [cells[0], ...cells.slice(1).map((c, i) => headers[i + 2] + ': ' + c)]});
    } else if (plain) items.push({id: plain[1], title: '', paragraphs: [plain[2].trim()]});
  }
  for (const item of items) {
    item.paragraphs = item.paragraphs.map(p => upper(p.replace(/\bGBP (?=\d)/g, '£')));
    const lead = !item.title && item.paragraphs[0].match(/^([A-Z][^:.;]{2,60}): (.+)$/);
    if (lead) { item.title = lead[1]; item.paragraphs[0] = upper(lead[2]); }
  }
  if (JSON.stringify(items.map(i => i.id)) !== JSON.stringify(ids)) throw Error('Evidence IDs do not match the definition: ' + items.map(i => i.id));
  return items;
}

export const projects = () => readdirSync(new URL('projects/', here)).filter(f => /^pl-\d{2}\.json$/.test(f)).sort().map(f => JSON.parse(read('projects/' + f)));

const shell = ({title, description, aside, main, script = '', head = ''}) => `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)} | Practice Lab | CorpLawTracker</title>
<meta name="description" content="${esc(description)}">
<link rel="icon" href="/favicon.png">
<link rel="stylesheet" href="/shared/tokens.css?v=2">
<link rel="stylesheet" href="/uk/careers/workspace.css?v=1">
<link rel="stylesheet" href="lab/lab.css?v=${VERSION}">${head}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header><a class="brand" href="/"><img src="/logo.svg" alt="" width="36" height="36">CorpLawTracker</a><nav aria-label="Related pages"><a href="projects.html">Practice Lab</a><a href="/uk/careers/index.html#academy">Academy</a><a href="/uk/careers/index.html#opportunities">Opportunities</a></nav></header>
<div class="layout${aside ? '' : ' lab-wide'}">${aside ? `\n<aside>${aside}</aside>` : ''}
<main id="main">
${main}
<footer>CorpLawTracker · Original fictional training material · <a href="projects.html">All exercises</a></footer>
</main>
</div>${script}
</body>
</html>
`;
const REVIEW = 'Draft. An independent lawyer has not reviewed this exercise yet. It is fictional training, not legal advice or an accredited assessment.';
const list = (tag, items) => `<${tag}>${items.map(i => `<li>${i}</li>`).join('')}</${tag}>`;

export function projectPage(d) {
  const evidence = parseEvidence(read(d.candidateSource), d.evidenceIds);
  const schema = {project: d.project, revision: d.revision, title: d.title, evidenceIds: d.evidenceIds, sections: d.sections.map(({help, ...s}) => s)};
  const section = s => `<section id="section-${s.id}" aria-labelledby="heading-${s.id}" class="panel"><div class="lab-head"><h3 id="heading-${s.id}">${esc(s.label)}</h3><span class="tag" id="state-${s.id}">Not started</span></div><p class="muted">${esc(s.help)}</p><div id="body-${s.id}"></div>${s.columns ? `<button type="button" id="add-${s.id}">Add ${esc(s.rowLabel.toLowerCase())}</button>` : ''}</section>`;
  return shell({
    title: d.title, description: d.summary, head: `\n<script type="module" src="lab/view.mjs?v=${VERSION}"></script>`,
    aside: `<p class="eyebrow">Practice Lab · ${d.project}</p><nav aria-label="Exercise"><a href="#brief">Brief</a><a href="#evidence">Evidence</a><a href="#workspace">Your work</a><a href="#deliver">Download</a><a href="#marking">Marking guide</a><a href="#interview">Interview practice</a><a href="#research">Sources</a></nav>`,
    main: `<h1>${esc(d.title)}</h1>
<p class="intro">${esc(d.summary)}</p>
<p class="meta">${esc(d.area)} · ${esc(d.time)} · ${d.skills.map(esc).join(', ')}</p>
<p class="panel lab-review">${REVIEW}</p>
<section id="brief"><h2>Brief</h2>${d.brief.map(p => `<p>${esc(p)}</p>`).join('')}<h3>What to produce</h3>${list('ol', d.tasks.map(esc))}</section>
<section id="evidence"><h2>Evidence</h2><p>All names, amounts and documents are invented. Cite the evidence ID whenever you rely on an item.</p><div class="grid">${evidence.map(e => `<article class="panel" id="${e.id.toLowerCase()}"><h3>${e.id}${e.title ? ' · ' + esc(e.title) : ''}</h3>${e.paragraphs.map(p => `<p>${esc(p)}</p>`).join('')}</article>`).join('')}</div></section>
<section id="workspace" tabindex="-1" aria-labelledby="workspace-title"><h2 id="workspace-title">Your work</h2>
<p>Your answers stay in this browser and are not encrypted. Do not enter real client or personal information.</p>
<noscript><p class="panel">You can read and print this exercise. Writing and saving answers needs JavaScript.</p></noscript>
${d.sections.map(section).join('\n')}
<div class="lab-bar"><p><strong id="lab-progress"></strong> <span id="lab-status" role="status"></span></p><div id="lab-notice" role="alert" hidden></div><div class="lab-ids" role="group" aria-label="Look up evidence"><span class="muted">Evidence</span>${d.evidenceIds.map(id => `<button type="button" class="secondary" data-evidence="${id}">${id}</button>`).join('')}</div></div></section>
<section id="deliver"><h2>Download your work</h2><p id="lab-uncited"></p><div class="lab-actions"><button type="button" id="export-report">Word report</button><button type="button" id="export-workbook">Excel workbook</button><button type="button" id="export-backup" class="secondary">Backup file</button><button type="button" id="clear" class="secondary">Clear my work</button><label for="restore">Restore from a backup file</label><input type="file" id="restore" accept=".json,application/json"></div></section>
<section id="marking"><h2>Marking guide</h2><p>Use this to review your own work. Nothing here is marked automatically.</p><table class="lab-table"><thead><tr><th scope="col">What is assessed</th><th scope="col">Points</th></tr></thead><tbody>${d.rubric.map(r => `<tr><td>${esc(r.criterion)}</td><td>${r.points}</td></tr>`).join('')}</tbody></table></section>
<section id="interview"><h2>Interview practice</h2>${list('ol', d.questions.map(esc))}</section>
<section id="research"><h2>Sources</h2><p>Check the version in force on the date of the exercise, and record the exact provision you rely on.</p>${list('ul', d.sources.map(s => `<a href="${esc(s.url)}">${esc(s.label)}</a>`))}</section>
<dialog id="evidence-dialog" aria-labelledby="evidence-title"><h3 id="evidence-title"></h3><div id="evidence-text"></div><button type="button" id="evidence-close">Close</button></dialog>`,
    script: `\n<script type="application/json" id="lab-schema">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>`
  });
}

export function cataloguePage(all) {
  const entries = [...all.map(d => ({...d, href: d.project.toLowerCase() + '.html'})), {
    project: 'PL-02', href: 'expanded-draft.html', title: 'Commercial contract review and negotiation', summary: 'Review a supplier’s 15-clause agreement, redraft it and negotiate within budget.', area: 'Commercial contracts', time: '4 to 6 hours', skills: ['Contract review', 'Drafting', 'Negotiation']
  }].sort((a, b) => a.project.localeCompare(b.project));
  return shell({
    title: 'Practice Lab', description: 'Ten fictional legal files to work through, with evidence, a workspace and Word and Excel downloads.',
    main: `<h1>Practice Lab</h1>
<p class="intro">Work a realistic file from evidence to advice, then take your report and workbook away.</p>
<p class="panel lab-review">Drafts. An independent lawyer has not reviewed these exercises yet. They are fictional training, not legal advice or accredited assessments.</p>
<div class="lab-cards">${entries.map(d => `<article class="panel"><p class="eyebrow">${d.project} · ${esc(d.area)}</p><h2><a href="${d.href}">${esc(d.title)}</a></h2><p>${esc(d.summary)}</p><p class="meta">${esc(d.time)} · ${d.skills.map(esc).join(', ')}</p></article>`).join('')}</div>`
  });
}

export const outputs = () => { const all = projects(); return {'projects.html': cataloguePage(all), ...Object.fromEntries(all.map(d => [d.project.toLowerCase() + '.html', projectPage(d)]))}; };

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const check = process.argv.includes('--check'), stale = [];
  for (const [name, html] of Object.entries(outputs())) {
    const file = fileURLToPath(new URL(name, site));
    if (check) { if (!existsSync(file) || readFileSync(file, 'utf8') !== html) stale.push(name); } else writeFileSync(file, html);
  }
  if (stale.length) { console.error('Out of date, run build-lab.mjs: ' + stale.join(', ')); process.exit(1); }
  console.log(check ? 'Practice Lab pages are current.' : 'Practice Lab pages built.');
}
