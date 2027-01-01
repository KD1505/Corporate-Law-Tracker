// Practice Lab draft workspace data validation; no DOM, network or persistence side effects.
export function validateDraft(schema, draft) {
  if (!draft || draft.project !== schema.project || draft.revision !== schema.revision) throw Error("Incompatible scenario");
  if (!draft.sections || typeof draft.sections !== "object" || Array.isArray(draft.sections)) throw Error("Invalid sections");
  const clean = Object.create(null);
  const allowed = new Set(schema.sections.map(s => s.id));
  for (const id of Object.keys(draft.sections)) if (!allowed.has(id)) throw Error("Unknown section");
  const cell = v => { if (typeof v !== "string" || v.length > 20000) throw Error("Invalid cell"); return v; };
  for (const s of schema.sections) {
    const value = draft.sections[s.id];
    if (s.columns) {
      if (!Array.isArray(value) || value.length > 200) throw Error("Invalid rows");
      clean[s.id] = value.map(row => {
        if (!Array.isArray(row) || row.length !== s.columns.length) throw Error("Invalid row width");
        return row.map((v,i) => { const options = s.options?.[s.columns[i]]; if (options && v !== "" && !options.includes(v)) throw Error("Invalid option"); return cell(v); });
      });
    } else {
      if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length !== s.fields.length) throw Error("Invalid fields");
      clean[s.id] = Object.fromEntries(s.fields.map(k => [k, cell(Object.hasOwn(value,k) ? value[k] : undefined)]));
    }
  }
  return {project:schema.project, revision:schema.revision, sections:clean};
}
export function restoreDraft(schema, current, raw, consent) {
  if (consent !== true) return current;
  if (typeof raw !== "string" || raw.length > 2000000) throw Error("Invalid import size");
  return validateDraft(schema, JSON.parse(raw));
}
export function csvCell(value) {
  const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/u.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"','""') + '"';
}
