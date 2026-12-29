# Interview Season Pass

Code for the £29 one-off pass. **It is switched off.** Until `PASS_STAGE` is set in Vercel, every address under `/pass` answers 404.

## Paid text never goes in this repository
The repository and everything in it can be read by anyone. Only the free Linklaters sample (`sample/linklaters.json`) lives here. Paid packs are loaded into the private store through the admin actions. The tests use invented packs from `fixtures.mjs`.

## Stages
| `PASS_STAGE` | What visitors get |
| --- | --- |
| not set | 404 everywhere |
| `testers` | Sign-in and packs for people given free access. No offer page, no sales |
| `live` | The offer page and free sample are public |

Selling also needs `PASS_SALES=open`, a payment provider, ten packs marked `reviewed`, a free place in the pilot, and no pause.

## Settings
`PASS_SECRET` and `PASS_ADMIN_TOKEN` (32 characters or more), `PASS_ORIGIN`, `PASS_STORE_URL`, `PASS_STORE_TOKEN`, `PASS_PAYMENT_PROVIDER`, `PADDLE_API_KEY`, `PADDLE_WEBHOOK_SECRET`, `PADDLE_PRICE_ID`, `PADDLE_ENV`. Set them for Production only, so previews cannot reach the private store.

## Try it locally
- `node engine/uk/season-pass/dev.mjs [packs folder] [port]` runs the site with a pretend payment page. The pretend payment provider refuses to load on a hosted site.
- `node --test engine/uk/season-pass/season-pass.test.mjs`
- `CHROME_PATH=... node engine/uk/season-pass/browser-test.mjs`

## Not proved yet
- Paddle's adapter follows its public documentation but has not been run against its sandbox.
- The private store has only been tested in memory, not against a hosted database.
- No email sender is connected. A hosted site with a stage set but no sender answers 503.
- A UK-qualified lawyer has not reviewed the packs. Every pack is marked `draft`, which blocks sales.
