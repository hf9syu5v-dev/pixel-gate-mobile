import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Flame,
  Info,
  Package,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  XCircle,
} from 'lucide-react';
import type { GatewayConfig } from '../types/gateway';
import {
  DEFAULT_IGNITION_SETTINGS,
  DEFAULT_WARP_ENDPOINTS,
  GOOGLE_VPN_TARGET_REGIONS,
  auditSingboxProfile,
  buildApkGuideCommands,
  buildNasLockRegionCurl,
  buildSingboxImportUrl,
  generateSingboxProfile,
  parseExitProbeText,
  type IgnitionSettings,
  type SingboxSchemaTarget,
} from '../utils/singboxIgnition';
import { CopyButton, DownloadButton } from './CopyButton';
import { RegionFlagMark } from './RegionFlagMark';

const IGNITION_SETTINGS_KEY = 'pixel-gate-ignition-settings-v1';
const HANDOFF_CHECKLIST_KEY = 'pixel-gate-handoff-checklist-v1';

type IgnitionSubTab = 'profile' | 'handoff' | 'apk';

const HANDOFF_STEPS = [
  {
    id: 'step-select',
    title: '01 · 选定模式与目标国家',
    desc: '5G 出门用「5G 独立逃生」；在家连 Wi-Fi 可切「回家连群晖」直接锁国家。',
  },
  {
    id: 'step-import',
    title: '02 · 导入配置并连接 sing-box',
    desc: '下载 JSON 后在 Google Play 版 sing-box → Profiles → New Profile → Import from File 并点 Start。',
  },
  {
    id: 'step-handoff',
    title: '03 · 下拉点 Google VPN 钥匙图标交接',
    desc: '等待 1 分钟内连上 Google VPN；sing-box 会自动断开，这是系统单 VPN 插槽正常交接。',
  },
  {
    id: 'step-verify',
    title: '04 · 验证 Google LLC 并划掉后台',
    desc: '确认 ipinfo.io 显示 Google LLC 后，划掉 sing-box 后台，等 2 分钟确认 5G 不断线。',
  },
];

const SAMPLE_GOOGLE_IPINFO = `{
  "ip": "104.132.10.2",
  "city": "Tokyo",
  "region": "Tokyo",
  "country": "JP",
  "org": "AS15169 Google LLC"
}`;

const SAMPLE_WARP_TRACE = `fl=618f12
ip=104.28.198.19
colo=SIN
warp=on
loc=SG`;

interface IgnitionViewProps {
  config: GatewayConfig;
}

