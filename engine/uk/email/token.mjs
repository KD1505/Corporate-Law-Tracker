// Sealed links. The address travels encrypted inside the link, so nothing is stored until it is confirmed.
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
const key = (secret, use) => Buffer.from(hkdfSync("sha256", secret, "corplawtracker-email", use, 32));

export function seal(secret, use, value) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(secret, use), iv);
  const body = Buffer.concat([c.update(JSON.stringify(value), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}
/** Returns null for anything altered, expired or made for another purpose. */
export function open(secret, use, token, now) {
  try {
    const raw = Buffer.from(String(token), "base64url");
    if (raw.length < 29) return null;
    const d = createDecipheriv("aes-256-gcm", key(secret, use), raw.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(raw.subarray(12, 28));
    const value = JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8"));
    return value.expires && value.expires <= now ? null : value;
  } catch { return null; }
}
