import type { GatewayConfig } from '../types/gateway';

export type IgnitionMode = '5g-standalone' | 'home-nas';
export type SingboxSchemaTarget = '1.12' | '1.10';

export interface WarpProfileInput {
  enabled: boolean;
  server: string;
  port: number;
  privateKey: string;
  peerPublicKey: string;
  localAddressV4: string;
  localAddressV6: string;
  reserved: string; // e.g. "0,0,0" or base64 note
  mtu: number;
}

export interface IgnitionSettings {
  mode: IgnitionMode;
  schemaTarget: SingboxSchemaTarget;
  targetRegion: string; // US, JP, SG, GB, DE, NL, CA, AUTO
  includeGoogleVpnDirectBypass: boolean;
  strictRoute: boolean;
  remoteProfileUrl: string;
  backupNodeUri: string;
  warp: WarpProfileInput;
}

export const CLOUDFLARE_WARP_DEFAULT_PUBKEY =
  'bmXOC+F1FxEMF9dyiK2H5/1SUtzH0JuVo51h2wPfgyo=';

export const DEFAULT_WARP_ENDPOINTS: { label: string; server: string; port: number; note: string }[] = [
  { label: '162.159.198.2:2408', server: '162.159.198.2', port: 2408, note: '常用 Engage 优选段' },
  { label: '162.159.192.1:2408', server: '162.159.192.1', port: 2408, note: '常用备用段 A' },
  { label: '162.159.193.10:1701', server: '162.159.193.10', port: 1701, note: '非 2408 端口（防 UDP 限速）' },
  { label: '188.114.96.1:500', server: '188.114.96.1', port: 500, note: '500 端口备用' },
];

export const GOOGLE_VPN_TARGET_REGIONS: {
  code: string;
  name: string;
  city: string;
  googleVpnSupported: boolean;
  note: string;
}[] = [
  { code: 'AUTO', name: '自动择优', city: '就近可用入口', googleVpnSupported: true, note: '按实时测速选最快可用出口' },
  { code: 'JP', name: '日本', city: 'Tokyo', googleVpnSupported: true, note: '亚洲低延迟，Google VPN 支持' },
  { code: 'US', name: '美国', city: 'Newark / LAX', googleVpnSupported: true, note: '美区服务兼容性最高，Google VPN 支持' },
  { code: 'SG', name: '新加坡', city: 'Singapore', googleVpnSupported: true, note: '群晖 1.0.1 默认优选地区' },
  { code: 'GB', name: '英国', city: 'London', googleVpnSupported: true, note: '英区服务与英语区节点' },
  { code: 'DE', name: '德国', city: 'Frankfurt', googleVpnSupported: true, note: '欧洲主力节点，Google VPN 支持' },
  { code: 'NL', name: '荷兰', city: 'Amsterdam', googleVpnSupported: true, note: '欧洲备用节点，Google VPN 支持' },
  { code: 'CA', name: '加拿大', city: 'Toronto', googleVpnSupported: true, note: '北美备用节点，Google VPN 支持' },
];

export const DEFAULT_IGNITION_SETTINGS: IgnitionSettings = {
  mode: '5g-standalone',
  schemaTarget: '1.12',
  targetRegion: 'JP',
  includeGoogleVpnDirectBypass: true,
  strictRoute: false,
  remoteProfileUrl: '',
  backupNodeUri: '',
  warp: {
    enabled: true,
    server: '162.159.198.2',
    port: 2408,
    privateKey: '',
    peerPublicKey: CLOUDFLARE_WARP_DEFAULT_PUBKEY,
    localAddressV4: '172.16.0.2/32',
    localAddressV6: '',
    reserved: '0,0,0',
    mtu: 1280,
  },
};

export interface ParsedBackupNode {
  ok: true;
  label: string;
  protocol: 'socks' | 'http' | 'vless' | 'shadowsocks';
  outbound: Record<string, unknown>;
}

export interface ParsedBackupNodeError {
  ok: false;
  error: string;
}

export function parseReservedBytes(raw: string): number[] | null {
  const cleaned = raw.trim();
  if (!cleaned) return null;
  const parts = cleaned.split(/[,\s]+/).filter(Boolean);
  if (parts.length !== 3) return null;
  const nums = parts.map((p) => Number(p));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return nums;
}

