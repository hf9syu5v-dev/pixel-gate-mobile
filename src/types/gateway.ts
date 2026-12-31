export type WarpProtocol = 'wg' | 'awg' | 'masque-h2' | 'masque';

export type PsiphonRegion = 'SG' | 'JP' | 'DE' | 'NL' | 'US' | 'GB' | 'AUTO';

export type PsiphonProtocol =
  | 'SSH'
  | 'OSSH'
  | 'TLS-OSSH'
  | 'UNFRONTED-MEEK-OSSH'
  | 'UNFRONTED-MEEK-HTTPS-OSSH'
  | 'UNFRONTED-MEEK-SESSION-TICKET-OSSH'
  | 'FRONTED-MEEK-OSSH'
  | 'FRONTED-MEEK-HTTP-OSSH';

export interface FixFlags {
  filterTornOnly: boolean;
  safeIpv6AndCidr: boolean;
  capWgMtu: boolean;
  nonDestructiveDeploy: boolean;
  tcpOnlyPsiphon: boolean;
  fastCrashCapture: boolean;
  hostNetworkAndIpGuard: boolean;
  autoFindSni: boolean;
  autoRescanWarp: boolean;
}

export interface GatewayConfig {
  nasIp: string;
  bindMode: 'nas_ip' | 'all_interfaces';
  mainProxyPort: number;
  httpPort: number;
  socksPort: number;
  enableWebUi: boolean;
  uiPort: number;
  uiAuthToken: string;
  defaultLockedRegion: string;
  warpscoutVersion: string;
  mihomoVersion: string;
  protocols: WarpProtocol[];
  scanTimeoutSec: number;
  awgFallbackDns: boolean;
  regions: PsiphonRegion[];
  tunnelProtocols: PsiphonProtocol[];
  regionConnectAttempts: number;
  probeIntervalSec: number;
  rescanCooldownHours: number;
  fixes: FixFlags;
}

export interface AuditFinding {
  id: string;
  severity: 'fatal' | 'warn' | 'pass';
  title: string;
  description: string;
  line: number | null;
  snippet: string | null;
  fixKey?: keyof FixFlags;
}

export interface AuditResult {
  findings: AuditFinding[];
  fatalCount: number;
  warnCount: number;
  passCount: number;
  hasCrlf: boolean;
  lineCount: number;
}

export interface ParsedEndpoint {
  raw: string;
  host: string;
  port: number;
  isIpv6: boolean;
  sourceBucket: 'working' | 'picks' | 'torn' | 'unknown';
}

export interface EndpointComparison {
  validJson: boolean;
  error: string | null;
  working: ParsedEndpoint[];
  picks: ParsedEndpoint[];
  torn: ParsedEndpoint[];
  fixedOutput: ParsedEndpoint[];
  legacyOutput: ParsedEndpoint[];
  contaminatedCount: number;
  brokenIpv6Count: number;
}

export interface LogEvidence {
  lineNumber: number;
  text: string;
}

export interface DiagnosisIssue {
  id: string;
  severity: 'fatal' | 'warn' | 'info';
  title: string;
  summary: string;
  evidence: LogEvidence[];
  actions: string[];
  recommendedFix?: keyof FixFlags;
  suggestedTab?: 'diagnostics' | 'scripts' | 'nodes' | 'endpoints' | 'architecture' | 'drill';
}

export interface LogAnalysisResult {
  detectedStep: number | null;
  warpLineCount: number | null;
  warpOkCount: number | null;
  warpLatencyRange: string | null;
  warpExitLoc: string | null;
  proxyHttpCode: string | null;
  detectedNodes: string[];
  detectedEndpoints: string[];
  progressDots: number;
  stateValue: string | null;
  exitCountry: string | null;
  summaryHeadline: string;
  issues: DiagnosisIssue[];
  nextCommands: { label: string; command: string }[];
}

export interface ScriptArtifacts {
  installSh: string;
  provisionSh: string;
  gateSh: string;
  psiphonTemplate: string;
  gateUiPy: string;
}

export interface NodeScenarioPreset {
  id: string;
  code: string;
  label: string;
  countryName: string;
  useCase: string;
  recommendedMode: 'locked' | 'auto';
}

export const COUNTRY_CATALOG: { code: string; name: string; googleVpnAllowed: boolean }[] = [
  { code: 'AUTO', name: '自动择优', googleVpnAllowed: true },
  { code: 'US', name: '美国', googleVpnAllowed: true },
  { code: 'JP', name: '日本', googleVpnAllowed: true },
  { code: 'SG', name: '新加坡', googleVpnAllowed: true },
  { code: 'GB', name: '英国', googleVpnAllowed: true },
  { code: 'DE', name: '德国', googleVpnAllowed: true },
  { code: 'NL', name: '荷兰', googleVpnAllowed: true },
  { code: 'CA', name: '加拿大', googleVpnAllowed: true },
  { code: 'AU', name: '澳大利亚', googleVpnAllowed: true },
  { code: 'KR', name: '韩国', googleVpnAllowed: true },
  { code: 'TW', name: '台湾', googleVpnAllowed: true },
  { code: 'FR', name: '法国', googleVpnAllowed: true },
  { code: 'CH', name: '瑞士', googleVpnAllowed: true },
  { code: 'SE', name: '瑞典', googleVpnAllowed: true },
  { code: 'NO', name: '挪威', googleVpnAllowed: true },
  { code: 'FI', name: '芬兰', googleVpnAllowed: true },
  { code: 'DK', name: '丹麦', googleVpnAllowed: true },
  { code: 'IE', name: '爱尔兰', googleVpnAllowed: true },
  { code: 'IT', name: '意大利', googleVpnAllowed: true },
  { code: 'ES', name: '西班牙', googleVpnAllowed: true },
  { code: 'AT', name: '奥地利', googleVpnAllowed: true },
  { code: 'BE', name: '比利时', googleVpnAllowed: true },
  { code: 'PL', name: '波兰', googleVpnAllowed: true },
  { code: 'CZ', name: '捷克', googleVpnAllowed: true },
  { code: 'MX', name: '墨西哥', googleVpnAllowed: true },
];

