// Dependency-free Word and Excel writer. Runs in the browser, so candidate work never leaves the device.
import {calculate} from './arithmetic.mjs';
import {redline} from './redline.mjs';

const encoder = new TextEncoder();
const crcTable = Uint32Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc32 = bytes => { let c = 0xffffffff; for (const b of bytes) c = crcTable[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) {
  const chunks = [], directory = [];
  let offset = 0;
  const record = (length, fill) => { const bytes = new Uint8Array(length); fill(new DataView(bytes.buffer)); return bytes; };
  for (const [name, text] of Object.entries(files)) {
    const title = encoder.encode(name), data = encoder.encode(text), crc = crc32(data);
    const common = (v, at) => { v.setUint16(at, 20, true); v.setUint16(at + 2, 0x0800, true); v.setUint16(at + 8, 0x21, true); v.setUint32(at + 10, crc, true); v.setUint32(at + 14, data.length, true); v.setUint32(at + 18, data.length, true); v.setUint16(at + 22, title.length, true); };
    const local = record(30, v => { v.setUint32(0, 0x04034b50, true); common(v, 4); });
    directory.push(record(46, v => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, offset, true); }), title);
    chunks.push(local, title, data);
    offset += local.length + title.length + data.length;
  }
  const size = directory.reduce((n, c) => n + c.length, 0), count = Object.keys(files).length;
  const end = record(22, v => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, count, true); v.setUint16(10, count, true); v.setUint32(12, size, true); v.setUint32(16, offset, true); });
  const all = [...chunks, ...directory, end], out = new Uint8Array(all.reduce((n, c) => n + c.length, 0));
  let at = 0;
  for (const c of all) { out.set(c, at); at += c.length; }
  return out;
}

const clean = v => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '');
const xml = v => clean(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const rels = items => head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + items.map(([type, target], i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/${type}" Target="${target}"/>`).join('') + '</Relationships>';
const core = title => head + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(title)}</dc:title></cp:coreProperties>`;
const types = items => head + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' + items.map(([part, type]) => `<Override PartName="${part}" ContentType="application/vnd.openxmlformats-officedocument.${type}+xml"/>`).join('') + '</Types>';

const run = (text, {bold, tag = 'w:t'} = {}) => clean(text).split('\n').map((line, i) => (i ? '<w:r><w:br/></w:r>' : '') + `<w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<${tag} xml:space="preserve">${xml(line)}</${tag}></w:r>`).join('');
const para = (content, style) => `<w:p>${style ? `<w:pPr><w:pStyle w:val="${style}"/></w:pPr>` : ''}${content}</w:p>`;
const page = (landscape, last) => {
  const sect = `<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz ${landscape ? 'w:w="16838" w:h="11906" w:orient="landscape"' : 'w:w="11906" w:h="16838"'}/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>`;
  return last ? sect : `<w:p><w:pPr>${sect}</w:pPr></w:p>`;
};
function wordTable(columns, rows, total) {
  const width = Math.floor(total / columns.length);
  const cell = (text, header) => `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${header ? '<w:shd w:val="clear" w:color="auto" w:fill="E7EDF3"/>' : ''}</w:tcPr>${para(run(text, {bold: header}), 'TableText')}</w:tc>`;
  return `<w:tbl><w:tblPr><w:tblW w:w="${width * columns.length}" w:type="dxa"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(s => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="AAB6C2"/>`).join('')}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${columns.map(() => `<w:gridCol w:w="${width}"/>`).join('')}</w:tblGrid><w:tr><w:trPr><w:tblHeader/></w:trPr>${columns.map(c => cell(c, true)).join('')}</w:tr>${rows.map(r => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${r.map(c => cell(c, false)).join('')}</w:tr>`).join('')}</w:tbl>`;
}

// Blocks: heading, text, table {columns, rows}, redline {before, after}, landscape (starts a landscape section).
export function wordDocument({title, footer, blocks, date = new Date()}) {
  let body = para(run(title), 'Title'), landscape = false, change = 0;
  const attrs = () => `w:id="${++change}" w:author="Candidate" w:date="${date.toISOString().slice(0, 19)}Z"`;
  for (const b of blocks) {
    if (b.type === 'heading') body += para(run(b.text), b.level === 2 ? 'Heading2' : 'Heading1');
    else if (b.type === 'text') body += clean(b.text).split(/\n{2,}/).map(t => para(run(t))).join('');
    else if (b.type === 'table') body += wordTable(b.columns, b.rows, landscape ? 14570 : 9638) + para('');
    else if (b.type === 'landscape' && !landscape) { body += page(false, false); landscape = true; }
    else if (b.type === 'redline') body += para(redline(clean(b.before), clean(b.after)).map(part => part.type === 'same' ? run(part.text) : part.type === 'insert' ? `<w:ins ${attrs()}>${run(part.text)}</w:ins>` : `<w:del ${attrs()}>${run(part.text, {tag: 'w:delText'})}</w:del>`).join(''));
  }
  const ns = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const style = (id, name, size, extra = '', props = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr>${extra}</w:pPr><w:rPr>${props}<w:sz w:val="${size}"/></w:rPr></w:style>`;
  const navy = '<w:b/><w:color w:val="16243F"/>';
  return zip({
    '[Content_Types].xml': types([['/word/document.xml', 'wordprocessingml.document.main'], ['/word/styles.xml', 'wordprocessingml.styles'], ['/word/footer1.xml', 'wordprocessingml.footer']]),
    '_rels/.rels': rels([['officeDocument/2006/relationships/officeDocument', 'word/document.xml'], ['package/2006/relationships/metadata/core-properties', 'docProps/core.xml']]),
    'docProps/core.xml': core(title),
    'word/_rels/document.xml.rels': rels([['officeDocument/2006/relationships/styles', 'styles.xml'], ['officeDocument/2006/relationships/footer', 'footer1.xml']]),
    'word/document.xml': head + `<w:document ${ns}><w:body>${body}${page(landscape, true)}</w:body></w:document>`,
    'word/footer1.xml': head + `<w:ftr ${ns}>${para(run(footer), 'Footer')}</w:ftr>`,
    'word/styles.xml': head + `<w:styles ${ns}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="22"/><w:lang w:val="en-GB"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${style('Title', 'Title', 36, '<w:spacing w:after="200"/>', navy)}${style('Heading1', 'heading 1', 28, '<w:keepNext/><w:spacing w:before="280" w:after="100"/><w:outlineLvl w:val="0"/>', navy)}${style('Heading2', 'heading 2', 23, '<w:keepNext/><w:spacing w:before="180" w:after="60"/><w:outlineLvl w:val="1"/>', navy)}${style('TableText', 'Table Text', 18, '<w:spacing w:before="40" w:after="40" w:line="240" w:lineRule="auto"/>')}${style('Footer', 'footer', 16, '', '<w:color w:val="53656E"/>')}</w:styles>`
  });
}