function safeDecodeBase64(input: string): string | null {
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLen);
    if (typeof atob === 'function') {
      return atob(padded);
    }
    return Buffer.from(padded, 'base64').toString('utf8');
  } catch {
    return null;
  }
}

export function parseBackupNodeUri(rawUri: string): ParsedBackupNode | ParsedBackupNodeError {
  const uri = rawUri.trim();
  if (!uri) {
    return { ok: false, error: '未填写节点链接' };
  }

  try {
    if (uri.startsWith('socks5://') || uri.startsWith('socks://')) {
      const u = new URL(uri);
      const port = Number(u.port);
      if (!u.hostname || !Number.isInteger(port) || port < 1 || port > 65535) {
        return { ok: false, error: 'SOCKS5 链接缺少有效主机或端口' };
      }
      const outbound: Record<string, unknown> = {
        type: 'socks',
        tag: 'backup-vps',
        server: u.hostname.replace(/^\[|\]$/g, ''),
        server_port: port,
        version: '5',
      };
      if (u.username) outbound.username = decodeURIComponent(u.username);
      if (u.password) outbound.password = decodeURIComponent(u.password);
      return {
        ok: true,
        label: decodeURIComponent(u.hash.replace(/^#/, '')) || `SOCKS5 ${u.hostname}:${port}`,
        protocol: 'socks',
        outbound,
      };
    }

    if (uri.startsWith('http://')) {
      const u = new URL(uri);
      const port = Number(u.port) || 80;
      if (!u.hostname || port < 1 || port > 65535) {
        return { ok: false, error: 'HTTP 代理链接缺少有效主机或端口' };
      }
      const outbound: Record<string, unknown> = {
        type: 'http',
        tag: 'backup-vps',
        server: u.hostname.replace(/^\[|\]$/g, ''),
        server_port: port,
      };
      if (u.username) outbound.username = decodeURIComponent(u.username);
      if (u.password) outbound.password = decodeURIComponent(u.password);
      return {
        ok: true,
        label: decodeURIComponent(u.hash.replace(/^#/, '')) || `HTTP ${u.hostname}:${port}`,
        protocol: 'http',
        outbound,
      };
    }

    if (uri.startsWith('vless://')) {
      const u = new URL(uri);
      const uuid = decodeURIComponent(u.username);
      const port = Number(u.port);
      if (!uuid || !u.hostname || !Number.isInteger(port) || port < 1 || port > 65535) {
        return { ok: false, error: 'VLESS 链接缺少 UUID、主机或有效端口' };
      }
      const params = u.searchParams;
      const security = params.get('security') || 'none';
      const sni = params.get('sni') || u.hostname;
      const type = params.get('type') || 'tcp';
      const flow = params.get('flow') || '';
      const fp = params.get('fp') || 'chrome';
      const pbk = params.get('pbk') || '';
      const sid = params.get('sid') || '';

      const outbound: Record<string, unknown> = {
        type: 'vless',
        tag: 'backup-vps',
        server: u.hostname.replace(/^\[|\]$/g, ''),
        server_port: port,
        uuid,
      };
      if (flow) outbound.flow = flow;

      if (security === 'tls' || security === 'reality') {
        const tls: Record<string, unknown> = {
          enabled: true,
          server_name: sni,
          utls: { enabled: true, fingerprint: fp },
        };
        if (security === 'reality' && pbk) {
          tls.reality = {
            enabled: true,
            public_key: pbk,
            short_id: sid,
          };
        }
        outbound.tls = tls;
      }

      if (type === 'ws') {
        const wsPath = params.get('path') || '/';
        const host = params.get('host') || sni;
        outbound.transport = {
          type: 'ws',
          path: wsPath,
          headers: { Host: host },
        };
      } else if (type === 'grpc') {
        const serviceName = params.get('serviceName') || '';
        outbound.transport = {
          type: 'grpc',
          service_name: serviceName,
        };
      }

      return {
        ok: true,
        label: decodeURIComponent(u.hash.replace(/^#/, '')) || `VLESS ${u.hostname}:${port}`,
        protocol: 'vless',
        outbound,
      };
    }

    if (uri.startsWith('ss://')) {
      const hashIdx = uri.indexOf('#');
      const remark = hashIdx >= 0 ? decodeURIComponent(uri.slice(hashIdx + 1)) : '';
      const body = uri.slice(5, hashIdx >= 0 ? hashIdx : undefined);
      let method = '';
      let password = '';
      let hostPort = '';

      if (body.includes('@')) {
        const atIdx = body.lastIndexOf('@');
        const userPart = body.slice(0, atIdx);
        hostPort = body.slice(atIdx + 1);
        const decoded = userPart.includes(':') ? userPart : safeDecodeBase64(userPart);
        if (!decoded || !decoded.includes(':')) {
          return { ok: false, error: 'SS 链接认证段解析失败' };
        }
        const colon = decoded.indexOf(':');
        method = decoded.slice(0, colon);
        password = decoded.slice(colon + 1);
      } else {
        const decoded = safeDecodeBase64(body);
        if (!decoded || !decoded.includes('@')) {
          return { ok: false, error: 'SS Base64 链接格式无效' };
        }
        const atIdx = decoded.lastIndexOf('@');
        const cred = decoded.slice(0, atIdx);
        hostPort = decoded.slice(atIdx + 1);
        const colon = cred.indexOf(':');
        if (colon < 0) return { ok: false, error: 'SS 链接缺少加密方式或密码' };
        method = cred.slice(0, colon);
        password = cred.slice(colon + 1);
      }

      const parsedUrl = new URL(`http://${hostPort}`);
      const port = Number(parsedUrl.port);
      if (!method || !password || !parsedUrl.hostname || !Number.isInteger(port) || port < 1 || port > 65535) {
        return { ok: false, error: 'SS 链接缺少有效主机、端口或密钥' };
      }

      return {
        ok: true,
        label: remark || `SS ${parsedUrl.hostname}:${port}`,
        protocol: 'shadowsocks',
        outbound: {
          type: 'shadowsocks',
          tag: 'backup-vps',
          server: parsedUrl.hostname.replace(/^\[|\]$/g, ''),
          server_port: port,
          method,
          password,
        },
      };
    }

    return {
      ok: false,
      error: '当前支持 socks5://、http://、vless://、ss:// 链接',
    };
  } catch {
    return { ok: false, error: '节点链接格式无效，请检查是否复制完整' };
  }
}

export interface SingboxProfileResult {
  json: string;
  nodeTags: string[];
  hasPlaceholderWarpKey: boolean;
  backupParseError: string | null;
  backupLabel: string | null;
}

export function generateSingboxProfile(
  gatewayConfig: GatewayConfig,
  settings: IgnitionSettings
): SingboxProfileResult {
  const isModern112 = settings.schemaTarget === '1.12';
  const safeWarpKey = settings.warp.privateKey.trim();
  const hasPlaceholderWarpKey = settings.warp.enabled && safeWarpKey.length < 16;
  const effectiveWarpKey = safeWarpKey || 'REPLACE_WITH_YOUR_WARP_PRIVATE_KEY';
  const effectivePubKey = settings.warp.peerPublicKey.trim() || CLOUDFLARE_WARP_DEFAULT_PUBKEY;
  const effectiveMtu =
    Number.isFinite(settings.warp.mtu) && settings.warp.mtu >= 1000 && settings.warp.mtu <= 1420
      ? Math.round(settings.warp.mtu)
      : 1280;
  const warpAddresses = [settings.warp.localAddressV4.trim() || '172.16.0.2/32'];
  if (settings.warp.localAddressV6.trim()) {
    warpAddresses.push(settings.warp.localAddressV6.trim());
  }
  const reservedBytes = parseReservedBytes(settings.warp.reserved);

  const selectableTags: string[] = [];
  const outbounds: Record<string, unknown>[] = [];
  const endpoints: Record<string, unknown>[] = [];

  if (settings.warp.enabled) {
    const warpTag = `warp-wg-${settings.targetRegion.toLowerCase()}`;
    selectableTags.push(warpTag);

    if (isModern112) {
      const peer: Record<string, unknown> = {
        address: settings.warp.server.trim() || '162.159.198.2',
        port: Number(settings.warp.port) || 2408,
        public_key: effectivePubKey,
        allowed_ips: ['0.0.0.0/0', '::/0'],
      };
      if (reservedBytes) peer.reserved = reservedBytes;
      endpoints.push({
        type: 'wireguard',
        tag: warpTag,
        address: warpAddresses,
        private_key: effectiveWarpKey,
        mtu: effectiveMtu,
        peers: [peer],
      });
    } else {
      const wgOutbound: Record<string, unknown> = {
        type: 'wireguard',
        tag: warpTag,
        server: settings.warp.server.trim() || '162.159.198.2',
        server_port: Number(settings.warp.port) || 2408,
        local_address: warpAddresses,
        private_key: effectiveWarpKey,
        peer_public_key: effectivePubKey,
        mtu: effectiveMtu,
      };
      if (reservedBytes) wgOutbound.reserved = reservedBytes;
      outbounds.push(wgOutbound);
    }
  }

  let backupParseError: string | null = null;
  let backupLabel: string | null = null;
  if (settings.backupNodeUri.trim()) {
    const parsed = parseBackupNodeUri(settings.backupNodeUri);
    if (parsed.ok) {
      outbounds.push(parsed.outbound);
      selectableTags.push('backup-vps');
      backupLabel = parsed.label;
    } else {
      backupParseError = parsed.error;
    }
  }

  if (settings.mode === 'home-nas') {
    outbounds.push({
      type: 'socks',
      tag: 'nas-pixel-gate',
      server: gatewayConfig.nasIp.trim() || '192.168.123.186',
      server_port: Number(gatewayConfig.socksPort) || 17891,
      version: '5',
    });
    selectableTags.unshift('nas-pixel-gate');
  }

  if (selectableTags.length === 0) {
    selectableTags.push('direct');
  }

  const autoTag = 'auto-escape';
  const selectorChoices =
    selectableTags.length > 1 ? [autoTag, ...selectableTags, 'direct'] : [...selectableTags, 'direct'];

  const headerOutbounds: Record<string, unknown>[] = [
    {
      type: 'selector',
      tag: 'exit-selector',
      outbounds: selectorChoices,
      default: selectableTags[0],
    },
  ];

  if (selectableTags.length > 1) {
    headerOutbounds.push({
      type: 'urltest',
      tag: autoTag,
      outbounds: selectableTags,
      url: 'https://www.google.com/generate_204',
      interval: '3m',
      tolerance: 120,
    });
  }

  const finalOutbounds = [
    ...headerOutbounds,
    ...outbounds,
    { type: 'direct', tag: 'direct' },
    ...(!isModern112 ? [{ type: 'block', tag: 'block' }, { type: 'dns', tag: 'dns-out' }] : []),
  ];

  const dnsConfig = isModern112
    ? {
        servers: [
          {
            type: 'https',
            tag: 'dns-remote',
            server: '1.1.1.1',
            detour: 'exit-selector',
          },
          {
            type: 'udp',
            tag: 'dns-local',
            server: '223.5.5.5',
          },
        ],
        rules: [
          {
            domain_suffix: ['lan', 'local', 'synology.me'],
            server: 'dns-local',
          },
        ],
        final: 'dns-remote',
        strategy: 'prefer_ipv4',
      }
    : {
        servers: [
          {
            tag: 'dns-remote',
            address: 'https://1.1.1.1/dns-query',
            address_resolver: 'dns-local',
            detour: 'exit-selector',
          },
          {
            tag: 'dns-local',
            address: '223.5.5.5',
            detour: 'direct',
          },
        ],
        final: 'dns-remote',
        strategy: 'prefer_ipv4',
      };

  const routeRules: Record<string, unknown>[] = isModern112
    ? [
        { action: 'sniff' },
        { protocol: 'dns', action: 'hijack-dns' },
        { ip_is_private: true, outbound: 'direct' },
      ]
    : [
        { protocol: 'dns', outbound: 'dns-out' },
        { ip_is_private: true, outbound: 'direct' },
      ];

  if (settings.includeGoogleVpnDirectBypass) {
    routeRules.push({
      domain_suffix: ['connectivitycheck.gstatic.com'],
      outbound: 'exit-selector',
    });
  }

  const profile: Record<string, unknown> = {
    log: {
      level: 'warn',
      timestamp: true,
    },
    dns: dnsConfig,
    inbounds: [
      {
        type: 'tun',
        tag: 'tun-in',
        address: ['172.19.0.1/30'],
        mtu: effectiveMtu,
        auto_route: true,
        strict_route: settings.strictRoute,
        stack: 'mixed',
      },
      {
        type: 'mixed',
        tag: 'mixed-in',
        listen: '127.0.0.1',
        listen_port: 2080,
      },
    ],
    ...(endpoints.length > 0 ? { endpoints } : {}),
    outbounds: finalOutbounds,
    route: {
      rules: routeRules,
      auto_detect_interface: true,
      final: 'exit-selector',
    },
  };

  return {
    json: JSON.stringify(profile, null, 2).replace(/\r\n/g, '\n'),
    nodeTags: selectableTags,
    hasPlaceholderWarpKey,
    backupParseError,
    backupLabel,
  };
}

export interface SingboxAuditItem {
  id: string;
  severity: 'pass' | 'warn' | 'fatal';
  title: string;
  detail: string;
}

export function auditSingboxProfile(rawJson: string): {
  items: SingboxAuditItem[];
  fatalCount: number;
  warnCount: number;
  passCount: number;
} {
  const items: SingboxAuditItem[] = [];
  if (rawJson.includes('\r\n')) {
    items.push({
      id: 'crlf',
      severity: 'fatal',
      title: '检测到 Windows CRLF 换行符',
      detail: '请转换为纯 Linux LF 换行符后再导入 Android。',
    });
  } else {
    items.push({
      id: 'lf',
      severity: 'pass',
      title: '纯 LF 换行符',
      detail: '兼容 Android / Linux 导入。',
    });
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawJson) as Record<string, unknown>;
    items.push({
      id: 'json',
      severity: 'pass',
      title: 'JSON 语法校验通过',
      detail: '可直接导入 Google Play 官方 sing-box。',
    });
  } catch (e) {
    items.push({
      id: 'json',
      severity: 'fatal',
      title: 'JSON 解析失败',
      detail: e instanceof Error ? e.message : '未知语法错误',
    });
    return {
      items,
      fatalCount: items.filter((i) => i.severity === 'fatal').length,
      warnCount: items.filter((i) => i.severity === 'warn').length,
      passCount: items.filter((i) => i.severity === 'pass').length,
    };
  }

  const inbounds = Array.isArray(parsed.inbounds) ? (parsed.inbounds as Record<string, unknown>[]) : [];
  const tun = inbounds.find((i) => i.type === 'tun');
  if (tun) {
    const mtu = Number(tun.mtu);
    if (mtu === 1280) {
      items.push({
        id: 'mtu',
        severity: 'pass',
        title: 'TUN MTU = 1280 防分片',
        detail: '已避免电信 5G / PPPoE 下的 message too long 问题。',
      });
    } else {
      items.push({
        id: 'mtu',
        severity: 'warn',
        title: `TUN MTU 当前为 ${Number.isFinite(mtu) ? mtu : '默认'}`,
        detail: '推荐固定 1280 以降低 5G 移动网络丢包。',
      });
    }

    if (tun.strict_route === false) {
      items.push({
        id: 'handoff',
        severity: 'pass',
        title: 'strict_route = false（友好交接）',
        detail: '方便 Google VPN 启动接管时顺滑断开交接。',
      });
    } else {
      items.push({
        id: 'handoff',
        severity: 'warn',
        title: 'strict_route 已开启',
        detail: '在部分 Pixel 系统版本上可能干扰 VPN 交接，建议保持关闭。',
      });
    }
  } else {
    items.push({
      id: 'tun',
      severity: 'fatal',
      title: '缺少 tun 入站',
      detail: 'Android 客户端必须包含 tun 入站才能全局引导 Google VPN 握手。',
    });
  }

  const route = (parsed.route as Record<string, unknown>) ?? {};
  const rules = Array.isArray(route.rules) ? (route.rules as Record<string, unknown>[]) : [];
  const hasPrivateDirect = rules.some((r) => r.ip_is_private === true && r.outbound === 'direct');
  if (hasPrivateDirect) {
    items.push({
      id: 'lan-direct',
      severity: 'pass',
      title: '私网 IP 直连保护',
      detail: '不会误劫持群晖 192.168.x.x 管理与代理流量。',
    });
  } else {
    items.push({
      id: 'lan-direct',
      severity: 'warn',
      title: '缺少私网直连规则',
      detail: '回家连 Wi-Fi 时可能无法访问群晖局域网地址。',
    });
  }

  if (rawJson.includes('REPLACE_WITH_YOUR_WARP_PRIVATE_KEY')) {
    items.push({
      id: 'warp-key',
      severity: 'warn',
      title: 'WARP 私钥仍为占位符',
      detail: '导入前请填入你自己的 WARP WireGuard 私钥（可从 wgcf / warpscout 获取）。',
    });
  } else {
    items.push({
      id: 'warp-key',
      severity: 'pass',
      title: '节点凭证校验完成',
      detail: '未检测到未替换的 WARP 占位符密钥。',
    });
  }

  return {
    items,
    fatalCount: items.filter((i) => i.severity === 'fatal').length,
    warnCount: items.filter((i) => i.severity === 'warn').length,
    passCount: items.filter((i) => i.severity === 'pass').length,
  };
}

export function buildSingboxImportUrl(remoteProfileUrl: string, profileName = 'Pixel-Gate-Ignition'): string | null {
  const trimmed = remoteProfileUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const encodedUrl = encodeURIComponent(parsed.toString());
    const encodedName = encodeURIComponent(profileName.trim() || 'Pixel-Gate-Ignition');
    return `sing-box://import-remote-profile?url=${encodedUrl}#${encodedName}`;
  } catch {
    return null;
  }
}

export interface ExitProbeVerdict {
  ok: boolean;
  kind: 'google_vpn' | 'cloudflare_warp' | 'other_proxy' | 'unknown';
  ip: string | null;
  country: string | null;
  org: string | null;
  colo: string | null;
  headline: string;
  advice: string;
}

export function parseExitProbeText(raw: string): ExitProbeVerdict {
  const text = raw.trim();
  if (!text) {
    return {
      ok: false,
      kind: 'unknown',
      ip: null,
      country: null,
      org: null,
      colo: null,
      headline: '未粘贴探测结果',
      advice: '可在 Pixel 浏览器打开 https://ipinfo.io/json 或 https://www.cloudflare.com/cdn-cgi/trace 复制内容粘到这里。',
    };
  }

  // Case 1: ipinfo.io JSON
  if (text.startsWith('{')) {
    try {
      const obj = JSON.parse(text) as Record<string, unknown>;
      const ip = typeof obj.ip === 'string' ? obj.ip : null;
      const country = typeof obj.country === 'string' ? obj.country : null;
      const org = typeof obj.org === 'string' ? obj.org : null;
      const orgLower = (org ?? '').toLowerCase();
      if (orgLower.includes('google')) {
        return {
          ok: true,
          kind: 'google_vpn',
          ip,
          country,
          org,
          colo: null,
          headline: `已确认 Google VPN 接管成功（${country ?? '未知国家'}）`,
          advice: '现在可以彻底划掉 sing-box 后台，Google LLC 出口将独立保持稳定。',
        };
      }
      if (orgLower.includes('cloudflare')) {
        return {
          ok: true,
          kind: 'cloudflare_warp',
          ip,
          country,
          org,
          colo: null,
          headline: `当前处于前置 Cloudflare / WARP 出口（${country ?? '未知国家'}）`,
          advice: '前置握手通道已打通，现在可以下拉快捷栏点击「Google VPN」钥匙图标进行交接。',
        };
      }
      return {
        ok: true,
        kind: 'other_proxy',
        ip,
        country,
        org,
        colo: null,
        headline: `当前为其他代理出口（${country ?? '未知国家'}）`,
        advice: '若国家符合预期，现在可以下拉点击「Google VPN」钥匙图标尝试接管。',
      };
    } catch {
      // fall through to trace parser
    }
  }

  // Case 2: Cloudflare cdn-cgi/trace
  if (text.includes('ip=') && (text.includes('loc=') || text.includes('warp='))) {
    const kv: Record<string, string> = {};
    for (const line of text.split(/\r?\n/)) {
      const idx = line.indexOf('=');
      if (idx > 0) {
        kv[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      }
    }
    const ip = kv.ip || null;
    const country = kv.loc || null;
    const colo = kv.colo || null;
    const warp = kv.warp || '';
    if (warp === 'on' || warp === 'plus') {
      return {
        ok: true,
        kind: 'cloudflare_warp',
        ip,
        country,
        org: 'Cloudflare WARP',
        colo,
        headline: `WARP 前置通道已活跃（${country ?? '?'} · ${colo ?? '?'}）`,
        advice: '请继续下拉快捷栏点击「Google VPN」钥匙图标完成交接，再用 ipinfo.io 确认是否变成 Google LLC。',
      };
    }
    return {
      ok: true,
      kind: 'other_proxy',
      ip,
      country,
      org: warp ? `warp=${warp}` : null,
      colo,
      headline: `检测到出口 ${country ?? '?'}（warp=${warp || 'off'}）`,
      advice: '若不是预期国家，请先在 sing-box 中切换到目标节点后再拉起 Google VPN。',
    };
  }

  // Case 3: Plain mention of Google LLC
  if (/google\s+llc|as15169|as396982/i.test(text)) {
    const ipMatch = text.match(/\b(?:\d{1,3}\.){3}\d{1,3}\b/);
    return {
      ok: true,
      kind: 'google_vpn',
      ip: ipMatch?.[0] ?? null,
      country: null,
      org: 'Google LLC',
      colo: null,
      headline: '已检测到 Google LLC 特征，Google VPN 大概率已接管',
      advice: '建议划掉 sing-box 后台并等待 2 分钟复查网页是否稳定打开。',
    };
  }

  return {
    ok: false,
    kind: 'unknown',
    ip: null,
    country: null,
    org: null,
    colo: null,
    headline: '无法识别该文本格式',
    advice: '请粘贴完整的 ipinfo.io/json 返回值，或 cloudflare.com/cdn-cgi/trace 文本。',
  };
}

export function buildNasLockRegionCurl(config: GatewayConfig, regionCode: string): string {
  const mode = regionCode === 'AUTO' ? 'auto' : 'locked';
  const safeToken = config.uiAuthToken.trim();
  const headerPart = safeToken ? `-H "X-Gate-Token: ${safeToken}" ` : '';
  return `curl -s ${headerPart}-X POST "http://${config.nasIp}:${config.uiPort}/api/region" -H "Content-Type: application/json" -d '{"region":"${regionCode}","mode":"${mode}"}'`;
}

export function buildApkGuideCommands(nasIp: string) {
  return {
    gitPush: `git init
git add .
git commit -m "Pixel Gate Mobile: Scheme 1 ignition + APK CI"
git branch -M main
git remote add origin https://github.com/<你的用户名>/pixel-gate-mobile.git
git push -u origin main`,
    winAdbInstall: `adb devices
adb install -r pixel-gate-mobile-debug.apk
adb shell pm list packages | findstr "pixelgate nekohasekai"`,
    macKeystoreGen: `keytool -genkeypair -v -keystore pixel-gate-release.jks -alias pixelgate -keyalg RSA -keysize 2048 -validity 10000
base64 -i pixel-gate-release.jks | pbcopy`,
    macLocalBuild: `npm install
npm run build
npm install --no-save @capacitor/core@6.2.0 @capacitor/cli@6.2.0 @capacitor/android@6.2.0
npx cap add android
node android-patches/apply-android-config.mjs
npx cap sync android
cd android && ./gradlew assembleDebug`,
    nasOtaHint: `# 可选：群晖 J3455 下载最新 APK 放进内网目录供手机秒下
curl -L -o /volume1/docker/pixel-gate/data/pixel-gate-mobile.apk <GitHub Release APK 直链>
echo "http://${nasIp}:17892/apk/pixel-gate-mobile.apk"`,
  };
}
