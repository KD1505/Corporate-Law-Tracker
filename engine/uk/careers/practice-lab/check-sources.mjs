// Records the version of each statutory provision the exercises rely on, straight from legislation.gov.uk.
// Usage: node check-sources.mjs [--write]. Without --write it reports provisions that changed since the last record.
import {readFileSync, writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {xmlText} from './zip-read.mjs';

const file = new URL('legal-provisions.json', import.meta.url), ledger = JSON.parse(readFileSync(file, 'utf8'));
const write = process.argv.includes('--write'), changed = [];
for (const p of ledger.provisions) {
  // curl honours the proxy settings of the machine it runs on.
  const xml = execFileSync('curl', ['-sSfL', '--retry', '3', `https://www.legislation.gov.uk/${p.path}/data.xml`], {encoding: 'utf8', maxBuffer: 2e7});
  const body = xml.match(/<(Body|EUBody)\b[\s\S]*?<\/\1>/)?.[0];
  if (!body) throw Error('No provision text: ' + p.path);
  const text = xmlText(body.replace(/<(?:CommentaryRef|Commentary)\b[\s\S]*?(?:\/>|<\/Commentary>)/g, '')).replace(/\s+/g, ' ').trim();
  const now = {version: xml.match(/<dct:valid>([^<]+)</)?.[1] ?? null, status: /(?:\. ){10,}\.?$/.test(text) && text.replace(/[. ]/g, '').length < 250 ? 'omitted' : 'in force on this version', sha256: createHash('sha256').update(text).digest('hex')};
  if (p.sha256 && p.sha256 !== now.sha256) changed.push(`${p.path}: text changed (${p.version} to ${now.version})`);
  Object.assign(p, now);
}
if (write) { ledger.retrievedOn = new Date().toISOString().slice(0, 10); writeFileSync(file, JSON.stringify(ledger, null, 2) + '\n'); }
console.log(changed.join('\n') || 'No recorded provision has changed.');
for (const p of ledger.provisions.filter(p => p.status === 'omitted')) console.log('Omitted: ' + p.path);
if (changed.length && !write) process.exitCode = 1;
