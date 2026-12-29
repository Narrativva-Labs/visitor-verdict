# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project follows [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.7.2] — 2026-12-29

- Run faster at load: stop reading `innerWidth`/`innerHeight` on the first pass unless the free screen and outer values can already lead to a finding. Those reads forced a synchronous layout of the whole page and took most of the script's run time. See [measurements](docs/benchmark.md#v172-execution-time-and-human-controls-2026-12-29-macos).
- Fix `G0` for ordinary visitors: Chrome reports a 0x0 outer window until the first frame, so an early script (inline, or before first paint) added one point to every visit. With no WebGL and three quick page views followed by reading, that point was enough to turn a person `suspicious`. Zero dimensions now count only on the final pass.
- Repeat the experimental `AW` window rule on the final pass when the outer window had no size at start; until now it was silently skipped for early scripts. On Linux desktop Chromium the rule still reads the viewport at start when the outer window already has a size.

## [1.7.1] — 2026-12-16

- Fix M13 field results where page_view was labelled human before the asynchronous Muse profile completed. Only MS pre-filter matches defer initial until settlement or `min(300 ms, idleMs)`; accepted ARM evidence can now publish initial as suspicious with probabilistic `meta` / `fingerprint`. Flush pending initial before hiding, BFCache restore or another publication (input, fresh `pageshow` and live consent do not end the wait), preserve the final 1500 ms acceptance window, and keep non-matching browsers synchronous.
- Update the unpublished server library on `main` to [0.9.1 and 0.9.2](server/CHANGELOG.md) (optional Poppy audience, `www.meta.com` Web Bot Auth identity, Poppy `iat` tolerance). The detector does not depend on it.
- Documentation: correct the minified size (29,897 bytes), current version references and the privacy note on consent observation for `replayOnConsent`.

## 1.7.0 — 2026-12-16

- Add observed MS Muse profile: request only architecture/bitness after Linux desktop Chromium-only + SwiftShader pre-filter, with timeout and final-phase safety. Report probabilistic `meta` / `fingerprint` through existing fields and GTM detail format, directly suspicious with no independent carry or blocking. Preserve AW's existing ≤2 px screen overflow tolerance with regression coverage. Document Linux ARM software-rendering false positives and conditional high-entropy privacy boundary.

- Observe experimental WebMCP `window.toolManager` capability and trusted lifecycle events alongside earlier targets; preserve informational-only reporting and record draft evidence without claiming browser release coverage.

- Add [server 0.9.0](server/CHANGELOG.md): native ML-DSA-44 Web Bot Auth verification, RFC 9964 AKP thumbprints, indeterminate `alg_key_mismatch`, dual-signature coverage and Node 26 CI; retain Node 22 compatibility.

- Merge server 0.7.0–0.8.1 and update to [server 0.8.2](server/CHANGELOG.md): IP mismatch safeguards, 0.8.x token classes and taxonomy (`unclassified`, `crawler_unverified`), strict registry URLs and APIs-Google; add Keenable, Sofya (including UA-only Sofya-User), two MiddleNetwork signing identities and complete per-entry purpose policy replacement.
- Restore marker, TG, input and WebMCP observation after persisted BFCache pageshow without repeating initial or ordinary final publications.
- Refresh WebMCP enum/count from private state for consent replay, keeping historical publications and carry provenance unchanged.
- Match the CSP current-class template to B7 verified server precedence with field-scoped read permissions; reject crawler/intermediary promotion.
- Correct README CP+KT/TG corroboration and twelve-input KT timing; clarify zero intervals in the registry and add regression contracts.

- Bundle the CSP-safe sandboxed variable template `VV - traffic_detail` (`gtm/templates/vv-traffic-detail.tpl`) in `gtm/container-import.json` and map its GA4 `traffic_detail` event parameter alongside the existing publication fields (no Custom JavaScript `unsafe-eval` dependency).
- Standardise reporting on two dimensions: browser `traffic_class` + `traffic_detail` (`agent|claim|phase|replay`, including `late` and `consent` replays), or server `vv_type` + `vv_detail`; update setup, reporting, privacy and SQL guidance. Detector and server library unchanged.

