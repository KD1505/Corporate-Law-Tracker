import { OFFER } from './config.mjs';

// Exchange announcement copies are kept out while the licence question is open.
const BLOCKED = [/(^|\.)londonstockexchange\.com$/, /(^|\.)investegate\.co\.uk$/, /(^|\.)lse\.co\.uk$/, /(^|\.)tradingview\.com$/, /(^|\.)stockopedia\.com$/];
const LABELS = new Set(['confirmed', 'analysis', 'not-disclosed']);
const words = t => String(t || '').trim().split(/\s+/).filter(Boolean).length;

/** Returns a list of problems. An empty list means the pack meets the published format. */
export function packProblems(p) {
  const bad = [], need = (ok, message) => { if (!ok) bad.push(message); };
  if (!p || typeof p !== 'object') return ['Not a pack'];
  need(p.schema === 1, 'Unknown format version');
  need(/^[a-z0-9-]+$/.test(p.firm?.id || '') && p.firm?.name, 'Firm id or name missing');
  need(['sample', 'paid'].includes(p.access), 'Access must be sample or paid');
  need(['draft', 'checked', 'reviewed'].includes(p.status), 'Unknown review status');
  need(/^\d{4}-\d\d-\d\d$/.test(p.lastChecked || ''), 'Date last checked missing');
  const sources = p.sources || {}, mandates = p.mandates || [], questions = p.questions || [];
  for (const [id, s] of Object.entries(sources)) {
    need(s.publisher && s.title && ['ogl', 'firm-page', 'issuer-page', 'news-report'].includes(s.rights), `Source ${id} is incomplete`);
    try { const u = new URL(s.url); need(u.protocol === 'https:', `Source ${id} is not https`); need(!BLOCKED.some(r => r.test(u.hostname)) && !/\/NSM\/RNS\//i.test(u.pathname), `Source ${id} is an exchange announcement copy`); }
    catch { bad.push(`Source ${id} has a bad address`); }
  }
  const cited = (x, where) => { need(sources[x.source], `${where} has no source`); need(x.locator, `${where} has no page or paragraph`); };
  const claim = (c, where) => { need(LABELS.has(c.label) && c.text, `${where} has no label or text`); if (c.label === 'confirmed') cited(c, where); };
  (p.interview || []).forEach((c, i) => claim(c, `Interview note ${i + 1}`));
  need(mandates.length >= OFFER.mandatesRequired, `Only ${mandates.length} mandates`);
  const ids = new Set(mandates.map(m => m.id));
  need(ids.size === mandates.length, 'Mandate ids repeat');
  for (const m of mandates) {
    need(m.id && m.title && m.client && m.role && m.status, `Mandate ${m.id} is incomplete`);
    need(words(m.commercialPoint) > 0 && words(m.commercialPoint) <= 120, `Mandate ${m.id} commercial point is ${words(m.commercialPoint)} words`);
    cited(m.value || {}, `Mandate ${m.id} value`);
    (m.claims || []).forEach((c, i) => claim(c, `Mandate ${m.id} claim ${i + 1}`));
    need((m.claims || []).some(c => c.label === 'confirmed'), `Mandate ${m.id} has no confirmed claim`);
    need((m.dontSay || []).length, `Mandate ${m.id} has nothing to avoid saying`);
  }
  need(questions.length >= OFFER.questionsRequired, `Only ${questions.length} questions`);
  need(new Set(questions.map(q => q.id)).size === questions.length, 'Question ids repeat');
  for (const q of questions) {
    need(q.question && q.tests && q.trap && q.followUp && (q.outline || []).length >= 3, `Question ${q.id} is incomplete`);
    need((q.marking || []).reduce((n, m) => n + m.marks, 0) === 10, `Question ${q.id} marks do not add up to 10`);
    need(!q.mandate || ids.has(q.mandate), `Question ${q.id} names an unknown mandate`);
  }
  for (const [i, e] of (p.events || []).entries()) { cited(e, `Event ${i + 1}`); need(e.when && e.text && e.checked, `Event ${i + 1} is incomplete`); }
  for (const [i, c] of (p.changes || []).entries()) { cited(c, `Change ${i + 1}`); need(/^\d{4}-\d\d-\d\d$/.test(c.date || '') && ids.has(c.mandate) && c.text, `Change ${i + 1} is incomplete`); }
  return bad;
}
