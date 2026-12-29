# Email updates (switched off)

Nothing here collects an address or sends anything while `OPEN` in `config.mjs` is `false`.

What it does when open:

- **Sign-up** at `/uk/email/index.html`. Four separate, unticked choices: alerts, weekly brief, testing, offers. Nothing is stored until the reader opens the emailed link and presses the button.
- **Alerts** once a day from `/api/email-daily`, only to people who follow something that changed.
- **Weekly brief** as a Brevo campaign, once per issue, within four days of its date.
- **Choices** at `/uk/email/manage.html`, reached from every email. Stopping deletes the contact.

Offers and testing invitations are recorded as choices only. No code sends them.

Brevo holds the only copy of addresses, choices and consent (time, wording version, choices). This repository is public: never add an address, key or export to it.

## Settings in Vercel

| Name | Value |
| --- | --- |
| `BREVO_API_KEY` | API key from Brevo |
| `CRON_SECRET` | Random text of at least 24 characters. Changing it breaks the stop links in emails already sent. |
| `EMAIL_REPLY_TO` | The CorpLawTracker inbox that receives replies |

`GET /api/email` reports whether these are present and whether Brevo has accepted the sender. It should say `"configured":true,"sender":true` before opening.

## Opening

1. Get the owner's agreement in writing.
2. Set `OPEN` to `true`, run `git apply --3way engine/uk/email/privacy.patch` (make the same edits by hand if the script has moved on), `node engine/prerender.mjs` (commit only `privacy.html` from its output) and `node engine/uk/render.mjs`. Changing `engine/prerender.mjs` on main starts the India update job.
3. Run the tests. One fails if email is open and the privacy notice still says it is not.
4. On the preview, sign up with a test address, confirm, change choices and stop.
5. Merge, then repeat step 4 on the live site.

The free Brevo plan sends 300 emails a day. At about 200 weekly-brief readers, move to a paid plan; the daily send refuses a brief that does not fit and logs why.
