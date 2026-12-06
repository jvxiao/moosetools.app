export type ToolStatus = 'live' | 'soon';

export type Tool = {
  name: string;
  slug: string;
  blurb: string;
  status: ToolStatus;
  pro?: boolean;
};

export type ToolGroup = {
  category: string;
  note: string;
  items: Tool[];
};

export const toolGroups: ToolGroup[] = [
  {
    category: 'Data & config',
    note: 'Stop hunting for the line with the broken comma.',
    items: [
      {
        name: 'JSON Formatter & Validator',
        slug: 'json-formatter',
        blurb: 'Format, minify and validate JSON, with the exact error position spelled out.',
        status: 'live',
      },
      {
        name: 'JSON ⇄ YAML ⇄ XML',
        slug: 'json-yaml',
        blurb: 'Move between config formats without losing indentation or comments.',
        status: 'soon',
      },
      {
        name: 'CSV ⇄ JSON',
        slug: 'csv-json',
        blurb: 'Turn spreadsheets into fixtures and back, with header and type detection.',
        status: 'soon',
      },
    ],
  },
  {
    category: 'API & webhooks',
    note: 'The part of debugging nobody writes tests for.',
    items: [
      {
        name: 'Webhook Tester',
        slug: 'webhook-tester',
        blurb: 'A temporary public URL that shows headers, params and body the moment a request lands.',
        status: 'soon',
      },
      {
        name: 'API Batch Runner',
        slug: 'api-batch-runner',
        blurb: 'Fire a batch of requests, diff every response, export a report.',
        status: 'soon',
        pro: true,
      },
    ],
  },
  {
    category: 'Frontend assets',
    note: 'Ship the same pixels in fewer kilobytes.',
    items: [
      {
        name: 'SVG Minifier',
        slug: 'svg-minify',
        blurb: 'Strip redundant metadata and paths with zero visual difference.',
        status: 'soon',
      },
      {
        name: 'Image Compressor',
        slug: 'image-compress',
        blurb: 'Compress and convert in bulk to WebP, PNG or JPEG — locally in the browser.',
        status: 'soon',
      },
    ],
  },
  {
    category: 'Text & encoding',
    note: 'Small utilities that save an npm install every week.',
    items: [
      {
        name: 'Regex Tester',
        slug: 'regex-tester',
        blurb: 'Test patterns against sample text with live match and group highlighting.',
        status: 'soon',
      },
      {
        name: 'Base64 & Hash Toolkit',
        slug: 'base64',
        blurb: 'Encode, decode and hash with MD5, SHA-1 and SHA-256.',
        status: 'soon',
      },
      {
        name: 'Random Data Generator',
        slug: 'random-gen',
        blurb: 'IPs, UUIDs, user agents and mock strings for test fixtures.',
        status: 'soon',
      },
    ],
  },
  {
    category: 'Monitoring',
    note: 'The things that need a server and a cron job — this is what Pro pays for.',
    items: [
      {
        name: 'Uptime Monitor',
        slug: 'uptime-monitor',
        blurb: 'Check endpoints on a schedule, get an email when one goes down.',
        status: 'soon',
        pro: true,
      },
      {
        name: 'SSL & Domain Expiry Watch',
        slug: 'ssl-watch',
        blurb: 'Batch-check certificate and domain expiry before a customer notices.',
        status: 'soon',
        pro: true,
      },
    ],
  },
];

export const allTools: Tool[] = toolGroups.flatMap((group) => group.items);

export const liveTools = allTools.filter((tool) => tool.status === 'live');