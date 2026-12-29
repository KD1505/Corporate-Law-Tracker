// Following, what changed, the weekly brief and every feed. render.mjs writes the files this returns.
import { OPEN } from "../email/config.mjs";
const emailLink = OPEN ? ' <a href="/uk/email/index.html">Get it by email</a>' : "";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const origin = "https://www.corplawtracker.com";
const day = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "") ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(s + "T00:00:00Z")) : String(s || "");
const names = { new: "New", status: "Status", event: "Development", date: "Next date", "date-cleared": "Date passed or removed", adviser: "Adviser added", "adviser-removed": "Adviser removed", value: "Figure" };

/** One plain sentence per change. Pages, feeds and emails all use this wording. */
export function sentence(i, category = "Transactions") {
  switch (i.type) {
    case "new": return category === "Transactions" ? `New deal page. Status: ${i.text}` : category === "Regulation" ? `New regulation page. Status: ${i.text}` : "New briefing.";
    case "status": return `Status is now “${i.text}”. It was “${i.from}”.`;
    case "event": return `${day(i.date)}: ${i.text}`;
    case "date": return `${day(i.date)}: ${i.text}${i.from ? `. The previous date was ${day(i.from)}.` : ""}`;
    case "date-cleared": return `${day(i.from)} (${i.text}) is no longer a pending date.`;
    case "adviser": return i.text;
    case "adviser-removed": return `${i.text} is no longer listed on this deal.`;
    case "value": return i.from ? `${i.text}. Previously ${i.from}.` : i.text;
    default: throw Error("Unknown change type " + i.type);
  }
}
const http = u => /^https?:\/\//.test(u || "");
const items = e => `<ul class="change-items">${e.items.map(i => `<li><b>${esc(names[i.type])}</b><span>${esc(sentence(i, e.category))}${http(i.url) ? ` <a href="${esc(i.url)}" rel="noopener noreferrer">Source</a>` : ""}</span></li>`).join("")}</ul>`;
const newest = log => [...log.entries].sort((a, b) => b.n - a.n);

/** What the browser and the personal feed read. */
export function updates(data, log) {
  const deals = data.records.filter(r => r.category === "Transactions");
  return {
    latest: log.next - 1,
    deals: Object.fromEntries(deals.map(r => [r.id, { t: r.title, s: r.status, e: r.eventDate, d: r.deadline ? [r.deadline.date, r.deadline.label] : null }])),
    dealFirms: Object.fromEntries(deals.map(r => [r.id, [...new Set((r.advisers || []).map(a => a.firmId).filter(Boolean))]])),
    firms: Object.fromEntries(data.firms.map(f => [f.id, { t: f.name, n: deals.filter(r => r.advisers?.some(a => a.firmId === f.id)).length }])),
    changes: newest(log).slice(0, 400).map(e => ({ n: e.n, on: e.on, id: e.id, title: e.title, category: e.category, url: e.url, firms: e.firms, items: e.items.map(i => [names[i.type], sentence(i, e.category), http(i.url) ? i.url : ""]) })),
  };
}

export function atom({ path, title, subtitle, page, entries }) {
  const stamp = d => d + "T00:00:00Z";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en-GB">\n<title>${esc(title)}</title>\n<subtitle>${esc(subtitle)}</subtitle>\n<id>${esc(origin + path)}</id>\n<link rel="self" type="application/atom+xml" href="${esc(origin + path)}"/>\n<link rel="alternate" type="text/html" href="${esc(origin + page)}"/>\n<updated>${stamp(entries[0]?.on || "2026-12-29")}</updated>\n<author><name>CorpLawTracker</name></author>\n${entries.map(e => `<entry><title>${esc(e.title)}</title><id>${esc(e.key || `tag:corplawtracker.com,2026:change/${e.n}`)}</id><link rel="alternate" type="text/html" href="${esc(origin + e.url)}"/><updated>${stamp(e.on)}</updated><content type="html">${esc(e.html)}</content></entry>`).join("\n")}\n</feed>\n`;
}
/** Accepts entries from the full log or from updates.json. */
export const changeEntry = e => ({ ...e, html: "<ul>" + e.items.map(i => Array.isArray(i) ? i : [names[i.type], sentence(i, e.category), http(i.url) ? i.url : ""]).map(([k, text, url]) => `<li><b>${esc(k)}:</b> ${esc(text)}${url ? ` <a href="${esc(url)}">Source</a>` : ""}</li>`).join("") + "</ul>" });

