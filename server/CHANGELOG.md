# Changelog

## 0.9.4 — 2027-01-02

- Verify Amazonbot, Amzn-SearchBot and Amzn-User against Amazon's three published JSON IP feeds, each gated by its own user-agent token. A match yields `crawler_verified`, with purpose `user_directed` for Amzn-User and `crawler` for the other two; they used to be claims only.
- Recognise Linkup (`linkup`): LinkupBot and Linkup-User, each verified against its own plain-text CIDR feed. `IpList.format: 'text'` accepts one IP address or CIDR per line; an empty list or any invalid line rejects the whole feed.
- Recognise Parsebot (`parseapi`, crawler) and JustCopy (`justcopy`, user-directed browser agent) by their Web Bot Auth identities, and GeordyBot (`geordy`) as an unverified crawler claim.
- None of the new IP feeds is treated as complete, so an address outside them stays unverified and is never reported as spoofed. Signing identities are documented but not yet confirmed by a captured production request.
- The default registry grows from twenty-six to twenty-eight directories (thirty warm targets with Poppy). Allow outbound HTTPS to `amzndevresources.com`, `www.linkup.so`, `parseapi.com` and `justcopy.ai`.

## 0.9.3 — 2026-12-29

- Recognise Anchor Browser (`anchor`) and eleven exact Amazon Bedrock AgentCore Browser signing identities (`amazon_agentcore`) as intermediaries: a valid signature yields `automation_verified` and identifies the hosting platform, never the customer agent. Each key directory was fetched live and its signature verified. No wildcard on AWS hosts; unknown ones stay unverified. The default registry grows from fourteen to twenty-six directories (twenty-eight warm targets with Poppy): extend outbound HTTPS allowlists.
- `visitorLabels`: keep the detector's probabilistic Meta Muse hint. `browserAgent: 'meta'` with `browserAgentClaim: 'fingerprint'` on `suspicious` or `automated` now yields operator `meta` and claim `fingerprint` in `vv_detail`. It yields to any server claim or verified identity and never changes `vv_type`.

- Add documented server-only UA claims for metricsmine and ScanMySEO's Cozmo crawler and preview fetcher. Unsigned requests remain `crawler_unverified`; no browser signals or IP/DNS verification rules are added.
- Register the exact `app.metricsmine.com` and `www.scanmyseo.com` Web Bot Auth identities and directories, checked 2026-12-18 without local signed-request captures. Both identities have crawler purpose, so valid signatures produce `crawler_verified`. metricsmine's one identity covers requested analyses and scheduled crawls; both are SEO-tool fetches, not an interactive agent. This step brought the default registry to fourteen directories.

## 0.9.2 — 2026-12-16

- Poppy: accept a Session JWT whose `iat` precedes its delegation's `iat` by up to 60 seconds. Poppy 1.0 does not order the two, and a real Meta Muse browser join was rejected with `poppy_time` while its Session `iat` matched our clock within 2.4 s and its delegation lasted 6 h. Expiry, the 24-hour delegation bound and the 60-second Session skew are unchanged.

## 0.9.1 — 2026-12-16

- Recognize `SunriseTranscriptionReach` as a server-only UA claim with dated `observed` evidence from a first-hand ai-robots-txt report. Keep operator attribution unverified and product class/purpose unknown; add no verification endpoint or browser signal.
- Add optional `poppy.audience` for a Company identifier that differs from the browser session endpoint origin. Validate a canonical HTTPS origin at construction and compare the audience exactly; request URL binding remains unchanged and replay keys use the selected audience.
- Add the observed `https://www.meta.com` Web Bot Auth identity under operator `meta`, with unknown purpose: the shared directory identifies Meta rather than Muse specifically. Include vendor sources and provenance; increase default directories to twelve (fourteen warm targets with Poppy) and add `www.meta.com` to outbound hosts.

## 0.9.0 — 2026-12-06

- Verify native ML-DSA-44 Web Bot Auth signatures, with optional alg and RFC 9964 AKP thumbprints. Mixed directories retain supported keys and reject private AKP material; runtime detection preserves Ed25519-only behavior on Node 22 without dependencies or polyfills.
- Return indeterminate `alg_key_mismatch` when the declared algorithm disagrees with the trusted key. Trusted cryptographic mismatches remain `bot_spoofed`; a valid direct signature still wins over invalid or unverifiable peers in dual signatures.
- Add real generated-key ML-DSA regressions (explicit skips where unavailable), an isolated unsupported-runtime test, and Node 26 to the server CI matrix. Node engines remain >=22.

