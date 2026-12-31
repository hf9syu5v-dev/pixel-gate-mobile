import type { EndpointComparison, ParsedEndpoint } from '../types/gateway';

export const SAMPLE_WARPSCOUT_JSON = `{
  "protocol": "masque",
  "picks": [
    { "endpoint": "162.159.198.2:1701", "colo": "EWR", "rtt_ms": 148 }
  ],
  "working": [
    { "endpoint": "162.159.198.2:1701", "colo": "EWR", "rtt_ms": 148 },
    { "endpoint": "[2606:4700:d0::a29f:c001]:2408", "colo": "SIN", "rtt_ms": 162 },
    { "endpoint": "8.34.146.176:2408", "colo": "SIN", "rtt_ms": 175 },
    { "endpoint": "162.159.198.2:1701", "colo": "EWR", "rtt_ms": 148 }
  ],
  "torn": [
    { "endpoint": "162.159.192.99:500", "reason": "dpi-rst-after-handshake" },
    { "endpoint": "162.159.193.77:2408", "reason": "packet-drop" }
  ]
}`;

export function splitEndpoint(
  raw: string,
  stripBrackets: boolean,
  sourceBucket: ParsedEndpoint['sourceBucket']
): ParsedEndpoint | null {
  const trimmed = raw.trim();
  const lastColon = trimmed.lastIndexOf(':');
  if (lastColon <= 0 || lastColon === trimmed.length - 1) return null;

  const portStr = trimmed.slice(lastColon + 1);
  if (!/^\d+$/.test(portStr)) return null;
  const port = Number(portStr);
  if (port < 1 || port > 65535) return null;

  let host = trimmed.slice(0, lastColon);
  const isIpv6 = host.includes(':') || host.startsWith('[') || host.endsWith(']');
  if (stripBrackets) {
    host = host.replace(/^\[/, '').replace(/\]$/, '');
  }
  if (!host) return null;

  return { raw: trimmed, host, port, isIpv6, sourceBucket };
}

/**
 * Mirrors the exact pure-POSIX awk state machine embedded in install.sh:
 * isolates the "working" JSON array (tracking quotes and escapes so IPv6 brackets
 * never terminate the array prematurely), deduplicates, and caps at 4 endpoints.
 */
export function extractWorkingEndpoints(rawInput: string, limit = 4): ParsedEndpoint[] {
  const cleaned = rawInput.replace(/\r?\n/g, '');
  const workingMatch = /"working"\s*:\s*\[/.exec(cleaned);
  if (!workingMatch) return [];

  const start = workingMatch.index + workingMatch[0].length;
  let inStr = false;
  let escaped = false;
  let end = -1;

  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\' && inStr) {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inStr = !inStr;
      continue;
    }
    if (!inStr && ch === ']') {
      end = i;
      break;
    }
  }

  if (end <= start) return [];
  const slice = cleaned.slice(start, end);
  const epRegex = /"endpoint"\s*:\s*"([^"]*)"/g;
  const seen = new Set<string>();
  const results: ParsedEndpoint[] = [];
  let m: RegExpExecArray | null;

  while (results.length < limit && (m = epRegex.exec(slice)) !== null) {
    const val = m[1].trim();
    if (!val || seen.has(val)) continue;
    seen.add(val);
    const parsed = splitEndpoint(val, true, 'working');
    if (parsed) results.push(parsed);
  }

  return results;
}

/**
 * Simulates the broken legacy install.sh behavior:
 *   grep -o '"endpoint": *"[^"]*"' | head -n 4
 * combined with naive ${ep%:*} host extraction (keeps IPv6 brackets).
 */
export function generateLegacyGrepEndpoints(
  rawInput: string,
  buckets: { picks: Set<string>; working: Set<string>; torn: Set<string> },
  limit = 4
): ParsedEndpoint[] {
  const cleaned = rawInput.replace(/\r?\n/g, '');
  const epRegex = /"endpoint"\s*:\s*"([^"]*)"/g;
  const results: ParsedEndpoint[] = [];
  let m: RegExpExecArray | null;

  while (results.length < limit && (m = epRegex.exec(cleaned)) !== null) {
    const val = m[1].trim();
    let bucket: ParsedEndpoint['sourceBucket'] = 'unknown';
    if (buckets.torn.has(val)) bucket = 'torn';
    else if (buckets.working.has(val)) bucket = 'working';
    else if (buckets.picks.has(val)) bucket = 'picks';
    const parsed = splitEndpoint(val, false, bucket);
    if (parsed) results.push(parsed);
  }

  return results;
}

