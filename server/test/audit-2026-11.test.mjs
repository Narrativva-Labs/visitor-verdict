import test from 'node:test';
import assert from 'node:assert/strict';
import { createVerifier, defaultRegistry, visitorLabels } from '../dist/index.js';
import { signed, makeVerifier, operator, jwk } from './helpers.mjs';

const malformed = [
  'https:///agent.example',
  'https:agent.example',
  'https:\\agent.example',
  'https://\\agent.example',
  'https://?agent.example',
  'https://#agent.example',
  'https://agent.\u0085example',
  'https://agent.\u00a0example',
  'HTTPS://agent.example',
  'https://user@agent.example',
  'https://agent.\texample',
  ' https://agent.example',
  'https://agent.example/#',
];
test('registry URLs reject repairs before parsing; requests cannot trigger discovery', async () => {
  for (const value of malformed) {
    for (const field of ['signatureAgent', 'directoryUrl']) {
      assert.throws(
        () => makeVerifier({ registry: [{ ...operator, [field]: value }] }),
        undefined,
        field + value,
      );
    }
    // Structured fields cannot represent control characters; exercise serializable URI variants.
    if (/[\x00-\x20\x7f-\uffff]/.test(value)) continue;
    let calls = 0;
    const result = await makeVerifier({
      fetcher: async () => {
        calls++;
        throw Error('no network');
      },
    }).verify(signed({ agent: JSON.stringify(value) }));
    assert.equal(result.verification, 'none');
    assert.equal(result.reason, 'untrusted_signature_agent');
    assert.equal(calls, 0);
  }
});
test('descriptor target fragments, bare #, encoded # and empty query', async () => {
  for (const target of ['/b?q#', '/b?q#frag', 'https://example.com/b?q#', '/b#']) {
    const req = signed({
      components: ['"@authority"', '"@method"', '"@target-uri"', '"signature-agent"'],
      values: { '"@target-uri"': 'https://example.com/b?q' },
    });
    req.target = target;
    const result = await makeVerifier().verify(req);
    assert.equal(result.verification, 'none');
    assert.equal(result.reason, 'insufficient_context');
  }
  for (const suffix of ['?', '?q=%23', '%23']) {
    const req = signed({
      components: ['"@authority"', '"@method"', '"@target-uri"', '"signature-agent"'],
      values: { '"@target-uri"': 'https://example.com/b' + suffix },
    });
    req.target = '/b' + suffix;
    assert.equal((await makeVerifier().verify(req)).verification, 'signature_valid');
  }
  const req = signed({
    components: ['"@authority"', '"@target-uri"', '"signature-agent"'],
    values: { '"@target-uri"': 'https://example.com/b?q' },
  });
  req.target = '/b?q=%23';
  assert.equal((await makeVerifier().verify(req)).reason, 'crypto_mismatch');
});
test('Ed25519 JWK algorithm compatibility uses mock JWKS', async () => {
  for (const alg of [undefined, 'EdDSA', 'Ed25519', 'PS512']) {
    const key = { ...jwk, ...(alg ? { alg } : {}) };
    const result = await makeVerifier({
      fetcher: async () => Response.json({ keys: [key] }),
    }).verify(signed());
    assert.equal(result.verification, alg === 'PS512' ? 'none' : 'signature_valid');
    assert.equal(result.reason, alg === 'PS512' ? 'unknown_keyid' : 'verified');
  }
});
test('APIs-Google trusts only Google-operated fetcher ranges and matches existing fetcher mismatch policy', async () => {
  const google = defaultRegistry.find((o) => o.operator === 'google');
  assert.ok(!google.reverseDns.some((r) => r.uaTokens.includes('APIs-Google')));
  assert.deepEqual(
    google.ipLists.filter((l) => l.uaTokens.includes('APIs-Google')).map((l) => l.name),
    ['user-triggered-fetchers-google'],
  );
  const seen = [];
  const verifier = createVerifier({
    registry: [google],
    authorities: ['example.com'],
    flagSpoofedClaims: true,
    fetcher: async (url) => {
      seen.push(url);
      const prefix = url.includes('user-triggered-fetchers-google.json')
        ? '192.0.2.0/24'
        : url.includes('user-triggered-fetchers.json')
          ? '198.51.100.0/24'
          : '203.0.113.0/24';
      return Response.json({ prefixes: [{ ipv4Prefix: prefix }] });
    },
  });
  for (const ip of ['192.0.2.1', '198.51.100.1', '203.0.113.1', '10.0.0.1']) {
    const verify = (ua) =>
      verifier.verify({
        method: 'GET',
        host: 'example.com',
        clientIp: ip,
        headers: { 'user-agent': ua },
      });
    const result = await verify('APIs-Google');
    const existing = await verify('Google-Read-Aloud');
    assert.equal(result.verification, existing.verification);
    assert.equal(result.reason, existing.reason);
    assert.equal(
      visitorLabels({ verdict: result }).vv_type,
      ip === '192.0.2.1' ? 'crawler_verified' : 'crawler_unverified',
    );
    if (ip === '192.0.2.1') assert.equal(result.agent_purpose, 'user_directed');
    else assert.notEqual(result.verification, 'ip_match');
  }
  assert.ok(seen.every((url) => url.includes('user-triggered-fetchers-google.json')));
});
