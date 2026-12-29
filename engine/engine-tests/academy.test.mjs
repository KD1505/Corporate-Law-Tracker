import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildAcademy, wholeSentences } from "../academy.mjs";
const NOW = Date.UTC(2026, 11, 29), text = "The buyer agreed to acquire all of the target's shares for cash. Completion depends on two approvals that remain outstanding.";
const deal = (id, more = {}) => ({ id, type:"ma", time:"20 Dec 2026", value:"₹100 cr", headline:"Deal "+id, detail:text, firms:[{name:"Firm A"}], score:10, sector:"BFSI", ...more });
test("a summary ends on a whole sentence and never mid-word", () => {
  assert.equal(wholeSentences("First point made here. Second point is cut of"), "First point made here.");
  assert.equal(wholeSentences("ABC Pvt. Ltd. has raised money"), "");
});
test("deals to discuss need counsel, a value, a recent date and a real summary", () => {
  const a = buildAcademy([deal("ok"), deal("nofirm",{firms:[]}), deal("novalue",{value:"—"}), deal("old",{time:"1 Sept 2025"}), deal("thin",{detail:"Update"}), deal("rule",{type:"reg"})], [], NOW);
  assert.deepEqual(a.deals.map(d => d.path), ["/d/ok.html"]);
});
test("no more than two deals of one type", () => assert.equal(buildAcademy([1,2,3,4].map(i => deal("d"+i)), [], NOW).deals.length, 2));
test("regulator notices need an official source and carry no invented consequence", () => {
  const rule = { title:"Directions", reg:"RBI", published:"24 Dec 2026", impact:"New RBI issuance - review the source.", sources:[{url:"https://www.rbi.org.in/x",official:true}] };
  const a = buildAcademy([], [rule, { ...rule, title:"Blog", sources:[{url:"https://example.com"}] }], NOW);
  assert.equal(a.rules.length, 1); assert.equal(a.rules[0].note, "");
});
test("firm preparation states record counts and no view of the firm", () => {
  const a = buildAcademy([1,2,3,4,5].map(i => deal("d"+i)), [], NOW), page = fs.readFileSync(new URL("../../academy.html", import.meta.url), "utf8");
  assert.equal(a.firms[0].records, 5); assert.deepEqual(a.firms[0].types, [["M&A / JV",5]]);
  assert.doesNotMatch(page, /largest full-service|powerhouse|heavyweight|Strongest practices/i);
});
