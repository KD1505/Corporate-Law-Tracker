import {validateDraft} from './validation.mjs';
import {wordDocument, workbook} from './office.mjs';
import {calculate, formatResult} from './arithmetic.mjs';

export const label = key => key.charAt(0).toUpperCase() + key.slice(1);
// A result typed by hand is replaced only when the working is valid arithmetic.
const shown = (section, row) => {
  if (!section.calculate) return row;
  const sum = calculate(row[section.columns.indexOf(section.calculate.from)]);
  return sum ? row.map((v, i) => s(section, i) ? formatResult(sum.value) : v) : row;
};
const s = (section, i) => section.columns[i] === section.calculate.to;
const footer = schema => `${schema.project} · ${schema.revision} · Fictional training exercise, candidate work`;
const used = rows => rows.filter(r => r.some(v => v.trim()));

export function reportDocument(schema, draft, date) {
  const d = validateDraft(schema, draft), blocks = [{type: 'text', text: 'Fictional training exercise. Candidate work, not legal advice and not client work.'}];
  for (const section of schema.sections.filter(x => x.fields)) {
    blocks.push({type: 'heading', text: section.label});
    for (const key of section.fields) blocks.push({type: 'heading', level: 2, text: label(key)}, {type: 'text', text: d.sections[section.id][key].trim() || 'Not completed'});
  }
  const tables = schema.sections.filter(x => x.columns && used(d.sections[x.id]).length);
  if (tables.length) blocks.push({type: 'landscape'});
  for (const section of tables) blocks.push({type: 'heading', text: section.label}, {type: 'table', columns: section.columns.map(label), rows: used(d.sections[section.id]).map(r => shown(section, r))});
  return wordDocument({title: schema.title, footer: footer(schema), blocks, date});
}

export function workbookFile(schema, draft) {
  const d = validateDraft(schema, draft);
  const width = c => /ID|date|deadline|status|severity|priority|likelihood|owner|result|amount/i.test(c) ? 18 : 36;
  const sheets = [{name: 'About', columns: ['Item', 'Detail'], widths: [22, 80], rows: [['Exercise', schema.title], ['Version', schema.revision], ['Status', 'Fictional training exercise. Candidate work, not legal advice and not client work.']]}];
  for (const section of schema.sections) sheets.push(section.columns
    ? {name: section.label, columns: section.columns.map(label), widths: section.columns.map(width), rows: used(d.sections[section.id]), ...(section.calculate && {formulaFrom: label(section.calculate.from), formulaTo: label(section.calculate.to)})}
    : {name: section.label, columns: ['Item', 'Response'], widths: [28, 100], rows: section.fields.map(k => [label(k), d.sections[section.id][k]])});
  return workbook({title: schema.title, sheets});
}
