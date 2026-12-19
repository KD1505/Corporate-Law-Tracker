import test from 'node:test';
import assert from 'node:assert/strict';
import {mountWorkspace} from './pl05-workspace-view.mjs';

function fixture(){
 const doc={createElement(tag){return new Element(tag);}};
 class Element {
  constructor(tag){this.tag=tag;this.ownerDocument=doc;this.children=[];this.events={};this.dataset={};this.value='';this.checked=false;}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  setAttribute(k,v){this[k]=v;}
  addEventListener(k,v){this.events[k]=v;}
  focus(){}
 }
 const root=new Element('div');
 const schema={project:'PL-05',revision:'selected-alder-meridian-draft-1',sections:[{id:'decision',label:'Decision',fields:['recommendation']}]};
 let value='initial',restores=0,imports=0;
 const workspace={snapshot:()=>({sections:{decision:{recommendation:value}}}),setField(s,k,v){if(v==='reject')throw Error('invalid');value=v;},restore(){restores++;},importJSON(){imports++;throw Error('invalid JSON');},save(){},exportJSON:()=>JSON.stringify({value}),exportCSV:()=>value};
 mountWorkspace(root,schema,workspace);
 const all=()=>{const out=[];function walk(n){out.push(n);n.children.forEach(walk);}walk(root);return out;};
 const button=t=>all().find(n=>n.tag==='button'&&n.textContent===t);
 return {all,button,get value(){return value;},get restores(){return restores;},get imports(){return imports;}};
}
test('rejected field edit restores last accepted value',()=>{
 const f=fixture(),field=f.all().find(n=>n.tag==='textarea'&&n.value==='initial');
 field.value='accepted';field.events.input();assert.equal(f.value,'accepted');
 field.value='reject';field.events.input();assert.equal(field.value,'accepted');assert.equal(f.value,'accepted');
});
test('replacement consent is consumed even after failed import',()=>{
 const f=fixture(),consent=f.all().find(n=>n.type==='checkbox');
 f.button('Restore saved draft').events.click();assert.equal(f.restores,0);
 consent.checked=true;f.button('Import JSON').events.click();assert.equal(f.imports,1);assert.equal(consent.checked,false);
 f.button('Restore saved draft').events.click();assert.equal(f.restores,0);
 consent.checked=true;f.button('Restore saved draft').events.click();assert.equal(f.restores,1);assert.equal(consent.checked,false);
});
