// Read the exchange feeds once and merge the result into an inbox directory.
// NOT scheduled. Do not schedule it until NSE and BSE permit it: see engine/README.md.
// No AI, no page building, no writes outside the given directory.
//   node engine/collect-feeds.mjs <inbox-dir>
import fs from "node:fs";
import path from "node:path";
import { EXCHANGE_FEEDS, mergeInbox, readFeed } from "./feeds.mjs";
import { readInbox, toCandidate } from "./spine.mjs";

const dir = process.argv[2];
if (!dir) { console.error("usage: node engine/collect-feeds.mjs <inbox-dir>"); process.exit(2); }
const file = path.join(dir, "inbox.json");
// Refuse to replace an inbox that exists but cannot be read.
if (fs.existsSync(file)) JSON.parse(fs.readFileSync(file, "utf8"));

const polls = (await Promise.all(EXCHANGE_FEEDS.map((f) => readFeed(f))))
  // Keep only announcements that could be deals. Fund prices and routine notices are counted, not copied.
  .map((p) => ({ ...p, items: p.items.filter((x) => toCandidate(x)) }));
const { inbox, added } = mergeInbox(readInbox(file), polls);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(file + ".tmp", JSON.stringify(inbox, null, 1) + "\n");
fs.renameSync(file + ".tmp", file);
for (const { receipt: r, items } of polls)
  console.log(`${r.source}: ${r.ok ? `${r.items} announcements listed, ${items.length} possible deals` : `not read (${r.error}) after ${r.attempts} attempt(s)`}`);
console.log(`Inbox: ${inbox.items.length} held, ${added} new.`);
if (polls.every((p) => !p.receipt.ok)) { console.log("::warning::No exchange feed could be read; the gap is recorded."); }
