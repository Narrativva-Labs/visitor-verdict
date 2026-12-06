import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createPublicKey, createHash, sign } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { publicKeys, supportsMlDsa44 } from '../dist/keys.js';
import { visitorLabels } from '../dist/index.js';
import { clock, identity, jwk, keyid, operator, makeVerifier, signed } from './helpers.mjs';

// Independent Cloudflare jsonwebkey-thumbprint reference, RFC 9964 section 6.
// https://github.com/cloudflare/web-bot-auth/blob/main/packages/jsonwebkey-thumbprint/src/index.ts
const thumb = (k) =>
  createHash('sha256')
    .update(`{"alg":"${k.alg}","kty":"AKP","pub":"${k.pub}"}`)
    .digest('base64url');
let pair;
let pq;
let unavailable;
try {
  pair = generateKeyPairSync('ml-dsa-44');
  pq = pair.publicKey.export({ format: 'jwk' });
  createPublicKey({ key: pq, format: 'jwk' });
} catch (error) {
  unavailable = `Native ML-DSA-44 generation/JWK import unavailable: ${error.code ?? error.message}`;
}
const pqTest = (name, fn) => test(name, { skip: unavailable ?? false }, fn);

function pqSigned({ alg = 'ml-dsa-44', kid = thumb(pq), label = 'pq' } = {}) {
  const params =
    `("@authority" "@method" "signature-agent");created=${clock};expires=${clock + 3600}` +
    `;keyid="${kid}";tag="web-bot-auth"` +
    (alg === undefined || alg === null ? '' : `;alg="${alg}"`);
  const agent = JSON.stringify(identity);
  const base = `"@authority": example.com\n"@method": GET\n"signature-agent": ${agent}\n"@signature-params": ${params}`;
  return {
    method: 'GET',
    host: 'example.com',
    target: '/b',
    headers: {
      'signature-agent': agent,
      'signature-input': `${label}=${params}`,
      signature: `${label}=:${sign(null, Buffer.from(base), pair.privateKey).toString('base64')}:`,
    },
  };
}
const verifier = () => makeVerifier({ fetcher: async () => Response.json({ keys: [jwk, pq] }) });
const dual = (ed, ml) => ({
  ...ed,
  headers: {
    ...ed.headers,
    'signature-input': ed.headers['signature-input'] + ', ' + ml.headers['signature-input'],
    signature: ed.headers.signature + ', ' + ml.headers.signature,
  },
});

pqTest('AKP thumbprint matches Cloudflare RFC 9964 reference, excludes metadata', () => {
  assert.equal(supportsMlDsa44, true);
  const keys = publicKeys({
    keys: [{ ...pq, kid: 'alias', use: 'sig', nbf: clock, exp: clock + 1 }],
  });
  assert.equal(keys.size, 1);
  assert.equal(keys.get(thumb(pq)).algorithm, 'ml-dsa-44');
  assert.equal(keys.get(thumb(pq)).thumbprint, thumb(pq));
});

for (const alg of ['ml-dsa-44', null]) {
  pqTest(`real ML-DSA verifies with alg=${alg}`, async () => {
    const v = await verifier().verify(pqSigned({ alg }));
    assert.deepEqual([v.verification, v.reason], ['signature_valid', 'verified']);
    assert.equal(v.verified.keyid, thumb(pq));
  });
}

pqTest('invalid ML-DSA against trusted key is crypto_mismatch / bot_spoofed', async () => {
  const r = pqSigned();
  r.method = 'POST';
  const v = await verifier().verify(r);
  assert.deepEqual([v.verification, v.reason], ['signature_invalid', 'crypto_mismatch']);
  assert.equal(visitorLabels({ verdict: v }).vv_type, 'bot_spoofed');
});

pqTest('valid direct Ed25519 wins alongside valid or invalid ML-DSA', async () => {
  for (const invalid of [false, true]) {
    const r = pqSigned();
    if (invalid) r.headers.signature = `pq=:${Buffer.alloc(2420, 7).toString('base64')}:`;
    const v = await verifier().verify(dual(signed(), r));
    assert.equal(v.verification, 'signature_valid');
    assert.equal(
      v.signatures.find((s) => s.label === 'pq').reason,
      invalid ? 'crypto_mismatch' : 'verified',
    );
    assert.notEqual(visitorLabels({ verdict: v }).vv_type, 'bot_spoofed');
  }
});

pqTest('valid ML-DSA wins alongside an unverifiable Ed25519 peer', async () => {
  const v = await verifier().verify(dual(signed({ kid: 'missing' }), pqSigned()));
  assert.equal(v.verification, 'signature_valid');
  assert.equal(v.signatures.find((s) => s.label === 's').reason, 'unknown_keyid');
});

