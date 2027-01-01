import {createWorkspace} from './controller.mjs';
import {storageKey} from './storage.mjs';
import {progress} from './progress.mjs';
import {calculate, formatResult} from './arithmetic.mjs';
import {label, reportDocument, workbookFile} from './deliverables.mjs';
import {WORD, EXCEL} from './office.mjs';

const el = (tag, props = {}, ...children) => { const n = Object.assign(document.createElement(tag), props); n.append(...children); return n; };
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export function mountLab(schema, root = document) {
  const $ = id => root.getElementById(id);
  let storage = null;
  try { storage = window.localStorage; } catch { /* Reported by the first save. */ }
  storage ??= {getItem() { return null; }, setItem() { throw Error('blocked'); }, removeItem() { throw Error('blocked'); }};
  const key = storageKey(schema), workspace = createWorkspace(schema, storage);
  let timer = 0, dirty = false, paused = false, nextId = 0;

  const say = text => { $('lab-status').textContent = text; };
  const notice = (text, ...actions) => {
    const box = $('lab-notice');
    box.replaceChildren(...(text ? [el('p', {textContent: text}), ...actions.map(([name, fn]) => { const b = el('button', {type: 'button', className: 'secondary', textContent: name}); b.addEventListener('click', fn); return b; })] : []));
    box.hidden = !text;
  };
  const save = () => {
    clearTimeout(timer);
    if (!dirty || paused) return;
    try { workspace.save(); dirty = false; say('Saved in this browser.'); }
    catch { say('This browser is not saving your work. Download a backup before you leave.'); }
  };
  const changed = () => { dirty = true; say('Saving…'); clearTimeout(timer); timer = setTimeout(save, 400); showProgress(); };
  addEventListener('pagehide', save);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });

  const download = (name, type, content) => {
    const url = URL.createObjectURL(new Blob([content], {type})), a = el('a', {href: url, download: name});
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 10000);
  };
  const filename = suffix => schema.project.toLowerCase() + '-' + suffix;

  function showProgress() {
    const p = progress(schema, workspace.snapshot());
    $('lab-progress').textContent = `${p.started} of ${p.sections.length} sections started.`;
    for (const s of p.sections) $('state-' + s.id).textContent = s.state;
    $('lab-uncited').textContent = p.uncited.length ? 'Evidence you have not cited yet: ' + p.uncited.join(', ') + '.' : 'You have cited every evidence item.';
  }

  function control(section, name, value, change) {
    const id = 'f' + nextId++, options = section.options?.[name];
    const input = options ? el('select', {id}, ...['', ...options].map(o => el('option', {value: o, textContent: o || 'Choose'}))) : el('textarea', {id, rows: section.columns ? 2 : 6, maxLength: 20000});
    input.value = value;
    input.dataset.field = name;
    input.addEventListener('input', () => { change(input.value); changed(); });
    const box = el('div', {className: 'lab-field'}, el('label', {htmlFor: id, textContent: label(name)}), input);
    if (section.calculate?.from === name) {
      const hint = el('p', {className: 'meta', id: id + '-hint', textContent: 'Type the sum, for example (1200 + 300) / 12. The result fills in for you.'});
      input.setAttribute('aria-describedby', hint.id); box.append(hint);
    }
    return box;
  }

  function wireSum(section, row, group) {
    if (!section.calculate) return;
    const find = name => [...group.querySelectorAll('[data-field]')].find(n => n.dataset.field === name);
    const from = find(section.calculate.from), to = find(section.calculate.to), column = section.columns.indexOf(section.calculate.to);
    const refresh = write => {
      const sum = calculate(from.value);
      const wasAutomatic = to.readOnly;
      to.readOnly = !!sum;
      if (sum) to.value = formatResult(sum.value); else if (wasAutomatic) to.value = '';
      if (write && (sum || wasAutomatic)) workspace.setCell(section.id, row, column, to.value);
    };
    // Runs before the shared change handler schedules the save, so both values are stored together.
    from.addEventListener('input', () => { refresh(true); showProgress(); });
    refresh(false);
  }

  function renderSection(section) {
    const holder = $('body-' + section.id), value = workspace.snapshot().sections[section.id];
    holder.replaceChildren();
    if (section.fields) {
      for (const name of section.fields) holder.append(control(section, name, value[name], v => workspace.setField(section.id, name, v)));
      return;
    }
    value.forEach((row, i) => {
      const title = section.rowLabel + ' ' + (i + 1), group = el('fieldset', {className: 'lab-row'}, el('legend', {textContent: title}));
      const grid = el('div', {className: 'lab-grid'});
      section.columns.forEach((name, j) => grid.append(control(section, name, row[j], v => workspace.setCell(section.id, i, j, v))));
      const remove = el('button', {type: 'button', className: 'secondary', textContent: 'Remove ' + title.toLowerCase()});
      remove.addEventListener('click', () => {
        const before = workspace.snapshot();
        workspace.removeRow(section.id, i); renderSection(section); changed();
        offerUndo(title + ' removed.', before);
        ($('lab-notice').querySelector('button') ?? $('add-' + section.id)).focus();
      });
      group.append(grid, remove); holder.append(group);
      wireSum(section, i, group);
    });
  }
  const renderAll = () => { for (const s of schema.sections) renderSection(s); showProgress(); };
  const offerUndo = (text, before) => notice(text, ['Undo', () => { workspace.replaceWith(before); renderAll(); changed(); notice(''); say('Change undone.'); $('workspace').focus(); }], ['Dismiss', () => { notice(''); $('workspace').focus(); }]);

  for (const section of schema.sections.filter(s => s.columns)) $('add-' + section.id).addEventListener('click', () => {
    if (workspace.snapshot().sections[section.id].length >= 200) { say('This section is full at 200 rows.'); return; }
    workspace.addRow(section.id); renderSection(section); changed();
    $('body-' + section.id).lastElementChild.querySelector('textarea, select').focus();
  });

  // Load. Unreadable saved work is kept, never overwritten silently.
  try { workspace.restore(true); say(storage.getItem(key) === null ? 'Your work saves in this browser as you type.' : 'Your saved work is loaded.'); }
  catch {
    let raw = null;
    try { raw = storage.getItem(key); } catch { /* Storage is blocked. */ }
    if (raw === null) say('This browser is not saving your work. Download a backup before you leave.');
    else {
      paused = true;
      say('Saving is paused.');
      notice('Your saved work could not be read. Download a copy, then start again.', ['Download the unreadable copy', () => download(filename('unreadable-draft.txt'), 'text/plain', raw)], ['Start again', () => { paused = false; notice(''); changed(); $('workspace').focus(); }]);
    }
  }
  renderAll();

  addEventListener('storage', e => {
    if (e.key !== key && e.key !== null) return;
    if (!dirty && e.newValue) { try { workspace.restore(true); renderAll(); say('Updated from another tab.'); return; } catch { /* Offer the choice below. */ } }
    paused = true;
    clearTimeout(timer);
    say('Saving is paused.');
    notice('This exercise was changed in another tab.', ['Use the other version', () => { try { if (e.newValue) workspace.importJSON(e.newValue, true); else workspace.clear(); dirty = false; paused = false; renderAll(); notice(''); say('Updated from another tab.'); } catch { say('The other version could not be read. Your work here is unchanged.'); } }], ['Keep this version', () => { paused = false; notice(''); changed(); }]);
  });

  $('export-report').addEventListener('click', () => { download(filename('report.docx'), WORD, reportDocument(schema, workspace.snapshot())); say('Word report downloaded.'); });
  $('export-workbook').addEventListener('click', () => { download(filename('workbook.xlsx'), EXCEL, workbookFile(schema, workspace.snapshot())); say('Excel workbook downloaded.'); });
  $('export-backup').addEventListener('click', () => { download(filename('backup.json'), 'application/json', workspace.exportJSON()); say('Backup downloaded.'); });
  $('restore').addEventListener('change', async e => {
    const input = e.target, file = input.files?.[0];
    if (!file) return;
    const before = workspace.snapshot();
    try {
      if (file.size > 2000000) throw Error('size');
      const raw = await file.text();
      workspace.importJSON(raw, true); renderAll(); changed();
      offerUndo('Backup restored. It replaced what was here.', before);
    } catch { say('That file is not a backup of this version of the exercise. Your work is unchanged.'); }
    finally { input.value = ''; }
  });
  $('clear').addEventListener('click', () => {
    const before = workspace.snapshot();
    workspace.clear(); renderAll(); changed();
    offerUndo('Your work was cleared.', before);
    $('lab-notice').querySelector('button').focus();
  });

  const dialog = $('evidence-dialog');
  for (const link of root.querySelectorAll('[data-evidence]')) link.addEventListener('click', () => {
    const item = $(slug(link.dataset.evidence));
    $('evidence-title').textContent = item.querySelector('h3').textContent;
    $('evidence-text').replaceChildren(...[...item.children].slice(1).map(n => n.cloneNode(true)));
    dialog.showModal();
  });
  $('evidence-close').addEventListener('click', () => dialog.close());
}

const data = globalThis.document?.getElementById('lab-schema');
if (data) mountLab(JSON.parse(data.textContent));
