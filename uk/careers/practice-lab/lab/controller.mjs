// Practice Lab workspace controller. No network, DOM, or automatic persistence.
import {validateDraft,restoreDraft} from './validation.mjs';
import {emptyDraft,saveLocal,loadLocal,exportSection} from './storage.mjs';
export function createWorkspace(schema,storage) {
  let draft=emptyDraft(schema);
  const snapshot=()=>validateDraft(schema,draft);
  const replace=next=>{draft=validateDraft(schema,next);return snapshot();};
  const section=id=>{const s=schema.sections.find(x=>x.id===id);if(!s)throw Error('Unknown section');return s;};
  return {
    snapshot,
    setField(id,key,value){const s=section(id);if(!s.fields?.includes(key))throw Error('Unknown field');const next=snapshot();next.sections[id][key]=value;return replace(next);},
    addRow(id){const s=section(id);if(!s.columns)throw Error('Not a table');const next=snapshot();next.sections[id].push(s.columns.map(()=>''));return replace(next);},
    setCell(id,row,column,value){const s=section(id);const next=snapshot();if(!s.columns||!Number.isInteger(row)||row<0||row>=next.sections[id].length||!Number.isInteger(column)||column<0||column>=s.columns.length)throw Error('Invalid cell position');next.sections[id][row][column]=value;return replace(next);},
    removeRow(id,row){const s=section(id);const next=snapshot();if(!s.columns||!Number.isInteger(row)||row<0||row>=next.sections[id].length)throw Error('Invalid row position');next.sections[id].splice(row,1);return replace(next);},
    clear(){return replace(emptyDraft(schema));},
    replaceWith(next){return replace(next);},
    save(){saveLocal(schema,draft,storage);},
    restore(consent){return replace(loadLocal(schema,draft,storage,consent));},
    importJSON(raw,consent){return replace(restoreDraft(schema,draft,raw,consent));},
    exportJSON(){return JSON.stringify(snapshot(),null,2);},
    exportCSV(id){return exportSection(schema,draft,id);}
  };
}
