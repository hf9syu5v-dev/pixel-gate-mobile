import { COUNTRY_CATALOG, DEFAULT_CONFIG, type GatewayConfig } from '../types/gateway';

export type TunnelState = 'disconnected' | 'connecting' | 'connected' | 'switching' | 'error';

export type AndroidNavTab = 'home' | 'ignition' | 'nodes' | 'tools' | 'settings';

export type ToolboxSubTab = 'diagnostics' | 'scripts' | 'endpoints' | 'architecture';

export interface RegionProfile {
  code: string;
  name: string;
  city: string;
  loadPct: number;
  baseRttMs: number;
  sampleColo: string;
  sampleExitIp: string;
  flagCode: string;
  mapX: number; // SVG 0..1000 equirectangular approx
  mapY: number; // SVG 0..420 equirectangular approx
  recommended?: boolean;
}

export interface WarpUpstreamLine {
  id: string;
  protocol: 'masque-h2' | 'masque' | 'wg' | 'awg';
  endpoint: string;
  colo: string;
  rttMs: number;
  transport: 'TCP' | 'UDP';
  note: string;
}

export interface GatewayEventEntry {
  id: string;
  ts: string;
  level: 'info' | 'ok' | 'warn' | 'err';
  text: string;
}

export interface LiveApiBridgeResult {
  ok: boolean;
  errorType?: 'invalid_url' | 'mixed_content' | 'unauthorized' | 'timeout' | 'network' | 'http';
  message: string;
  data?: {
    state: string;
    exit_country: string;
    desired_region: string;
    mode: 'auto' | 'locked';
    warp_now: string;
    warp_proxies: string[];
    history: string[];
  };
}

/**
 * Coordinates mapped to a crisp 1000x420 stylized vector world route canvas.
 * Latency/IP values represent deterministic offline preview profiles matching
 * real Pixel Gate 1.0.1 Psiphon/WARP regions when LAN bridge is offline.
 */
