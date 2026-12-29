// Records what changed in uk/data.json, and when, so readers can be told.
// render.mjs calls sync() on every run. If a merge conflicts in change-log.json, take main's copy and render again.

const short = s => String(s ?? "").trim();
const isDeal = r => r.category === "Transactions";
export const recordPath = r => isDeal(r) ? `/uk/deals/${r.id}.html` : `/uk/briefings/${r.eventDate}.html#${r.id}`;
const firmIds = r => [...new Set((r.advisers || []).map(a => a.firmId).filter(Boolean))].sort();

/** Only the fields a reader would want an alert about. Rewording analysis is not a change. */
export function compact(r) {
  return {
    title: r.title, category: r.category, eventDate: r.eventDate, status: short(r.status),
    deadline: r.deadline ? [r.deadline.date, short(r.deadline.label), r.deadline.source] : null,
    advisers: (r.advisers || []).map(a => [a.firmId || "", a.firm, short(a.client), a.source]),
    values: (r.values || []).map(v => [short(v.label), short(v.amount), v.source]),
    timeline: (r.timeline || []).map(t => [t.date, short(t.event), t.source]),
  };
}
export const stateOf = data => Object.fromEntries(data.records.map(r => [r.id, compact(r)]).sort(([a], [b]) => a.localeCompare(b)));

/** Differences between two compact records, most important first. */
export function diff(before, after) {
  if (!before) return [{ type: "new", text: after.status, url: "" }];
  const items = [], keys = (rows, n) => new Set(rows.map(x => x.slice(0, n).join("|")));
  if (before.status !== after.status) items.push({ type: "status", from: before.status, text: after.status, url: "" });
  // Match on source as well as wording, so tidying the text of an old entry is not announced as news.
  const oldEvents = keys(before.timeline, 2), oldDated = new Set(before.timeline.map(t => t[0] + "|" + t[2]));
  for (const [date, text, url] of after.timeline) if (!oldEvents.has(date + "|" + text) && !oldDated.has(date + "|" + url)) items.push({ type: "event", date, text, url });
  const was = before.deadline, now = after.deadline;
  if (now && (!was || was[0] !== now[0])) items.push({ type: "date", date: now[0], text: now[1], url: now[2], ...(was ? { from: was[0] } : {}) });
  else if (was && !now) items.push({ type: "date-cleared", from: was[0], text: was[1], url: "" });
  const oldFirms = keys(before.advisers, 1), newFirms = keys(after.advisers, 1);
  const seen = new Set();
  for (const [id, firm, client, url] of after.advisers) if (!oldFirms.has(id) && !seen.has(id)) { seen.add(id); items.push({ type: "adviser", firm: id, text: `${firm}, advising ${client}`, url }); }
  for (const [id, firm] of before.advisers) if (!newFirms.has(id) && !seen.has(id)) { seen.add(id); items.push({ type: "adviser-removed", firm: id, text: firm, url: "" }); }
  const oldValues = new Map(before.values.map(v => [v[0], v[1]]));
  for (const [label, amount, url] of after.values) if (oldValues.get(label) !== amount) items.push({ type: "value", text: `${label}: ${amount}`, ...(oldValues.has(label) ? { from: oldValues.get(label) } : {}), url });
  return items;
}

/**
 * Bring the log up to date with the data. Several edits to one record on one day become one entry,
 * measured from how the record stood that morning; if they cancel out, the entry goes.
 */
export function sync(log, data, today) {
  const state = stateOf(data), entries = log.entries.map(e => e.on === today ? e : (({ base, ...rest }) => rest)(e));
  let next = log.next;
  for (const r of data.records) {
    const now = state[r.id], before = log.state[r.id];
    if (JSON.stringify(before) === JSON.stringify(now)) continue;
    const at = entries.findIndex(e => e.id === r.id && e.on === today && "base" in e);
    const base = at >= 0 ? entries[at].base : before || null;
    const items = diff(base, now);
    if (at >= 0) {
      if (JSON.stringify(entries[at].items) === JSON.stringify(items)) { entries[at] = { ...entries[at], title: r.title }; continue; }
      entries.splice(at, 1);
    }
    if (!items.length) continue;
    entries.push({ n: next++, on: today, id: r.id, title: r.title, category: r.category, url: recordPath(r), items,
      firms: [...new Set([...firmIds(r), ...items.map(i => i.firm).filter(Boolean)])].sort(), base });
  }
  return { version: 1, next, entries, state };
}
export const isCurrent = (log, data) => JSON.stringify(log.state) === JSON.stringify(stateOf(data));
