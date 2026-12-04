-- Browser-only GA4 dimensions: traffic_class + traffic_detail (see ../labels.md).
-- Keep individual event parameters for compatibility; custom dimensions are not needed in BigQuery.
-- Server deployments register only vv_type + vv_detail, not traffic_* dimensions.
-- Final-only browser evidence: STRPOS(traffic_detail, '|final|') > 0.
-- Server final-only browser evidence: ENDS_WITH(vv_detail, '|final').
-- Use session-level any-hit logic; final events can include consent replay (|final|consent) and late escalation (|final|late).
-- For Vanilla >=0.5.0 use campaign-dashboard.sql Query B/B2 (vv_type/vv_detail).
-- GoogleSQL script. Edit parameters, then run the WHOLE script in BigQuery.
-- Read-only against the export; creates temporary tables and returns A--I plus evaluation windows.
-- Dataset identifiers cannot be bound parameters, hence validated dynamic SQL.
DECLARE export_dataset STRING DEFAULT 'your-project.analytics_123456789';
DECLARE web_stream_id STRING DEFAULT '1234567890'; -- REQUIRED: one GA4 web stream ID
DECLARE site_name STRING DEFAULT 'SET_SITE'; -- one site per invocation; do not pool streams
DECLARE deploy_date DATE DEFAULT DATE '2026-11-19'; -- actual site deployment date
DECLARE start_date DATE DEFAULT DATE '2026-11-19';
DECLARE end_date DATE DEFAULT DATE '2026-12-02'; -- inclusive (14 days); use completed tables only
DECLARE property_timezone STRING DEFAULT 'Europe/Prague';
DECLARE city_filter STRING DEFAULT NULL;
DECLARE long_engagement_ms INT64 DEFAULT 120000;
DECLARE padding_days INT64 DEFAULT 1;
DECLARE labelled_windows ARRAY<STRUCT<start_ts TIMESTAMP, end_ts TIMESTAMP, label STRING>> DEFAULT [];
-- Load windows.csv filtered to this site, e.g.
-- [STRUCT(TIMESTAMP '2026-11-20 09:00:00+00' AS start_ts,
--         TIMESTAMP '2026-11-20 09:02:00+00' AS end_ts,
--         'canary:default' AS label)]
-- Labels: panel:<cohort>, canary:<configuration>. No participant identifiers.
-- Windows are UTC, half-open [start,end). Exclude the WHOLE identifiable session
-- if ANY observed event overlaps a window. Unjoinable pings: exclude per event.
-- A city filter selects sessions by first observed city, pings by their own city.
-- This avoids truncating engagement/conversions within an identifiable session.

ASSERT REGEXP_CONTAINS(export_dataset, r'^[A-Za-z0-9_-]+\.[A-Za-z0-9_]+$')
  AS 'Use project.dataset without backticks';
ASSERT start_date <= end_date AND padding_days >= 0 AS 'Invalid date range/padding';
ASSERT start_date >= deploy_date AS 'start_date predates detector deployment';
ASSERT web_stream_id IS NOT NULL AND web_stream_id != '' AS 'Set one web stream ID';
ASSERT NOT EXISTS (SELECT 1 FROM UNNEST(labelled_windows) WHERE start_ts IS NULL
  OR end_ts IS NULL OR start_ts >= end_ts OR label IS NULL OR label = '') AS 'Invalid test window';

