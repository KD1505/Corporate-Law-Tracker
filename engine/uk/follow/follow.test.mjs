import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { diff, compact, sync, stateOf, isCurrent } from "./change-log.mjs";
import { calendar, atom, changeEntry, checkIssue, sentence } from "./pages.mjs";
import { build } from "../../../api/feed.mjs";
const root = new URL("../../../", import.meta.url), read = p => fs.readFileSync(new URL(p, root), "utf8");
const data = JSON.parse(read("uk/data.json")), updates = JSON.parse(read("uk/updates.json")), log = JSON.parse(read("engine/uk/follow/change-log.json"));
const deal = (over = {}) => ({ id: "a-b", category: "Transactions", title: "A / B", eventDate: "2026-12-01", status: "Announced", deadline: null, advisers: [], values: [], timeline: [{ date: "2026-12-01", event: "Offer", source: "https://x.test/1" }], ...over });
const start = rs => ({ version: 1, next: 1, entries: [], state: stateOf({ records: rs }) });

test("alerts cover outcomes, dates, advisers and figures, not rewording", () => {
  const before = compact(deal()), kinds = r => diff(before, compact(r)).map(i => i.type);
  assert.deepEqual(kinds(deal({ analysis: "New words", fact: "New words" })), []);
  assert.deepEqual(kinds(deal({ timeline: [{ date: "2026-12-01", event: "Offer announced", source: "https://x.test/1" }] })), [], "tidied wording of a known event");
  assert.deepEqual(kinds(deal({ status: "Completed", deadline: { date: "2027-01-02", label: "Hearing", source: "https://x.test/2" }, advisers: [{ firmId: "f", firm: "F", client: "A", source: "https://x.test/3" }], values: [{ label: "Price", amount: "£1m", source: "https://x.test/4" }] })), ["status", "date", "adviser", "value"]);
});
test("a day's edits become one entry, and edits that cancel out disappear", () => {
  let l = sync(start([deal()]), { records: [deal({ status: "Completd" })] }, "2026-12-29");
  l = sync(l, { records: [deal({ status: "Completed" })] }, "2026-12-29");
  assert.equal(l.entries.length, 1); assert.equal(l.entries[0].items[0].from, "Announced"); assert.equal(l.entries[0].n, 2);
  assert.equal(sync(l, { records: [deal()] }, "2026-12-29").entries.length, 0);
  const next = sync(l, { records: [deal({ status: "Lapsed" })] }, "2026-12-30");
  assert.equal(next.entries.length, 2); assert(!("base" in next.entries[0])); assert.equal(next.entries[1].items[0].from, "Completed");
  assert.deepEqual(sync(next, { records: [deal({ status: "Lapsed" })] }, "2026-12-30"), next, "a second run changes nothing");
});
test("a firm hears about a deal it leaves as well as one it joins", () => {
  const f = { firmId: "f", firm: "F", client: "A", source: "https://x.test/3" };
  assert.deepEqual(sync(start([deal({ advisers: [f] })]), { records: [deal()] }, "2026-12-29").entries[0].firms, ["f"]);
});
test("the published log matches the data and every change reads as a sentence", () => {
  assert(isCurrent(log, data)); assert.equal(updates.latest, log.next - 1);
  for (const e of log.entries) { assert(e.items.length); for (const i of e.items) assert(!/undefined|null/.test(sentence(i, e.category))); }
  for (const c of updates.changes) { const [page, id] = c.url.split("#"), html = read(page.slice(1)); if (id) assert(html.includes(`id="${id}"`), c.url); }
});
test("the personal feed holds only what was asked for and rejects anything else", () => {
  const one = build("?follow=deal.firstcash-ramsdens"); assert.equal(one.status, 200);
  assert.equal(one.body.match(/<entry>/g).length, updates.changes.filter(c => c.id === "firstcash-ramsdens").length);
  assert(build("?follow=firm.linklaters").body.includes("nexfibre"));
  assert.equal(build("?follow=firm.linklaters,firm.none").body, build("?follow=firm.none,firm.linklaters").body, "order does not matter");
  for (const bad of ["", "?follow=", "?follow=deal.<script>", "?follow=../x"]) assert.equal(build(bad).status, 400);
  assert(!build("?follow=deal.ocs-mitie,deal.%22%3E%3Cx").body.includes("<x"));
  const cal = build("?follow=deal.ocs-mitie&format=calendar"); assert.match(cal.type, /calendar/); assert.equal(cal.body.match(/BEGIN:VEVENT/g).length, 1);
});
test("calendar lines are folded, escaped and all-day", () => {
  const text = calendar("X", [{ uid: "u", date: "2026-12-31", checked: "2026-12-29", summary: "Ärger, ".repeat(30), description: "a;b\nc", url: "https://x.test" }]);
  for (const line of text.split("\r\n")) assert(Buffer.byteLength(line) <= 75);
  assert(text.includes("DTEND;VALUE=DATE:20270101")); assert(text.includes("DESCRIPTION:a\\;b\\nc")); assert(text.replaceAll("\r\n ", "").includes("Ärger\\, Ärger"));
});
test("feeds escape their content", () => {
  const xml = atom({ path: "/f", title: "A & B", subtitle: "s", page: "/", entries: [changeEntry({ n: 1, on: "2026-12-29", title: "<b>", url: "/x", category: "Transactions", items: [{ type: "status", from: "\"", text: "<script>" }] })] });
  assert(!xml.includes("<script>") && !xml.includes("&lt;script>") && xml.includes("&amp;lt;script&amp;gt;"));
});
test("weekly briefs are complete, dated and point only forwards", () => {
  for (const f of fs.readdirSync(new URL("weekly/", import.meta.url))) { const i = JSON.parse(fs.readFileSync(new URL("weekly/" + f, import.meta.url), "utf8")); assert.equal(f, i.date + ".json"); checkIssue(i, data); assert(read("uk/weekly/" + i.date + ".html").includes("Applications closing")); }
});