function collectBucketEndpoints(arr: unknown, bucket: ParsedEndpoint['sourceBucket']): ParsedEndpoint[] {
  if (!Array.isArray(arr)) return [];
  const list: ParsedEndpoint[] = [];
  for (const item of arr) {
    if (item && typeof item === 'object' && 'endpoint' in item && typeof item.endpoint === 'string') {
      const parsed = splitEndpoint(item.endpoint, true, bucket);
      if (parsed) list.push(parsed);
    }
  }
  return list;
}

export function compareEndpointExtraction(rawInput: string, limit = 4): EndpointComparison {
  if (!rawInput.trim()) {
    return {
      validJson: false,
      error: '请粘贴 warpscout scan -json 输出内容。',
      working: [],
      picks: [],
      torn: [],
      fixedOutput: [],
      legacyOutput: [],
      contaminatedCount: 0,
      brokenIpv6Count: 0,
    };
  }

  let parsedObj: Record<string, unknown> | null = null;
  let error: string | null = null;
  try {
    parsedObj = JSON.parse(rawInput) as Record<string, unknown>;
  } catch (e) {
    error = e instanceof Error ? `JSON 语法错误：${e.message}` : 'JSON 解析失败';
  }

  const picks = parsedObj ? collectBucketEndpoints(parsedObj.picks, 'picks') : [];
  const working = parsedObj ? collectBucketEndpoints(parsedObj.working, 'working') : [];
  const torn = parsedObj ? collectBucketEndpoints(parsedObj.torn, 'torn') : [];

  const bucketSets = {
    picks: new Set(picks.map((x) => x.raw)),
    working: new Set(working.map((x) => x.raw)),
    torn: new Set(torn.map((x) => x.raw)),
  };

  const fixedOutput = extractWorkingEndpoints(rawInput, limit);
  const legacyOutput = generateLegacyGrepEndpoints(rawInput, bucketSets, limit);

  const contaminatedCount = legacyOutput.filter((x) => x.sourceBucket === 'torn').length;
  const brokenIpv6Count = legacyOutput.filter((x) => x.host.includes('[') || x.host.includes(']')).length;

  return {
    validJson: parsedObj !== null,
    error,
    working,
    picks,
    torn,
    fixedOutput,
    legacyOutput,
    contaminatedCount,
    brokenIpv6Count,
  };
}

export function generateMihomoYaml(
  endpoints: ParsedEndpoint[],
  options: { protocolTag?: string; enforceCidr32?: boolean; quoteHosts?: boolean } = {}
): string {
  const tag = options.protocolTag ?? 'masque';
  const enforceCidr32 = options.enforceCidr32 ?? true;
  const quoteHosts = options.quoteHosts ?? true;
  const ipField = enforceCidr32 ? '172.16.0.2/32' : '172.16.0.2';

  if (endpoints.length === 0) {
    return '# 未提取到任何有效 working 节点\nproxies: []\n';
  }

  const names: string[] = [];
  const proxyBlocks = endpoints.map((ep, idx) => {
    const name = `${tag}-${idx + 1}`;
    names.push(name);
    const serverValue = quoteHosts ? `"${ep.host}"` : ep.host;
    return `  - name: "${name}"
    type: ${tag.startsWith('masque') ? 'masque' : 'wireguard'}
    server: ${serverValue}
    port: ${ep.port}
    ip: ${ipField}
    udp: true`;
  });

  return `proxies:
${proxyBlocks.join('\n')}
proxy-groups:
  - name: WARP
    type: url-test
    proxies: [${names.join(', ')}]
    url: https://www.gstatic.com/generate_204
    interval: 120
    timeout: 5000
    tolerance: 200
    lazy: false
    max-failed-times: 2
rules:
  - MATCH,WARP
`;
}
