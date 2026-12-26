import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm, mkdir, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { validateArtefacts } from './release-artefacts.mjs';
const hash = s => createHash('sha256').update(s).digest('hex');
test('draft artefact checks reject stale hashes, shared answers and unsafe paths', async () => {
  const root = await mkdtemp(join(tmpdir(),'pl-release-'));
  try {
    await writeFile(join(root,'candidate.txt'),'candidate');
    await writeFile(join(root,'reference.txt'),'reference');
    const c = {path:'candidate.txt',role:'candidate',sha256:hash('candidate')};
    const r = {path:'reference.txt',role:'reference',sha256:hash('reference')};
    const check = artefacts => validateArtefacts(root,{revision:'PL-02-v0.2',artefacts});
    assert.deepEqual(await check([c,r]),[]);
    assert.ok((await check([c])).includes('missing separate roles'));
    assert.ok((await check([c,r,{...c,path:'../outside'}])).includes('unsafe path'));
    assert.ok((await check([c,r,c])).includes('duplicate path: candidate.txt'));
    await writeFile(join(root,'reference.txt'),'candidate');
    assert.ok((await check([c,r])).includes('hash mismatch: reference.txt'));
    assert.ok((await check([c,{...r,sha256:c.sha256}])).includes('candidate/reference identical: reference.txt'));
  } finally { await rm(root,{recursive:true,force:true}); }
});

test('rejects external symlink and directory artefacts', async () => {
  const root = await mkdtemp(join(tmpdir(),'pl-root-'));
  const outside = await mkdtemp(join(tmpdir(),'pl-outside-'));
  try {
    await writeFile(join(outside,'secret.txt'),'synthetic');
    await symlink(join(outside,'secret.txt'),join(root,'candidate.txt'));
    await mkdir(join(root,'directory'));
    await writeFile(join(root,'reference.txt'),'reference');
    const r = {path:'reference.txt',role:'reference',sha256:hash('reference')};
    const check = item => validateArtefacts(root,{revision:'PL-02-v0.2',artefacts:[item,r]});
    assert.ok((await check({path:'candidate.txt',role:'candidate',sha256:hash('synthetic')})).includes('unsafe resolved path: candidate.txt'));
    assert.ok((await check({path:'directory',role:'candidate',sha256:hash('synthetic')})).includes('not a regular file: directory'));
  } finally {
    await rm(root,{recursive:true,force:true});
    await rm(outside,{recursive:true,force:true});
  }
});
