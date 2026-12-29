// The sign-up, confirmation and choices pages. render.mjs writes them only when email is open.
import { OPEN, CHOICES, LIMITS } from "./config.mjs";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const script = '<link rel="stylesheet" href="/uk/email.css?v=1"><script defer src="/uk/email.js?v=1"></script>';
const crumbs = here => `<nav class="dossier-breadcrumb" aria-label="Breadcrumb"><a href="/">UK</a> / ${here}</nav>`;
const choices = `<fieldset><legend>Which emails would you like?</legend>${Object.entries(CHOICES).map(([k, [name, note]]) => `<label class="email-choice"><input type="checkbox" name="choices" value="${k}"><span><b>${esc(name)}</b><small>${esc(note)}</small></span></label>`).join("")}</fieldset><p id="email-follows" class="email-note" hidden></p>`;
const targets = firms => `<div id="email-firms" hidden><label for="email-firm">Firms you are applying to (optional, up to ${LIMITS.firms})</label><select id="email-firm" name="firms" multiple size="6">${[...firms].sort((a, b) => a.name.localeCompare(b.name)).map(f => `<option value="${esc(f.id)}">${esc(f.name)}</option>`).join("")}</select></div>`;
const noscript = '<noscript><p>This page needs JavaScript. You can use the <a href="/uk/feeds/updates.xml">feed</a> without it.</p></noscript><p id="email-status" role="status"></p>';

export function emailPages({ data, standalone, isOpen = OPEN }) {
  if (!isOpen) return new Map();
  // Links from emails carry a private code after the #, so these pages are kept out of search and visit counts.
  const quiet = html => html.replace(/<script defer src="\/shared\/analytics\.js[^"]*"><\/script>/, "").replace("</head>", `<meta name="robots" content="noindex"><meta name="referrer" content="no-referrer">${script}</head>`);
  return new Map([
    ["/uk/email/index.html", standalone("/uk/email/index.html", "Get updates by email", "Email updates on the UK deals and law firms you follow, and a weekly brief.",
      `${crumbs("Email updates")}<h1>Get updates by email</h1><p>Choose what you want. We will send you a link to confirm, and nothing else until you press it.</p><form id="email-signup" class="email-form" hidden novalidate>${choices}${targets(data.firms)}<label for="email-address">Email address</label><input id="email-address" name="email" type="email" autocomplete="email" maxlength="200" required><p class="email-trap" aria-hidden="true"><label>Website<input name="website" tabindex="-1" autocomplete="off"></label></p><p class="email-note">Every email has a link to change what you get or stop. We keep your address and choices with Brevo, our email service, until you stop. We never sell them. <a href="/privacy.html">Privacy notice</a></p><button type="submit" class="primary">Send me the link</button></form>${noscript}`).replace("</head>", script + "</head>")],
    ["/uk/email/confirm.html", quiet(standalone("/uk/email/confirm.html", "Confirm your emails", "Confirm your CorpLawTracker emails.",
      `${crumbs("Email updates")}<h1>Confirm your emails</h1><div id="email-confirm" hidden><p>Press the button to start your emails.</p><button type="button" class="primary">Start my emails</button></div>${noscript}`))],
    ["/uk/email/manage.html", quiet(standalone("/uk/email/manage.html", "Your email choices", "Change or stop your CorpLawTracker emails.",
      `${crumbs("Email updates")}<h1>Your email choices</h1><form id="email-manage" class="email-form" hidden novalidate><p id="email-who"></p>${choices}${targets(data.firms)}<button type="submit" class="primary">Save my choices</button></form><div id="email-stop" hidden><h2>Stop everything</h2><p>This ends every email and deletes your address and choices.</p><button type="button" class="secondary">Stop all emails and delete my details</button></div>${noscript}`))],
  ]);
}