## 1.6.0 — 2026-11-26

- Observe trusted discrete late input in hidden tabs, retain fast UC scroll trust, accept zero KT intervals, tighten CP buttons/roles and TG values, and bound late CS storage retries to three attempts. Skip CP movement listeners on unsupported platforms.

- Score CP and KT at 2 points in the interaction family; direct suspicious and CS require CP+KT together or namespaced TG alone. Tighten CP target, trajectory and desktop guards and KT length/distribution/password guards.
- Accept safe Codex/browser-use own data properties, retaining function-only Puppeteer ARIA and rejecting generic ARIA alone. Check exact names only on discrete input; enumerate prefixes only in bounded, visibility-aware backoff polling. Trim listeners after final/exhaustion and release DOM references on pagehide.
- Track consent delivery for the latest publication, including late escalation; suppress duplicate replay after reentrant delivery. Save late UC provenance consistently and mark carry saved only after successful storage. Document sticky GTM replay metadata.
- Allow one late human → suspicious final (`traffic_replay: late`), independent of consent replay; new frozen snapshot and sticky metadata clearing. Existing GTM DLV/detail and final trigger accept late; Vanilla must deduplicate consent only.
- Extend synthetic log regressions, negative controls, registry observed lifecycle, documentation and 1.6.0 build artifacts.
## IP mismatch review — 2026-11-24

- Require a known successful source refresh within 2 h for every operator feed before reporting IP spoofing. Cache reuse and refresh failures do not renew certainty; uncertain mismatches preserve browser automation.
- Treat exclusively non-WBA HTTP signatures as absent for IP mismatch, matching positive IP fallback. Document TRUST_PROXY certainty and cover freshness boundaries and missing metadata.

## Server 0.7.0 — 2026-11-24

- Add opt-in `flagSpoofedClaims`, request `ipTrusted`, explicit OpenAI feed completeness/provenance and `ip_mismatch` labels for unsigned UA claims outside the operator IP union.
- Retain negative decisions in memory with background refresh after ten minutes, bounded by hard cache expiry. Verified identity wins; mismatch precedes browser automation and claims. Trusted mismatch is bot_spoofed (collector rank 4.5), otherwise agent_unverified.
- Cover opt-out, signatures, IP trust, operator union, missing and stale feeds; document analytics vocabulary and deployment assumptions.

## [1.5.0] — 2026-11-23

- B8 round 2: cancel replay on a later denied command in the batch, release reservations after failed consumer/replay pushes, cover late agent updates after replay and cross-layer consent, and check Document PiP through its guarded opener.
- B8 review: require missing WebGL for direct AW; exclude minimal-ui, picture-in-picture and Document PiP. Keep denied plus Chromium-only brands as ordinary scoring when WebGL works.
- Make regional analytics denied defaults conservatively unknown until update (ignore regional granted/ad-only defaults), suppress replay after a final sent while granted, and watch the primary layer even when the detector creates it; observe only an existing secondary default layer, with shared page-wide state. Document GTM template API limits, Basic/Advanced behavior and standalone load order; extend fuzz/adversarial replay validation.

- Add experimental AW (automation window / emulated desktop viewport) with weight 3 in the automationEnvironment family, using the ordinary gate for a single window corroborator or the passive Muse variant. A window profile with unavailable WebGL plus startup Notification denied or missing Google Chrome brand directly yields suspicious even during interaction; strong AW weight/family are excluded from CS proof, preserving carry only for independent ordinary evidence. Cover Linux viewport/corroborator and passive ARM/SwiftShader variants, app/fullscreen/mobile guards and synthetic headed Playwright controls; no version/CPU predicates or operator inference.
- Clarify that Vanilla intentionally deduplicates consent replay because it retains the pending classification itself.

