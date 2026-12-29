// Evaluates plain arithmetic typed by the candidate. No eval, names or functions, so it is safe to reuse in a spreadsheet formula.
const tokenise = text => {
  const clean = text.replace(/[×x]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/[£,\s]/g, '');
  if (!clean || clean.length > 200 || !/^[\d.+\-*/()%]+$/.test(clean)) return null;
  const tokens = clean.match(/\d+(?:\.\d+)?|\.\d+|[+\-*/()%]/g);
  return tokens && tokens.join('') === clean ? tokens : null;
};
export function calculate(text) {
  const tokens = tokenise(String(text ?? '').replace(/^\s*=/, ''));
  if (!tokens) return null;
  let at = 0;
  const fail = () => { throw Error('Not arithmetic'); };
  const primary = () => {
    const token = tokens[at++];
    let value;
    if (token === '-') return -primary();
    if (token === '(') { value = sum(); if (tokens[at++] !== ')') fail(); }
    else if (token !== undefined && /^[\d.]/.test(token)) value = Number(token);
    else fail();
    while (tokens[at] === '%') { at++; value /= 100; }
    return value;
  };
  const product = () => { let v = primary(); while (tokens[at] === '*' || tokens[at] === '/') v = tokens[at++] === '*' ? v * primary() : v / primary(); return v; };
  const sum = () => { let v = product(); while (tokens[at] === '+' || tokens[at] === '-') v = tokens[at++] === '+' ? v + product() : v - product(); return v; };
  try {
    const value = sum();
    if (at !== tokens.length || !Number.isFinite(value) || !tokens.some(t => /[+\-*/%]/.test(t))) return null;
    return {value: Number(value.toPrecision(12)), formula: tokens.join('')};
  } catch { return null; }
}
export const formatResult = value => new Intl.NumberFormat('en-GB', {maximumFractionDigits: 6}).format(value);
