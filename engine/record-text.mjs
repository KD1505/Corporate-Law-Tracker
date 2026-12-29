// What may be published from machine-written text about an exchange filing. The model saw
// a filing's title, not the filing, so its legal commentary, statute lists and deal
// structure are not evidence. The stored record is left as it is; only the published copy
// is held back. Used by quality.mjs.
const MACHINE_ID = /^(?:nse|bse)-/i;

// Search-citation tags and HTML that a model left inside its text.
export function withoutTags(value) {
  if (typeof value === "string") return value.replace(/<\/?cite\b[^>]*>/gi, "").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
  if (Array.isArray(value)) return value.map(withoutTags);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, withoutTags(v)]));
  return value;
}
const plain = (s) => (typeof s === "string" ? s.replace(/<\/?[a-z][^>]*>/gi, "").trim() : s);
export function cleanText(d) {
  const out = withoutTags(d);
  for (const k of ["headline", "value", "parties"]) if (k in out) out[k] = plain(out[k]);
  return out;
}

const COMMENTARY = /\b(?:indicat(?:es|ing)|signal(?:s|ling|ing)?|suggest(?:s|ing)?|impl(?:y|ies|ying)|likely|presumably|appears?|may|might|could|would|should|must|typically|commonly|generally|usually|necessitat\w+|requir(?:es|ing) (?:review|cross|verif|examination)|(?:to|must|should) be (?:verified|confirmed|extracted|reviewed)|cross-referenc\w+|marks|statutory (?:precursor|resolution process)|which triggers|remains? confidential|rights issues (?:are|preserve)|feature permits|mandated under|rather than an? |critical|mandatory (?:step|governance)|tier-ii|potentially|positioned itself|or positioned|condition precedent|triggering|thereby|allows? (?:existing|qualified|the company)|(?:is|are) governed by|under the (?:IBC|Insolvency and Bankruptcy Code)[^.]{0,20}, (?:the|a)|have been vested|next (?:stage|step)s?)\b/i;
const TAIL = /,\s*(?:(?:thereby|potentially|formally)\s+)?(?:signall?ing|indicating|marking|positioning|triggering|reflecting|suggesting|demonstrating|implying|necessitating|underscoring|highlighting|evidencing)\b[^.]*?(?=<\/b>|\.(?:\s|$|<)|$)/gi;
export const sentences = (s) => String(s || "").split(/(?<=[.!?](?:<\/b>)?)\s+(?=[A-Z<"“₹])/)
  // Abbreviations are not sentence ends.
  .reduce((a, x) => (a.length && /\b(?:Ltd|Pvt|Pte|Corp|A\.G|L\.P|Rs|Reg|Regs|No|Nos|Dr|Mr|Mrs|Ms|M\/s|Co|St|vs|w\.e\.f|i\.e|e\.g|Inc|Sec|Dt)\.$/.test(a[a.length - 1]) ? [...a.slice(0, -1), a[a.length - 1] + " " + x] : [...a, x]), []);
export function factualText(s) {
  return sentences(s).map((x) => x.replace(TAIL, "")).filter((x) => !COMMENTARY.test(x)).join(" ").trim();
}
// Steps with no date are the model's forecast of what usually happens next.
export const datedSteps = (timeline) => (Array.isArray(timeline) ? timeline : [])
  .filter((t) => /\b\d{4}\b/.test(t?.d || "") && !/expected|estimated|approx/i.test(t.d) && !/\b(?:expected|typically|likely|anticipated)\b/i.test(t.t || ""))
  .map((t) => ({ ...t, t: String(t.t || "").replace(TAIL, "") }));
export const SUMMARY_NOTE = "Written by software from the title of an exchange filing, not from the document itself. Read the linked filing before relying on it.";
export function withoutCommentary(d) {
  if (!MACHINE_ID.test(d?.id || "") || d.enrichTier === "deep" || d.transaction || d.editoriallyReviewed) return d;
  if (!d.implication && !d.framework?.length && !Object.keys(d.structure || {}).length) return d;
  const { implication, framework, structure, ...out } = d;
  const sum = factualText(d.sum), detail = factualText(d.detail), head = plain(d.headline).replace(/\.?$/, ".");
  out.sum = sum || detail || head;
  out.detail = detail || plain(sum) || head;
  out.framework = [];
  out.timeline = datedSteps(d.timeline);
  out.editorialCautions = [...(d.editorialCautions || []), SUMMARY_NOTE];
  out.withheld = "commentary";
  return out;
}

// A filing whose whole text is "has informed the Exchange about <its own category>".
const STOP = new Set("a an the of for in on to and or its with by from under pursuant regarding about update updates general intimation disclosure announcement company limited ltd exchange informed has have been is xbrl regulation regulations sebi lodr listing copy information including agreement acquire sub unit units division divisions subsidiary scheme sale disposal".split(" "));
const words = (s) => String(s || "").toLowerCase().replace(/&amp;/g, "&").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
const stem = (w) => w.replace(/(?:ations?|ments?|ions?|al|s)$/, "");
export function namesOnlyItsLabel(d) {
  if (!MACHINE_ID.test(d?.id || "")) return false;
  const text = plain(d.detail || d.sum || "");
  const said = text.match(/(?:informed|intimated|intimates) the Exchange\s*(?:about|regarding|that|of|on|for)?\s*(.*)$/is);
  if (!said || text.length > 400) return false;
  const known = new Set([...words(d.headline), ...words(d.parties)].map(stem));
  return words(said[1]).every((w) => STOP.has(w) || known.has(stem(w)));
}
// Housekeeping filed under a deal category.
export function isHousekeeping(d) {
  const t = plain(`${d.headline}. ${d.detail || d.sum || ""}`);
  return MACHINE_ID.test(d?.id || "") && /trading window clos|website updat|regulation 74\s*\(\s*5\s*\)|(?:timely )?(?:interest payment|payment of interest)|debenture interest|compliances? for the quarter/i.test(t)
    && !/default|allot|acqui(?:re|sition)|resolution plan (?:has been )?approved/i.test(t);
}
