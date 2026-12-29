import type { Operator } from './types.js';

const checked = '2026-12-29';
const anchorDocs = 'https://docs.anchorbrowser.io/advanced/cloudflare-web-bot-auth';
const agentcoreDocs =
  'https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/browser-web-bot-auth.html';

// Exact identities attributed to AgentCore by Cloudflare Radar, not AWS suffix trust.
// Older measured hosts are not carried forward when the current source names another host.
const agentcoreIdentities = [
  ['9j1592p9z7ut1.keydirectory.signer.ap-northeast-1.on.aws', 'ap-northeast-1'],
  ['7mktbychvtqf1.keydirectory.signer.ap-south-1.on.aws', 'ap-south-1'],
  ['9202qkydsfse1.keydirectory.signer.ap-southeast-1.on.aws', 'ap-southeast-1'],
  ['0kpx539nu7gh4.keydirectory.signer.ap-southeast-2.on.aws', 'ap-southeast-2'],
  ['tu2nhod1xlro1.keydirectory.signer.eu-central-1.on.aws', 'eu-central-1'],
  ['ednkf9m5vzr26.keydirectory.signer.eu-west-1.on.aws', 'eu-west-1'],
  ['uiy0tzmvn4sb6.keydirectory.signer.us-east-1.on.aws', 'us-east'],
  ['hu2py9dwu3f96.keydirectory.signer.us-east-2.on.aws', 'us-east-2'],
  ['qvu01xxw76p21.keydirectory.signer.us-west-2.on.aws', 'us-west'],
  ['sqmyw1vrnhh63.keydirectory.signer.ca-central-1.on.aws', 'ca-central-1'],
  ['xilbgux0to2h1.keydirectory.signer.eu-north-1.on.aws', 'eu-north-1'],
] as const;

export const cloudBrowserOperators: Operator[] = [
  {
    operator: 'anchor',
    signatureAgent: 'https://api.anchorbrowser.io',
    directoryUrl: 'https://api.anchorbrowser.io/.well-known/http-message-signatures-directory',
    intermediary: true,
    verifiedByCapture: false,
    source: anchorDocs,
    checked,
    ipLists: [],
    evidence: [
      {
        level: 'documented',
        source: anchorDocs,
        checked,
        note: 'Opt-in Web Bot Auth signs customer browser sessions as Anchor Browser. A signature identifies the platform, never the customer agent or its intent.',
      },
      {
        level: 'observed',
        source: 'https://radar.cloudflare.com/bots/directory/anchor-browser',
        checked,
        note: 'Cloudflare Radar attributes this exact directory to Anchor Browser with intermediary access and reports one key. Direct retrieval on the same day returned HTTP 200 with one Ed25519 key whose directory signature over @authority verified. No local signed request was captured.',
      },
    ],
  },
  ...agentcoreIdentities.map(
    ([host, slug]): Operator => ({
      operator: 'amazon_agentcore',
      signatureAgent: `https://${host}`,
      directoryUrl: `https://${host}/.well-known/http-message-signatures-directory`,
      intermediary: true,
      verifiedByCapture: false,
      source: agentcoreDocs,
      checked,
      ipLists: [],
      evidence: [
        {
          level: 'documented',
          source: agentcoreDocs,
          checked,
          note: 'AgentCore Browser Web Bot Auth (preview) is opt-in and signs customer browser requests. A signature identifies signing infrastructure, never the customer agent or its intent.',
        },
        {
          level: 'observed',
          source: `https://radar.cloudflare.com/bots/directory/amazon-bedrock-agentcore-browser-${slug}`,
          checked,
          note: 'Cloudflare Radar attributes this exact regional directory to Amazon Bedrock AgentCore Browser with intermediary access and reports one key. Direct retrieval on the same day returned HTTP 200 with one unexpired Ed25519 key whose directory signature over @authority verified. No local signed request was captured. AWS Signer suffix exclusivity is not established.',
        },
      ],
    }),
  ),
];