const icsText = s => String(s).replace(/[\\;,]/g, c => "\\" + c).replace(/\r?\n/g, "\\n");
/** Calendar lines may not exceed 75 bytes; continue on a new line that starts with a space. */
function fold(line) {
  const out = []; let now = "";
  for (const ch of line) { if (Buffer.byteLength(now + ch) > (out.length ? 74 : 75)) { out.push(now); now = ""; } now += ch; }
  out.push(now); return out.join("\r\n ");
}
const nextDay = d => new Date(Date.parse(d + "T00:00:00Z") + 864e5).toISOString().slice(0, 10);
export function calendar(name, events) {
  const flat = d => d.replaceAll("-", "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CorpLawTracker//Dates//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:" + icsText(name), "REFRESH-INTERVAL;VALUE=DURATION:PT12H", "X-PUBLISHED-TTL:PT12H"];
  for (const e of [...events].sort((a, b) => a.date.localeCompare(b.date) || a.uid.localeCompare(b.uid)))
    lines.push("BEGIN:VEVENT", `UID:${e.uid}@corplawtracker.com`, `DTSTAMP:${flat(e.checked)}T000000Z`, `DTSTART;VALUE=DATE:${flat(e.date)}`, `DTEND;VALUE=DATE:${flat(nextDay(e.date))}`, "SUMMARY:" + icsText(e.summary), "DESCRIPTION:" + icsText(e.description), "URL:" + e.url, "TRANSP:TRANSPARENT", "END:VEVENT");
  return [...lines, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}

const crumbs = here => `<nav class="dossier-breadcrumb" aria-label="Breadcrumb"><a href="/">UK</a> / ${here}</nav>`;
function changesPage(log, standalone) {
  const rows = newest(log), days = [...new Set(rows.map(e => e.on))].sort().reverse();
  return standalone("/uk/changes.html", "What changed in UK deals and regulation", "Every recorded change to CorpLawTracker’s UK deals, regulation and briefings, with the date it was recorded and its source.",
    `${crumbs("What changed")}<h1>What changed</h1><p>New deals, outcomes, dates and advisers, newest first. The day shown is when we recorded the change; the date of the event itself is in the entry.</p><p class="follow-links"><a href="/uk/following.html">Your followed deals and firms</a> <a href="/uk/feeds/updates.xml">Feed of every change</a> <a href="/uk/feeds/dates.ics">Calendar of deal dates</a> <a href="/uk/weekly/index.html">Weekly brief</a></p><div class="change-filter" data-change-filter hidden><label for="change-kind">Show</label><select id="change-kind"><option value="">Everything</option><option value="Transactions">Deals</option><option value="Regulation">Regulation</option><option value="Briefing">Briefings</option><option value="followed">Only what I follow</option></select><p role="status" id="change-count"></p></div>${days.map(d => `<section class="change-day"><h2>${esc(day(d))}</h2>${rows.filter(e => e.on === d).map(e => `<article class="entry change" data-change="${e.n}" data-kind="${esc(e.category)}" data-record="${esc(e.id)}" data-firms="${esc(e.firms.join(" "))}"><h3><a href="${esc(e.url)}">${esc(e.title)}</a></h3>${items(e)}</article>`).join("")}</section>`).join("")}`);
}
function followingPage(data, standalone) {
  const deals = data.records.filter(r => r.category === "Transactions").map(r => r.title), firms = data.firms.map(f => f.name);
  return standalone("/uk/following.html", "Following", "Follow UK deals and law firms and see what has changed since you last looked.",
    `${crumbs("Following")}<h1>Following</h1><p>Follow a deal to hear about its status, dates, advisers and figures. Follow a firm to hear about every deal it is recorded on.</p><noscript><p>Following needs JavaScript. You can still use the <a href="/uk/changes.html">list of changes</a> and the <a href="/uk/feeds/updates.xml">feed</a>.</p></noscript><div id="following" hidden><form id="follow-add"><label for="follow-name">Add a deal or firm</label><input id="follow-name" list="follow-names" autocomplete="off" placeholder="Start typing a name"><datalist id="follow-names">${[...deals, ...firms].sort((a, b) => a.localeCompare(b)).map(t => `<option value="${esc(t)}"></option>`).join("")}</datalist><button type="submit" class="secondary">Follow</button></form><p id="following-status" role="status"></p><div id="following-list"></div><section id="following-elsewhere" hidden><h2>Get these updates elsewhere</h2>${OPEN ? '<p><a href="/uk/email/index.html">Get these updates by email</a></p>' : ""}<div class="follow-tools"><div><h3>Feed reader, Outlook or Slack</h3><p>An address that covers only the items above. Anyone you give it to can see which deals and firms are in it.</p><button type="button" class="secondary" data-copy="feed">Copy feed address</button></div><div><h3>Calendar</h3><p>The next recorded date for each deal, kept up to date.</p><button type="button" class="secondary" data-copy="calendar">Copy calendar address</button></div><div><h3>Another device</h3><p>Your list is stored in this browser. Open this link on your phone or work computer to add the same items there.</p><button type="button" class="secondary" data-copy="device">Copy link</button></div></div><p id="copy-status" role="status"></p></section></div>`);
}

const weeklyPath = i => `/uk/weekly/${i.date}.html`;
export function checkIssue(i, data) {
  const ids = new Set(data.records.map(r => r.id)), bad = m => { throw Error(`Weekly brief ${i.date}: ${m}`); };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(i.date) || !i.title || !i.intro || !i.period) bad("missing heading");
  if (!(i.stories?.length >= 3)) bad("needs at least three stories");
  for (const s of i.stories) { if (!ids.has(s.id)) bad("unknown record " + s.id); if (!s.title || !s.what || !s.why || !http(s.source?.url) || !s.source.name) bad("incomplete story " + s.id); }
  for (const d of [...i.dates, ...i.applications]) if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || d.date < i.date || !d.text || !http(d.url)) bad("bad date " + JSON.stringify(d));
}
export const issueBody = (i, data) => {
  const url = s => { const r = data.records.find(x => x.id === s.id); return r.category === "Transactions" ? `/uk/deals/${r.id}.html` : `/uk/briefings/${r.eventDate}.html#${r.id}`; };
  const dated = rows => `<ul class="weekly-dates">${rows.map(d => `<li><time datetime="${d.date}">${esc(day(d.date))}</time><span>${esc(d.text)} <a href="${esc(d.url)}" rel="noopener noreferrer">Source</a></span></li>`).join("")}</ul>`;
  return `<p class="weekly-intro">${esc(i.intro)}</p>${i.stories.map(s => `<article class="weekly-story"><h2><a href="${esc(url(s))}">${esc(s.title)}</a></h2><p>${esc(s.what)}</p><p><b>Why it matters.</b> ${esc(s.why)}</p>${s.question ? `<p class="weekly-question"><b>Interview question:</b> ${esc(s.question)}</p>` : ""}<p class="meta"><a href="${esc(s.source.url)}" rel="noopener noreferrer">${esc(s.source.name)}</a></p></article>`).join("")}<h2>Dates ahead</h2>${dated(i.dates)}<h2>Applications closing</h2>${dated(i.applications)}<p class="meta">Check each employer’s page before you apply.</p>`;
};
function weeklyPages(issues, data, standalone) {
  const pages = new Map(), list = [...issues].sort((a, b) => b.date.localeCompare(a.date));
  for (const [k, i] of list.entries()) {
    checkIssue(i, data);
    const older = list[k + 1], newer = list[k - 1];
    pages.set(weeklyPath(i), standalone(weeklyPath(i), i.title, i.intro.slice(0, 200), `${crumbs(`<a href="/uk/weekly/index.html">Weekly brief</a> / ${esc(day(i.date))}`)}<p class="eyebrow">Weekly brief · ${esc(i.period)}</p><h1>${esc(i.title)}</h1><p class="meta">Published ${esc(day(i.date))}. Facts are as recorded on that day; the linked pages carry any later change.</p>${issueBody(i, data)}<p class="follow-links">${older ? `<a href="${weeklyPath(older)}">Previous brief</a> ` : ""}${newer ? `<a href="${weeklyPath(newer)}">Next brief</a> ` : ""}<a href="/uk/feeds/weekly.xml">Weekly feed</a> <a href="/uk/changes.html">Everything that changed</a></p><p class="meta">Written with AI assistance from the linked sources. Not legal advice. <a href="/corrections.html">Report a correction</a></p>`));
  }
  pages.set("/uk/weekly/index.html", standalone("/uk/weekly/index.html", "Weekly brief", "A weekly brief on UK deals, regulation, dates ahead and legal applications closing.", `${crumbs("Weekly brief")}<h1>Weekly brief</h1><p>The UK deals and rules worth knowing this week, why they matter, and what closes next. Free to read.</p><p class="follow-links"><a href="/uk/feeds/weekly.xml">Weekly feed</a>${emailLink} <a href="/uk/changes.html">Everything that changed</a> <a href="/uk/following.html">Follow a deal or firm</a></p>${list.map(i => `<article class="entry"><p class="meta">${esc(i.period)}</p><h2><a href="${weeklyPath(i)}">${esc(i.title)}</a></h2><p>${esc(i.intro)}</p></article>`).join("")}`));
  return pages;
}

