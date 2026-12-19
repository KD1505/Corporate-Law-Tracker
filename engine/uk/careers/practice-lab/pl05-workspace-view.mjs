// Draft-only accessible DOM adapter; caller supplies the selected schema and controller.
export function mountWorkspace(root,schema,workspace) {
  if(schema.project!=='PL-05'||schema.revision!=='selected-alder-meridian-draft-1') throw Error('Wrong scenario');
  const doc=root.ownerDocument;
  const el=(tag,text)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
  const status=el('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const body=el('div');
  const controls=el('div');
  const consent=el('input');consent.type='checkbox';
  const consentLabel=el('label','Allow replacement of my current draft ');consentLabel.append(consent);
  const input=el('textarea');input.setAttribute('aria-label','Paste draft JSON');input.maxLength=2000000;
  const output=el('textarea');output.readOnly=true;output.setAttribute('aria-label','Exported draft');
  function act(fn){try{fn();status.textContent='Action completed.';}catch(e){status.textContent='Action failed. Your working draft is preserved.';}}
  function button(label,fn){const b=el('button',label);b.type='button';b.addEventListener('click',()=>act(fn));return b;}
  function field(label,value,change){const l=el('label',label+' ');const t=el('textarea');t.value=value;t.maxLength=20000;t.rows=2;let accepted=value;t.addEventListener('input',()=>act(()=>{try{change(t.value);accepted=t.value;}catch(e){t.value=accepted;throw e;}}));l.append(t);return l;}
  function render(){
    const draft=workspace.snapshot();body.replaceChildren();
    for(const s of schema.sections){
      const group=el('fieldset');group.append(el('legend',s.label));
      if(s.columns){
        draft.sections[s.id].forEach((row,i)=>{
          const rowGroup=el('fieldset');rowGroup.append(el('legend','Row '+(i+1)));
          s.columns.forEach((key,j)=>rowGroup.append(field(key,row[j],v=>workspace.setCell(s.id,i,j,v))));
          rowGroup.append(button('Remove row '+(i+1),()=>{workspace.removeRow(s.id,i);render();body.querySelector('[data-add="'+s.id+'"]').focus();}));group.append(rowGroup);
        });
        const add=button('Add row',()=>{workspace.addRow(s.id);render();body.querySelector('[data-add="'+s.id+'"]').focus();});add.dataset.add=s.id;group.append(add);
      }else for(const key of s.fields)group.append(field(key,draft.sections[s.id][key],v=>workspace.setField(s.id,key,v)));
      group.append(button('Export '+s.label+' CSV',()=>{output.value=workspace.exportCSV(s.id);output.focus();}));body.append(group);
    }
  }
  function replace(fn){if(!consent.checked)throw Error('Consent required');try{fn();render();}finally{consent.checked=false;}}
  controls.append(button('Save locally',()=>workspace.save()),consentLabel,button('Restore saved draft',()=>replace(()=>workspace.restore(true))),input,button('Import JSON',()=>replace(()=>workspace.importJSON(input.value,true))),button('Export JSON',()=>{output.value=workspace.exportJSON();output.focus();}),output);
  root.replaceChildren(el('p','Draft exercise. Fictional information only. Local storage is not encrypted. No public portfolio submission.'),status,controls,body);render();
}
