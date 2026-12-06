import { createHash, createPublicKey, type KeyObject } from 'node:crypto';
import { Failure } from './errors.js';

// Probe native AKP import once; older Node runtimes keep their Ed25519 behavior.
export const supportsMlDsa44 = (() => {
  try {
    const key = createPublicKey({
      key: { kty: 'AKP', alg: 'ML-DSA-44', pub: Buffer.alloc(1312).toString('base64url') },
      format: 'jwk',
    });
    // Node 22 type definitions predate ML-DSA KeyType values.
    return String(key.asymmetricKeyType) === 'ml-dsa-44';
  } catch {
    return false;
  }
})();

export interface PublicKeyRecord {
  algorithm: 'ed25519' | 'ml-dsa-44';
  key: KeyObject;
  thumbprint: string;
  kid?: string;
  nbf?: number;
  exp?: number;
}
type Jwk = Record<string, unknown>;
const keyRules: Array<(key: Jwk) => boolean> = [
  (k) => k.use === undefined || k.use === 'sig',
  (k) => k.key_ops === undefined || (Array.isArray(k.key_ops) && k.key_ops.includes('verify')),
  (k) => k.kid === undefined || (typeof k.kid === 'string' && k.kid.length > 0),
  (k) => k.nbf === undefined || Number.isSafeInteger(k.nbf),
  (k) => k.exp === undefined || Number.isSafeInteger(k.exp),
];
function canonicalPublicBytes(value: unknown, length: number): value is string {
  return (
    typeof value === 'string' &&
    value.length === Math.ceil((length * 8) / 6) &&
    /^[A-Za-z0-9_-]+$/.test(value) &&
    Buffer.from(value, 'base64url').length === length &&
    Buffer.from(value, 'base64url').toString('base64url') === value
  );
}
export function activeKey(key: PublicKeyRecord, now: number): boolean {
  return (key.nbf === undefined || now >= key.nbf) && (key.exp === undefined || now < key.exp);
}
export function publicKeys(
  data: unknown,
  now?: number,
  allowKidAlias = false,
): Map<string, PublicKeyRecord> {
  const keys = (data as { keys?: unknown[] })?.keys;
  if (!Array.isArray(keys) || keys.length > 32) throw new Failure('invalid_directory', true);
  const result = new Map<string, PublicKeyRecord>();
  for (const value of keys) {
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new Failure('invalid_directory', true);
    const k = value as Jwk;
    if ('d' in k || (k.kty === 'AKP' && 'priv' in k)) throw new Failure('private_jwk', true);
    if (!keyRules.every((rule) => rule(k))) continue;
    let algorithm: PublicKeyRecord['algorithm'];
    let jwk;
    if (
      k.kty === 'OKP' &&
      k.crv === 'Ed25519' &&
      (k.alg === undefined || k.alg === 'EdDSA' || k.alg === 'Ed25519') &&
      canonicalPublicBytes(k.x, 32)
    ) {
      algorithm = 'ed25519';
      jwk = { crv: 'Ed25519', kty: 'OKP', x: k.x };
    } else if (
      supportsMlDsa44 &&
      k.kty === 'AKP' &&
      k.alg === 'ML-DSA-44' &&
      canonicalPublicBytes(k.pub, 1312)
    ) {
      algorithm = 'ml-dsa-44';
      // RFC 9964 section 6: lexicographic required-member order.
      jwk = { alg: 'ML-DSA-44', kty: 'AKP', pub: k.pub };
    } else continue;
    let key: KeyObject;
    try {
      key = createPublicKey({ key: jwk, format: 'jwk' });
    } catch {
      continue;
    }
    const thumbprint = createHash('sha256').update(JSON.stringify(jwk)).digest('base64url');
    const record: PublicKeyRecord = {
      key,
      algorithm,
      thumbprint,
      kid: k.kid as string | undefined,
      nbf: k.nbf as number | undefined,
      exp: k.exp as number | undefined,
    };
    for (const id of new Set(
      [thumbprint, ...(allowKidAlias ? [record.kid] : [])].filter((v): v is string => !!v),
    )) {
      if (result.has(id)) throw new Failure('ambiguous_keyid', true);
      result.set(id, record);
    }
  }
  if (now !== undefined)
    for (const [id, record] of result) if (!activeKey(record, now)) result.delete(id);
  return result;
}

export function withKidAliases(
  keys: Map<string, PublicKeyRecord>,
  allowed: boolean,
): Map<string, PublicKeyRecord> {
  if (!allowed) return keys;
  const result = new Map(keys);
  for (const key of keys.values()) {
    if (!key.kid || key.kid === key.thumbprint) continue;
    if (result.has(key.kid) && result.get(key.kid) !== key)
      throw new Failure('ambiguous_keyid', true);
    result.set(key.kid, key);
  }
  return result;
}