## 0.8.2 — 2026-12-04

- Add Keenable (`keenable`: `KeenableBot` crawler and `Keenable-User` `user_directed` via separate JSON IP feeds on `app.keenable.ai`) and Sofya (`sofya`: `SofyaBot` crawler via JSON IP feed on `sofya.co`) to the server registry and purpose policies (checked 2026-12-02). Outbound IP-feed egress allowlists add `app.keenable.ai` and `sofya.co`; these additions do not add WBA directories.
- Add MiddleNetwork (`middlenetwork`, checked 2026-12-04, listed by Arcjet well-known-bots 2026-12-03) as two Web Bot Auth identities with their own directories and purposes: `https://user-bot.middle.network` (`MiddleNetwork-User`, on-demand diagnostic fetch for a submitted URL, `user_directed`) and `https://check-bot.middle.network` (`MiddleNetwork-Check`, scheduled header checker, `crawler` → `crawler_verified`). Startup WBA directory count is now eleven. Registry entries may carry their own `purposes`, which replace the entire operator-wide policy (needed when one operator has several signing identities).
- Add `Sofya-User` as a user-directed fetcher verified by its own JSON IP feed (`sofya.co/bot/user-ips.json`, checked 2026-12-04: two /32 addresses). Classify Keenable/Sofya/MiddleNetwork tokens explicitly as crawler or fetcher under the 0.8.x taxonomy; retain 0.8.1 URL validation and APIs-Google verification rules.

## 0.8.1 — 2026-11-28

Reject malformed registry URLs before URL parsing; preserve exact identities. Add APIs-Google as a user-directed fetcher verified only by the Google-operated feed. Retain offline regressions for target fragments and Ed25519 JWK algorithm metadata.

## 0.8.0 — 2026-11-25

Breaking taxonomy update for `vv_type` (10 values; `vv_detail` 6-segment format and `agent_purpose` are unchanged):

- Rename `pending` to `unclassified` when neither browser class nor qualifying server claim is present.
- Add `crawler_unverified` for unverified UA-only claims whose token is explicitly documented as a crawler or user-directed fetcher (`Googlebot`, `GPTBot`, `ChatGPT-User`, `Claude-User`, `Perplexity-User`, `MistralAI-User`, `Kimi-User`, `meta-externalagent`, etc.) without verified evidence, browser `automated`, browser `declared_agent`, `Signature-Agent` or `Poppy-Session`.
- Reclassify IP-verified user-directed fetchers (`ChatGPT-User`, `Claude-User`, `Perplexity-User`, `MistralAI-User`, `Kimi-User`, `Google-NotebookLM`, `Gemini-Deep-Research`, `Google-Read-Aloud`, etc.) from `agent_verified` to `crawler_verified` while retaining `user_directed` in `vv_detail` segment 3. Verified WBA browser agents, Poppy sessions and IP-verified agent tokens (`Claude-Agent`, `Google-Agent`) remain `agent_verified`.
- Add explicit operator-documented token class registry (`defaultTokenClasses`, `tokenClassesFor`, `TokenClass`, `Operator.tokenClasses`, `AgentVerdict.token_class`) with no suffix guessing (`meta-externalagent` is explicitly `crawler`; undocumented `Blueno` and unknown/unmapped UA tokens remain conservative `agent_unverified`).
- Emit parallel `token_classes` in `scripts/build-sgtm-rules.mjs` for sGTM rules exports.

### Migration table (`vv_type` 0.7.x → 0.8.0)

