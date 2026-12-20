import { createHash } from 'node:crypto';
import { readFile, realpath, stat } from 'node:fs/promises';
import { resolve, relative, isAbsolute } from 'node:path';

// Draft release validation only. Never grants publication or professional approval.
export async function validateArtefacts(root, manifest) {
  const errors = [];
  if (!manifest || typeof manifest.revision !== 'string' || !manifest.revision.trim()) return ['missing revision'];
  if (!Array.isArray(manifest.artefacts) || !manifest.artefacts.length) return ['missing artefacts'];
  const canonicalRoot = await realpath(root).catch(() => null);
  if (!canonicalRoot) return ['unreadable root'];
  const paths = new Set(), roles = new Set(), hashes = new Map();
  for (const item of manifest.artefacts) {
    if (!item || typeof item.path !== 'string' || !['candidate','reference'].includes(item.role)) { errors.push('invalid artefact'); continue; }
    const target = resolve(root,item.path), rel = relative(root,target);
    if (!rel || rel === '..' || rel.startsWith('../') || rel.startsWith('..\\') || isAbsolute(rel) || isAbsolute(item.path)) { errors.push('unsafe path'); continue; }
    if (paths.has(rel)) errors.push('duplicate path: '+rel);
    paths.add(rel); roles.add(item.role);
    if (!/^[a-f0-9]{64}$/.test(item.sha256 ?? '')) { errors.push('invalid hash: '+rel); continue; }
    try {
      const canonical = await realpath(target);
      const inside = relative(canonicalRoot, canonical);
      if (!inside || inside === '..' || inside.startsWith('../') || inside.startsWith('..\\') || isAbsolute(inside)) { errors.push('unsafe resolved path: '+rel); continue; }
      if (!(await stat(canonical)).isFile()) { errors.push('not a regular file: '+rel); continue; }
      const actual = createHash('sha256').update(await readFile(canonical)).digest('hex');
      if (actual !== item.sha256) errors.push('hash mismatch: '+rel);
      if (hashes.has(actual) && hashes.get(actual) !== item.role) errors.push('candidate/reference identical: '+rel);
      hashes.set(actual,item.role);
    } catch { errors.push('unreadable artefact: '+rel); }
  }
  if (!roles.has('candidate') || !roles.has('reference')) errors.push('missing separate roles');
  return errors;
}
