import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

// Pure input adapter for native generation; never publishes or mixes roles.
export function nativeInputs(root=fileURLToPath(new URL('.',import.meta.url))) {
 const read=name=>readFileSync(resolve(root,name),'utf8');
 const manifest=JSON.parse(read('PL-02-V02-INTEGRATION-MANIFEST.json'));
 const agreement=read('PL-02-AGREEMENT-V02-DRAFT.md');
 const bytes=Buffer.from(agreement);
 const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
 if(blob!==manifest.agreement.blob || manifest.release!==false || manifest.candidate.referenceIncluded!==false) throw Error('Unpinned or non-draft input');
 const [intro,...pages]=agreement.split(/^<!-- proposed page \d+ -->\s*/m);
 if(pages.length!==8) throw Error('Unexpected page groups');
 const clauses=[...agreement.matchAll(/^## (\d{2}) · (.+)$/gm)].map(m=>({id:m[1],title:m[2]}));
 if(JSON.stringify(clauses)!==JSON.stringify(manifest.agreement.clauses)) throw Error('Clause mismatch');
 return {revision:manifest.revision,candidate:{intro,pages:pages.map(p=>p.replace(/^---\s*$/gm,'').trim()),rows:clauses.map(c=>({...c,risk:'',evidence:'',priority:'',amendment:'',fallback:''}))},reference:{documents:manifest.editorial.files.map(name=>({name,text:read(name)})),independentReview:false}};
}