| Traffic / evidence                                                                                                     | 0.7.x `vv_type`       | 0.8.0 `vv_type`                                                       |
| ---------------------------------------------------------------------------------------------------------------------- | --------------------- | --------------------------------------------------------------------- |
| No browser signal, no server claim                                                                                     | `pending`             | `unclassified`                                                        |
| IP-verified fetcher (`ChatGPT-User`, `Claude-User`, `Perplexity-User`, `MistralAI-User`, `Kimi-User`, Google fetchers) | `agent_verified`      | `crawler_verified` (`purpose=user_directed` preserved in `vv_detail`) |
| Unverified crawler or fetcher UA claim (including untrusted IP / uncertain `ip_mismatch`)                              | `agent_unverified`    | `crawler_unverified`                                                  |
| WBA browser agent / Poppy / IP-verified `Claude-Agent` / `Google-Agent`                                                | `agent_verified`      | `agent_verified`                                                      |
| Unverified `declared_agent` / WBA `Signature-Agent` / Poppy / `Claude-Agent` / `Google-Agent` / unknown UA token       | `agent_unverified`    | `agent_unverified`                                                    |
| Verified intermediary (Browserbase, Kernel, Cloudflare Browser Run, Shopify Cloudsurf)                                 | `automation_verified` | `automation_verified`                                                 |
| Verified crawler (`Googlebot`, `GPTBot`, DuckDuckGo WBA, etc.)                                                         | `crawler_verified`    | `crawler_verified`                                                    |
| `human`, `bot_spoofed`, `bot_automation`, `bot_suspicious`                                                             | unchanged             | unchanged                                                             |

## 0.7.6 — 2026-11-25

Atomically restore and revalidate directory snapshots on startup, expose stale directory health, and reject positive IP evidence when ipTrusted is false.

## 0.7.5 — 2026-11-25

- Retry cold directories at 1/2/4/8/16/30/60 seconds and use a separate 4s startup/ahead timeout. Preserve normal forced-refresh cooldowns.
- Add validated public-directory snapshots with original fetch/expiry metadata and configured-source restoration.
- Require every configured SAIL service for URL readiness; retain healthy shared cache data.
- Synchronize the service contract and 894 differential vectors, including empty headers, malformed encodings, phases and long keyed Signature-Agent.

## 0.7.4 — 2026-11-25

- Report SAIL readiness per configured verifier without masking missing services; support allowlisted adapter diagnostics; disable negative proof for future fetch times.

## 0.7.3 — 2026-11-25

- Retry partial SAIL shrink without extending soft expiry; reject empty unusable SAIL warm-ups and accept non-complete service removal without shrink. Reject malformed non-list non-WBA inputs and redact raw invalid Signature-Agent claims. Expand shared differential corpus.

## 0.7.2 — 2026-11-25

- Require unambiguous matching bare Signature-Agent identity for IP evidence; mixed, token and cross-operator claims remain unverified.
- Accept a nonempty >50% shrink after identical validated content is confirmed at least two hours apart; empty complete lists remain uncertain.
- Keep SAIL LKG, refresh status and age per service while sharing downloads by URL; preserve healthy siblings.
- Require every operator peer to be present and nonempty for a negative union; keep IP/rDNS diagnostics under invalid-signature precedence.
- Shared differential corpus and regression coverage for K4.

## 0.7.1 — 2026-11-25

- Track last refresh success per IP source; failed refreshes disable negative certainty even with a recent last-good document. Tolerate up to 60 seconds of future source time, matching sGTM.
- Preserve last-good IP documents when a list becomes empty or loses more than half its prefixes. Include shared SAIL ranges and require the configured service for negative checks.
- Add optional per-candidate `signatureFilter` for transport adapters. Skipped peers cannot veto supported proofs; original dictionaries remain intact for D.2 nested coverage.
- Ship the exact service-owned schema 2 / verify v1 contract. Service and Vanilla vendor one identical 0.7.1 archive without patches.

## IP mismatch review — 2026-11-24

- Require a known successful source refresh within 2 h for every operator feed before reporting IP spoofing. Cache reuse and refresh failures do not renew certainty; uncertain mismatches preserve browser automation.
- Treat exclusively non-WBA HTTP signatures as absent for IP mismatch, matching positive IP fallback. Document TRUST_PROXY certainty and cover freshness boundaries and missing metadata.

## Server 0.7.0 — 2026-11-24

- Add opt-in `flagSpoofedClaims`, request `ipTrusted`, explicit OpenAI feed completeness/provenance and `ip_mismatch` labels for unsigned UA claims outside the operator IP union.
- Retain negative decisions in memory with background refresh after ten minutes, bounded by hard cache expiry. Verified identity wins; mismatch precedes browser automation and claims. Trusted mismatch is bot_spoofed (collector rank 4.5), otherwise agent_unverified.
- Cover opt-out, signatures, IP trust, operator union, missing and stale feeds; document analytics vocabulary and deployment assumptions.

## 0.6.1 — 2026-11-23

- Reuse successfully fetched directories within a request to avoid duplicate refreshes and self-cooldown; preserve non-WBA IP fallback with insecure context. Refresh Poppy algorithm rotations and reject duplicate kid values consistently before and after refresh. Expand SAIL export and browser claim/precedence regressions.

