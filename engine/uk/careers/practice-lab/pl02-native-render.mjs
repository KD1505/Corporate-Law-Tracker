import {nativeInputs} from './pl02-native-inputs.mjs';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Explicit local output only. Requires python-docx and openpyxl.
// No publication, installation, or network access.
const target=process.argv[2];
if(!target) throw Error('Supply a new private output directory');
const git=(...args)=>{const r=spawnSync('git',args,{cwd:fileURLToPath(new URL('.',import.meta.url)),encoding:'utf8'});if(r.status!==0)throw Error('Git revision unavailable');return r.stdout.trim();};
// Records whether the pack was built from exactly the committed source, so a dirty build cannot pass as a tested one.
const inputs={...nativeInputs(),commit:{sha:git('rev-parse','HEAD'),clean:git('status','--porcelain','--','.','../../../../uk/careers/practice-lab')===''}};
const script=fileURLToPath(new URL('./pl02-native-render.py',import.meta.url));
const result=spawnSync('python3',[script,resolve(target)],{input:JSON.stringify(inputs),encoding:'utf8'});
if(result.error) throw result.error;
if(result.status!==0) throw Error(result.stderr || 'Native rendering failed');
console.log(result.stdout);