export const REGION_PROFILES: Record<string, RegionProfile> = {
  AUTO: { code: 'AUTO', name: '自动择优', city: 'SG → JP → DE → NL → US', loadPct: 24, baseRttMs: 148, sampleColo: 'SIN', sampleExitIp: '104.28.210.44', flagCode: 'AUTO', mapX: 775, mapY: 256, recommended: true },
  SG: { code: 'SG', name: '新加坡', city: 'Singapore', loadPct: 28, baseRttMs: 148, sampleColo: 'SIN', sampleExitIp: '104.28.210.44', flagCode: 'SG', mapX: 775, mapY: 256, recommended: true },
  JP: { code: 'JP', name: '日本', city: 'Tokyo', loadPct: 36, baseRttMs: 162, sampleColo: 'NRT', sampleExitIp: '104.28.198.19', flagCode: 'JP', mapX: 868, mapY: 162, recommended: true },
  US: { code: 'US', name: '美国', city: 'Newark / EWR', loadPct: 42, baseRttMs: 248, sampleColo: 'EWR', sampleExitIp: '104.28.236.175', flagCode: 'US', mapX: 245, mapY: 152, recommended: true },
  GB: { code: 'GB', name: '英国', city: 'London', loadPct: 31, baseRttMs: 264, sampleColo: 'LHR', sampleExitIp: '104.28.174.92', flagCode: 'GB', mapX: 484, mapY: 120 },
  DE: { code: 'DE', name: '德国', city: 'Frankfurt', loadPct: 29, baseRttMs: 258, sampleColo: 'FRA', sampleExitIp: '104.28.163.51', flagCode: 'DE', mapX: 522, mapY: 128 },
  NL: { code: 'NL', name: '荷兰', city: 'Amsterdam', loadPct: 26, baseRttMs: 255, sampleColo: 'AMS', sampleExitIp: '104.28.152.78', flagCode: 'NL', mapX: 504, mapY: 121 },
  CA: { code: 'CA', name: '加拿大', city: 'Toronto', loadPct: 22, baseRttMs: 274, sampleColo: 'YYZ', sampleExitIp: '104.28.201.34', flagCode: 'CA', mapX: 252, mapY: 124 },
  AU: { code: 'AU', name: '澳大利亚', city: 'Sydney', loadPct: 19, baseRttMs: 215, sampleColo: 'SYD', sampleExitIp: '104.28.219.60', flagCode: 'AU', mapX: 888, mapY: 325 },
  KR: { code: 'KR', name: '韩国', city: 'Seoul', loadPct: 34, baseRttMs: 170, sampleColo: 'ICN', sampleExitIp: '104.28.187.22', flagCode: 'KR', mapX: 834, mapY: 162 },
  TW: { code: 'TW', name: '台湾', city: 'Taipei', loadPct: 27, baseRttMs: 132, sampleColo: 'TPE', sampleExitIp: '104.28.144.88', flagCode: 'TW', mapX: 816, mapY: 196 },
  FR: { code: 'FR', name: '法国', city: 'Paris', loadPct: 33, baseRttMs: 268, sampleColo: 'CDG', sampleExitIp: '104.28.159.11', flagCode: 'FR', mapX: 496, mapY: 136 },
  CH: { code: 'CH', name: '瑞士', city: 'Zurich', loadPct: 18, baseRttMs: 272, sampleColo: 'ZRH', sampleExitIp: '104.28.141.63', flagCode: 'CH', mapX: 514, mapY: 138 },
  SE: { code: 'SE', name: '瑞典', city: 'Stockholm', loadPct: 17, baseRttMs: 289, sampleColo: 'ARN', sampleExitIp: '104.28.132.90', flagCode: 'SE', mapX: 538, mapY: 96 },
  NO: { code: 'NO', name: '挪威', city: 'Oslo', loadPct: 15, baseRttMs: 294, sampleColo: 'OSL', sampleExitIp: '104.28.130.14', flagCode: 'NO', mapX: 518, mapY: 94 },
  FI: { code: 'FI', name: '芬兰', city: 'Helsinki', loadPct: 16, baseRttMs: 298, sampleColo: 'HEL', sampleExitIp: '104.28.128.45', flagCode: 'FI', mapX: 562, mapY: 92 },
  DK: { code: 'DK', name: '丹麦', city: 'Copenhagen', loadPct: 20, baseRttMs: 276, sampleColo: 'CPH', sampleExitIp: '104.28.126.73', flagCode: 'DK', mapX: 522, mapY: 108 },
  IE: { code: 'IE', name: '爱尔兰', city: 'Dublin', loadPct: 21, baseRttMs: 279, sampleColo: 'DUB', sampleExitIp: '104.28.124.20', flagCode: 'IE', mapX: 468, mapY: 118 },
  IT: { code: 'IT', name: '意大利', city: 'Milan', loadPct: 25, baseRttMs: 283, sampleColo: 'MXP', sampleExitIp: '104.28.118.52', flagCode: 'IT', mapX: 522, mapY: 148 },
  ES: { code: 'ES', name: '西班牙', city: 'Madrid', loadPct: 23, baseRttMs: 291, sampleColo: 'MAD', sampleExitIp: '104.28.115.39', flagCode: 'ES', mapX: 478, mapY: 156 },
  AT: { code: 'AT', name: '奥地利', city: 'Vienna', loadPct: 19, baseRttMs: 277, sampleColo: 'VIE', sampleExitIp: '104.28.112.18', flagCode: 'AT', mapX: 536, mapY: 136 },
  BE: { code: 'BE', name: '比利时', city: 'Brussels', loadPct: 22, baseRttMs: 266, sampleColo: 'BRU', sampleExitIp: '104.28.109.77', flagCode: 'BE', mapX: 500, mapY: 128 },
  PL: { code: 'PL', name: '波兰', city: 'Warsaw', loadPct: 20, baseRttMs: 286, sampleColo: 'WAW', sampleExitIp: '104.28.105.64', flagCode: 'PL', mapX: 548, mapY: 122 },
  CZ: { code: 'CZ', name: '捷克', city: 'Prague', loadPct: 18, baseRttMs: 282, sampleColo: 'PRG', sampleExitIp: '104.28.101.49', flagCode: 'CZ', mapX: 532, mapY: 130 },
  MX: { code: 'MX', name: '墨西哥', city: 'Mexico City', loadPct: 24, baseRttMs: 312, sampleColo: 'MEX', sampleExitIp: '104.28.98.27', flagCode: 'MX', mapX: 198, mapY: 208 },
};

