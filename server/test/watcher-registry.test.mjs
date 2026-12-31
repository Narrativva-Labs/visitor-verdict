import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVerifier, defaultRegistry, visitorLabels } from '../dist/index.js';
import { clock, jwk, signed } from './helpers.mjs';

const request = (token, clientIp = '192.0.2.1') => ({
  method: 'GET',
  host: 'example.com',
  clientIp,
  headers: { 'user-agent': token },
});

for (const [operator, token, list, purpose] of [
  ['amazon', 'Amazonbot', 'amazonbot', 'crawler'],
  ['amazon', 'Amzn-SearchBot', 'searchbot', 'crawler'],
  ['amazon', 'Amzn-User', 'amzn-user', 'user_directed'],
  ['linkup', 'LinkupBot', 'linkupbot', 'crawler'],
  ['linkup', 'Linkup-User', 'linkup-user', 'user_directed'],
])
  test(`${token}: only its own feed verifies the claim`, async () => {
    const entry = defaultRegistry.find((o) => o.operator === operator);
    assert.equal(entry.verifiedByCapture, false);
    assert.ok(entry.ipLists.every((l) => !l.complete));
    for (const matching of [true, false]) {
      const calls = [];
      const v = createVerifier({
        registry: [entry],
        authorities: ['example.com'],
        flagSpoofedClaims: true,
        fetcher: async (url) => {
          calls.push(url);
          const feed = entry.ipLists.find((l) => l.url === url);
          const address = (feed.name === list) === matching ? '192.0.2.1' : '198.51.100.1';
          return feed.format === 'text'
            ? new Response(address + '/32\r\n2001:db8::/32\n')
            : Response.json({ prefixes: [{ ipv4Prefix: address }] });
        },
      });
      const verdict = await v.verify(request(token + '/1.0'));
      assert.deepEqual(calls, [entry.ipLists.find((l) => l.name === list).url]);
      assert.equal(verdict.verification, matching ? 'ip_match' : 'no_signature');
      assert.equal(verdict.agent_purpose, matching ? purpose : 'unknown');
      assert.equal(verdict.verified?.operator, matching ? operator : undefined);
      assert.equal(
        visitorLabels({ verdict }).vv_type,
        matching ? 'crawler_verified' : 'crawler_unverified',
      );
      if (operator === 'linkup') {
        assert.equal((await v.verify(request(token, '2001:db8::1'))).verification, 'ip_match');
        assert.equal(v.status().ipLists.loaded, 1);
      }
      v.close();
    }
  });

test('text IP feeds fail closed for empty, malformed, HTML, JSON and excessive input', async () => {
  const entry = defaultRegistry.find((o) => o.operator === 'linkup');
  for (const body of [
    '',
    '192.0.2.1/32\ninvalid',
    '192.0.2.1/33',
    '<html>192.0.2.1</html>',
    '{"prefixes":[{"ipv4Prefix":"192.0.2.1"}]}',
    '192.0.2.1/32\n'.repeat(8193),
  ]) {
    const v = createVerifier({
      registry: [entry],
      authorities: ['example.com'],
      fetcher: async () => new Response(body),
    });
    const result = await v.verify(request('LinkupBot'));
    assert.equal(result.verified, undefined);
    assert.equal(result.agent_purpose, 'unknown');
    v.close();
  }
});

test('text feeds warm and refresh through the existing IP diagnostics contract', async () => {
  let now = clock;
  let body = '192.0.2.1/32';
  const events = [];
  const entry = defaultRegistry.find((o) => o.operator === 'linkup');
  const v = createVerifier({
    registry: [entry],
    authorities: ['example.com'],
    now: () => now,
    staleMaxSeconds: 300,
    onRefresh: (e) => events.push(e),
    fetcher: async () => new Response(body),
  });
  assert.equal((await v.warm({ ipLists: true })).failed.length, 0);
  assert.equal(v.status().ipLists.loaded, 2);
  assert.ok(events.every((e) => e.kind === 'ip' && e.ok));
  assert.equal((await v.verify(request('LinkupBot'))).verification, 'ip_match');
  now += 301;
  body = '198.51.100.1/32';
  assert.equal((await v.verify(request('LinkupBot'))).verified, undefined);
  v.close();
});

