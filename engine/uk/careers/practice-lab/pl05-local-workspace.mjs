import {validateDraft,restoreDraft,csvCell} from './pl05-draft-validation.mjs';
export function emptyDraft(schema) {
  return validateDraft(schema,{project:schema.project,revision:schema.revision,sections:Object.fromEntries(schema.sections.map(s=>[s.id,s.columns?[]:Object.fromEntries(s.fields.map(k=>[k,'']))]))});
}
export function storageKey(schema) { return 'clt.practice-lab.'+schema.project+'.'+schema.revision; }
export function saveLocal(schema,draft,storage) {
  const raw=JSON.stringify(validateDraft(schema,draft));
  if(raw.length>2000000) throw Error('Draft exceeds restore limit');
  storage.setItem(storageKey(schema),raw);
}
export function loadLocal(schema,current,storage,consent) {
  if(consent!==true)return current;
  const raw=storage.getItem(storageKey(schema));
  return raw===null?current:restoreDraft(schema,current,raw,true);
}
export function exportSection(schema,draft,id) {
  const clean=validateDraft(schema,draft);
  const s=schema.sections.find(x=>x.id===id);
  if(!s)throw Error('Unknown section');
  const rows=s.columns?[s.columns,...clean.sections[id]]:[['field','value'],...s.fields.map(k=>[k,clean.sections[id][k]])];
  return [['project',schema.project],['revision',schema.revision],...rows].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
