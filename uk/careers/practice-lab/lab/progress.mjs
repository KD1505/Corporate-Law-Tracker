// Structural progress only. It says what has been attempted, never whether an answer is right.
const values = (section, value) => section.columns ? value.flat() : section.fields.map(k => value[k]);
export function progress(schema, draft) {
  const sections = schema.sections.map(s => {
    const all = values(s, draft.sections[s.id]), filled = all.filter(v => v.trim()).length;
    return {id: s.id, label: s.label, state: !filled ? 'Not started' : filled === all.length ? 'All fields filled' : 'In progress'};
  });
  const text = schema.sections.flatMap(s => values(s, draft.sections[s.id])).join('\n');
  // E1, E01 and ranges such as E01-E03 or E01/E02 all count as citations.
  const cited = new Set(), number = id => Number(id.slice(1));
  for (const m of text.matchAll(/\bE0?(\d{1,2})(?:\s*(?:-|–|to)\s*E?0?(\d{1,2}))?\b/gi)) {
    const from = Number(m[1]), to = m[2] ? Number(m[2]) : from;
    for (let n = from; n <= Math.min(to, 99); n++) cited.add(n);
  }
  return {sections, started: sections.filter(s => s.state !== 'Not started').length, uncited: schema.evidenceIds.filter(id => !cited.has(number(id)))};
}
