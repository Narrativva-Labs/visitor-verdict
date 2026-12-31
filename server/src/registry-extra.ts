import type { Operator, ReverseDnsRule } from './types.js';
const checked = '2026-11-20';
function dns(
  uaTokens: string[],
  suffixes: string[],
  source: string,
  ipv4Only = false,
): ReverseDnsRule[] {
  return [{ uaTokens, suffixes, source, checked, ipv4Only }];
}
export const additionalOperators: Operator[] = [
  {
    operator: 'justcopy',
    verifiedByCapture: false,
    checked: '2026-12-31',
    source: 'https://justcopy.ai/agent',
    extraUaTokens: [],
    signatureAgent: 'https://justcopy.ai',
    directoryUrl: 'https://justcopy.ai/.well-known/http-message-signatures-directory',
    ipLists: [],
    evidence: [
      {
        level: 'documented',
        source: 'https://justcopy.ai/agent',
        checked: '2026-12-31',
        note: 'Personal browser agent acting on user tasks; standard Chromium UA, signature-only identity. No local signed request capture.',
      },
    ],
  },
  {
    operator: 'parseapi',
    verifiedByCapture: false,
    checked: '2026-12-31',
    source: 'https://parseapi.com/bot',
    extraUaTokens: ['Parsebot'],
    signatureAgent: 'https://parseapi.com',
    directoryUrl: 'https://parseapi.com/.well-known/http-message-signatures-directory',
    ipLists: [],
    evidence: [
      {
        level: 'documented',
        source: 'https://parseapi.com/bot',
        checked: '2026-12-31',
        note: 'Documented crawler token and trusted Web Bot Auth signing origin; unsigned claims remain unverified.',
      },
    ],
  },
  {
    operator: 'geordy',
    verifiedByCapture: false,
    checked: '2026-12-31',
    source: 'https://geordy.ai/bot',
    extraUaTokens: ['GeordyBot'],
    ipLists: [],
    evidence: [
      {
        level: 'documented',
        source: 'https://geordy.ai/bot',
        checked: '2026-12-31',
        note: 'Documented crawler token; no IP or DNS verification method established.',
      },
    ],
  },
  {
    operator: 'linkup',
    verifiedByCapture: false,
    checked: '2026-12-31',
    source: 'https://www.linkup.so/bot',
    extraUaTokens: ['LinkupBot', 'Linkup-User'],
    ipLists: [
      {
        name: 'linkupbot',
        url: 'https://www.linkup.so/linkupbot-ips.txt',
        format: 'text',
        uaTokens: ['LinkupBot'],
      },
      {
        name: 'linkup-user',
        url: 'https://www.linkup.so/linkup-user-ips.txt',
        format: 'text',
        uaTokens: ['Linkup-User'],
      },
    ],
    evidence: [
      {
        level: 'documented',
        source: 'https://www.linkup.so/bot',
        checked: '2026-12-31',
        note: 'Crawler and on-demand page fetcher with separate published CIDR lists.',
      },
    ],
  },
  {
    operator: 'kimi',
    verifiedByCapture: false,
    checked,
    source: 'https://www.kimi.ai/policies/kimi-crawlers',
    extraUaTokens: ['KimiBot', 'Kimi-SearchBot', 'Kimi-User'],
    ipLists: [
      { name: 'kimibot', url: 'https://www.kimi.ai/policies/kimibot.json', uaTokens: ['KimiBot'] },
      {
        name: 'kimi-searchbot',
        url: 'https://www.kimi.ai/policies/kimi-searchbot.json',
        uaTokens: ['Kimi-SearchBot'],
      },
      {
        name: 'kimi-user',
        url: 'https://www.kimi.ai/policies/kimi-user.json',
        uaTokens: ['Kimi-User'],
      },
    ],
  },
  {
    operator: 'keenable',
    verifiedByCapture: false,
    checked: '2026-12-02',
    source: 'https://keenable.ai/bot',
    extraUaTokens: ['KeenableBot', 'Keenable-User'],
    ipLists: [
      {
        name: 'keenablebot',
        url: 'https://app.keenable.ai/bot/keenablebot.json',
        uaTokens: ['KeenableBot'],
      },
      {
        name: 'keenable-user',
        url: 'https://app.keenable.ai/bot/keenable-user.json',
        uaTokens: ['Keenable-User'],
      },
    ],
  },
  {
    operator: 'sofya',
    verifiedByCapture: false,
    checked: '2026-12-02',
    source: 'https://sofya.co/bot',
    extraUaTokens: ['SofyaBot', 'Sofya-User'],
    ipLists: [
      { name: 'sofyabot', url: 'https://sofya.co/bot/ips.json', uaTokens: ['SofyaBot'] },
      // Checked 2026-12-04: HTTP 200, Google-style prefixes JSON, two /32 addresses.
      { name: 'sofya-user', url: 'https://sofya.co/bot/user-ips.json', uaTokens: ['Sofya-User'] },
    ],
  },
  {
    operator: 'middlenetwork',
    signatureAgent: 'https://user-bot.middle.network',
    directoryUrl: 'https://user-bot.middle.network/.well-known/http-message-signatures-directory',
    verifiedByCapture: false,
    checked: '2026-12-04',
    source: 'https://middle.network/bot/user/',
    extraUaTokens: ['MiddleNetwork-User'],
    ipLists: [],
    purposes: {
      signatureAgent: 'user_directed',
      uaTokens: { 'MiddleNetwork-User': 'user_directed' },
      sources: ['https://middle.network/bot/'],
      checked: '2026-12-04',
    },
    evidence: [
      {
        level: 'documented',
        source: 'https://middle.network/bot/',
        checked: '2026-12-04',
        note: 'On-demand diagnostic fetcher; contacts only a domain or URL a person, API caller or MCP client submitted. Own Ed25519 key and Signature-Agent directory.',
      },
      {
        level: 'observed',
        source: 'https://user-bot.middle.network/.well-known/http-message-signatures-directory',
        checked: '2026-12-04',
        note: 'Live HTTPS directory: HTTP 200, 1 Ed25519 key, signed directory response. No local signed request capture.',
      },
      {
        level: 'documented',
        source:
          'https://github.com/arcjet/well-known-bots/commit/031edeed36ad7e0df663b504052d914f2c6a4422',
        checked: '2026-12-04',
        note: 'Listed by Arcjet well-known-bots (2026-12-03) with web-bot-auth verification.',
      },
    ],
  },
  {
    operator: 'middlenetwork',
    signatureAgent: 'https://check-bot.middle.network',
    directoryUrl: 'https://check-bot.middle.network/.well-known/http-message-signatures-directory',
    verifiedByCapture: false,
    checked: '2026-12-04',
    source: 'https://middle.network/bot/check/',
    extraUaTokens: ['MiddleNetwork-Check'],
    ipLists: [],
    purposes: {
      signatureAgent: 'crawler',
      uaTokens: { 'MiddleNetwork-Check': 'crawler' },
      sources: ['https://middle.network/bot/'],
      checked: '2026-12-04',
    },
    evidence: [
      {
        level: 'documented',
        source: 'https://middle.network/bot/',
        checked: '2026-12-04',
        note: 'Operator-initiated scheduled header checker (robots.txt, then at most one HEAD request); no person behind an individual request. Own Ed25519 key and Signature-Agent directory.',
      },
      {
        level: 'observed',
        source: 'https://check-bot.middle.network/.well-known/http-message-signatures-directory',
        checked: '2026-12-04',
        note: 'Live HTTPS directory: HTTP 200, 1 Ed25519 key, signed directory response. No local signed request capture.',
      },
      {
        level: 'documented',
        source:
          'https://github.com/arcjet/well-known-bots/commit/031edeed36ad7e0df663b504052d914f2c6a4422',
        checked: '2026-12-04',
        note: 'Listed by Arcjet well-known-bots (2026-12-03) with web-bot-auth verification.',
      },
    ],
  },
  {
    operator: 'commoncrawl',
    verifiedByCapture: false,
    checked,
    source: 'https://commoncrawl.org/ccbot',
    extraUaTokens: ['CCBot'],
    ipLists: [
      { name: 'ccbot', url: 'https://index.commoncrawl.org/ccbot.json', uaTokens: ['CCBot'] },
    ],
    reverseDns: dns(['CCBot'], ['crawl.commoncrawl.org'], 'https://commoncrawl.org/ccbot', true),
  },
  {
    operator: 'seznam',
    verifiedByCapture: false,
    checked,
    source: 'https://o-seznam.cz/napoveda/vyhledavani/en/seznambot-crawler/',
    extraUaTokens: ['SeznamBot'],
    ipLists: [
      {
        name: 'seznambot',
        url: 'https://search.seznam.cz/ipranges/seznambot.json',
        uaTokens: ['SeznamBot'],
      },
    ],
    reverseDns: dns(
      ['SeznamBot'],
      ['seznam.cz'],
      'https://o-seznam.cz/napoveda/vyhledavani/en/seznambot-crawler/',
    ),
  },
  {
    operator: 'naver',
    verifiedByCapture: false,
    checked,
    source: 'https://searchadvisor.naver.com/guide/seo-basic-firewall',
    extraUaTokens: ['Yeti', 'Ads-Naver', 'Blueno'],
    ipLists: [
      {
        name: 'naverbot',
        url: 'https://searchadvisor.naver.com/doc/naverbot.json',
        uaTokens: ['Yeti', 'Ads-Naver', 'Blueno'],
      },
    ],
    reverseDns: dns(
      ['Yeti', 'Ads-Naver', 'Blueno'],
      ['naver.com'],
      'https://searchadvisor.naver.com/guide/seo-basic-firewall',
    ),
  },
  {
    operator: 'kagi',
    verifiedByCapture: false,
    checked,
    source: 'https://kagi.com/bot',
    extraUaTokens: ['Kagibot'],
    ipLists: [],
    staticPrefixes: [
      '216.18.205.234/32',
      '35.212.27.76/32',
      '104.254.65.50/32',
      '209.151.156.194/32',
    ],
    reverseDns: dns(['Kagibot'], ['kagibot.org'], 'https://kagi.com/bot'),
  },
  {
    operator: 'baidu',
    verifiedByCapture: false,
    checked,
    source: 'https://help.baidu.com/question?class=476&id=2996&prod_id=99',
    extraUaTokens: ['Baiduspider'],
    ipLists: [],
    reverseDns: dns(
      ['Baiduspider'],
      ['baidu.com', 'baidu.jp'],
      'https://help.baidu.com/question?class=476&id=2996&prod_id=99',
    ),
  },
  {
    operator: 'petal',
    verifiedByCapture: false,
    checked,
    source: 'https://webmaster.petalsearch.com/site/petalbot',
    extraUaTokens: ['PetalBot'],
    ipLists: [],
    reverseDns: dns(
      ['PetalBot'],
      ['petalsearch.com', 'aspiegel.com'],
      'https://webmaster.petalsearch.com/site/petalbot',
    ),
  },
  {
    operator: 'yandex',
    verifiedByCapture: false,
    checked,
    source: 'https://yandex.com/support/webmaster/en/robot-workings/check-yandex-robots',
    extraUaTokens: ['YandexBot', 'YandexAdditional'],
    ipLists: [],
    reverseDns: dns(
      ['YandexBot', 'YandexAdditional'],
      ['yandex.ru', 'yandex.net', 'yandex.com'],
      'https://yandex.com/support/webmaster/en/robot-workings/check-yandex-robots',
    ),
  },
  {
    operator: 'amazon',
    verifiedByCapture: false,
    checked: '2026-12-31',
    source: 'https://developer.amazon.com/docs/amazonbot/amazonbot',
    extraUaTokens: ['Amazonbot', 'Amzn-SearchBot', 'Amzn-User'],
    ipLists: [
      {
        name: 'amazonbot',
        url: 'https://amzndevresources.com/amazonbot/amazonbot-ip-addresses.json',
        uaTokens: ['Amazonbot'],
      },
      {
        name: 'searchbot',
        url: 'https://amzndevresources.com/amazonbot/searchbot-ip-addresses.json',
        uaTokens: ['Amzn-SearchBot'],
      },
      {
        name: 'amzn-user',
        url: 'https://amzndevresources.com/amazonbot/amznuser-ip-addresses.json',
        uaTokens: ['Amzn-User'],
      },
    ],
  },
  {
    operator: 'amazonads',
    verifiedByCapture: false,
    checked,
    source: 'https://adbot.amazon.com/',
    extraUaTokens: ['AmazonAdBot'],
    ipLists: [],
    reverseDns: dns(['AmazonAdBot'], ['amazonadbot.com'], 'https://adbot.amazon.com/'),
  },
  // Crawler claims below are not verification capabilities. Muse has separate provisional signing evidence.
  {
    operator: 'meta',
    poppyClientId: 'https://muse.ai/poppy/agent.json',
    poppyJwksUri: 'https://muse.ai/poppy/jwks.json',
    verifiedByCapture: false,
    checked: '2026-11-22',
    source: 'https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers',
    extraUaTokens: ['meta-externalagent', 'meta-externalfetcher', 'meta-webindexer'],
    // Provisional Muse signing identity; Meta has not documented it.
    // Any future crawler IP/rDNS evidence needs its own purpose mappings.
    signatureAgent: 'https://muse.ai',
    directoryUrl: 'https://muse.ai/.well-known/http-message-signatures-directory',
    evidence: [
      {
        level: 'documented',
        source: 'https://developers.facebook.com/documentation/sharing/webmasters/web-crawlers',
        checked,
        note: 'Documented UA claims; no published verification feed or suffix confirmed for these tokens.',
      },
      {
        level: 'observed',
        source:
          'https://ppc.land/metas-muse-agent-gains-a-signed-id-in-a-quiet-test-datadome-finds/',
        checked: '2026-11-22',
        note: 'DataDome observed Muse signing only part of its requests with Web Bot Auth and moving from www.meta.com to muse.ai (7-9 Nov 2026); Meta has not announced it. Live muse.ai directory checked 2026-11-22 (two Ed25519 keys, valid directory signatures). No local request capture.',
      },
      {
        level: 'documented',
        source: 'https://muse.ai/blog/poppy-personal-agent-protocol',
        checked: '2026-11-22',
        note: 'Muse is a personal agent acting for its user; the post does not mention Web Bot Auth.',
      },
    ],
    ipLists: [],
  },
  {
    operator: 'meta',
    signatureAgent: 'https://www.meta.com',
    directoryUrl: 'https://www.meta.com/.well-known/http-message-signatures-directory',
    verifiedByCapture: false,
    checked: '2026-12-15',
    source: 'https://arkoselabs.com/blog/the-latest-in-agent-traffic-muse-signs-grok-reroutes',
    purposes: {
      signatureAgent: 'unknown',
      sources: [
        'https://arkoselabs.com/blog/the-latest-in-agent-traffic-muse-signs-grok-reroutes',
        'https://ppc.land/metas-muse-agent-gains-a-signed-id-in-a-quiet-test-datadome-finds/',
      ],
      checked: '2026-12-15',
    },
    evidence: [
      {
        level: 'observed',
        source: 'https://arkoselabs.com/blog/the-latest-in-agent-traffic-muse-signs-grok-reroutes',
        checked: '2026-12-15',
        note: 'Vendor observation: Arkose and DataDome observed Muse signing with www.meta.com on 6-9 Nov 2026 before moving to muse.ai. This identity is also used by meta-webindexer: it identifies Meta, not Muse specifically. Purpose remains unknown; no local request capture.',
      },
      {
        level: 'observed',
        source:
          'https://ppc.land/metas-muse-agent-gains-a-signed-id-in-a-quiet-test-datadome-finds/',
        checked: '2026-12-15',
        note: 'DataDome reports signing by both Muse and Meta-WebIndexer. The www.meta.com directory was reported serving five Ed25519 keys on 2026-12-15; this is vendor evidence, not operator documentation.',
      },
    ],
    ipLists: [],
  },
  {
    operator: 'you',
    verifiedByCapture: false,
    checked,
    source: 'https://radar.cloudflare.com/bots/directory/youbot',
    evidence: [
      {
        level: 'observed',
        source: 'https://radar.cloudflare.com/bots/directory/youbot',
        checked,
        note: 'Observed UA claim; former operator documentation docs.you.com/youbot is unavailable. No verification method established.',
      },
    ],
    extraUaTokens: ['YouBot'],
    ipLists: [],
  },
  {
    operator: 'sogou',
    verifiedByCapture: false,
    checked,
    source: 'https://www.sogou.com/docs/help/webmasters.htm',
    extraUaTokens: ['Sogou'],
    ipLists: [],
  },
  {
    operator: 'bytedance',
    verifiedByCapture: false,
    checked,
    source: 'https://zhanzhang.toutiao.com/',
    extraUaTokens: ['Bytespider', 'TikTokSpider'],
    ipLists: [],
  },
  {
    operator: 'deepseek',
    verifiedByCapture: false,
    checked,
    source: 'https://www.deepseek.com/',
    extraUaTokens: ['DeepSeekBot'],
    ipLists: [],
  },
  {
    operator: 'zhipu',
    verifiedByCapture: false,
    checked,
    source: 'https://chatglm.cn/',
    extraUaTokens: ['ChatGLM-Spider'],
    ipLists: [],
  },
  {
    operator: 'shenma',
    verifiedByCapture: false,
    checked,
    source: 'https://zhanzhang.sm.cn/',
    extraUaTokens: ['YisouSpider'],
    ipLists: [],
  },
  {
    operator: 'qihoo',
    verifiedByCapture: false,
    checked,
    source: 'https://www.so.com/help/spider_ip.html',
    extraUaTokens: ['360Spider'],
    ipLists: [],
  },
  {
    operator: 'diffbot',
    verifiedByCapture: false,
    checked,
    source: 'https://docs.diffbot.com/reference/crawl-faq',
    extraUaTokens: ['Diffbot'],
    ipLists: [],
  },
  {
    operator: 'timpi',
    verifiedByCapture: false,
    checked,
    source: 'https://timpi.io/',
    extraUaTokens: ['Timpibot'],
    ipLists: [],
  },
  {
    operator: 'sunrisetranscription',
    verifiedByCapture: false,
    checked: '2026-12-14',
    source:
      'https://github.com/ai-robots-txt/ai.robots.txt/commit/c38190b10c2f25ccdd6a2fff1002fdd420e0798d',
    extraUaTokens: ['SunriseTranscriptionReach'],
    ipLists: [],
    evidence: [
      {
        level: 'observed',
        source:
          'https://github.com/ai-robots-txt/ai.robots.txt/commit/c38190b10c2f25ccdd6a2fff1002fdd420e0798d',
        checked: '2026-12-14',
        uaTokens: ['SunriseTranscriptionReach'],
        note: 'Contributor reports first-hand observation of SunriseTranscriptionReach/1.0 fetching robots.txt, sitemap.xml and other pages. The UA links to sunrisetranscription.com; operator attribution, product class and training purpose are not operator-confirmed. Claim only; no verification method or local request capture.',
      },
    ],
  },
  {
    operator: 'metricsmine',
    signatureAgent: 'https://app.metricsmine.com',
    directoryUrl: 'https://app.metricsmine.com/.well-known/http-message-signatures-directory',
    verifiedByCapture: false,
    checked: '2026-12-18',
    source: 'https://www.metricsmine.com/bot',
    extraUaTokens: ['metricsmine'],
    ipLists: [],
    purposes: {
      // One identity covers requested page analyses and scheduled site crawls; both are
      // SEO-tool fetches, not an interactive agent, so verified traffic stays a crawler.
      signatureAgent: 'crawler',
      sources: ['https://www.metricsmine.com/bot'],
      checked: '2026-12-18',
    },
    evidence: [
      {
        level: 'documented',
        source: 'https://www.metricsmine.com/bot',
        checked: '2026-12-18',
        uaTokens: ['metricsmine'],
        note: 'Operator documents metricsmine/1.0, an SEO analyzer for requested page fetches and scheduled site crawls, signing as app.metricsmine.com. Public Ed25519 directory retrieved; no local signed-request capture. UA alone is not verification; the shared signing identity covers both workflows, which are classed as crawler traffic.',
      },
    ],
  },
  {
    operator: 'scanmyseo',
    signatureAgent: 'https://www.scanmyseo.com',
    directoryUrl: 'https://www.scanmyseo.com/.well-known/http-message-signatures-directory',
    verifiedByCapture: false,
    checked: '2026-12-18',
    source: 'https://www.scanmyseo.com/cozmo-bot',
    extraUaTokens: ['ScanMySEO', 'ScanMySEO-Preview'],
    ipLists: [],
    purposes: {
      signatureAgent: 'crawler',
      sources: ['https://www.scanmyseo.com/cozmo-bot'],
      checked: '2026-12-18',
    },
    evidence: [
      {
        level: 'documented',
        source: 'https://www.scanmyseo.com/cozmo-bot',
        checked: '2026-12-18',
        uaTokens: ['ScanMySEO'],
        note: 'Operator documents Cozmo ScanMySEO/1.0 as a read-only audit crawler. HTTP client requests sign as www.scanmyseo.com; Chrome rendering requests are unsigned and some rechecks omit the UA token. Public Ed25519 directory retrieved; no local signed-request capture or fixed IP verification.',
      },
      {
        level: 'documented',
        source: 'https://www.scanmyseo.com/cozmo-bot',
        checked: '2026-12-18',
        uaTokens: ['ScanMySEO-Preview'],
        note: 'Separate staff preview fetcher, version 1.0, limited to three public HTTPS pages and twelve requests. Requests are unsigned; UA recognition does not verify the operator.',
      },
    ],
  },
];