export function followFiles({ data, log, issues, standalone }) {
  const files = new Map([["/uk/changes.html", changesPage(log, standalone)], ["/uk/following.html", followingPage(data, standalone)], ...weeklyPages(issues, data, standalone)]);
  const pages = [...files.keys()], rows = newest(log).map(changeEntry), deals = data.records.filter(r => r.category === "Transactions");
  files.set("/uk/updates.json", JSON.stringify(updates(data, log)) + "\n");
  files.set("/uk/feeds/updates.xml", atom({ path: "/uk/feeds/updates.xml", title: "CorpLawTracker: UK changes", subtitle: "New deals, outcomes, dates and advisers", page: "/uk/changes.html", entries: rows.slice(0, 100) }));
  files.set("/uk/feeds/weekly.xml", atom({ path: "/uk/feeds/weekly.xml", title: "CorpLawTracker: weekly brief", subtitle: "UK deals, regulation and dates ahead", page: "/uk/weekly/index.html", entries: [...issues].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 26).map(i => ({ key: origin + weeklyPath(i), title: i.title, url: weeklyPath(i), on: i.date, html: issueBody(i, data).replaceAll('href="/', `href="${origin}/`) })) }));
  for (const r of deals) files.set(`/uk/feeds/deals/${r.id}.xml`, atom({ path: `/uk/feeds/deals/${r.id}.xml`, title: `CorpLawTracker: ${r.title}`, subtitle: "Changes to this deal", page: `/uk/deals/${r.id}.html`, entries: rows.filter(e => e.id === r.id) }));
  for (const f of data.firms) files.set(`/uk/feeds/firms/${f.id}.xml`, atom({ path: `/uk/feeds/firms/${f.id}.xml`, title: `CorpLawTracker: ${f.name}`, subtitle: "Changes to deals this firm is recorded on", page: `/uk/firms/${f.id}.html`, entries: rows.filter(e => e.firms.includes(f.id)) }));
  files.set("/uk/feeds/dates.ics", calendar("CorpLawTracker: UK deal and regulation dates", data.records.filter(r => r.deadline).map(r => ({ uid: r.id, date: r.deadline.date, checked: r.verifiedOn, summary: `${r.title}: ${r.deadline.label}`, description: `Recorded from ${r.deadline.source}. Dates can move, so check the source.`, url: origin + (r.category === "Transactions" ? `/uk/deals/${r.id}.html` : `/uk/briefings/${r.eventDate}.html#${r.id}`) }))));
  files.set("/uk/feeds/applications.ics", calendar("CorpLawTracker: legal application deadlines", (data.opportunities || []).filter(o => o.deadline).map(o => ({ uid: "application-" + o.id, date: o.deadline, checked: o.verifiedOn, summary: `${o.employer}: ${o.title} closes`, description: `Published deadline${o.deadlineTime ? ` ${o.deadlineTime}` : ""}. Check the employer's page before applying: ${o.url}`, url: o.url }))));
  return { files, pages };
}