const columnName = i => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
// Sheets: {name, columns, rows, widths?, formulaFrom?, formulaTo?}. Everything is text except checked arithmetic.
export function workbook({title, sheets}) {
  const used = new Set();
  const names = sheets.map(s => {
    const base = clean(s.name).replace(/[\\/?*[\]:]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31) || 'Sheet';
    let name = base, n = 2;
    while (used.has(name.toLowerCase())) { const suffix = ' ' + n++; name = base.slice(0, 31 - suffix.length) + suffix; }
    used.add(name.toLowerCase());
    return name;
  });
  const sheetXml = s => {
    const text = (ref, value, style) => `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(clean(value).slice(0, 32767))}</t></is></c>`;
    const from = s.columns.indexOf(s.formulaFrom), to = s.columns.indexOf(s.formulaTo);
    const rows = s.rows.map((row, r) => `<row r="${r + 2}">${row.map((value, c) => {
      const ref = columnName(c) + (r + 2);
      const sum = c === to && from >= 0 ? calculate(row[from]) : null;
      return sum ? `<c r="${ref}" s="3"><f>${sum.formula}</f><v>${sum.value}</v></c>` : text(ref, value, 2);
    }).join('')}</row>`).join('');
    return head + `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${s.columns.map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${s.widths?.[i] ?? 30}" customWidth="1"/>`).join('')}</cols><sheetData><row r="1">${s.columns.map((c, i) => text(columnName(i) + '1', c, 1)).join('')}</row>${rows}</sheetData>${s.rows.length ? `<autoFilter ref="A1:${columnName(s.columns.length - 1)}${s.rows.length + 1}"/>` : ''}<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  };
  const files = {
    '[Content_Types].xml': types([['/xl/workbook.xml', 'spreadsheetml.sheet.main'], ['/xl/styles.xml', 'spreadsheetml.styles'], ...sheets.map((_, i) => [`/xl/worksheets/sheet${i + 1}.xml`, 'spreadsheetml.worksheet'])]),
    '_rels/.rels': rels([['officeDocument/2006/relationships/officeDocument', 'xl/workbook.xml'], ['package/2006/relationships/metadata/core-properties', 'docProps/core.xml']]),
    'docProps/core.xml': core(title),
    'xl/_rels/workbook.xml.rels': rels([...sheets.map((_, i) => ['officeDocument/2006/relationships/worksheet', `worksheets/sheet${i + 1}.xml`]), ['officeDocument/2006/relationships/styles', 'styles.xml']]),
    'xl/workbook.xml': head + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/styles.xml': head + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FF16243F"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE7EDF3"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
  };
  sheets.forEach((s, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = sheetXml(s); });
  return zip(files);
}
export const WORD = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