test('custom complete text feeds retain opt-in negative evidence and failure handling', async () => {
  const entry = defaultRegistry.find((o) => o.operator === 'linkup');
  const complete = {
    ...entry,
    ipLists: entry.ipLists.map((list) => ({
      ...list,
      complete: true,
      source: entry.source,
      checked: entry.checked,
    })),
  };
  for (const broken of [false, true]) {
    const v = createVerifier({
      registry: [complete],
      authorities: ['example.com'],
      flagSpoofedClaims: true,
      fetcher: async (url) =>
        new Response(broken && url.includes('linkup-user') ? 'invalid' : '198.51.100.1/32'),
    });
    await v.warm({ ipLists: true });
    const verdict = await v.verify(request('LinkupBot'));
    assert.equal(verdict.verified, undefined);
    assert.equal(verdict.verification, broken ? 'no_signature' : 'ip_mismatch');
    if (!broken) assert.equal(verdict.ipListsFresh, true);
    v.close();
  }
});

for (const [operator, token] of [
  ['geordy', 'GeordyBot'],
  ['parseapi', 'Parsebot'],
])
  test(`${token}: documented UA claim is boundary matched and never verifies alone`, async () => {
    const entry = defaultRegistry.find((o) => o.operator === operator);
    assert.equal(entry.evidence[0].level, 'documented');
    assert.equal(entry.verifiedByCapture, false);
    const v = createVerifier({
      registry: [entry],
      authorities: ['example.com'],
      fetcher: async () => assert.fail('unsigned claim must not fetch'),
    });
    for (const ua of [token + '/1.0', token.toLowerCase() + '/1.0']) {
      const verdict = await v.verify(request(ua));
      assert.deepEqual(verdict.claimed.uaTokens, [token]);
      assert.equal(verdict.verified, undefined);
      assert.equal(visitorLabels({ verdict }).vv_type, 'crawler_unverified');
    }
    for (const ua of ['Not' + token, token + '-Other'])
      assert.deepEqual((await v.verify(request(ua))).claimed.uaTokens, []);
    v.close();
  });

for (const [operator, purpose, label] of [
  ['justcopy', 'user_directed', 'agent_verified'],
  ['parseapi', 'crawler', 'crawler_verified'],
])
  test(`${operator}: synthetic signatures use the exact documented identity`, async () => {
    const entry = defaultRegistry.find((o) => o.operator === operator);
    const calls = [];
    const v = createVerifier({
      registry: [entry],
      authorities: ['example.com'],
      now: () => clock,
      fetcher: async (url) => {
        calls.push(url);
        return Response.json({ keys: [jwk] });
      },
    });
    const agent = JSON.stringify(entry.signatureAgent);
    const result = await v.verify(signed({ agent }));
    assert.equal(result.verification, 'signature_valid');
    assert.equal(result.verified.operator, operator);
    assert.equal(result.agent_purpose, purpose);
    assert.equal(visitorLabels({ verdict: result }).vv_type, label);
    assert.deepEqual(calls, [entry.directoryUrl]);
    const corrupt = signed({ agent });
    corrupt.host = 'other.example';
    assert.notEqual((await v.verify(corrupt)).verification, 'signature_valid');
    const unsigned = request('Mozilla/5.0 Chrome/140.0.0.0');
    unsigned.headers['signature-agent'] = agent;
    assert.equal((await v.verify(unsigned)).verified, undefined);
    assert.deepEqual(entry.extraUaTokens, operator === 'justcopy' ? [] : ['Parsebot']);
    v.close();
  });