-- Semantics:
-- * Labels only: Visitor Verdict never excludes traffic. Headline is All sessions.
--   Breakdowns separate user-directed agents (agent_user), verified automation
--   platforms (automation_verified via server_intermediary), unverified browser
--   automation (automation) and uncertain traffic (suspicious).
-- * Session = the existing (user_pseudo_id, ga_session_id) pair; never coalesce
--   missing IDs to a shared value, invent an ID or join pre-consent pings later.
-- * Flags use valid event parameters on ANY event, including initial hard, agent
--   and final detector events. User properties are never used here (the
--   traffic_class user property was removed in GTM 1.4.1).
-- * first_class/last_class follow export order, not class precedence. Session
--   class_group uses ANY evidence across the session, so a later human event
--   cannot erase earlier automation or agent evidence.
-- * class_at_first_conversion means first purchase (not add_to_cart): its own
--   event parameter, otherwise latest preceding parameter in the same session.
--   No future label is backfilled. Exact export-order ties are ambiguous.
-- * GA4 event tags must map traffic_class to VV - current class at fire time.
--   Automatic events use shared settings captured when the Google tag starts.
--   Optional initial OR 1 s fallback readiness can label the first page_view;
--   the timer can still start it without a class. Later final evidence does not
--   refresh that startup value. Timing fields describe observed exported labels.
--   The dedicated detector tag sends initial automated/declared_agent, agent
--   escalations, and all final classes; a short visit may deliver only initial.
-- * The current 1.6.0 container may send up to five traffic_class hits per page
--   (initial, agent, final, late suspicious escalation, consent replay). It keeps
--   all 8 DLV mappings plus traffic_detail (CSP-safe sandboxed variable template).
--   valid_agent() accepts any valid operator slug from browser markers or server
--   echo (not only openai/anthropic). traffic_agent_claim='server_intermediary'
--   is separated into automation_verified rather than agent_user; dom_host is
--   exposed in any_dom_host / agent_claim for false-positive monitoring.
--   Note: browser-only ua_token declarations include some crawlers (e.g. GPTBot,
--   CCBot, Applebot); use agent_claim or server-side verification (campaign-dashboard.sql
--   Query B) to separate crawlers from interactive user agents.
--   Server echo signature/IP claims do not encode purpose; browser agent_user
--   is a declaration group, not verified user intent. Query B/B2 in
--   campaign-dashboard.sql separates agent_verified_unknown_purpose.
-- * Session flags below use ANY hit (COUNTIF > 0), so initial/agent/final hits
--   do not inflate session cohorts. A/F2/H/evaluation event counts are delivery
--   diagnostics, NOT visits or recall.
-- * Revenue and purchases: ecommerce.purchase_revenue_in_usd (USD, matching
--   campaign-dashboard.sql; USD is used even within a single property), deduplicated by non-empty ecommerce.transaction_id
--   within the scanned stream (un-ID'd purchases are kept).
--   The purchase_revenue output alias always means USD. Not refund-adjusted.
--   Purchases and leads are always reported separately, never summed together.
-- * A counts event parameters only; missing remains unknown.
-- * B--F1 use the local date of ga_session_id (epoch seconds). Cohorts overlap;
--   each session contributes once within each applicable cohort.
-- * Missing IDs still contribute events in A/F2, never fabricated users/sessions.
--   Null IDs may occur in cookieless pings, but are not proof of consent denial.
-- * Daily tables only: no intraday double counting. Re-run recent dates after
--   late arrivals (GA4 updates daily tables for up to three days).
-- * Padding recovers boundary events, not unbounded sessions. Last class and
--   engagement are limited to available tables; open sessions remain provisional.
-- * Requires modern GA4 session_traffic_source_last_click fields. For old schemas
--   replace unavailable source/medium/channel expressions below with CAST(NULL AS
--   STRING); channel then stays unknown. Do not substitute first-user traffic_source.
-- * Only existing GA4 fields are read; no detector signals, fingerprint or new IDs.
-- Schema: https://support.google.com/analytics/answer/7029846?hl=en
-- Attribution: https://developers.google.com/analytics/bigquery/traffic-attribution-data

CREATE TEMP FUNCTION valid_class(v STRING) AS
  (IF(v IN ('human', 'suspicious', 'automated', 'declared_agent'), v, NULL));

-- Accept any valid operator slug (browser markers + all server-registry operators).
CREATE TEMP FUNCTION valid_agent(v STRING) AS (
  IF(REGEXP_CONTAINS(LOWER(TRIM(v)), r'^[a-z0-9][a-z0-9_-]{0,63}$')
     AND LOWER(TRIM(v)) NOT IN ('none', 'unknown', 'null', 'undefined'),
    LOWER(TRIM(v)), NULL));

-- Evidence claim (browser: dom_marker, dom_host, ua_token; server echo:
-- server_signature, server_ip, server_intermediary, poppy_session, etc.).
CREATE TEMP FUNCTION valid_agent_claim(v STRING) AS (
  IF(REGEXP_CONTAINS(LOWER(TRIM(v)), r'^[a-z][a-z0-9_]{0,63}$')
     AND LOWER(TRIM(v)) NOT IN ('none', 'unknown', 'null', 'undefined'),
    LOWER(TRIM(v)), NULL));

-- Two-sided 95% Wilson score interval. Undefined for n=0; never use
-- weighted pseudo-counts here. Reference: NIST prc241 (linked in protocol).
CREATE TEMP FUNCTION wilson(k FLOAT64, n FLOAT64) AS (
  STRUCT(
    IF(n > 0, GREATEST(0.0, (k/n + 3.841458820694124/(2*n)
      - 1.959963984540054*SQRT((k/n)*(1-k/n)/n + 3.841458820694124/(4*n*n)))
      / (1+3.841458820694124/n)), NULL) AS lo,
    IF(n > 0, LEAST(1.0, (k/n + 3.841458820694124/(2*n)
      + 1.959963984540054*SQRT((k/n)*(1-k/n)/n + 3.841458820694124/(4*n*n)))
      / (1+3.841458820694124/n)), NULL) AS hi));

EXECUTE IMMEDIATE FORMAT('''
CREATE TEMP TABLE raw AS
SELECT
  stream_id, @site AS site,
  (SELECT value.string_value FROM UNNEST(event_params)
   WHERE key = 'traffic_version' LIMIT 1) AS traffic_version,
  -- Query and fragment discarded; paths stay restricted (may contain PII).
  COALESCE(REGEXP_EXTRACT((SELECT value.string_value FROM UNNEST(event_params)
    WHERE key = 'page_location' LIMIT 1), r'^https?://[^/?#]+([^?#]*)'), '') AS page_path,
  PARSE_DATE('%%Y%%m%%d', event_date) AS day,
  event_timestamp, event_name, user_pseudo_id,
  batch_page_id, batch_ordering_id, batch_event_index,
  COALESCE(ecommerce.purchase_revenue_in_usd, 0) AS purchase_revenue,
  NULLIF(TRIM(ecommerce.transaction_id), '') AS transaction_id,
  (SELECT COALESCE(value.int_value, SAFE_CAST(value.string_value AS INT64))
   FROM UNNEST(event_params) WHERE key = 'ga_session_id' LIMIT 1) AS ga_session_id,
  (SELECT value.string_value FROM UNNEST(event_params)
   WHERE key = 'traffic_class' LIMIT 1) AS param_class_raw,
  (SELECT value.string_value FROM UNNEST(event_params)
   WHERE key = 'traffic_phase' LIMIT 1) AS phase,
  (SELECT value.string_value FROM UNNEST(event_params)
   WHERE key = 'traffic_detail' LIMIT 1) AS traffic_detail,
  (SELECT value.string_value FROM UNNEST(event_params)
   WHERE key = 'traffic_agent' LIMIT 1) AS param_agent_raw,
  (SELECT value.string_value FROM UNNEST(event_params)
   WHERE key = 'traffic_agent_claim' LIMIT 1) AS param_agent_claim_raw,
  (SELECT COALESCE(value.int_value, SAFE_CAST(value.string_value AS INT64))
   FROM UNNEST(event_params) WHERE key = 'traffic_score' LIMIT 1) AS traffic_score,
  COALESCE((SELECT COALESCE(value.int_value, SAFE_CAST(value.string_value AS INT64))
   FROM UNNEST(event_params) WHERE key = 'engagement_time_msec' LIMIT 1), 0)
    AS engagement_ms,
  COALESCE((SELECT COALESCE(value.int_value, SAFE_CAST(value.string_value AS INT64))
   FROM UNNEST(event_params) WHERE key = 'session_engaged' LIMIT 1), 0) = 1
    AS is_engaged,
  session_traffic_source_last_click.cross_channel_campaign.source AS attributed_source,
  session_traffic_source_last_click.cross_channel_campaign.medium AS attributed_medium,
  session_traffic_source_last_click.cross_channel_campaign.default_channel_group
    AS default_channel,
  session_traffic_source_last_click.manual_campaign.source AS manual_source,
  session_traffic_source_last_click.manual_campaign.medium AS manual_medium,
  session_traffic_source_last_click.google_ads_campaign.campaign_name AS google_ads_campaign,
  collected_traffic_source.manual_source AS collected_source,
  collected_traffic_source.manual_medium AS collected_medium,
  -- Keep only hostname, not the referrer URL, for an optional referral annotation.
  NET.HOST((SELECT value.string_value FROM UNNEST(event_params)
    WHERE key = 'page_referrer' LIMIT 1)) AS referrer_host,
  device.category AS device_category, device.web_info.browser AS browser,
  device.operating_system AS operating_system, geo.country AS country,
  geo.city AS city, privacy_info.analytics_storage AS analytics_storage
FROM `%s.events_*`
WHERE _TABLE_SUFFIX BETWEEN @scan_start AND @scan_end
  AND REGEXP_CONTAINS(_TABLE_SUFFIX, r'^[0-9]{8}$')
  AND platform = 'WEB' AND stream_id = @web_stream_id
''', export_dataset)
USING FORMAT_DATE('%Y%m%d', DATE_SUB(start_date, INTERVAL padding_days DAY)) AS scan_start,
      FORMAT_DATE('%Y%m%d', DATE_ADD(end_date, INTERVAL padding_days DAY)) AS scan_end,
      web_stream_id AS web_stream_id, site_name AS site;

CREATE TEMP TABLE normalized AS
SELECT *,
  valid_class(param_class_raw) AS param_class,
  valid_agent(param_agent_raw) AS param_agent,
  valid_agent_claim(param_agent_claim_raw) AS param_agent_claim,
  EXISTS (SELECT 1 FROM UNNEST(labelled_windows) w
    WHERE TIMESTAMP_MICROS(event_timestamp) >= w.start_ts
      AND TIMESTAMP_MICROS(event_timestamp) < w.end_ts) AS in_test_window,
  ARRAY(SELECT DISTINCT w.label FROM UNNEST(labelled_windows) w
    WHERE TIMESTAMP_MICROS(event_timestamp) >= w.start_ts
      AND TIMESTAMP_MICROS(event_timestamp) < w.end_ts) AS evaluation_labels
FROM raw;

CREATE TEMP TABLE session_scope AS
SELECT user_pseudo_id, ga_session_id,
  LOGICAL_OR(in_test_window) AS exclude_test,
  ARRAY_AGG(STRUCT(city) ORDER BY event_timestamp, batch_page_id,
    batch_ordering_id, batch_event_index LIMIT 1)[OFFSET(0)].city AS first_city
FROM normalized
WHERE user_pseudo_id IS NOT NULL AND ga_session_id IS NOT NULL
GROUP BY user_pseudo_id, ga_session_id;

CREATE TEMP TABLE events AS
SELECT n.* FROM normalized n
LEFT JOIN session_scope s USING (user_pseudo_id, ga_session_id)
WHERE CASE WHEN n.user_pseudo_id IS NOT NULL AND n.ga_session_id IS NOT NULL
  THEN NOT s.exclude_test AND (city_filter IS NULL OR s.first_city = city_filter)
  ELSE NOT n.in_test_window AND (city_filter IS NULL OR n.city = city_filter) END;

-- Forward fill only within an identifiable session. The purchase's own valid
-- parameter takes precedence because CURRENT ROW is included. No user property.
-- tx_rn deduplicates repeat purchase events sharing a non-empty transaction_id
-- across the scanned stream (e.g. thank-you page reloads).
CREATE TEMP TABLE ordered_events AS
WITH eligible AS (
  SELECT * FROM events
  WHERE user_pseudo_id IS NOT NULL AND ga_session_id IS NOT NULL
), numbered AS (
  SELECT *, ROW_NUMBER() OVER (
      PARTITION BY site, stream_id, transaction_id
      ORDER BY event_timestamp, COALESCE(batch_page_id, 0),
        COALESCE(batch_ordering_id, 0), COALESCE(batch_event_index, 0)
    ) AS tx_rn
  FROM eligible WHERE event_name = 'purchase' AND transaction_id IS NOT NULL
  UNION ALL
  SELECT *, CAST(NULL AS INT64) AS tx_rn
  FROM eligible WHERE event_name != 'purchase' OR transaction_id IS NULL
)
SELECT *,
  LAST_VALUE(param_class IGNORE NULLS) OVER (
    PARTITION BY user_pseudo_id, ga_session_id
    ORDER BY event_timestamp, batch_page_id, batch_ordering_id, batch_event_index
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS class_as_of_event

FROM numbered
WHERE user_pseudo_id IS NOT NULL AND ga_session_id IS NOT NULL;

CREATE TEMP TABLE session_rollup AS
SELECT user_pseudo_id, ga_session_id,
  ANY_VALUE(site) AS site, ANY_VALUE(stream_id) AS stream_id,
  CASE WHEN COUNT(DISTINCT traffic_version) > 1 THEN 'mixed'
       ELSE COALESCE(MAX(traffic_version), 'unknown') END AS traffic_version,
  COUNTIF(traffic_version IS NULL) > 0 AS has_unversioned_events,
  COUNT(DISTINCT param_class) > 1 AS class_transition,
  -- Detector precedence: automated outranks declared_agent.
  CASE MAX(CASE param_class WHEN 'automated' THEN 4 WHEN 'declared_agent' THEN 3
    WHEN 'suspicious' THEN 2 WHEN 'human' THEN 1 ELSE 0 END)
    WHEN 4 THEN 'automated' WHEN 3 THEN 'declared_agent'
    WHEN 2 THEN 'suspicious' WHEN 1 THEN 'human' ELSE 'unknown' END AS worst_class,
  -- Separate automation_verified (server_intermediary) from user-directed agents.
  CASE
    WHEN COUNTIF(param_class = 'automated') > 0 THEN 'automation'
    WHEN COUNTIF(param_agent_claim = 'server_intermediary') > 0 THEN 'automation_verified'
    WHEN COUNTIF(param_class = 'declared_agent'
           AND COALESCE(param_agent_claim, '') != 'server_intermediary') > 0 THEN 'agent_user'
    WHEN COUNTIF(param_class = 'suspicious') > 0 THEN 'suspicious'
    WHEN COUNTIF(param_class = 'human') > 0 THEN 'no automation detected'
    ELSE 'unknown' END AS class_group,
  DATE(TIMESTAMP_SECONDS(ga_session_id), property_timezone) AS session_day,
  COUNTIF(param_class = 'automated') > 0 AS any_automated,
  COUNTIF(param_agent_claim = 'server_intermediary') > 0 AS any_automation_verified,
  COUNTIF(param_class = 'declared_agent'
    AND COALESCE(param_agent_claim, '') != 'server_intermediary') > 0 AS any_agent_user,
  COUNTIF(param_class = 'declared_agent') > 0 AS any_declared,
  COUNTIF(param_class = 'suspicious') > 0 AS any_suspicious,
  COUNTIF(param_agent_claim = 'dom_host') > 0 AS any_dom_host,
  COUNTIF(param_class IS NOT NULL) > 0 AS has_class,
  -- User-directed agent operator (excludes server_intermediary). Carried labels
  -- last one page, so a page after the person takes over can still carry them.
  COUNTIF(param_agent IS NOT NULL
    AND COALESCE(param_agent_claim, '') != 'server_intermediary') > 0 AS has_agent_operator,
  CASE WHEN COUNT(DISTINCT IF(COALESCE(param_agent_claim, '') != 'server_intermediary',
         param_agent, NULL)) > 1 THEN 'mixed'
       ELSE MAX(IF(COALESCE(param_agent_claim, '') != 'server_intermediary',
         param_agent, NULL)) END AS agent_operator,
  CASE WHEN COUNT(DISTINCT IF(param_agent_claim = 'server_intermediary',
         param_agent, NULL)) > 1 THEN 'mixed'
       ELSE MAX(IF(param_agent_claim = 'server_intermediary',
         param_agent, NULL)) END AS automation_verified_operator,
  CASE WHEN COUNT(DISTINCT param_agent_claim) > 1 THEN 'mixed'
       ELSE MAX(param_agent_claim) END AS agent_claim,
  ARRAY_AGG(param_class IGNORE NULLS ORDER BY event_timestamp, batch_page_id,
    batch_ordering_id, batch_event_index LIMIT 1)[SAFE_OFFSET(0)] AS first_class,
  ARRAY_AGG(param_class IGNORE NULLS ORDER BY event_timestamp DESC, batch_page_id DESC,
    batch_ordering_id DESC, batch_event_index DESC LIMIT 1)[SAFE_OFFSET(0)] AS last_class,
  ARRAY_AGG(IF(event_name = 'purchase', STRUCT(class_as_of_event AS class), NULL)
    IGNORE NULLS ORDER BY event_timestamp, batch_page_id, batch_ordering_id,
    batch_event_index LIMIT 1)[SAFE_OFFSET(0)].class AS class_at_first_conversion,
  -- Deduplicated purchases and USD revenue by transaction_id.
  SUM(IF(event_name = 'purchase' AND (transaction_id IS NULL OR tx_rn = 1),
    purchase_revenue, 0)) AS purchase_revenue,
  COUNTIF(event_name = 'purchase' AND (transaction_id IS NULL OR tx_rn = 1)) AS purchases,
  COUNTIF(event_name = 'purchase') AS purchase_events,
  COUNT(DISTINCT IF(event_name = 'purchase' AND tx_rn = 1, transaction_id, NULL)) AS unique_transactions,
  COUNTIF(event_name = 'traffic_class') > 0 AS has_detector_event,
  COUNTIF(event_name = 'traffic_class' AND phase = 'final') > 0 AS has_final_event,
  LOGICAL_OR(is_engaged) AS engaged,
  SUM(engagement_ms) AS engagement_ms,
  COUNT(*) AS events, COUNTIF(event_name = 'page_view') AS pageviews,
  COUNTIF(event_name = 'generate_lead') AS leads,
  COUNTIF(event_name = 'add_to_cart') AS carts,
  -- Keep session attribution and simple observed fallback separate.
  ARRAY_AGG(IF(attributed_source IS NOT NULL OR manual_source IS NOT NULL OR google_ads_campaign IS NOT NULL,
    STRUCT(
      COALESCE(attributed_source, manual_source, IF(google_ads_campaign IS NOT NULL, 'google', NULL)) AS source,
      COALESCE(attributed_medium, manual_medium, IF(google_ads_campaign IS NOT NULL, 'cpc', NULL)) AS medium), NULL)
    IGNORE NULLS ORDER BY event_timestamp DESC LIMIT 1)[SAFE_OFFSET(0)] AS attributed,
  ARRAY_AGG(IF(collected_source IS NOT NULL,
    STRUCT(collected_source AS source, collected_medium AS medium), NULL)
    IGNORE NULLS ORDER BY event_timestamp LIMIT 1)[SAFE_OFFSET(0)] AS collected,
  ARRAY_AGG(default_channel IGNORE NULLS ORDER BY event_timestamp DESC
    LIMIT 1)[SAFE_OFFSET(0)] AS default_channel,
  ARRAY_AGG(STRUCT(device_category, browser, operating_system, country, city,
    referrer_host) ORDER BY event_timestamp, batch_page_id, batch_ordering_id,
    batch_event_index LIMIT 1)[OFFSET(0)] AS first_observed
FROM ordered_events
GROUP BY user_pseudo_id, ga_session_id;

CREATE TEMP TABLE sessions AS
SELECT *,
  COALESCE(attributed.source, collected.source, '(unknown)') AS source,
  COALESCE(IF(attributed.source IS NOT NULL, attributed.medium, collected.medium),
    '(unknown)') AS medium,
  COALESCE(default_channel, '(unknown)') AS session_default_channel,
  CASE WHEN attributed.source IS NOT NULL THEN 'exported_session_attribution'
       WHEN collected.source IS NOT NULL THEN 'first_collected_source_fallback'
       ELSE 'unknown' END AS source_basis,
  -- Editable annotation of referring domains, not an AI/agent identity test.
  -- Referrer alone never supplies source/medium or Google's channel group.
  REGEXP_CONTAINS(LOWER(COALESCE(attributed.source, collected.source, '')),
    r'(^|[./])(chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai|copilot\.microsoft\.com|gemini\.google\.com|you\.com|chat\.mistral\.ai)([/:]|$)')
  OR REGEXP_CONTAINS(LOWER(COALESCE(first_observed.referrer_host, '')),
    r'(^|\.)(chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai|copilot\.microsoft\.com|gemini\.google\.com|you\.com|chat\.mistral\.ai)$')
    AS ai_referral_annotation
FROM session_rollup
WHERE session_day BETWEEN start_date AND end_date;

-- One row per session already contains metrics BEFORE any cohort expansion or
-- reporting joins. Never join raw event rows to sessions and re-sum these metrics.
-- Cohorts overlap intentionally: do not sum them into an all-traffic total.
-- User agents (agent_user), verified automation platforms (automation_verified),
-- browser automation (automation) and uncertain traffic (suspicious) are kept separate.
CREATE TEMP TABLE cohort_sessions AS
SELECT s.*, cohort
FROM sessions s CROSS JOIN UNNEST([
  'All sessions',
  IF(class_group = 'agent_user', 'Labelled: agent_user', NULL),
  IF(class_group = 'automation_verified', 'Labelled: automation_verified', NULL),
  IF(class_group = 'automation', 'Labelled: automation', NULL),
  IF(class_group = 'suspicious', 'Labelled: suspicious', NULL),
  IF(class_group = 'unknown', 'Unclassified (unknown)', NULL),
  IF(NOT any_automated AND NOT any_automation_verified,
     'Comparison: without automation & automation_verified', NULL),
  IF(NOT any_automated AND NOT any_automation_verified AND NOT any_agent_user,
     'Comparison: without automation, automation_verified & agent_user', NULL),
  IF(NOT any_automated AND NOT any_automation_verified AND NOT any_agent_user AND NOT any_suspicious,
     'Comparison: stricter (also without suspicious)', NULL),
  IF(has_class AND NOT any_automated AND NOT any_automation_verified AND NOT any_agent_user AND NOT any_suspicious,
     'Observed human-only cohort (diagnostic)', NULL)
]) AS cohort WHERE cohort IS NOT NULL;

-- A. Event-label coverage; user property is deliberately not used.
SELECT site, stream_id, traffic_version, day, COALESCE(param_class, 'unclassified') AS event_class,
  param_agent_claim AS agent_claim, traffic_detail,
  COUNT(*) AS events,
  COUNTIF(user_pseudo_id IS NULL OR ga_session_id IS NULL) AS unjoinable_events
FROM events WHERE day BETWEEN start_date AND end_date
GROUP BY site, stream_id, traffic_version, day, event_class, agent_claim, traffic_detail
ORDER BY day, event_class, agent_claim;

-- B. Headline All sessions alongside separated label breakdowns and optional
-- comparisons. Purchase conversion uses the SAME cohort in numerator and
-- denominator; purchases and leads stay separate. Revenue is USD
-- purchase_revenue deduplicated by transaction_id (not refund-adjusted).
SELECT site, stream_id, traffic_version, session_day, cohort, COUNT(*) AS sessions,
  COUNTIF(purchases > 0) AS purchasing_sessions,
  SUM(purchases) AS purchases,
  SUM(unique_transactions) AS unique_transactions,
  SAFE_DIVIDE(COUNTIF(purchases > 0), COUNT(*)) AS purchase_conversion_rate,
  SUM(purchase_revenue) AS purchase_revenue,
  COUNTIF(leads > 0) AS lead_sessions,
  SUM(leads) AS leads,
  SAFE_DIVIDE(COUNTIF(leads > 0), COUNT(*)) AS lead_conversion_rate,
  COUNTIF(has_class) AS sessions_with_class,
  COUNTIF(NOT has_class) AS sessions_without_class,
  SAFE_DIVIDE(COUNTIF(has_class), COUNT(*)) AS class_coverage,
  COUNTIF(any_suspicious) AS suspicious_sessions,
  COUNTIF(engaged) AS engaged_sessions,
  SUM(engagement_ms) AS engagement_time_msec, SUM(pageviews) AS pageviews,
  COUNTIF(carts > 0) AS cart_sessions
FROM cohort_sessions GROUP BY site, stream_id, traffic_version, session_day, cohort ORDER BY session_day, cohort;

-- C. Acquisition at session grain; referrals annotate attribution, not identity.
SELECT site, stream_id, traffic_version, session_day, cohort, source, medium, session_default_channel,
  source_basis, ai_referral_annotation, COUNT(*) AS sessions,
  COUNTIF(purchases > 0) AS purchasing_sessions,
  SUM(purchases) AS purchases,
  SAFE_DIVIDE(COUNTIF(purchases > 0), COUNT(*)) AS purchase_conversion_rate,
  SUM(purchase_revenue) AS purchase_revenue,
  COUNTIF(leads > 0) AS lead_sessions,
  SUM(leads) AS leads
FROM cohort_sessions GROUP BY site, stream_id, traffic_version, session_day, cohort, source, medium,
  session_default_channel, source_basis, ai_referral_annotation;

-- D. First observed environment; geography is not automation evidence.
SELECT site, stream_id, traffic_version, session_day, cohort, first_observed.device_category AS device_category,
  first_observed.browser AS browser, first_observed.operating_system AS operating_system,
  first_observed.country AS country, first_observed.city AS city,
  COUNT(*) AS sessions, COUNTIF(purchases > 0) AS purchasing_sessions,
  SUM(purchases) AS purchases, SUM(purchase_revenue) AS purchase_revenue,
  COUNTIF(leads > 0) AS lead_sessions, SUM(leads) AS leads
FROM cohort_sessions GROUP BY site, stream_id, traffic_version, session_day, cohort, device_category, browser,
  operating_system, country, city;

-- E. Evidence, claim (including dom_host monitoring) and conversion timing
-- diagnostics, not proof of false positives. Exports no session identifiers.
-- NULL first-purchase class stays unknown; sessions without a purchase can also
-- have NULL, so keep purchasing_sessions.
SELECT site, stream_id, traffic_version, session_day, class_group,
  any_automated, any_automation_verified, any_agent_user, any_suspicious, any_dom_host, has_class,
  agent_operator, automation_verified_operator, agent_claim,
  first_class, last_class, class_at_first_conversion, COUNT(*) AS sessions,
  COUNTIF(purchases > 0) AS purchasing_sessions,
  SUM(purchases) AS purchases,
  COUNTIF(leads > 0) AS lead_sessions,
  SUM(leads) AS leads,
  COUNTIF(engagement_ms >= long_engagement_ms) AS long_engagement_sessions,
  SUM(purchase_revenue) AS purchase_revenue
FROM sessions GROUP BY site, stream_id, traffic_version, session_day, class_group,
  any_automated, any_automation_verified, any_agent_user, any_suspicious, any_dom_host, has_class,
  agent_operator, automation_verified_operator, agent_claim,
  first_class, last_class, class_at_first_conversion;

-- F1. Coverage = ANY valid class parameter, not merely detector-event presence.
SELECT site, stream_id, traffic_version, session_day, has_class, has_detector_event, has_final_event,
  COUNT(*) AS sessions, COUNTIF(purchases > 0) AS purchasing_sessions,
  COUNTIF(leads > 0) AS lead_sessions
FROM sessions GROUP BY site, stream_id, traffic_version, session_day, has_class, has_detector_event, has_final_event;

-- F2. Missing-ID / cookieless pings separately, at event grain only. Missing IDs
-- do not prove consent denial. NEVER join via IP/UA, invent IDs, or merge into
-- session denominators. Revenue here is separate from joinable-session revenue
-- and deduplicated by transaction_id within F2.
WITH f2_raw AS (
  SELECT * FROM events
  WHERE day BETWEEN start_date AND end_date
    AND (user_pseudo_id IS NULL OR ga_session_id IS NULL)
), f2_events AS (
  SELECT *, ROW_NUMBER() OVER (
    PARTITION BY site, stream_id, transaction_id
    ORDER BY event_timestamp, COALESCE(batch_page_id, 0),
      COALESCE(batch_ordering_id, 0), COALESCE(batch_event_index, 0)
  ) AS tx_rn
  FROM f2_raw WHERE event_name = 'purchase' AND transaction_id IS NOT NULL
  UNION ALL
  SELECT *, CAST(NULL AS INT64) AS tx_rn
  FROM f2_raw WHERE event_name != 'purchase' OR transaction_id IS NULL
)
SELECT site, stream_id, traffic_version, day, analytics_storage, user_pseudo_id IS NULL AS missing_user_id,
  ga_session_id IS NULL AS missing_session_id, COUNT(*) AS events,
  COUNTIF(event_name = 'traffic_class') AS detector_events,
  COUNTIF(event_name = 'traffic_class' AND phase = 'initial') AS initial_events,
  COUNTIF(event_name = 'traffic_class' AND phase = 'agent') AS agent_events,
  COUNTIF(event_name = 'traffic_class' AND phase = 'final') AS final_events,
  COUNTIF(param_class IS NOT NULL) AS events_with_class_parameter,
  COUNTIF(event_name = 'purchase' AND (transaction_id IS NULL OR tx_rn = 1)) AS purchases,
  COUNTIF(event_name = 'purchase') AS purchase_events,
  SUM(IF(event_name = 'purchase' AND (transaction_id IS NULL OR tx_rn = 1),
    purchase_revenue, 0)) AS purchase_revenue,
  COUNTIF(event_name = 'generate_lead') AS leads
FROM f2_events
GROUP BY site, stream_id, traffic_version, day, analytics_storage, missing_user_id, missing_session_id;

-- JS-less fetches usually send no GA4 event at all. Blocked tags, deployment gaps
-- and pagehide loss also limit coverage. Scan padding is finite; first/last and
-- flags are provisional for open/boundary sessions. Increase padding if needed.
-- Rebuild recent dates for late arrivals; daily export is observed, not modeled.
-- A rise in CR after setting aside low-converting sessions is arithmetic, not
-- evidence of marketing lift.

-- Study headline: one invocation per site/stream and date interval. Worst class
-- is precedence, not last label. Unknown sessions remain in every denominator.
-- Missing-version events are reported, never silently filtered from coverage.
SELECT site, stream_id, traffic_version, class_group, worst_class, class_transition,
  COUNT(*) AS sessions
FROM sessions
GROUP BY site, stream_id, traffic_version, class_group, worst_class, class_transition;

WITH counts AS (
  SELECT s.site, s.stream_id,
    IF(GROUPING(s.traffic_version) = 1, '(all versions)', s.traffic_version) AS traffic_version,
    COUNT(*) AS n,
    COUNTIF(any_automated) AS automated_k,
    COUNTIF(NOT any_automated AND any_automation_verified) AS automation_verified_k,
    COUNTIF(class_group = 'agent_user') AS agent_user_k,
    COUNTIF(any_suspicious AND NOT any_automated AND NOT any_automation_verified AND NOT any_agent_user)
      AS suspicious_only_k,
    COUNTIF(has_class) AS coverage_k,
    COUNTIF(has_unversioned_events) AS sessions_with_unversioned_events,
    COUNTIF(engaged) AS engaged_n,
    COUNTIF(engaged AND any_automated) AS engaged_automated_k,
    COUNTIF(engaged AND class_group = 'agent_user') AS engaged_agent_user_k,
    COUNTIF(purchases > 0) AS converting_n,
    COUNTIF(purchases > 0 AND any_automated) AS converting_automated_k,
    COUNTIF(purchases > 0 AND class_group = 'agent_user') AS converting_agent_user_k
  FROM sessions s GROUP BY GROUPING SETS ((s.site, s.stream_id),
    (s.site, s.stream_id, s.traffic_version))
)
SELECT *, n - coverage_k AS without_class,
  SAFE_DIVIDE(automated_k, n) AS automated_share, wilson(automated_k, n) AS automated_ci95,
  SAFE_DIVIDE(automation_verified_k, n) AS automation_verified_share,
  wilson(automation_verified_k, n) AS automation_verified_ci95,
  SAFE_DIVIDE(agent_user_k, n) AS agent_user_share, wilson(agent_user_k, n) AS agent_user_ci95,
  SAFE_DIVIDE(coverage_k, n) AS coverage, wilson(coverage_k, n) AS coverage_ci95,
  SAFE_DIVIDE(engaged_automated_k, engaged_n) AS engaged_automated_rate,
  wilson(engaged_automated_k, engaged_n) AS engaged_automated_ci95,
  SAFE_DIVIDE(converting_automated_k, converting_n) AS converting_automated_rate,
  wilson(converting_automated_k, converting_n) AS converting_automated_ci95
FROM counts;

-- This page-level diagnostic uses event dates, not complete session/page cohorts.
-- A page_view before the range end and final after it lowers boundary coverage.
-- G. Page-level coverage diagnostic. Existing GA4 batch_page_id is used ONLY
-- inside an existing identifiable session; never synthesize a document ID from
-- a URL or join cookieless pings. Repeated paths are not merged into pages.
-- This is observable GA4 page coverage, not all actual website page loads.
CREATE TEMP TABLE observed_pages AS
SELECT site, stream_id, user_pseudo_id, ga_session_id, batch_page_id,
  CASE WHEN COUNT(DISTINCT traffic_version) > 1 THEN 'mixed'
    ELSE COALESCE(MAX(traffic_version), 'unknown') END AS traffic_version,
  ARRAY_AGG(page_path ORDER BY event_timestamp LIMIT 1)[OFFSET(0)] AS page_path,
  COUNTIF(event_name = 'page_view') AS pageviews,
  COUNTIF(param_class IS NOT NULL) > 0 AS any_class,
  COUNTIF(event_name = 'traffic_class' AND phase = 'final'
    AND param_class IS NOT NULL) > 0 AS final_class
FROM events WHERE day BETWEEN start_date AND end_date
  AND user_pseudo_id IS NOT NULL AND ga_session_id IS NOT NULL
  AND batch_page_id IS NOT NULL
GROUP BY site, stream_id, user_pseudo_id, ga_session_id, batch_page_id;

SELECT site, stream_id, traffic_version, COUNT(*) AS observed_pages,
  COUNTIF(pageviews > 0) AS pages_with_page_view,
  COUNTIF(any_class) AS pages_with_any_class,
  COUNTIF(final_class) AS pages_with_final_class,
  wilson(COUNTIF(any_class), COUNT(*)) AS any_class_ci95
FROM observed_pages GROUP BY site, stream_id, traffic_version;

SELECT site, stream_id, day, COUNTIF(event_name = 'page_view') AS pageviews,
  COUNTIF(event_name = 'page_view' AND (user_pseudo_id IS NULL
    OR ga_session_id IS NULL OR batch_page_id IS NULL)) AS unassignable_pageviews
FROM events WHERE day BETWEEN start_date AND end_date
GROUP BY site, stream_id, day;

-- H. Event-grain score histogram (initial and final kept separate). Sentinel
-- 100 is hard/declared/inherited evidence, NOT a calibrated probability.
-- Session engagement/purchase are associations, never ground truth.
SELECT e.site, e.stream_id, COALESCE(e.traffic_version, 'unknown') AS traffic_version,
  e.phase, COALESCE(e.param_class, 'unknown') AS traffic_class, e.param_agent_claim AS agent_claim,
  e.traffic_score, s.engaged, s.purchases > 0 AS purchasing, COUNT(*) AS detector_events
FROM events e LEFT JOIN sessions s USING (user_pseudo_id, ga_session_id)
WHERE e.day BETWEEN start_date AND end_date AND e.event_name = 'traffic_class'
GROUP BY e.site, e.stream_id, COALESCE(e.traffic_version, 'unknown'), e.phase,
  COALESCE(e.param_class, 'unknown'), e.param_agent_claim,
  e.traffic_score, s.engaged, purchasing;
-- No threshold counterfactual: class depends on families and direct rules too.
-- Aggregate scores cannot reconstruct the result at another threshold.

-- I. Engagement strata: review flags, never declare engaged traffic human.
SELECT site, stream_id, traffic_version, engaged, purchases > 0 AS purchasing,
  COUNT(*) AS n,
  COUNTIF(any_automated) AS automated_k,
  wilson(COUNTIF(any_automated), COUNT(*)) AS automated_ci95,
  COUNTIF(NOT any_automated AND any_automation_verified) AS automation_verified_k,
  COUNTIF(class_group = 'agent_user') AS agent_user_k,
  COUNTIF(any_suspicious AND NOT any_automated AND NOT any_automation_verified AND NOT any_agent_user)
    AS suspicious_only_k,
  COUNTIF(NOT has_class) AS unknown_k
FROM sessions GROUP BY site, stream_id, traffic_version, engaged, purchasing;

-- Evaluation cohorts: normalized retains window events excluded from A--I.
-- LEFT JOIN preserves windows with zero delivery. These are event counts, not
-- run recall: the CSV supplies attempted-run denominators. Background traffic
-- in public windows can contaminate matches; adjudicate with the protocol.
SELECT site_name AS site, web_stream_id AS stream_id, w.start_ts, w.end_ts, w.label,
  COUNT(n.event_timestamp) AS observed_events,
  COUNTIF(n.event_name = 'traffic_class') AS detector_events,
  COUNTIF(n.event_name = 'traffic_class' AND n.param_class IS NOT NULL) AS classified_events,
  COUNTIF(n.event_name = 'traffic_class' AND n.param_class = 'automated') AS automated_events,
  COUNTIF(n.event_name = 'traffic_class' AND n.param_class = 'declared_agent') AS declared_agent_events,
  COUNTIF(n.event_name = 'traffic_class' AND n.param_class = 'suspicious') AS suspicious_events,
  COUNTIF(n.event_name = 'traffic_class' AND n.param_class = 'human') AS human_events,
  COUNTIF(n.event_name = 'traffic_class' AND n.phase = 'initial') AS initial_events,
  COUNTIF(n.event_name = 'traffic_class' AND n.phase = 'final') AS final_events,
  ARRAY_AGG(DISTINCT n.traffic_version IGNORE NULLS) AS observed_versions
FROM UNNEST(labelled_windows) w LEFT JOIN normalized n
  ON TIMESTAMP_MICROS(n.event_timestamp) >= w.start_ts
 AND TIMESTAMP_MICROS(n.event_timestamp) < w.end_ts
GROUP BY w.start_ts, w.end_ts, w.label;
