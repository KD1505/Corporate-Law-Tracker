import {readFile, readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {validateArtefacts} from './release-artefacts.mjs';
import {readZip, xmlText} from './zip-read.mjs';
import {nativeInputs} from './pl02-native-inputs.mjs';

// Validates an actual rendered PL-02 pack against the pinned source. Passing never grants release or legal approval.
export const REQUIRED = Object.freeze({
  'candidate/agreement.docx': 'candidate',
  'candidate/evidence.docx': 'candidate',
  'candidate/review.xlsx': 'candidate',
  'editorial/reference.docx': 'reference',
  'editorial/reference.xlsx': 'reference'
});
const words = text => text.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}£%.]+/gu, ' ').trim().split(' ').filter(Boolean);
const SHINGLE = 9;
const shingles = text => { const w = words(text), out = new Set(); for (let i = 0; i + SHINGLE <= w.length; i++) out.add(w.slice(i, i + SHINGLE).join(' ')); return out; };

// Any nine consecutive words shared with the reference, but absent from the candidate source, count as a leak.
export function findLeak(candidateText, referenceText, allowedText) {
  const allowed = shingles(allowedText), reference = shingles(referenceText);
  for (const s of shingles(candidateText)) if (reference.has(s) && !allowed.has(s)) return s;
  return null;
}

export function inspectOffice(name, bytes) {
  const errors = [], parts = readZip(bytes);
  let text = '';
  for (const [part, data] of parts) {
    if (/vbaProject|embeddings\/|externalLinks\/|activeX/i.test(part)) errors.push('active or embedded content: ' + name + ' ' + part);
    if (/comments|people\.xml|threadedComment/i.test(part)) errors.push('comments present: ' + name);
    if (!/\.(xml|rels)$/i.test(part)) continue;
    const xml = data.toString('utf8');
    text += '\n' + xmlText(xml);
    if (/TargetMode="External"/.test(xml)) errors.push('external link: ' + name + ' ' + part);
    if (part === 'xl/workbook.xml' && /<(?:\w+:)?sheet\b[^>]*state="(?:hidden|veryHidden)"/.test(xml)) errors.push('hidden worksheet: ' + name);
    if (part === 'xl/workbook.xml' && /<(?:\w+:)?definedName\b[^>]*>/.test(xml.replace(/<definedName[^>]*_xlnm\._FilterDatabase[^>]*>/g, ''))) errors.push('unexpected defined name: ' + name);
    if (/^xl\/worksheets\//.test(part) && /<(?:row|col)\b[^>]*hidden="1"/.test(xml)) errors.push('hidden rows or columns: ' + name);
    if (/^xl\/worksheets\//.test(part) && /<f\b/.test(xml)) errors.push('formula in candidate file: ' + name);
    if (/^word\//.test(part) && /<w:(?:vanish|ins|del)\b/.test(xml)) errors.push('hidden text or tracked change: ' + name);
  }
  return {errors, text};
}

export async function validatePack(root, {commit, inputs = nativeInputs()} = {}) {
  let manifest;
  try { manifest = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8')); } catch { return ['unreadable manifest']; }
  const errors = await validateArtefacts(root, manifest);
  if (!manifest || !Array.isArray(manifest.artefacts)) return errors;
  if (manifest.schema !== 1) errors.push('unsupported manifest schema');
  if (manifest.revision !== inputs.revision) errors.push('stale revision');
  if (manifest.source?.blob !== inputs.source.blob || manifest.source?.path !== inputs.source.path) errors.push('stale source');
  if (JSON.stringify(manifest.evidenceIds) !== JSON.stringify(inputs.evidence.map(e => e.id))) errors.push('evidence mismatch');
  for (const flag of ['release', 'independentReview', 'paginationVerified']) if (manifest[flag] !== false) errors.push('unsupported claim: ' + flag);
  if (!/^[a-f0-9]{40}$/.test(manifest.commit?.sha ?? '') || typeof manifest.commit.clean !== 'boolean') errors.push('missing commit');
  else if (commit && (manifest.commit.sha !== commit || !manifest.commit.clean)) errors.push('not built from the tested commit');

  const listed = new Map(manifest.artefacts.filter(a => a && typeof a.path === 'string').map(a => [a.path, a.role]));
  for (const [path, role] of Object.entries(REQUIRED)) {
    if (!listed.has(path)) errors.push('missing required file: ' + path);
    else if (listed.get(path) !== role) errors.push('wrong role: ' + path);
  }
  for (const path of listed.keys()) if (!Object.hasOwn(REQUIRED, path)) errors.push('unknown path: ' + path);
  const onDisk = (await readdir(root, {recursive: true, withFileTypes: true})).filter(e => !e.isDirectory()).map(e => join(e.parentPath, e.name).slice(join(root, '/').length).replaceAll('\\', '/'));
  for (const path of onDisk) if (path !== 'manifest.json' && !Object.hasOwn(REQUIRED, path)) errors.push('unlisted file: ' + path);

  const allowed = [inputs.candidate.intro, ...inputs.candidate.pages, ...inputs.evidence.map(e => e.title + ' ' + e.text), inputs.brief].join('\n');
  const reference = inputs.reference.documents.map(d => d.text).join('\n');
  for (const [path, role] of Object.entries(REQUIRED)) {
    if (role !== 'candidate') continue;
    try {
      const found = inspectOffice(path, await readFile(join(root, path)));
      errors.push(...found.errors);
      const leak = findLeak(found.text, reference, allowed);
      if (leak) errors.push('reference text in candidate file: ' + path + ' (' + leak + ')');
    } catch { errors.push('unreadable office file: ' + path); }
  }
  return errors;
}