- Reserve spoofing labels for cryptographic mismatches against trusted identities; incomplete, expired and replayed proofs remain indeterminate.
- Refresh mutable WBA aliases and Poppy root kids once on mismatch with single-flight and cooldown; require secure WBA context.
- Treat nonexclusive SAIL ranges as weak evidence and support shared atomic Poppy replay storage.
- Preserve browser `dom_host` claims via `browserAgentClaim`; add ISO `generated_at` to sGTM rule exports without changing schema 1.
- Add `automation_verified` for verified intermediary platforms, retaining purpose `intermediary`. Suggested collector rank 4.75 sits above unverified claims (3), below direct agent verification (5), because the platform identity is established but its downstream agent is unknown. Update consumer type allowlists.
- Update server version, egress hosts, capture limitations, cache revocation and single-replica replay guidance. Traffic is only labelled, never blocked or excluded.

## 0.6.0 — 2026-11-23

- Add opt-in Poppy 1.0 signed-out web operator verification: ES256 sessions, ES256/PS384 delegated keys, pinned Muse metadata/JWKS, bounded cache and replay protection. No account or action authorization.
- Add claim `poppy_session` to `vv_detail`; keep existing visitor types and signature outcome precedence. Downstream detail allowlists need the new claim.
- Add offline crypto, parser fuzz, document limits, freshness and mixed WBA/IP coverage.
- Keep replay/truncated ES256 signatures unverified, pin Poppy purpose to unknown, allow delegation clock skew and compatible 1.x headers. Skip unsupported public JWKS peers, cache imported keys, expose only root kid hashes, respect request deadlines before replay insertion and derive detail claims from the winning method.

## 0.5.1 — 2026-11-23

- Refresh unknown/inactive signing keys with indeterminate rotation outcomes; add Kernel runtime validity/rotation coverage.
- Correct Client Hints gates and navigation scope; skip embedded/crawler and Android desktop-site cases; add trusted transport diagnostic opt-outs.
- Verify mixed intermediary/direct failure ordering and clarify directory trust and analytics segmentation.

## 0.5.0 — 2026-11-23

- Add optional weak `AgentVerdict.evidence: [header_mismatch]` for scoped HTTPS Chromium header inconsistencies, with version and request-shape gates. No effect on identity, verification, purpose or analytics classification.
- Add representative Chrome/Edge, Firefox, Safari, curl, Python requests and headless fixtures and protocol/policy boundaries.
- Add Kernel Agent (`kernel`), Cloudflare Browser Run (`cloudflare_browser_run`) and Shopify Cloudsurf (`shopify_cloudsurf`) as intermediary signing operators after primary-source checks and owner-supplied live HTTPS directory fixtures. All five Ed25519 authority-binding proofs verify; no signed visitor requests captured. Kernel key nbf/exp remain enforced.
- Startup directory count increases from six to nine; document new egress origins, infrastructure-only identity semantics and per-operator signature/replay/precedence tests.

## 0.4.1 — 2026-11-22

- Keep replay/invalid WBA peers visible when only signing infrastructure verifies; a valid direct signature still wins. Invalid aggregate verdicts expose no verified identity.
- Parse security dictionaries once per request, reuse lexical metadata and check Ed25519 length before base construction or directory access; retain all SSRF, count, size and timeout limits.
- Require byte-sequence Signature members and string-only Signature-Input lists. Missing covered security members fail per RFC 9421 §2.1.2; malformed shapes fail. Lossy integral Decimals anywhere in covered members and Decimal timestamps are indeterminate, never false crypto mismatches. Reject self-coverage and bare/binary-wrapped signature fields.
- Restrict PurposePolicy to product purposes in public types, matching existing runtime validation; reject an intermediary flag combined with a signature purpose mapping.
- Document collector session precedence (intermediary rank 4.75, direct verified rank 5) and inherited verified purpose. Add parser, ordering, configuration and type regressions.
- Upgrade note: 0.4.0 added provisional muse.ai and raised startup key directories from five to six; update outbound HTTPS allowlists or health can remain 5/6 with a failed refresh. Muse remains enabled by owner policy, not confirmed by Meta or a local capture.
- Clarify 0.4.0 API change: purposePolicies.browserbase and Browserbase.purposes were removed in favor of intermediary: true. Correct source locations and coverage date. Session SQL refers to the optional docs/analysis/session-classification.sql report, not a database schema.