export function IgnitionView({ config }: IgnitionViewProps) {
  const [subTab, setSubTab] = useState<IgnitionSubTab>('profile');
  const [warpAdvancedOpen, setWarpAdvancedOpen] = useState(false);

  const [settings, setSettings] = useState<IgnitionSettings>(() => {
    try {
      const saved = window.localStorage.getItem(IGNITION_SETTINGS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<IgnitionSettings>;
        return {
          ...DEFAULT_IGNITION_SETTINGS,
          ...parsed,
          warp: {
            ...DEFAULT_IGNITION_SETTINGS.warp,
            ...(parsed.warp ?? {}),
          },
        };
      }
    } catch {
      // ignore corrupted storage
    }
    return DEFAULT_IGNITION_SETTINGS;
  });

  const [handoffDone, setHandoffDone] = useState<Record<string, boolean>>(() => {
    try {
      const saved = window.localStorage.getItem(HANDOFF_CHECKLIST_KEY);
      if (saved) {
        return JSON.parse(saved) as Record<string, boolean>;
      }
    } catch {
      // ignore corrupted storage
    }
    return {};
  });

  const [probeInput, setProbeInput] = useState('');
  const [onlineProbeBusy, setOnlineProbeBusy] = useState(false);
  const [onlineProbeNote, setOnlineProbeNote] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(IGNITION_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(HANDOFF_CHECKLIST_KEY, JSON.stringify(handoffDone));
    } catch {
      // ignore quota errors
    }
  }, [handoffDone]);

  const profileResult = useMemo(
    () => generateSingboxProfile(config, settings),
    [config, settings]
  );

  const audit = useMemo(
    () => auditSingboxProfile(profileResult.json),
    [profileResult.json]
  );

  const deepLinkUrl = useMemo(
    () =>
      buildSingboxImportUrl(
        settings.remoteProfileUrl,
        `PixelGate-${settings.targetRegion}`
      ),
    [settings.remoteProfileUrl, settings.targetRegion]
  );

  const nasLockCurl = useMemo(
    () => buildNasLockRegionCurl(config, settings.targetRegion),
    [config, settings.targetRegion]
  );

  const apkCmds = useMemo(() => buildApkGuideCommands(config.nasIp), [config.nasIp]);

  const probeVerdict = useMemo(() => parseExitProbeText(probeInput), [probeInput]);
  const completedStepsCount = HANDOFF_STEPS.filter((s) => handoffDone[s.id]).length;

  const handleToggleStep = (id: string) => {
    setHandoffDone((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRunOnlineProbe = async () => {
    setOnlineProbeBusy(true);
    setOnlineProbeNote('正在尝试从当前浏览器读取 cloudflare.com/cdn-cgi/trace ...');
    try {
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch('https://www.cloudflare.com/cdn-cgi/trace', {
        signal: ctrl.signal,
      });
      window.clearTimeout(timer);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const text = await res.text();
      setProbeInput(text.trim());
      setOnlineProbeNote('已拉取实时 trace 并完成分类（注意：这反映的是当前打开此页面的设备出口）。');
    } catch {
      setOnlineProbeNote(
        '浏览器未能直连 cloudflare trace（常见于离线/CORS/沙盒拦截）。请在 Pixel 浏览器打开 https://ipinfo.io/json 复制粘贴到下方验证框。'
      );
    } finally {
      setOnlineProbeBusy(false);
    }
  };

  const profileFilename = `pixel-gate-singbox-${settings.mode === 'home-nas' ? 'nas' : '5g'}-${settings.targetRegion.toLowerCase()}.json`;

  return (
    <div className="space-y-6">
      {/* Compact Hero Header */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--pg-accent)]">
            <Flame className="h-4 w-4" />
            <span>方案一 · 借壳点火器</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--pg-text)] sm:text-2xl">
            sing-box 引导 → Google VPN 交接控制台
          </h1>
          <p className="text-xs leading-relaxed text-[var(--pg-text-secondary)]">
            基于你的 Pixel 5G 实测机制：用官方 sing-box 完成握手与地区定位，下拉启动 Google VPN 后自动断开交接并保持 Google LLC 出口稳定。
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('apk')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--pg-accent)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--pg-accent-hover)] whitespace-nowrap"
          >
            <Package className="h-3.5 w-3.5" />
            <span>打包真 APK</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('handoff')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--pg-text)] hover:border-[var(--pg-accent)] whitespace-nowrap"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--pg-secure)]" />
            <span>验收 {completedStepsCount}/4</span>
          </button>
        </div>
      </section>

      {/* Sub-navigation bar */}
      <div
        role="tablist"
        aria-label="方案一点火器子页面"
        className="grid grid-cols-3 gap-1.5 rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-1.5 sm:flex sm:flex-wrap sm:items-center"
      >
        {(
          [
            { id: 'profile', label: '配置与点火', shortLabel: '配置点火', icon: Flame },
            { id: 'handoff', label: '交接验证', shortLabel: '交接验证', icon: ShieldCheck },
            { id: 'apk', label: 'APK 云端打包', shortLabel: 'APK 打包', icon: Package },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-semibold transition-colors sm:flex-initial sm:gap-2 sm:px-4 ${
                active
                  ? 'bg-[var(--pg-accent)] text-white'
                  : 'text-[var(--pg-text-secondary)] hover:bg-[var(--pg-elevated)] hover:text-[var(--pg-text)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">{tab.shortLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Sub-tab 1: Profile & Ignition */}
      {subTab === 'profile' && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* Left column: Controls */}
          <div className="space-y-5 lg:col-span-6">
            {/* Mode Switch */}
            <section className="space-y-3 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
              <h2 className="text-sm font-semibold text-[var(--pg-text)]">1. 选择点火链路模式</h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, mode: '5g-standalone' }))}
                  className={`flex flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition-colors ${
                    settings.mode === '5g-standalone'
                      ? 'border-[var(--pg-accent)] bg-[var(--pg-accent-soft)]'
                      : 'border-[var(--pg-border)] bg-[var(--pg-elevated)]/50 hover:border-[var(--pg-accent)]/60'
                  }`}
                >
                  <span className="text-xs font-semibold text-[var(--pg-text)]">5G 独立逃生</span>
                  <span className="text-[11px] leading-relaxed text-[var(--pg-text-secondary)]">
                    脱离 Wi-Fi 和群晖，使用 WARP + 可选备用节点直接引导。
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSettings((s) => ({ ...s, mode: 'home-nas' }))}
                  className={`flex flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition-colors ${
                    settings.mode === 'home-nas'
                      ? 'border-[var(--pg-accent)] bg-[var(--pg-accent-soft)]'
                      : 'border-[var(--pg-border)] bg-[var(--pg-elevated)]/50 hover:border-[var(--pg-accent)]/60'
                  }`}
                >
                  <span className="text-xs font-semibold text-[var(--pg-text)]">回家连群晖 1.0.1</span>
                  <span className="text-[11px] leading-relaxed text-[var(--pg-text-secondary)]">
                    经 {config.nasIp}:{config.socksPort}（WARP + Psiphon）精确锁定多国出口。
                  </span>
                </button>
              </div>
            </section>

            {/* Target Country Picker */}
            <section className="space-y-3 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--pg-text)]">2. 选择期望的 Google VPN 引导国家</h2>
                <span className="font-mono text-[11px] text-[var(--pg-accent)]">
                  目标：{settings.targetRegion}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {GOOGLE_VPN_TARGET_REGIONS.map((region) => {
                  const active = settings.targetRegion === region.code;
                  return (
                    <button
                      key={region.code}
                      type="button"
                      onClick={() => setSettings((s) => ({ ...s, targetRegion: region.code }))}
                      className={`flex min-h-[48px] items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ${
                        active
                          ? 'border-[var(--pg-accent)] bg-[var(--pg-accent-soft)]'
                          : 'border-[var(--pg-border)] bg-[var(--pg-elevated)]/40 hover:border-[var(--pg-accent)]/50'
                      }`}
                    >
                      <RegionFlagMark code={region.code} active={active} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-[var(--pg-text)]">
                          {region.name}
                        </div>
                        <div className="truncate font-mono text-[10px] text-[var(--pg-text-muted)]">
                          {region.code}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {settings.mode === '5g-standalone' ? (
                <div className="flex gap-2.5 rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/60 p-3 text-[11px] leading-relaxed text-[var(--pg-text-secondary)]">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--pg-accent)]" />
                  <div>
                    <strong>诚实说明：</strong>在纯 5G 独立模式下，单独的 Cloudflare WARP 通常分配就近机房出口，<strong>不会</strong>仅靠修改标签就强制切到日本/美国。要真正在 5G 下精确锁定国家，请填入对应国家的备用节点链接，或在下一阶段（方案二）接入 Psiphon 核心。
                  </div>
                </div>
              ) : (
                <div className="space-y-2 rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[var(--pg-text)]">
                      一键锁定群晖 Psiphon 出口到 {settings.targetRegion}
                    </span>
                    <CopyButton text={nasLockCurl} label="复制锁区命令" />
                  </div>
                  <pre className="pg-scroll overflow-x-auto font-mono text-[10px] leading-relaxed text-[var(--pg-text-secondary)]">
                    {nasLockCurl}
                  </pre>
                </div>
              )}
            </section>

            {/* WARP & Backup Node */}
            <section className="space-y-4 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--pg-text)]">3. 逃生通道参数（无 VPS 优选）</h2>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--pg-text-secondary)]">
                  <input
                    type="checkbox"
                    checked={settings.warp.enabled}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        warp: { ...s.warp, enabled: e.target.checked },
                      }))
                    }
                    className="h-4 w-4 accent-[var(--pg-accent)]"
                  />
                  <span>启用 WARP</span>
                </label>
              </div>

              {settings.warp.enabled && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {DEFAULT_WARP_ENDPOINTS.map((ep) => {
                      const active =
                        settings.warp.server === ep.server && settings.warp.port === ep.port;
                      return (
                        <button
                          key={ep.label}
                          type="button"
                          onClick={() =>
                            setSettings((s) => ({
                              ...s,
                              warp: { ...s.warp, server: ep.server, port: ep.port },
                            }))
                          }
                          className={`min-h-[34px] rounded-xl border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                            active
                              ? 'border-[var(--pg-accent)] bg-[var(--pg-accent)] text-white'
                              : 'border-[var(--pg-border)] bg-[var(--pg-elevated)] text-[var(--pg-text)] hover:border-[var(--pg-accent)]/60'
                          }`}
                        >
                          {ep.label}
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label
                      htmlFor="ignition-warp-privkey"
                      className="block text-xs font-medium text-[var(--pg-text-secondary)]"
                    >
                      WARP WireGuard 私钥（仅存本机浏览器，留空则生成占位模板）
                    </label>
                    <input
                      id="ignition-warp-privkey"
                      type="text"
                      value={settings.warp.privateKey}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          warp: { ...s.warp, privateKey: e.target.value.trim() },
                        }))
                      }
                      placeholder="粘贴你的 wgcf / warpscout 生成的 PrivateKey..."
                      className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setWarpAdvancedOpen((v) => !v)}
                    aria-expanded={warpAdvancedOpen}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--pg-text-secondary)] hover:text-[var(--pg-text)]"
                  >
                    <span>{warpAdvancedOpen ? '收起高级 WARP 参数' : '展开高级 WARP 参数（IP / Reserved / MTU）'}</span>
                    {warpAdvancedOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {warpAdvancedOpen && (
                    <div className="grid grid-cols-1 gap-3 border-t border-[var(--pg-border)] pt-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="warp-addr-v4" className="block text-[11px] text-[var(--pg-text-secondary)]">
                          内网 IPv4（CIDR）
                        </label>
                        <input
                          id="warp-addr-v4"
                          type="text"
                          value={settings.warp.localAddressV4}
                          onChange={(e) =>
                            setSettings((s) => ({
                              ...s,
                              warp: { ...s.warp, localAddressV4: e.target.value },
                            }))
                          }
                          className="mt-1 min-h-[38px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="warp-reserved" className="block text-[11px] text-[var(--pg-text-secondary)]">
                          Reserved（如 0,0,0）
                        </label>
                        <input
                          id="warp-reserved"
                          type="text"
                          value={settings.warp.reserved}
                          onChange={(e) =>
                            setSettings((s) => ({
                              ...s,
                              warp: { ...s.warp, reserved: e.target.value },
                            }))
                          }
                          className="mt-1 min-h-[38px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="warp-mtu" className="block text-[11px] text-[var(--pg-text-secondary)]">
                          MTU（5G 推荐 1280）
                        </label>
                        <input
                          id="warp-mtu"
                          type="number"
                          value={settings.warp.mtu}
                          onChange={(e) =>
                            setSettings((s) => ({
                              ...s,
                              warp: { ...s.warp, mtu: Number(e.target.value) || 1280 },
                            }))
                          }
                          className="mt-1 min-h-[38px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="warp-addr-v6" className="block text-[11px] text-[var(--pg-text-secondary)]">
                          内网 IPv6（可选）
                        </label>
                        <input
                          id="warp-addr-v6"
                          type="text"
                          value={settings.warp.localAddressV6}
                          onChange={(e) =>
                            setSettings((s) => ({
                              ...s,
                              warp: { ...s.warp, localAddressV6: e.target.value },
                            }))
                          }
                          placeholder="留空仅走 IPv4"
                          className="mt-1 min-h-[38px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2 border-t border-[var(--pg-border)] pt-3">
                <label
                  htmlFor="ignition-backup-uri"
                  className="block text-xs font-medium text-[var(--pg-text-secondary)]"
                >
                  可选：混入备用节点（支持 socks5://、http://、vless://、ss://）
                </label>
                <input
                  id="ignition-backup-uri"
                  type="text"
                  value={settings.backupNodeUri}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, backupNodeUri: e.target.value }))
                  }
                  placeholder="例如：socks5://127.0.0.1:1080#JP 或 vless://..."
                  className="min-h-[40px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
                />
                {profileResult.backupParseError && (
                  <p className="text-xs text-red-500">{profileResult.backupParseError}</p>
                )}
                {profileResult.backupLabel && (
                  <p className="text-xs text-[var(--pg-secure)]">
                    已解析备用节点：{profileResult.backupLabel}（自动加入 urltest 逃生池）
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 border-t border-[var(--pg-border)] pt-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ignition-schema-target"
                    className="block text-[11px] font-medium text-[var(--pg-text-secondary)]"
                  >
                    sing-box 配置版本
                  </label>
                  <select
                    id="ignition-schema-target"
                    value={settings.schemaTarget}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        schemaTarget: e.target.value as SingboxSchemaTarget,
                      }))
                    }
                    className="mt-1 min-h-[38px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
                  >
                    <option value="1.12">1.12+（Google Play 最新 endpoints）</option>
                    <option value="1.10">1.10–1.11（经典 outbounds 兼容）</option>
                  </select>
                </div>

                <label className="mt-5 flex cursor-pointer items-center gap-2 text-xs text-[var(--pg-text-secondary)]">
                  <input
                    type="checkbox"
                    checked={!settings.strictRoute}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, strictRoute: !e.target.checked }))
                    }
                    className="h-4 w-4 accent-[var(--pg-accent)]"
                  />
                  <span>保持 strict_route=false（交接更稳）</span>
                </label>
              </div>
            </section>
          </div>

          {/* Right column: Generated profile + audit + import deep link */}
          <div className="space-y-5 lg:col-span-6">
            <section className="space-y-4 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--pg-text)]">
                    生成的 sing-box 配置（纯 LF）
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--pg-text-muted)]">
                    {profileFilename} · 出站池：{profileResult.nodeTags.join(' / ')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <CopyButton text={profileResult.json} label="复制 JSON" />
                  <DownloadButton
                    filename={profileFilename}
                    content={profileResult.json}
                    label="下载 JSON"
                  />
                </div>
              </div>

              {/* Real audit strip */}
              <div className="space-y-2 rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/50 p-3.5">
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold">
                  <span className="text-[var(--pg-secure)]">通过 {audit.passCount}</span>
                  <span className={audit.warnCount > 0 ? 'text-amber-500' : 'text-[var(--pg-text-muted)]'}>
                    提示 {audit.warnCount}
                  </span>
                  <span className={audit.fatalCount > 0 ? 'text-red-500' : 'text-[var(--pg-text-muted)]'}>
                    错误 {audit.fatalCount}
                  </span>
                </div>
                <ul className="space-y-1.5 text-[11px]">
                  {audit.items.map((item) => (
                    <li key={item.id} className="flex items-start gap-2 text-[var(--pg-text-secondary)]">
                      {item.severity === 'pass' ? (
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--pg-secure)]" />
                      ) : item.severity === 'warn' ? (
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                      ) : (
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-500" />
                      )}
                      <div>
                        <span className="font-medium text-[var(--pg-text)]">{item.title}：</span>
                        <span>{item.detail}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-[var(--pg-border)] bg-[#0f0e16] p-3.5">
                <pre className="pg-scroll max-h-[380px] overflow-auto font-mono text-[11px] leading-relaxed text-[#d7d3e8]">
                  {profileResult.json}
                </pre>
              </div>
            </section>

            {/* Optional Remote Profile Deep Link */}
            <section className="space-y-3 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
              <h2 className="text-sm font-semibold text-[var(--pg-text)]">
                一键唤醒官方 sing-box 导入（可选）
              </h2>
              <p className="text-xs leading-relaxed text-[var(--pg-text-secondary)]">
                如果你把生成的 JSON 放到群晖内网或私有 HTTPS 地址，填入 URL 即可生成官方 <code className="font-mono">sing-box://</code> 深度链接；没有托管 URL 时直接点上面的「下载 JSON」从手机文件导入最稳。
              </p>
              <input
                type="url"
                value={settings.remoteProfileUrl}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, remoteProfileUrl: e.target.value }))
                }
                placeholder={`http://${config.nasIp}:${config.uiPort}/pixel-gate.json`}
                className="min-h-[40px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
              />
              {deepLinkUrl && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <CopyButton text={deepLinkUrl} label="复制 Deep Link" />
                  <a
                    href={deepLinkUrl}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--pg-accent)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--pg-accent-hover)]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>唤醒 sing-box 导入</span>
                  </a>
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Sub-tab 2: Google VPN Handoff Verification */}
      {subTab === 'handoff' && (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
          {/* 4-step handoff checklist */}
          <section className="space-y-4 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smartphone className="h-4 w-4 text-[var(--pg-accent)]" />
                <h2 className="text-sm font-semibold text-[var(--pg-text)]">
                  Google VPN 交接 4 步实测清单
                </h2>
              </div>
              <span className="font-mono text-xs font-semibold text-[var(--pg-secure)] tabular-nums">
                {completedStepsCount} / {HANDOFF_STEPS.length}
              </span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-[var(--pg-elevated)]">
              <div
                className="h-full bg-[var(--pg-secure)] transition-all duration-300"
                style={{ width: `${(completedStepsCount / HANDOFF_STEPS.length) * 100}%` }}
              />
            </div>

            <div className="space-y-2.5">
              {HANDOFF_STEPS.map((step) => {
                const checked = Boolean(handoffDone[step.id]);
                return (
                  <label
                    key={step.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors ${
                      checked
                        ? 'border-[var(--pg-secure)]/60 bg-[var(--pg-secure-soft)]/50'
                        : 'border-[var(--pg-border)] bg-[var(--pg-elevated)]/40 hover:border-[var(--pg-accent)]/60'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleStep(step.id)}
                      className="mt-1 h-4 w-4 shrink-0 accent-[var(--pg-secure)]"
                    />
                    <div className="space-y-0.5">
                      <div className="text-xs font-semibold text-[var(--pg-text)]">
                        {step.title}
                      </div>
                      <p className="text-[11px] leading-relaxed text-[var(--pg-text-secondary)]">
                        {step.desc}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setHandoffDone({})}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-xs text-[var(--pg-text-secondary)] hover:text-[var(--pg-text)]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>重置本轮清单</span>
              </button>
            </div>
          </section>

          {/* Real Exit Probe Parser */}
          <section className="space-y-4 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--pg-text)]">
                出口归属校验器（识别 Google LLC / WARP）
              </h2>
              <button
                type="button"
                onClick={handleRunOnlineProbe}
                disabled={onlineProbeBusy}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl bg-[var(--pg-accent)] px-3 py-1.5 text-xs font-medium text-white hover:bg-[var(--pg-accent-hover)] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${onlineProbeBusy ? 'animate-spin' : ''}`} />
                <span>尝试在线探测</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setProbeInput(SAMPLE_GOOGLE_IPINFO)}
                className="min-h-[32px] rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--pg-text)] hover:border-[var(--pg-accent)]"
              >
                载入示例：Google LLC (JP)
              </button>
              <button
                type="button"
                onClick={() => setProbeInput(SAMPLE_WARP_TRACE)}
                className="min-h-[32px] rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)] px-2.5 py-1 text-[11px] font-medium text-[var(--pg-text)] hover:border-[var(--pg-accent)]"
              >
                载入示例：WARP (SG)
              </button>
              <button
                type="button"
                onClick={() => setProbeInput('')}
                className="min-h-[32px] rounded-xl px-2.5 py-1 text-[11px] text-[var(--pg-text-muted)] hover:text-[var(--pg-text)]"
              >
                清空
              </button>
            </div>

            {onlineProbeNote && (
              <p className="rounded-xl bg-[var(--pg-elevated)] px-3 py-2 text-[11px] leading-relaxed text-[var(--pg-text-secondary)]">
                {onlineProbeNote}
              </p>
            )}

            <label htmlFor="handoff-probe-input" className="sr-only">
              粘贴 ipinfo.io 或 cloudflare trace 结果
            </label>
            <textarea
              id="handoff-probe-input"
              rows={6}
              value={probeInput}
              onChange={(e) => setProbeInput(e.target.value)}
              placeholder='粘贴 Pixel 浏览器打开 https://ipinfo.io/json 或 https://www.cloudflare.com/cdn-cgi/trace 的内容...'
              className="w-full rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 p-3 font-mono text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
            />

            <div
              className={`space-y-1.5 rounded-2xl border p-4 ${
                probeVerdict.kind === 'google_vpn'
                  ? 'border-[var(--pg-secure)]/60 bg-[var(--pg-secure-soft)]/60'
                  : probeVerdict.kind === 'cloudflare_warp'
                    ? 'border-[var(--pg-accent)]/60 bg-[var(--pg-accent-soft)]/60'
                    : 'border-[var(--pg-border)] bg-[var(--pg-elevated)]/50'
              }`}
            >
              <div className="text-sm font-semibold text-[var(--pg-text)]">
                {probeVerdict.headline}
              </div>
              <p className="text-xs leading-relaxed text-[var(--pg-text-secondary)]">
                {probeVerdict.advice}
              </p>
              {(probeVerdict.ip || probeVerdict.org || probeVerdict.country) && (
                <dl className="grid grid-cols-2 gap-2 pt-2 font-mono text-[11px] text-[var(--pg-text-secondary)] sm:grid-cols-3">
                  <div>
                    <dt className="text-[var(--pg-text-muted)]">IP</dt>
                    <dd className="text-[var(--pg-text)]">{probeVerdict.ip ?? '-'}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--pg-text-muted)]">地区</dt>
                    <dd className="text-[var(--pg-text)]">{probeVerdict.country ?? '-'}</dd>
                  </div>
                  <div>
                    <dt className="text-[var(--pg-text-muted)]">归属</dt>
                    <dd className="truncate text-[var(--pg-text)]">{probeVerdict.org ?? '-'}</dd>
                  </div>
                </dl>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Sub-tab 3: Beginner-Friendly GitHub Actions APK Build Guide */}
      {subTab === 'apk' && (
        <div className="space-y-5">
          <section className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 sm:p-6 space-y-3">
            <h2 className="text-base font-bold text-[var(--pg-text)]">
              已经为你预置好「真 APK 云端自动打包」流水线
            </h2>
            <p className="text-xs leading-relaxed text-[var(--pg-text-secondary)]">
              你不需要在群晖 J3455 或电脑上折腾十几 GB 的 Android Studio。仓库里已经写好了 3 个关键工程文件：
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/60 p-3.5">
                <div className="font-mono text-xs font-semibold text-[var(--pg-text)]">
                  capacitor.config.json
                </div>
                <p className="mt-1 text-[11px] text-[var(--pg-text-secondary)]">
                  将当前前端应用封装为 <code className="font-mono text-[var(--pg-text)]">io.pixelgate.mobile</code>，并开启局域网明文 HTTP 兼容。
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/60 p-3.5">
                <div className="font-mono text-xs font-semibold text-[var(--pg-text)]">
                  android-patches/*
                </div>
                <p className="mt-1 text-[11px] text-[var(--pg-text-secondary)]">
                  自动注入内网 HTTP 放行规则，以及唤醒 Google Play 版 sing-box 的 Intent 声明。
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/60 p-3.5">
                <div className="font-mono text-xs font-semibold text-[var(--pg-text)]">
                  .github/workflows/build-android-apk.yml
                </div>
                <p className="mt-1 text-[11px] text-[var(--pg-text-secondary)]">
                  推送代码后云端自动编译出可安装的 <code className="font-mono text-[var(--pg-text)]">pixel-gate-mobile-debug.apk</code>（支持配置签名出 Release 包）。
                </p>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="space-y-3 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--pg-text)]">
                  步骤 1 · 推送到 GitHub（云端免费打包）
                </h3>
                <CopyButton text={apkCmds.gitPush} label="复制命令" />
              </div>
              <pre className="pg-scroll overflow-x-auto rounded-2xl bg-[#0f0e16] p-3.5 font-mono text-[11px] leading-relaxed text-[#d7d3e8]">
                {apkCmds.gitPush}
              </pre>
              <p className="text-xs leading-relaxed text-[var(--pg-text-secondary)]">
                推完后打开你的 GitHub 仓库 → 点顶部 <strong>Actions</strong> → 点最新一次绿勾记录 → 在底部 <strong>Artifacts</strong> 直接下载 <strong>pixel-gate-mobile-debug.apk</strong>。
              </p>
            </section>

            <section className="space-y-3 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--pg-text)]">
                  步骤 2 · Windows 10 插线装到 Pixel
                </h3>
                <CopyButton text={apkCmds.winAdbInstall} label="复制 ADB" />
              </div>
              <pre className="pg-scroll overflow-x-auto rounded-2xl bg-[#0f0e16] p-3.5 font-mono text-[11px] leading-relaxed text-[#d7d3e8]">
                {apkCmds.winAdbInstall}
              </pre>
              <p className="text-xs leading-relaxed text-[var(--pg-text-secondary)]">
                或者直接把 <code className="font-mono text-[var(--pg-text)]">.apk</code> 发到 Pixel 手机里点开安装，允许「未知应用安装」即可（包内不包含 VPN 内核，不会顶掉 sing-box 或 Google VPN）。
              </p>
            </section>

            <section className="space-y-3 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--pg-text)]">
                  可选 · 黑苹果本地编 APK（32G 内存主力机）
                </h3>
                <CopyButton text={apkCmds.macLocalBuild} label="复制命令" />
              </div>
              <pre className="pg-scroll overflow-x-auto rounded-2xl bg-[#0f0e16] p-3.5 font-mono text-[11px] leading-relaxed text-[#d7d3e8]">
                {apkCmds.macLocalBuild}
              </pre>
              <p className="text-xs leading-relaxed text-[var(--pg-text-secondary)]">
                需提前装好 Node 20、JDK 17 与 Android SDK。以后要做长期固定签名升级，再用下面的 Keystore 命令存进 GitHub Secrets。
              </p>
            </section>

            <section className="space-y-3 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--pg-text)]">
                  可选 · 生成固定签名钥匙（防止覆盖安装报错）
                </h3>
                <CopyButton text={apkCmds.macKeystoreGen} label="复制命令" />
              </div>
              <pre className="pg-scroll overflow-x-auto rounded-2xl bg-[#0f0e16] p-3.5 font-mono text-[11px] leading-relaxed text-[#d7d3e8]">
                {apkCmds.macKeystoreGen}
              </pre>
              <p className="text-xs leading-relaxed text-[var(--pg-text-secondary)]">
                在 GitHub 仓库 Settings → Secrets and variables → Actions 填入 <code className="font-mono">ANDROID_KEYSTORE_BASE64</code>、<code className="font-mono">ANDROID_KEYSTORE_PASSWORD</code>、<code className="font-mono">ANDROID_KEY_ALIAS</code>、<code className="font-mono">ANDROID_KEY_PASSWORD</code>，流水线会自动多吐出一个签名 Release 包。
              </p>
            </section>
          </div>

          <section className="space-y-2 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--pg-text)]">
                下一步预告：群晖 J3455 内网 OTA & 方案二单包战士
              </h3>
              <CopyButton text={apkCmds.nasOtaHint} label="复制脚本" />
            </div>
            <p className="text-xs leading-relaxed text-[var(--pg-text-secondary)]">
              方案一跑通后，我们就能把编译好的 APK 放到群晖内网目录做成手机秒下更新；下一步再启动 <strong>方案二</strong>（把 <code className="font-mono">libbox.aar</code> 与 <code className="font-mono">psiphon-tunnel-core</code> 塞进同一个原生 Kotlin APK，彻底脱离 Google Play 版客户端）。
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