pqTest('declared algorithm must match trusted key in either direction', async () => {
  for (const r of [
    pqSigned({ alg: 'ed25519' }),
    pqSigned({ kid: keyid }),
    signed({ extraParams: ';alg="ml-dsa-44"' }),
  ]) {
    const v = await verifier().verify(r);
    assert.deepEqual([v.verification, v.reason], ['none', 'alg_key_mismatch']);
    assert.notEqual(visitorLabels({ verdict: v }).vv_type, 'bot_spoofed');
  }
});

pqTest('signature length follows trusted algorithm, including inferred alg', async () => {
  for (const length of [64, 2419, 2421]) {
    const r = pqSigned({ alg: null });
    r.headers.signature = `pq=:${Buffer.alloc(length).toString('base64')}:`;
    assert.equal((await verifier().verify(r)).reason, 'invalid_signature_length');
  }
});

pqTest('mixed directory skips invalid AKP keys and retains both algorithms', () => {
  const invalid = [
    { ...pq, pub: pq.pub + '=' },
    { ...pq, pub: Buffer.alloc(1311).toString('base64url') },
    { ...pq, pub: Buffer.alloc(1313).toString('base64url') },
    { ...pq, pub: pq.pub.slice(0, -1) + '!' },
    { ...pq, pub: pq.pub.slice(0, -1) + 'B' }, // noncanonical trailing bits
    { ...pq, pub: 123 },
    { ...pq, alg: 'ml-dsa-44' },
    { ...pq, alg: 'ML-DSA-65' },
    { ...pq, alg: undefined },
    { ...pq, use: 'enc' },
    { ...pq, key_ops: ['sign'] },
    { ...pq, kid: '' },
    { ...pq, nbf: 0.1 },
    { ...pq, exp: 'later' },
    { kty: 'unknown' },
  ];
  const keys = publicKeys({ keys: [jwk, pq, ...invalid] });
  assert.equal(keys.size, 2);
  assert.equal(keys.get(keyid).algorithm, 'ed25519');
  assert.equal(keys.get(thumb(pq)).algorithm, 'ml-dsa-44');
  assert.throws(() => publicKeys({ keys: [{ ...pq, priv: 'secret' }] }), /private_jwk/);
});

pqTest('AKP kid aliases and activation windows follow Ed25519 rules', async () => {
  const k = { ...pq, kid: 'pq-alias', nbf: clock, exp: clock + 1 };
  assert.equal(publicKeys({ keys: [k] }, clock, true).get('pq-alias').algorithm, 'ml-dsa-44');
  assert.equal(publicKeys({ keys: [k] }, clock - 1).size, 0);
  assert.equal(publicKeys({ keys: [k] }, clock + 1).size, 0);
  const v = makeVerifier({
    registry: [{ ...operator, allowKidAlias: true }],
    fetcher: async () => Response.json({ keys: [k] }),
  });
  assert.equal((await v.verify(pqSigned({ kid: 'pq-alias' }))).verification, 'signature_valid');
});

test('without native AKP import, directory skips AKP and keeps ML-DSA indeterminate', () => {
  // Child process isolates the native probe; no production flag/API is introduced.
  const child = spawnSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
    import crypto from 'node:crypto';
    import { syncBuiltinESMExports } from 'node:module';
    import assert from 'node:assert/strict';
    const original = crypto.createPublicKey;
    crypto.createPublicKey = (options) => {
      if (options?.key?.kty === 'AKP') throw new Error('simulated unavailable AKP');
      return original(options);
    };
    syncBuiltinESMExports();
    const { publicKeys, supportsMlDsa44 } = await import(${JSON.stringify(new URL('../dist/keys.js', import.meta.url).href)});
    const { makeVerifier, signed, jwk } = await import(${JSON.stringify(new URL('./helpers.mjs', import.meta.url).href)});
    assert.equal(supportsMlDsa44, false);
    assert.equal(publicKeys({keys: [jwk, {kty:'AKP', alg:'ML-DSA-44', pub:Buffer.alloc(1312).toString('base64url')}]}).size, 1);
    for (const extraParams of ['', ';alg="ml-dsa-44"']) {
      const r = signed({ extraParams });
      r.headers.signature = 's=:' + Buffer.alloc(2420).toString('base64') + ':';
      const v = await makeVerifier().verify(r);
      assert.deepEqual([v.verification, v.reason], ['none', 'unsupported_algorithm']);
    }
  `,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(child.status, 0, child.stderr || child.stdout);
});