- Replay the latest final result once on a late analytics consent grant (`traffic_replay: 'consent'`); configurable with `replayOnConsent` (default true). Observe configured/default data layers and gtag Arguments without storing consent or renewing session carry. Maximum four publications per document.
- Add GTM DLV ID 18 and GA4 event mapping for `traffic_replay`; keep the final trigger and Once per event. Rebuild ES5 dist, SRI and pinned README snippet.

## [1.4.1] — 2026-11-23

- Second review: reject hidden/tiny UC controls; accept hyphenated server operators and rdns_match verification; repair signal evidence, UC/BT regression coverage, paired-key fuzzing and payload/size documentation.

- Explicitly clear non-applicable agent and claim fields on every browser data-layer publication to avoid stale GTM identity.
- Require prior trusted page input and visible client rects for UC; pair BT input with trusted keydown timestamps to avoid compressed input creation times (synthetic regression; physical stall test pending).
- Exclude language-only worker differences from WK and stop WK alone from opening the suspicious gate. DH remains unchanged. UB still directly labels suspicious but cannot seed CS without independent suspicious evidence; remove the GTM traffic_class User Property mapping.
- Prefer verified B7 server agents over browser human/suspicious in the imported GTM current-class variable, with crawler/intermediary exclusions.
- Update signal registry, generated catalogue, distribution, SRI and README v1.4.1 pin (21,168 bytes minified).
- Reconcile reporting documentation with detector 1.4.1 and server library 0.6.1; use USD revenue throughout SQL, preserve infrastructure priority for current/legacy labels, separate verified unknown-purpose agents, and deduplicate transaction metrics consistently.

## [1.4.0] — 2026-11-23

- Add experimental observed Claude in Chrome 1.0.107 host declaration (DH), with `anthropic` operator and `dom_host` claim; preserve precedence, late agent phase and one-document carry.
- Add desktop Chromium, closed/absent shadow, 250 ms settling and page-CSS guards for DH; carry evidence claim with CD and map it to GA4 (DLV 17).
- Add final-only burst typing (BT, 2) and untrusted form interaction (UC, 2), sharing the interaction cap of 2. Suppress UC within 2000 ms of trusted input; neither bypasses corroboration.
- Document the owner-run evidence (4/4 hosts, 0/2 controls), privacy and false-positive limits; extend contracts/fuzz and rebuild artifacts (20,841 bytes minified).

## 1.3.0 — 2026-11-22

### Added

- Experimental WebMCP capability sampled once from document/legacy navigator, plus explicitly trusted tool activation/cancellation observation on document modelContext and legacy window. New informational `traffic_webmcp` / `traffic_webmcp_count` and public `webmcp` / `webmcpCount`; count capped at 255 per document. No class, score, carry or storage effect. Observation continues after final until pagehide; no extra publication.
- GTM `VV - DLV traffic_webmcp` (ID 16) and GA4 event parameter, registry evidence, synthetic lifecycle contracts and paired fuzz classification invariants. Version 1.3.0 ES5 bundle, SRI and container regenerated.
- Versioned signal registry and JSON Schema for every detector code, default UA token and agent element ID, with sources, product/version evidence, review dates, lifecycle status and false-positive caveats; generated [signal catalogue](docs/signals.md) in the normal build.
- CI registry contracts for schema validity, exact source inventories, weights and scoring families, retired output codes, generated documentation and non-failing 120-day review warnings.

### Fixed (2026-11-23 review corrections)

- Guard WebMCP callbacks and register model contexts through EventTarget prototypes; require Event instances and strict trusted flags.
- Observe document and navigator targets, deduplicate delivery, disconnect at saturation, and tighten lifecycle cleanup regressions.
- Document page-forgeable informational evidence and GA4 undercount after final publication.

### Documentation

- Contributor requirements for new signal evidence and lifecycle updates. Google-NotebookLM is retired as an operator token (support ended August 2026); its existing AG compatibility match is retained. Claude marker coverage explicitly excludes extension 1.0.107 closed shadow roots. The registry itself is documentation-only; the WebMCP changes above update the runtime.

## 1.2.0 — 2026-11-22