export const DEFAULT_WARP_LINES: WarpUpstreamLine[] = [
  { id: 'masque-h2-14', protocol: 'masque-h2', endpoint: '162.159.198.2:1701', colo: 'EWR', rttMs: 762, transport: 'TCP', note: '推荐 · 抗 UDP 干扰与 MTU 报错' },
  { id: 'masque-17', protocol: 'masque', endpoint: '162.159.198.1:8443', colo: 'SIN', rttMs: 758, transport: 'UDP', note: 'QUIC HTTP/3 · 配合 find-sni' },
  { id: 'awg-8', protocol: 'awg', endpoint: '8.39.125.19:2408', colo: 'SIN', rttMs: 742, transport: 'UDP', note: 'AmneziaWG 混淆 · MTU 限 1280' },
  { id: 'wg-1', protocol: 'wg', endpoint: '8.34.146.176:2408', colo: 'NRT', rttMs: 731, transport: 'UDP', note: '原生 WireGuard · 需防 PPPoE 分片' },
];

export const ORIGIN_NODE = { label: '本机 Pixel', x: 790, y: 188 };

export function getRegionProfile(code: string): RegionProfile {
  const key = code.toUpperCase();
  return REGION_PROFILES[key] ?? REGION_PROFILES.AUTO;
}

export function getAllRegionProfiles(): RegionProfile[] {
  return COUNTRY_CATALOG.map((c) => getRegionProfile(c.code));
}

