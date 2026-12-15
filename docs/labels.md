# Two columns for Visitor Verdict labels

Use two event-scoped custom dimensions in GA4. Choose the pair for your deployment:

| Deployment | Labels sent to GA4 | Register these two dimensions |
|---|---|---|
| Web GTM only, no server | Browser class and compact browser detail, plus individual event parameters | `traffic_class`, `traffic_detail` |
| Server-side GTM (`visitor-verdict-sgtm`) | Combined browser and server result | `vv_type`, `vv_detail` |
| Vanilla collector | Combined browser and verified server result | `vv_type`, `vv_detail` |

With sGTM or Vanilla, you do not need any `traffic_*` custom dimensions. Keep browser parameters as server inputs and for BigQuery; registering a dimension is separate from sending a parameter. The sGTM template reads browser evidence and IP rules, and derives labels from signature evidence returned by its verification service. The service performs cryptography; the template computes the type. Vanilla uses the Node verifier.

## Browser detail

`traffic_detail` has four positions:

```text
agent|claim|phase|replay
anthropic|dom_host|final|-
meta|fingerprint|final|-
-|-|initial|-
-|-|final|consent
-|-|final|late
openai|server_signature|agent|-
```

Each position accepts only a string matching `[a-z][a-z_]{0,31}`; missing or invalid values become `-`. This validates the shape of an enum, not the truth of a claim. The fourth position carries `consent` for a late analytics consent replay, `late` for a 1.6.0 late human → suspicious final escalation, or `-` otherwise. The bundled CSP-safe GTM variable template **VV - traffic_detail** ([`gtm/templates/vv-traffic-detail.tpl`](../gtm/templates/vv-traffic-detail.tpl)) composes the value from the four data-layer publication keys without Custom JavaScript (`unsafe-eval`). The detector itself does not emit it. A declared operator appears only with `declared_agent`. The single exception is the probabilistic MS hint `meta` / `fingerprint`, which can accompany `suspicious` or `automated`; it is never a declaration or verified identity. An operator can be absent even for a declared UA token; `human` means no automation detected.

The `traffic_class` event still sends individual parameters `traffic_class`, `traffic_phase`, `traffic_score`, `traffic_version`, `traffic_agent`, `traffic_webmcp`, `traffic_agent_claim` and `traffic_replay`, plus the new `traffic_detail`. Only the class and detail dimensions are recommended; individual dimensions are optional for research. Use the claim position to monitor experimental `dom_host` separately from `dom_marker` and `ua_token`.

## Server detail

The existing server format stays unchanged:

```text
operator|verification|purpose|claim|browser_class|browser_phase
openai|signature_valid|user_directed|signature_agent|human|final
```

`vv_detail` has six positions and is at most 100 characters. Unknown operator is `none`; absent positions are `-`. See the [server label dictionary](conversion-guidance.md#server-labels-library-082) for values and verification limits. An operator name alone is not verification or proof of customer intent.

## Final observations and counting

For browser final observations, filter **Traffic detail contains `|final|`**. For server final browser observations, filter **Visitor detail ends with `|final`**; server-only hits without a browser phase will not match. Apply the filter with the type condition on the same event. To count sessions with final evidence, use a session segment containing such an event and retain the rest of each session for revenue reporting.

These filters select final observations, not unique visits: both a consent replay (`-|-|final|consent`) and a 1.6.0 late human → suspicious escalation (`-|-|final|late`) are additional final browser events, and several pages in a session can finalize. Count sessions with any matching evidence; never sum classification events as visits. Keep All sessions and all revenue as the headline, with missing labels shown as unknown.

## Why two names?

`traffic_*` records browser observations. `vv_*` records the server result combining browser evidence with server checks. A server can recognise an agent that looks human in the browser, so the two pairs are not interchangeable. Use the server pair when a server is present; do not rename browser fields to pretend they are verified. See [GTM setup and GA4 reporting](ga4-reporting.md).