- Publish final on the first visibility change to hidden by default (`finalOnHidden: true`), still once per document, with pagehide fallback and the unchanged visible-time idle deadline. A brief tab switch ends behaviour collection early; the agent marker watcher can still escalate after final.
- Require actual booleans for config overrides; consume CA/CD/CS before applying and skip carry if storage is unwritable. Suspicious provenance uses the existing `{value, direct}` shape; passive strings remain truthful previous-class labels.
- Require a real visible-to-hidden transition for hidden finalization. Document `finalOnHidden: false` for resumed behaviour and pending probes.
- Carry suspicious results to one following document through zero-weight `CS`; consume at start, never promote or renew from CS alone, and retain the bounded storage schema.
- Regenerate the 1.2.0 ES5 bundle, SRI, GTM container and signal catalogue; tag mappings remain unchanged. Extend lifecycle, carry-over and fuzz contracts.

## [1.1.0] - 2026-11-22

### Added

- Agent UI markers (`DM`): the detector checks three exact element IDs that browser agents inject while they act (`codex-agent-overlay-root` as a child of the root element; `claude-agent-glow-border` and `claude-phantom-cursor` as children of `body`, older Claude in Chrome versions) at start and again once the watcher runs, then watches with one `MutationObserver` until found or `pagehide`. The observer covers only the child lists of the root element and `body` (no subtree), plus an `id`-only watch on up to 32 newly added direct children, so mutations inside page content cost nothing. It starts only when a `pagehide` listener is attached. A match yields `declared_agent`. Markers and placement were identified by Microsoft Clarity (MIT). Evidence level: observed, self-declared by the agent UI. The OpenAI overlay ID is confirmed in the ChatGPT desktop app's Chrome plugin; current Claude in Chrome (1.0.107) keeps its UI in a closed shadow root and is not detected, only older versions are.
- New phase `traffic_phase: 'agent'`: one extra `traffic_class` event when a marker appears after the initial publication, before or after final. The frozen `window.__visitorVerdict` snapshot is replaced; final keeps `declared_agent`.
- New optional field `traffic_agent` (`openai` | `anthropic`) on data-layer events and `agent` on `window.__visitorVerdict`, only with class `declared_agent` and only when a marker named the operator; `automated` is reported without an operator. The operator is stored with the declaration (at once when the marker is present at load or confirms a carried operator) and carried to the next document with `CD`.
- GTM container 1.1.0: `VV - DLV traffic_agent`, `VV - agent` trigger, GA4 `traffic_class` tag also fires on the agent phase and sends `traffic_agent`.
- [Conversion guidance](docs/conversion-guidance.md): Visitor Verdict only labels traffic; nothing is excluded, filtered or held by default in GA4, ad platforms or leads.

### Changed

- `traffic_version` and package version `1.1.0`; minified detector ~15.5 KB (+~1.7 KB).
- Reporting docs: All sessions is the headline; views that set labelled sessions aside are optional comparisons; agent-assisted revenue is reported as a breakdown, not a deduction.
- `codex-browser-sidebar-comments-root` is deliberately not a marker: it identifies the OpenAI browser surface, not agent control.

### Fixed

- Direct provenance is split into hard and declared evidence. In 1.0.x a UA token on a document that was automated only through a carried `CA` stored direct `automated` again, so `CA` could chain across documents. Now only direct hard evidence stores `automated`; a declaration (UA token or marker) stores `declared_agent`, so the following document is `declared_agent`, never `automated`.

### Known limits

- Markers in shadow roots (open or closed) and frames are not inspected; marker names can change with agent releases; page code can plant them. A BFCache-restored page is not watched again.
- The carried label lasts one document: after a person stops the agent and clicks on, the next page can still be `declared_agent` with `traffic_agent`.

### Documentation

- Roadmap and README: Phase 2 (server-side verification on the `phase2-verifier` branch) in development alongside Phase 1 field validation; links to Vanilla Server-Side, its first integration.
- GA4 batching note in 1.0.1 corrected after the release: leaving the page flushes the batch.
- Field-validation status: in progress since 2026-11-19, no study results yet.

