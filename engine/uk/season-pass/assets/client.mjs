import { countdown, changesSince, isoDay } from './plan.mjs';

const pack = JSON.parse(document.getElementById('pack-key').textContent).id;
const KEY = `clt-pass-${pack}`;
let saved = {};
try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private browsing: everything still works, but nothing is remembered */ }
const keep = change => { Object.assign(saved, change); try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* see above */ } };
const el = (tag, text) => { const e = document.createElement(tag); if (text) e.textContent = text; return e; };
const nice = iso => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(iso));
const now = new Date(), today = isoDay(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
document.querySelectorAll('[data-needs-js]').forEach(e => { e.hidden = false; });

const interview = document.getElementById('interview-date'), out = document.getElementById('plan-out');
interview.min = today; interview.value = saved.interview || '';
function drawPlan() {
  out.replaceChildren();
  if (!interview.value) { out.append(el('p', 'Choose your interview date to see what to do each day.')); return; }
  const plan = countdown(today, interview.value);
  if (plan.state === 'past') { out.append(el('p', 'That date has passed. Choose your next interview date.')); return; }
  if (plan.state === 'invalid') return;
  out.append(el('p', plan.left === 0 ? 'Your interview is today. Do the short version.' : plan.left === 1 ? 'Your interview is tomorrow. Do the short version.' : `${plan.left} days to go.`));
  const done = new Set(saved.done || []);
  for (const day of plan.days) {
    out.append(el('h3', `${day.date === today ? 'Today, ' : ''}${nice(day.date)} (${day.steps.reduce((n, s) => n + s.minutes, 0)} minutes)`));
    for (const step of day.steps) {
      const label = el('label'), box = el('input'); label.className = 'check'; box.type = 'checkbox'; box.checked = done.has(step.id);
      box.addEventListener('change', () => { box.checked ? done.add(step.id) : done.delete(step.id); keep({ done: [...done] }); });
      label.append(box, el('span', `${step.text} (${step.minutes} min)`)); out.append(label);
    }
  }
}
interview.addEventListener('change', () => { keep({ interview: interview.value }); drawPlan(); });
drawPlan();

const applied = document.getElementById('applied-date'), boxes = [...document.querySelectorAll('[name=mentioned]')], rows = [...document.querySelectorAll('#changes li')];
applied.max = today; applied.value = saved.applied || ''; boxes.forEach(b => { b.checked = (saved.mentioned || []).includes(b.value); });
function drawChanges() {
  const chosen = boxes.filter(b => b.checked).map(b => b.value);
  const keepRows = new Set(changesSince(rows.map(r => ({ row: r, date: r.dataset.date, mandate: r.dataset.mandate })), applied.value || '', chosen).map(c => c.row));
  rows.forEach(r => { r.hidden = !keepRows.has(r); });
  const n = keepRows.size;
  document.getElementById('changed-status').textContent = !applied.value ? 'Add the date you applied to see only newer developments.' : n ? `${n} ${n === 1 ? 'development' : 'developments'} since you applied. Update anything your application described differently.` : 'We have recorded nothing new on these deals since you applied. Check the main sources the evening before.';
}
[applied, ...boxes].forEach(e => e.addEventListener('change', () => { keep({ applied: applied.value, mentioned: boxes.filter(b => b.checked).map(b => b.value) }); drawChanges(); }));
drawChanges();

let stop = () => {};
document.querySelectorAll('[data-question]').forEach(q => {
  const id = q.dataset.question, notes = q.querySelector('textarea'), button = q.querySelector('[data-timer]'), clock = q.querySelector('[data-clock]'), score = q.querySelector('[data-score]'), marks = [...q.querySelectorAll('[data-marks]')];
  const mine = () => (saved.answers ||= {}, saved.answers[id] ||= {});
  notes.value = mine().notes || ''; notes.addEventListener('input', () => { mine().notes = notes.value; keep({}); });
  marks.forEach(b => { b.checked = (mine().marks || []).includes(b.value); });
  const total = () => { score.textContent = `${marks.filter(b => b.checked).reduce((n, b) => n + Number(b.dataset.marks), 0)} out of 10`; };
  marks.forEach(b => b.addEventListener('change', () => { mine().marks = marks.filter(x => x.checked).map(x => x.value); keep({}); total(); })); total();
  let end = 0, tick;
  const halt = text => { clearInterval(tick); tick = null; clock.textContent = text; button.textContent = 'Start two-minute timer'; };
  button.addEventListener('click', () => {
    if (tick) { halt(''); return; }
    stop(); stop = () => tick && halt(''); end = Date.now() + 120000; button.textContent = 'Stop timer';
    const draw = () => { const s = Math.ceil((end - Date.now()) / 1000); if (s <= 0) halt('Time is up. Finish your sentence, then mark yourself.'); else clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    draw(); tick = setInterval(draw, 250);
  });
});