## 0.4.0 — 2026-11-22

- Add Meta Muse as a signing operator: operator `meta`, identity `https://muse.ai`, directory `https://muse.ai/.well-known/http-message-signatures-directory`, purpose `user_directed`. Provisional (observed by DataDome, not documented by Meta; Muse signs only part of its requests). The old www.meta.com directory is not trusted.
- Intermediaries: registry flag `intermediary: true` (Browserbase in the default registry) and purpose value `intermediary`. A verified intermediary signature identifies the signing infrastructure, never the agent; `vv_type` stays `agent_verified`, `vv_detail` reads `browserbase|signature_valid|intermediary|…`. A valid direct signature now wins `verified` over a valid intermediary regardless of label order. Breaking for registry consumers: Browserbase's purpose changes from `user_directed` to `intermediary`, and `AgentPurpose` gains a value.
- Support keyed `signature-input` and `signature` components (draft-01 §5.2.2, Appendix D.2): an outer signature that covers another label's signature now verifies instead of returning none/unsupported_component. Absent, wrongly shaped or Decimal-timestamp members are indeterminate. Attribution is unchanged.
- `visitorLabels` maps unlisted purpose values to `unknown`.
- Evidence versus identity: documented and tested that only verification or a page marker (`dom_marker`) names an operator; UA tokens and unverified Signature-Agent values never do.
- Live directory re-check for Muse, Browserbase, Manus and Google (2026-11-22); Google's experimental Web Bot Auth documentation added as registry evidence. Amazon Bedrock AgentCore Browser is documented as not supported (no public directory).
- Optional reporting query `docs/analysis/session-classification.sql` (repository root) accepts purpose `intermediary` in both purpose allowlists; neither this library nor Vanilla has a SQL storage layer.

## 0.3.5 — 2026-11-22

- `visitorLabels` accepts optional `browserAgent` (`openai` or `anthropic`, from a browser page marker). With browser class `declared_agent` and no verified identity or invalid signature, it supplies the `vv_detail` operator and the claim segment `dom_marker`; the type stays `agent_unverified`. Verified identity always wins over a conflicting marker; other values are ignored.
- Accept browser phase `agent` in `vv_detail`.
- Export the `BrowserAgent` type. Correct the session ranks in DESIGN.md.

## 0.3.4 — 2026-11-21

- Preserve typed failures across independent package copies.
- Reclaim expired replay occupancy on status reads using the store clock; retain the inclusive expiry boundary.
- Correct API, replay and release documentation.

## 0.3.3 — 2026-11-21

- Prioritize replay failures over other invalid candidates; valid proofs still win.
- Bound replay key size, use an expiry heap and per-operator budgets, expose capacity status, and report typed exhaustion.
- Retain local nonces through an absolute skew deadline and recognize duplicate package stores without per-insert timers.

## 0.3.2 — 2026-11-21

- Add bounded atomic MemoryNonceStore support in cache-only verification.
- Return signed proof expiry as verified.expiresAt for evidence lifetime limits.

## 0.3.1 — 2026-11-20

- Refresh events report the public endpoint hostname (never a URL or visitor data), so collectors can log which key directory or IP list failed.
- Export `serverAgentTokens(registry)` so collectors count UA claims with the same token list as verification.

## 0.3.0 — 2026-11-20

- Breaking API change: remove `toAnalyticsFields`; use pure exported `visitorLabels({ verdict?, browserClass?, browserPhase? })`.
- Return exactly `vv_type` and `vv_detail` for event-scoped GA4 custom dimensions. Detail contains six bounded pipe-separated values, at most 100 characters.
- Verified unknown purpose maps to `agent_verified`, preserving `unknown` in detail without asserting a user-directed role.
- Map Browserbase and Manus signature identities to `user_directed`, and DuckDuckGo to `crawler`, with operator documentation sources.
- Exhaustive verification/purpose/claim/browser/phase table tests and public declaration checks.

## 0.2.1 — 2026-11-20

- exclude customer Google Cloud DNS, bind purpose to the matching DNS rule/list, add crawler roles, server-only Google tokens and registry evidence provenance; strengthen signature/cache and delivery boundary coverage.

## 0.2.0 — 2026-11-20

- add verified-only agent_purpose, cache status and public refresh metadata; retain cache-only verification and bounded stale-while-revalidate.