## [1.0.1] - 2026-11-20

### Changed

- GTM container 1.0.1: the GA4 `traffic_class` tag now sends initial `automated` and `declared_agent` publications in addition to final results for every class, improving coverage when short visits end without final delivery.
- Clearly labelled optional first-page-view readiness trigger set, with manual setup, one-second fallback, once-per-page firing, timing risks and rollback instructions.
- Migration instructions, session-level any-hit reporting guidance and container contract coverage. Initial/final duplicates are expected; classification-event counts are not visit counts.
- BigQuery session rollup ranks `automated` above `declared_agent`, matching detector precedence.
- Measured GA4 batching note (corrected after the release, 21 November 2026): leaving the page flushes the GA4 batch, so short visits still send `page_view` and the initial classification; automation request listeners miss these unload requests. SPA pageviews stay in a separate tag.
- Detector JavaScript, distribution, probe settings and `traffic_version: '1.0.0'` are unchanged.

## [1.0.0] - 2026-11-19

### Added

- Four local traffic classes: `declared_agent`, `automated`, `suspicious` and `human`, with conservative scoring that prioritises avoiding human false positives.
- Synchronous initial classification and a final phase after visible observation time or pagehide, with duplicate-inclusion and BFCache safeguards.
- Signal catalogue covering declared user-agent tokens, webdriver/headless and automation globals, browser geometry/language/plugins/permissions, optional WebGL and worker probes, inactivity, synthetic input, rapid navigation and teleport clicks/history.
- Privacy minimisation: no identifiers, fingerprints, cookies, localStorage or detector network requests; bounded tab-session storage; local reduction of raw values to flags; debug signal codes disabled by default.
- GTM Custom HTML and importable container, configurable data-layer output, and GA4 event/user-property and session-cohort reporting documentation.
- Standalone ES5 minified distribution and SHA-384 Subresource Integrity file, alongside existing GTM outputs.
- Contract and runner-contract checks, seeded invariant fuzzing, browser controls, adversarial benchmark tooling and a manual human lab.
- Node.js 20/22 CI, contribution and security guidance, and privacy-conscious issue forms.

### Known limits

- Patched browsers, stealth and natural input can evade detection. `human` means no sufficient automation evidence, not proof of a person; declared identities are unverified claims.
- Fetchers that do not execute JavaScript produce no classification. Missing events and failed benchmark launches are unknown, never detection successes.
- Accessibility input, privacy tools, emulation, VMs and unusual settings can resemble weak signals. Synthetic controls do not establish a population false-positive rate or validate real assistive technology.
- Optional probes depend on browser support and CSP; CSP-blocked Blob workers may cause browser-generated violation reports. Storage denial removes cross-document history, and unload can lose final analytics delivery.
- GA4 events sent before classification cannot be backfilled. Automatic-event/shared-settings and last-observed user-property semantics require care; pre-consent classifications must not feed advertising platforms.
- The detector exceeds the original 5 KB minified target. ES5 syntax does not imply legacy-browser support.

[1.7.2]: https://github.com/Narrativva-Labs/visitor-verdict/releases/tag/v1.7.2
[1.7.1]: https://github.com/Narrativva-Labs/visitor-verdict/releases/tag/v1.7.1
[1.5.0]: https://github.com/Narrativva-Labs/visitor-verdict/tree/v1.5.0
[1.4.1]: https://github.com/Narrativva-Labs/visitor-verdict/tree/v1.4.1
[1.4.0]: https://github.com/Narrativva-Labs/visitor-verdict/tree/v1.4.0
[1.1.0]: https://github.com/Narrativva-Labs/visitor-verdict/releases/tag/v1.1.0
[1.0.1]: https://github.com/Narrativva-Labs/visitor-verdict/releases/tag/v1.0.1
[1.0.0]: https://github.com/Narrativva-Labs/visitor-verdict/releases/tag/v1.0.0
