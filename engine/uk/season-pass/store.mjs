// Private storage. Paid pack text, buyers and sign-in tokens live here and never in the public repository.
// Both stores offer the same five operations, so every rule in access.mjs is tested against the same contract.
export class MemoryStore {
  constructor(now = () => Date.now()) { this.map = new Map(); this.now = now; }
  #live(key) {
    const row = this.map.get(key);
    if (row && row.expires && row.expires <= this.now()) { this.map.delete(key); return undefined; }
    return row;
  }
  async getRaw(key) { return this.#live(key)?.value ?? null; }
  async setRaw(key, value, ttlSeconds) { this.map.set(key, { value, expires: ttlSeconds ? this.now() + ttlSeconds * 1000 : 0 }); }
  async compareAndSet(key, before, after, ttlSeconds) {
    if ((this.#live(key)?.value ?? null) !== before) return false;
    await this.setRaw(key, after, ttlSeconds); return true;
  }
  async take(key) { const value = await this.getRaw(key); this.map.delete(key); return value; }
  async keys(prefix) { return [...this.map.keys()].filter(k => k.startsWith(prefix) && this.#live(k)); }
}

/** Redis over HTTPS (the Upstash REST format), so the site needs no database library. */
export class RedisRestStore {
  constructor({ url, token, fetchImpl = fetch }) {
    if (!url || !token) throw new Error('Private store is not configured');
    Object.assign(this, { url, token, fetchImpl });
  }
  async command(...parts) {
    const r = await this.fetchImpl(this.url, { method: 'POST', headers: { authorization: `Bearer ${this.token}`, 'content-type': 'application/json' }, body: JSON.stringify(parts.map(String)) });
    if (!r.ok) throw new Error(`Private store returned ${r.status}`);
    const body = await r.json();
    if (body.error) throw new Error('Private store rejected a command');
    return body.result;
  }
  getRaw(key) { return this.command('GET', key); }
  setRaw(key, value, ttl) { return ttl ? this.command('SET', key, value, 'EX', Math.ceil(ttl)) : this.command('SET', key, value); }
  async compareAndSet(key, before, after, ttl) {
    const script = "local v=redis.call('GET',KEYS[1]); if (ARGV[1]=='0' and v) or (ARGV[1]=='1' and v~=ARGV[2]) then return 0 end; if ARGV[4]~='0' then redis.call('SET',KEYS[1],ARGV[3],'EX',ARGV[4]) else redis.call('SET',KEYS[1],ARGV[3]) end; return 1";
    return Number(await this.command('EVAL', script, 1, key, before === null ? 0 : 1, before ?? '', after, Math.ceil(ttl || 0))) === 1;
  }
  take(key) { return this.command('GETDEL', key); }
  async keys(prefix) {
    const found = new Set(); let cursor = '0';
    do { const [next, batch] = await this.command('SCAN', cursor, 'MATCH', `${prefix}*`, 'COUNT', 200); cursor = String(next); batch.forEach(k => found.add(k)); } while (cursor !== '0');
    return [...found];
  }
}

export const readJson = async (store, key) => { const raw = await store.getRaw(key); return raw === null || raw === undefined ? null : JSON.parse(raw); };
export const writeJson = (store, key, value, ttl) => store.setRaw(key, JSON.stringify(value), ttl);

/** Change one record safely when two requests arrive together. Return undefined from `change` to leave it alone. */
export async function update(store, key, change, ttl) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const raw = await store.getRaw(key) ?? null;
    const next = await change(raw === null ? null : JSON.parse(raw));
    if (next === undefined) return raw === null ? null : JSON.parse(raw);
    if (await store.compareAndSet(key, raw, JSON.stringify(next), ttl)) return next;
  }
  throw new Error('The record is busy');
}
