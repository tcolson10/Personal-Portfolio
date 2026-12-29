import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');
export const sha256 = (s) => createHash('sha256').update(s).digest('hex');
export function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  return timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
}
function key(b64) {
  const k = Buffer.from(b64 || '', 'base64');
  if (k.length !== 32) throw new Error('TOKEN_ENCRYPTION_KEY must be 32 bytes, base64 encoded');
  return k;
}
/** AES-256-GCM. `context` is bound as associated data, so a value can't be moved to another row. */
export function encrypt(plain, config, context) {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(config.encryptionKey), iv);
  c.setAAD(Buffer.from(context));
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return ['v1', iv, c.getAuthTag(), body].map((x) => (typeof x === 'string' ? x : x.toString('base64url'))).join('.');
}
export function decrypt(value, config, context) {
  const [v, iv, tag, body] = String(value).split('.');
  if (v !== 'v1') throw new Error('Unknown ciphertext version');
  let last;
  for (const k of [config.encryptionKey, config.previousEncryptionKey].filter(Boolean)) {
    try {
      const d = createDecipheriv('aes-256-gcm', key(k), Buffer.from(iv, 'base64url'));
      d.setAAD(Buffer.from(context));
      d.setAuthTag(Buffer.from(tag, 'base64url'));
      return Buffer.concat([d.update(Buffer.from(body, 'base64url')), d.final()]).toString('utf8');
    } catch (e) { last = e; }
  }
  throw last;
}
