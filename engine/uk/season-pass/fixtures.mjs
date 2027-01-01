import { loadSample } from './app.mjs';
/** Made-up paid packs for tests. Real paid text must never be added to this repository. */
export const testPack = (n, status = 'reviewed') => {
  const p = structuredClone(loadSample());
  return Object.assign(p, { access: 'paid', status, firm: { id: `test-firm-${n}`, name: `Test Firm ${n}` }, summary: `PRIVATE-MARKER-${n}` });
};
export const testPacks = (count = 10, status) => Array.from({ length: count }, (_, i) => testPack(i + 1, status));
