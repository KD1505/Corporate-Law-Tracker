// Every email the site can send. No open or click tracking is added here.
import { CHOICES } from "./config.mjs";
import { issueBody, origin } from "../follow/pages.mjs";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const day = s => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(s + "T00:00:00Z"));
const link = (url, text) => `<a href="${esc(url)}" style="color:#225c57">${esc(text)}</a>`;
const frame = (body, foot) => `<!doctype html><html lang="en-GB"><body style="margin:0;background:#f6f7f6"><div style="max-width:600px;margin:0 auto;padding:24px 18px;font:16px/1.55 Arial,sans-serif;color:#26353f"><p style="margin:0 0 20px;font:700 20px Georgia,serif;color:#16243f">CorpLawTracker</p>${body}<p style="margin-top:32px;padding-top:14px;border-top:1px solid #dce3e2;font-size:13px;color:#53656e">${foot}</p></div></body></html>`;
const foot = manage => `You asked for this email at ${link(origin, "corplawtracker.com")}. ${link(manage, "Change what you get or stop all emails")}. ${link(origin + "/privacy.html", "Privacy notice")}.`;

export function confirmation(url, choices, hours) {
  const wants = choices.map(c => CHOICES[c][0]);
  return {
    subject: "Confirm your CorpLawTracker emails",
    htmlContent: frame(`<p>Someone, we hope you, asked us to send these to this address:</p><ul>${wants.map(w => `<li>${esc(w)}</li>`).join("")}</ul><p>${link(url, "Confirm these emails")}</p><p>The link works for ${hours} hours.</p>`, "If this was not you, ignore this email. We have not kept your address and will not write again."),
    textContent: `Someone, we hope you, asked us to send these to this address:\n\n${wants.map(w => "- " + w).join("\n")}\n\nConfirm these emails:\n${url}\n\nThe link works for ${hours} hours. If this was not you, ignore this email. We have not kept your address and will not write again.\n`,
  };
}
/** `changes` has the shape written to uk/updates.json. */
export function alert(changes, manage) {
  const titles = [...new Set(changes.map(c => c.title))], shown = changes.slice(0, 25), more = changes.length - shown.length;
  return {
    subject: titles.length === 1 ? `Update: ${titles[0]}` : `Updates on ${titles.length} deals you follow`,
    htmlContent: frame(shown.map(c => `<h2 style="margin:22px 0 6px;font:600 19px Georgia,serif">${link(origin + c.url, c.title)}</h2><ul style="margin:0;padding-left:20px">${c.items.map(([k, t, u]) => `<li><b>${esc(k)}:</b> ${esc(t)}${u ? " " + link(u, "Source") : ""}</li>`).join("")}</ul>`).join("") + (more ? `<p>${link(origin + "/uk/following.html", `And ${more} more`)}</p>` : ""), foot(manage)),
    textContent: shown.map(c => `${c.title}\n${c.items.map(([k, t, u]) => `- ${k}: ${t}${u ? ` (${u})` : ""}`).join("\n")}\n${origin}${c.url}`).join("\n\n") + (more ? `\n\nAnd ${more} more: ${origin}/uk/following.html` : "") + `\n\nChange what you get or stop all emails:\n${manage}\n`,
  };
}
/** Sent as a Brevo campaign. Brevo fills in the two bracketed values for each reader. */
export function brief(issue, data) {
  const body = issueBody(issue, data).replaceAll('href="/', `href="${origin}/`).replaceAll("<h2>", '<h2 style="margin:26px 0 6px;font:600 19px Georgia,serif">');
  return {
    subject: issue.title,
    htmlContent: frame(`<p style="color:#53656e">Weekly brief, ${esc(day(issue.date))}. ${link(`${origin}/uk/weekly/${issue.date}.html`, "Read it on the site")}</p>${body}<p style="font-size:13px">Written with AI assistance from the linked sources. Not legal advice.</p>`,
      `You asked for this email at ${link(origin, "corplawtracker.com")}. <a href="${origin}/uk/email/manage.html#{{ contact.CLT_MANAGE }}" style="color:#225c57">Change what you get</a>. <a href="{{ unsubscribe }}" style="color:#225c57">Stop all emails</a>. ${link(origin + "/privacy.html", "Privacy notice")}.`),
  };
}
