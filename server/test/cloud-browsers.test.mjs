import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVerifier, defaultRegistry, visitorLabels } from '../dist/index.js';
import { clock, jwk, signed } from './helpers.mjs';

const additions = defaultRegistry.filter((o) =>
  ['anchor', 'amazon_agentcore'].includes(o.operator),
);
for (const entry of additions) {
  test(`${entry.operator}: ${entry.signatureAgent} verifies as intermediary infrastructure`, async () => {
    const calls = [];
    const verifier = createVerifier({
      registry: defaultRegistry,
      authorities: ['example.com'],
      now: () => clock,
      fetcher: async (url) => {
        calls.push(url);
        assert.equal(url, entry.directoryUrl);
        return Response.json({ keys: [jwk] });
      },
    });
    try {
      const result = await verifier.verify(signed({ agent: JSON.stringify(entry.signatureAgent) }));
      assert.equal(result.verification, 'signature_valid');
      assert.equal(result.verified.operator, entry.operator);
      assert.equal(result.agent_purpose, 'intermediary');
      assert.equal(visitorLabels({ verdict: result }).vv_type, 'automation_verified');
      assert.deepEqual(calls, [entry.directoryUrl]);
      assert.equal(entry.verifiedByCapture, false);
      assert.deepEqual(entry.ipLists, []);
      assert.equal(entry.extraUaTokens, undefined);
    } finally {
      verifier.close();
    }
  });
}

test('unknown AWS hosts and retired measurement identities remain unverified without I/O', async () => {
  const verifier = createVerifier({
    registry: defaultRegistry,
    authorities: ['example.com'],
    now: () => clock,
    flagSpoofedClaims: true,
    fetcher: async () => assert.fail('unknown identity must never fetch'),
  });
  try {
    for (const host of [
      'unknown.keydirectory.signer.us-east-1.on.aws',
      'unrelated.on.aws',
      'xhah6q48pbxb4.keydirectory.signer.us-east-1.on.aws',
      'uiy0tzmvn4sb6.keydirectory.signer.us-east-1.on.aws.evil.example',
    ]) {
      const agent = JSON.stringify(`https://${host}`);
      for (const request of [
        signed({ agent }),
        { method: 'GET', host: 'example.com', headers: { 'signature-agent': agent } },
      ]) {
        const result = await verifier.verify(request);
        assert.equal(result.verified, undefined, host);
        assert.notEqual(result.verification, 'signature_invalid', host);
        assert.equal(visitorLabels({ verdict: result }).vv_type, 'agent_unverified', host);
      }
    }
  } finally {
    verifier.close();
  }
});

test('cloud browser identities are distinct, exact, dated and share the regional operator', () => {
  assert.equal(additions.filter((o) => o.operator === 'anchor').length, 1);
  assert.equal(additions.filter((o) => o.operator === 'amazon_agentcore').length, 11);
  const identities = defaultRegistry.map((o) => o.signatureAgent).filter(Boolean);
  const directories = defaultRegistry.map((o) => o.directoryUrl).filter(Boolean);
  assert.equal(new Set(identities).size, identities.length);
  assert.equal(new Set(directories).size, directories.length);
  for (const entry of additions) {
    assert.equal(
      entry.directoryUrl,
      entry.signatureAgent + '/.well-known/http-message-signatures-directory',
    );
    assert.equal(entry.intermediary, true);
    assert.equal(entry.purposes, undefined);
    assert.ok(entry.evidence.some((e) => e.level === 'documented'));
    assert.ok(
      entry.evidence.some(
        (e) => e.level === 'observed' && e.source.startsWith('https://radar.cloudflare.com/'),
      ),
    );
    assert.ok(entry.evidence.every((e) => e.checked === '2026-12-29'));
    assert.ok(!entry.signatureAgent.includes('*'));
  }
});

test('default registry warms every directory concurrently and retains all entries', async () => {
  const urls = new Set(defaultRegistry.map((o) => o.directoryUrl).filter(Boolean));
  const started = [];
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  const verifier = createVerifier({
    registry: defaultRegistry,
    authorities: ['example.com'],
    now: () => clock,
    fetcher: async (url) => {
      assert.ok(urls.has(url));
      started.push(url);
      await gate;
      return Response.json({ keys: [jwk] });
    },
  });
  try {
    assert.deepEqual(started, [], 'constructor performs no I/O');
    const warming = verifier.warm();
    assert.equal(started.length, urls.size, 'no sequential startup batches');
    release();
    const result = await warming;
    assert.deepEqual(result.failed, []);
    assert.equal(result.ok.length, urls.size);
    assert.deepEqual(verifier.status().directories, { loaded: urls.size, total: urls.size });
    await verifier.warm();
    assert.equal(started.length, urls.size, 'all directory entries fit in cache');
  } finally {
    release();
    verifier.close();
  }
});
