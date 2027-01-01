// Word-level comparison used for tracked changes.
export function redline(before, after) {
  const split = s => s.match(/\s+|[^\s]+/g) ?? [];
  const a = split(before), b = split(after), n = a.length, m = b.length;
  const width = m + 1, table = new Uint16Array((n + 1) * width);
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    table[i * width + j] = a[i] === b[j] ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);
  const out = [];
  const push = (type, text) => { const last = out.at(-1); if (last?.type === type) last.text += text; else out.push({type, text}); };
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { push('same', a[i]); i++; j++; }
    else if (j >= m || (i < n && table[(i + 1) * width + j] >= table[i * width + j + 1])) push('delete', a[i++]);
    else push('insert', b[j++]);
  }
  return out;
}