export const NODE_SCENARIOS: NodeScenarioPreset[] = [
  {
    id: 'us-apple',
    code: 'US',
    label: '美区 Apple ID / 美区服务',
    countryName: '美国',
    useCase: '注册美区 Apple ID、美区 App Store、北美软件验证',
    recommendedMode: 'locked',
  },
  {
    id: 'jp-apps',
    code: 'JP',
    label: '日区软件 / 游戏账号',
    countryName: '日本',
    useCase: '注册日区应用、游戏、日系网站访问与低延迟测试',
    recommendedMode: 'locked',
  },
  {
    id: 'sg-default',
    code: 'SG',
    label: '新加坡（Google VPN 推荐）',
    countryName: '新加坡',
    useCase: 'Pixel 灾备激活、亚洲出口兼顾稳定与速度',
    recommendedMode: 'locked',
  },
  {
    id: 'gb-eu',
    code: 'GB',
    label: '英国出口',
    countryName: '英国',
    useCase: '英区账号注册与欧洲英语区服务访问',
    recommendedMode: 'locked',
  },
  {
    id: 'de-eu',
    code: 'DE',
    label: '德国出口',
    countryName: '德国',
    useCase: '欧区账号与隐私友好节点测试',
    recommendedMode: 'locked',
  },
  {
    id: 'auto-failover',
    code: 'AUTO',
    label: '自动灾备模式',
    countryName: '自动择优',
    useCase: '日常挂机灾备：按 SG → JP → DE → NL → US → GB 自动保活',
    recommendedMode: 'auto',
  },
];

export const ALL_WARP_PROTOCOLS: { id: WarpProtocol; label: string; note: string }[] = [
  { id: 'wg', label: 'WireGuard (wg)', note: 'UDP 协议，速度快，但部分运营商可能干扰 UDP' },
  { id: 'awg', label: 'AmneziaWG (awg)', note: '带混淆参数的 WireGuard，自动尝试 quic / dns' },
  { id: 'masque-h2', label: 'MASQUE HTTP/2', note: '走 TCP，适合 UDP 被封锁的网络环境' },
  { id: 'masque', label: 'MASQUE QUIC', note: '走 UDP HTTP/3，需配合 find-sni 探测 SNI' },
];

export const ALL_PSIPHON_REGIONS: { id: PsiphonRegion; label: string }[] = [
  { id: 'SG', label: 'SG · 新加坡' },
  { id: 'JP', label: 'JP · 日本' },
  { id: 'DE', label: 'DE · 德国' },
  { id: 'NL', label: 'NL · 荷兰' },
  { id: 'US', label: 'US · 美国' },
  { id: 'GB', label: 'GB · 英国' },
  { id: 'AUTO', label: 'AUTO · 自动' },
];

export const ALL_PSIPHON_PROTOCOLS: { id: PsiphonProtocol; group: 'direct' | 'meek' }[] = [
  { id: 'SSH', group: 'direct' },
  { id: 'OSSH', group: 'direct' },
  { id: 'TLS-OSSH', group: 'direct' },
  { id: 'UNFRONTED-MEEK-OSSH', group: 'meek' },
  { id: 'UNFRONTED-MEEK-HTTPS-OSSH', group: 'meek' },
  { id: 'UNFRONTED-MEEK-SESSION-TICKET-OSSH', group: 'meek' },
  { id: 'FRONTED-MEEK-OSSH', group: 'meek' },
  { id: 'FRONTED-MEEK-HTTP-OSSH', group: 'meek' },
];

export const DEFAULT_CONFIG: GatewayConfig = {
  nasIp: '192.168.123.186',
  bindMode: 'nas_ip',
  mainProxyPort: 1080,
  httpPort: 17890,
  socksPort: 17891,
  enableWebUi: true,
  uiPort: 17892,
  uiAuthToken: '',
  defaultLockedRegion: 'AUTO',
  warpscoutVersion: '0.19.0',
  mihomoVersion: 'v1.19.36',
  protocols: ['wg', 'awg', 'masque-h2', 'masque'],
  scanTimeoutSec: 300,
  awgFallbackDns: true,
  regions: ['SG', 'JP', 'DE', 'NL', 'US', 'GB', 'AUTO'],
  tunnelProtocols: [
    'SSH',
    'OSSH',
    'TLS-OSSH',
    'UNFRONTED-MEEK-OSSH',
    'UNFRONTED-MEEK-HTTPS-OSSH',
    'UNFRONTED-MEEK-SESSION-TICKET-OSSH',
    'FRONTED-MEEK-OSSH',
    'FRONTED-MEEK-HTTP-OSSH',
  ],
  regionConnectAttempts: 12,
  probeIntervalSec: 60,
  rescanCooldownHours: 6,
  fixes: {
    filterTornOnly: true,
    safeIpv6AndCidr: true,
    capWgMtu: true,
    nonDestructiveDeploy: true,
    tcpOnlyPsiphon: true,
    fastCrashCapture: true,
    hostNetworkAndIpGuard: true,
    autoFindSni: true,
    autoRescanWarp: true,
  },
};