export function filterRegions(query: string, filterMode: 'all' | 'recommended' | 'asia' | 'eu' | 'na'): RegionProfile[] {
  const asia = new Set(['AUTO', 'SG', 'JP', 'KR', 'TW', 'AU']);
  const eu = new Set(['GB', 'DE', 'NL', 'FR', 'CH', 'SE', 'NO', 'FI', 'DK', 'IE', 'IT', 'ES', 'AT', 'BE', 'PL', 'CZ']);
  const na = new Set(['US', 'CA', 'MX']);
  const q = query.trim().toLowerCase();

  return getAllRegionProfiles().filter((r) => {
    if (filterMode === 'recommended' && !r.recommended) return false;
    if (filterMode === 'asia' && !asia.has(r.code)) return false;
    if (filterMode === 'eu' && !eu.has(r.code)) return false;
    if (filterMode === 'na' && !na.has(r.code)) return false;
    if (!q) return true;
    return (
      r.code.toLowerCase().includes(q) ||
      r.name.toLowerCase().includes(q) ||
      r.city.toLowerCase().includes(q) ||
      r.sampleColo.toLowerCase().includes(q)
    );
  });
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function buildAndroidProxyCommands(nasIp: string, httpPort: number, socksPort: number) {
  const safeIp = nasIp.trim() || '192.168.123.186';
  return {
    httpUri: `http://${safeIp}:${httpPort}`,
    socksUri: `socks5://${safeIp}:${socksPort}`,
    adbSetProxy: `adb shell settings put global http_proxy ${safeIp}:${httpPort}`,
    adbClearProxy: `adb shell settings put global http_proxy :0`,
    termuxEnv: `export http_proxy=http://${safeIp}:${httpPort} https_proxy=http://${safeIp}:${httpPort} all_proxy=socks5h://${safeIp}:${socksPort}`,
    verifyCurl: `curl -s -m 15 -x http://${safeIp}:${httpPort} https://www.cloudflare.com/cdn-cgi/trace | grep -E "ip|loc|colo|warp"\ncurl -s -m 15 -o /dev/null -w "HTTP %{http_code}\\n" -x http://${safeIp}:${httpPort} https://www.google.com/generate_204`,
  };
}

export function buildUpgrade101Command(config: GatewayConfig): string {
  const safeToken = config.uiAuthToken.replace(/['"\\]/g, '');
  const bindHost = config.bindMode === 'nas_ip' ? config.nasIp : '0.0.0.0';
  return `S=/volume1/docker/pixel-gate/data
# 1. 下载工作台最新 gate-ui.py 与 gate.sh 后放入 $S/，或直接重跑 1.01 版 install.sh
# 2. 若群晖 Docker 守护进程仍卡在失效 :7890 代理，用 crane 拉取 python:3.12-alpine：
if ! docker image inspect python:3.12-alpine >/dev/null 2>&1; then
  HTTPS_PROXY=socks5://${config.nasIp}:${config.mainProxyPort} HTTP_PROXY=socks5://${config.nasIp}:${config.mainProxyPort} \\
    "$S/bin/crane" pull --platform linux/amd64 python:3.12-alpine "$S/bin/py.tar" \\
    || "$S/bin/crane" pull --platform linux/amd64 python:3.12-alpine "$S/bin/py.tar"
  docker load -i "$S/bin/py.tar" && rm -f "$S/bin/py.tar"
fi
docker rm -f gate-ui >/dev/null 2>&1 || true
docker run -d --name gate-ui --restart unless-stopped --network pixelgate --ip 172.31.250.12 \\
  -p "${bindHost}:${config.uiPort}:8080" -u 0 -v "$S:/d" \\
  -e DATA_DIR=/d -e IP_WARP=172.31.250.10 -e IP_EXIT=172.31.250.11 \\
  -e NAS_IP="${config.nasIp}" -e HTTP_PORT=${config.httpPort} -e SOCKS_PORT=${config.socksPort} \\
  -e UI_TOKEN='${safeToken}' \\
  python:3.12-alpine python3 /d/gate-ui.py
echo "Web UI: http://${config.nasIp}:${config.uiPort}"`;
}

export function buildRollback10Command(): string {
  return `# 秒级回退到 Pixel Gate 1.0（仅移除 gate-ui 并解除地区锁定，不中断 17890 代理）
docker rm -f gate-ui 2>/dev/null || true
rm -f /volume1/docker/pixel-gate/data/desired-region \\
      /volume1/docker/pixel-gate/data/mode \\
      /volume1/docker/pixel-gate/data/switch-now`;
}

export function serializeConfigBundle(config: GatewayConfig): string {
  return JSON.stringify(
    {
      schema: 'pixel-gate-android-v0.1',
      baseDockerVersion: config.enableWebUi ? '1.0.1' : '1.0.0',
      exportedAt: new Date().toISOString(),
      config,
    },
    null,
    2
  );
}

export function parseConfigBundle(raw: string): { ok: true; config: GatewayConfig } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const candidate = (parsed.config ?? parsed) as Partial<GatewayConfig>;
    if (!candidate || typeof candidate !== 'object') {
      return { ok: false, error: '配置对象格式无效' };
    }
    if (typeof candidate.nasIp === 'string' && candidate.nasIp.trim().length < 3) {
      return { ok: false, error: 'NAS IP 格式不正确' };
    }
    const merged: GatewayConfig = {
      ...DEFAULT_CONFIG,
      ...candidate,
      httpPort: Number(candidate.httpPort) || DEFAULT_CONFIG.httpPort,
      socksPort: Number(candidate.socksPort) || DEFAULT_CONFIG.socksPort,
      mainProxyPort: Number(candidate.mainProxyPort) || DEFAULT_CONFIG.mainProxyPort,
      uiPort: Number(candidate.uiPort) || DEFAULT_CONFIG.uiPort,
      fixes: {
        ...DEFAULT_CONFIG.fixes,
        ...(candidate.fixes && typeof candidate.fixes === 'object' ? candidate.fixes : {}),
      },
    };
    return { ok: true, config: merged };
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? `JSON 解析失败：${e.message}` : 'JSON 解析失败',
    };
  }
}

export function buildBridgeBaseUrl(nasIp: string, uiPort: number): string | null {
  const host = nasIp.trim();
  if (!host || /\s/.test(host) || !Number.isFinite(uiPort) || uiPort < 1 || uiPort > 65535) {
    return null;
  }
  return `http://${host}:${uiPort}`;
}

export function classifyBridgeError(
  error: unknown,
  targetUrl: string,
  pageProtocol = typeof window !== 'undefined' ? window.location.protocol : 'http:'
): Pick<LiveApiBridgeResult, 'errorType' | 'message'> {
  if (pageProtocol === 'https:' && targetUrl.startsWith('http://')) {
    return {
      errorType: 'mixed_content',
      message: '当前工作台运行在 HTTPS 页面，浏览器安全策略会拦截直连局域网 HTTP 网关。请在 Android 本地安装/Termux 或 HTTP 局域网访问。',
    };
  }
  if (error instanceof DOMException && error.name === 'AbortError') {
    return {
      errorType: 'timeout',
      message: '连接群晖管理端超时（4s），请确认手机与群晖在同一局域网且 gate-ui 容器已启动。',
    };
  }
  return {
    errorType: 'network',
    message: '无法直连局域网网关 API（可能存在 CORS 或跨网段隔离）。已安全保持本地交互控制模式。',
  };
}

export async function fetchGatewayStatus(config: GatewayConfig): Promise<LiveApiBridgeResult> {
  const baseUrl = buildBridgeBaseUrl(config.nasIp, config.uiPort);
  if (!baseUrl) {
    return { ok: false, errorType: 'invalid_url', message: 'NAS IP 或管理端口无效。' };
  }
  const targetUrl = `${baseUrl}/api/status`;
  if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
    return { ok: false, ...classifyBridgeError(new Error('mixed'), targetUrl, 'https:') };
  }
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 4000);
  try {
    const headers: Record<string, string> = {};
    if (config.uiAuthToken) headers['X-Gate-Token'] = config.uiAuthToken;
    const res = await fetch(targetUrl, { headers, signal: ctrl.signal });
    if (res.status === 401) {
      return { ok: false, errorType: 'unauthorized', message: '群晖网关返回 401，请核对 UI_TOKEN。' };
    }
    if (!res.ok) {
      return { ok: false, errorType: 'http', message: `网关响应异常：HTTP ${res.status}` };
    }
    const data = await res.json();
    return { ok: true, message: '已成功读取群晖实时网关状态。', data };
  } catch (err) {
    return { ok: false, ...classifyBridgeError(err, targetUrl) };
  } finally {
    window.clearTimeout(timer);
  }
}

export function buildAndroidQuickGuide(nasIp: string, httpPort: number) {
  return [
    { step: 1, title: '断开手机其他 VPN', desc: '关闭 Clash / sing-box / 其他代理 App，避免双层隧道冲突。' },
    { step: 2, title: '打开家庭 Wi-Fi 详情', desc: '设置 → 网络和互联网 → 互联网 → 当前 Wi-Fi 右侧齿轮图标 → 编辑。' },
    { step: 3, title: '填入手动 HTTP 代理', desc: `高级选项 → 代理选择“手动”，主机名填 ${nasIp}，端口填 ${httpPort}。` },
    { step: 4, title: '开启 VPN by Google', desc: '连接成功后，把 Wi-Fi 代理改回“无”即可验证隧道端口未被封锁。' },
  ];
}
