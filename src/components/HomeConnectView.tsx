import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Lock,
  Power,
  RefreshCw,
  Shield,
  ShieldCheck,
  Wifi,
} from 'lucide-react';
import { NODE_SCENARIOS, type GatewayConfig } from '../types/gateway';
import {
  buildAndroidProxyCommands,
  buildAndroidQuickGuide,
  formatDuration,
  getRegionProfile,
  type GatewayEventEntry,
  type TunnelState,
  type WarpUpstreamLine,
} from '../utils/androidRuntime';
import { CopyButton } from './CopyButton';
import { RegionFlagMark } from './RegionFlagMark';
import { WorldRouteMap } from './WorldRouteMap';

interface HomeConnectViewProps {
  config: GatewayConfig;
  tunnelState: TunnelState;
  activeRegion: string;
  routingMode: 'locked' | 'auto';
  sessionSeconds: number;
  selectedWarpLine: WarpUpstreamLine;
  warpLines: WarpUpstreamLine[];
  lastProbeText: string;
  isProbing: boolean;
  events: GatewayEventEntry[];
  onToggleConnect: () => void;
  onSelectRegion: (code: string, mode: 'locked' | 'auto', reason?: string) => void;
  onSelectWarpLine: (line: WarpUpstreamLine) => void;
  onProbe: () => void;
  onNavigateNodes: () => void;
  onNavigateIgnition: () => void;
  onNavigateTools: (subTab?: 'diagnostics' | 'scripts' | 'endpoints' | 'architecture') => void;
}

export function HomeConnectView({
  config,
  tunnelState,
  activeRegion,
  routingMode,
  sessionSeconds,
  selectedWarpLine,
  warpLines,
  lastProbeText,
  isProbing,
  events,
  onToggleConnect,
  onSelectRegion,
  onSelectWarpLine,
  onProbe,
  onNavigateNodes,
  onNavigateIgnition,
  onNavigateTools,
}: HomeConnectViewProps) {
  const [guideOpen, setGuideOpen] = useState(false);

  const profile = getRegionProfile(activeRegion);
  const proxyCmds = buildAndroidProxyCommands(config.nasIp, config.httpPort, config.socksPort);
  const guideSteps = buildAndroidQuickGuide(config.nasIp, config.httpPort);

  const isConnected = tunnelState === 'connected';
  const isBusy = tunnelState === 'connecting' || tunnelState === 'switching';

  const statusTitle =
    tunnelState === 'connected'
      ? '已受保护'
      : tunnelState === 'connecting'
        ? '正在握手双层隧道'
        : tunnelState === 'switching'
          ? `正在切换至 ${profile.name}`
          : '未连接灾备网关';

  const statusSubtitle =
    tunnelState === 'connected'
      ? `出口 ${profile.code} (${profile.city}) · ${routingMode === 'locked' ? '锁定单国' : '自动灾备'}`
      : tunnelState === 'connecting'
        ? `经 ${selectedWarpLine.id} (${selectedWarpLine.transport}) 拉起 Psiphon ${profile.code}...`
        : `目标 ${config.nasIp}:${config.httpPort} · 1:1 复刻 Docker 1.0.1 逻辑`;

  const connectButtonLabel =
    tunnelState === 'connected'
      ? '断开'
      : tunnelState === 'connecting' || tunnelState === 'switching'
        ? '连接中'
        : '立即连接';

  return (
    <div className="space-y-6">
      {/* Main Proton-inspired split hero: Giant Connect Console + Dual-Hop Map */}
      <section className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        {/* Left: Primary Connection Card (Giant tactile switch) */}
        <div className="flex flex-col justify-between rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-6 sm:p-7 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--pg-text-muted)]">
                {isConnected ? (
                  <ShieldCheck className="h-4 w-4 text-[var(--pg-secure)]" />
                ) : (
                  <Shield className="h-4 w-4 text-[var(--pg-text-muted)]" />
                )}
                <span>Pixel Gate Android 0.1</span>
                <span aria-hidden="true">·</span>
                <span>{config.enableWebUi ? '1.01 Web' : '1.0 核心'}</span>
              </div>
              <h1
                className={`text-2xl font-bold tracking-tight sm:text-[28px] ${
                  isConnected ? 'text-[var(--pg-secure)]' : 'text-[var(--pg-text)]'
                }`}
              >
                {statusTitle}
              </h1>
              <p className="text-xs leading-relaxed text-[var(--pg-text-secondary)]">
                {statusSubtitle}
              </p>
            </div>

            <div className="text-right font-mono tabular-nums">
              <div className="text-[11px] text-[var(--pg-text-muted)]">会话时长</div>
              <div className="mt-0.5 text-sm font-semibold text-[var(--pg-text)]">
                {isConnected ? formatDuration(sessionSeconds) : '00:00:00'}
              </div>
            </div>
          </div>

          {/* Giant Cloudflare 1.1.1.1 / Proton tactile connect orb */}
          <div className="my-7 flex flex-col items-center justify-center">
            <div className="relative flex h-44 w-44 items-center justify-center">
              {/* Outer track ring */}
              <svg
                className="absolute inset-0 h-full w-full -rotate-90"
                viewBox="0 0 180 180"
                aria-hidden="true"
              >
                <circle
                  cx="90"
                  cy="90"
                  r="82"
                  fill="none"
                  stroke="var(--pg-border)"
                  strokeWidth="6"
                />
                <circle
                  cx="90"
                  cy="90"
                  r="82"
                  fill="none"
                  stroke={isConnected ? 'var(--pg-secure)' : 'var(--pg-accent)'}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray="515"
                  strokeDashoffset={isConnected ? '0' : isBusy ? '360' : '515'}
                  className={isBusy ? 'pg-spin-slow origin-center' : 'transition-all duration-300'}
                />
              </svg>

              <button
                type="button"
                onClick={onToggleConnect}
                aria-label={isConnected ? '断开 Pixel Gate 隧道' : '立即连接 Pixel Gate 隧道'}
                data-testid="power-connect-btn"
                className={`relative z-10 flex h-32 w-32 flex-col items-center justify-center gap-2 rounded-full transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--pg-accent)] ${
                  isConnected
                    ? 'bg-[var(--pg-secure-soft)] text-[var(--pg-secure)] border-2 border-[var(--pg-secure)]'
                    : 'bg-[var(--pg-accent)] text-white hover:bg-[var(--pg-accent-hover)]'
                }`}
              >
                <Power className={`h-8 w-8 ${isBusy ? 'animate-pulse' : ''}`} />
                <span className="text-sm font-semibold">{connectButtonLabel}</span>
              </button>
            </div>
          </div>

          {/* Selected Exit Country Bar (click to open Nodes tab) */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onNavigateNodes}
              className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-4 py-3 text-left transition-colors hover:border-[var(--pg-accent)]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <RegionFlagMark code={profile.code} active={isConnected} />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[var(--pg-text)]">
                    {profile.name} · {profile.code}
                  </div>
                  <div className="truncate text-xs text-[var(--pg-text-secondary)]">
                    {profile.city} · {routingMode === 'locked' ? '锁定单国' : '自动灾备轮询'}
                  </div>
                </div>
              </div>
              <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--pg-accent)] whitespace-nowrap">
                <span>换节点</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>

            <div className="flex items-center justify-between gap-3 px-1 text-xs text-[var(--pg-text-secondary)] tabular-nums">
              <span>出口 IP：{isConnected ? profile.sampleExitIp : '未激活'}</span>
              <button
                type="button"
                onClick={onProbe}
                disabled={isProbing}
                className="inline-flex min-h-[32px] items-center gap-1.5 font-medium text-[var(--pg-text)] hover:text-[var(--pg-accent)] disabled:opacity-50 whitespace-nowrap"
              >
                <Activity className="h-3.5 w-3.5" />
                <span>{isProbing ? '探测中...' : '实测出口'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: World Route Topology + 4 concise telemetry readouts */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <h2 className="text-base font-semibold text-[var(--pg-text)]">双层灾备路由</h2>
              <p className="text-xs leading-relaxed text-[var(--pg-text-secondary)]">
                先经 mihomo WARP 脱敏接入，再由 Psiphon 锁定境外出口国家，绕过 Google VPN 地区限制。
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onNavigateIgnition}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-[var(--pg-accent)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--pg-accent-hover)] whitespace-nowrap"
              >
                <span>5G 点火器 / APK</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTools('diagnostics')}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--pg-text)] hover:border-[var(--pg-accent)] whitespace-nowrap"
              >
                <span>排障诊断</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <WorldRouteMap
            target={profile}
            tunnelState={tunnelState}
            warpColo={selectedWarpLine.colo}
          />

          <dl className="grid grid-cols-2 gap-4 border-t border-[var(--pg-border)] pt-4 sm:grid-cols-4">
            <div>
              <dt className="text-xs text-[var(--pg-text-muted)]">HTTP 代理</dt>
              <dd className="mt-1 truncate font-mono text-sm font-semibold text-[var(--pg-text)] tabular-nums">
                :{config.httpPort}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--pg-text-muted)]">SOCKS5</dt>
              <dd className="mt-1 truncate font-mono text-sm font-semibold text-[var(--pg-text)] tabular-nums">
                :{config.socksPort}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--pg-text-muted)]">WARP 线路</dt>
              <dd className="mt-1 truncate font-mono text-sm font-semibold text-[var(--pg-text)] tabular-nums">
                {selectedWarpLine.id}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[var(--pg-text-muted)]">纯 TCP 保护</dt>
              <dd className="mt-1 text-sm font-semibold text-[var(--pg-text)]">
                {config.fixes.tcpOnlyPsiphon ? '已开启' : '未锁定'}
              </dd>
            </div>
          </dl>

          <p className="rounded-xl bg-[var(--pg-elevated)] px-3.5 py-2.5 font-mono text-[11px] leading-relaxed text-[var(--pg-text-secondary)]">
            {lastProbeText}
          </p>
        </div>
      </section>

      {/* Pinned Quick-Connect Scenarios (Proton VPN Android shelf) */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--pg-text)]">常用场景快捷切换</h2>
          <button
            type="button"
            onClick={onNavigateNodes}
            className="text-xs font-medium text-[var(--pg-accent)] hover:underline whitespace-nowrap"
          >
            查看全部 25 个国家
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {NODE_SCENARIOS.map((sc) => {
            const isActive =
              (sc.recommendedMode === 'auto' && routingMode === 'auto') ||
              (sc.recommendedMode === 'locked' && routingMode === 'locked' && activeRegion === sc.code);
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => onSelectRegion(sc.code, sc.recommendedMode, sc.label)}
                className={`flex min-h-[88px] flex-col justify-between rounded-2xl border p-4 text-left transition-colors ${
                  isActive
                    ? 'border-[var(--pg-accent)] bg-[var(--pg-accent-soft)]'
                    : 'border-[var(--pg-border)] bg-[var(--pg-surface)] hover:border-[var(--pg-accent)]/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <RegionFlagMark code={sc.code} active={isActive} size="sm" />
                    <span className="truncate text-sm font-semibold text-[var(--pg-text)]">
                      {sc.countryName}
                    </span>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--pg-text-secondary)]">
                    {sc.recommendedMode === 'locked' ? (
                      <Lock className="h-3 w-3" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                    <span>{sc.recommendedMode === 'locked' ? '锁定' : '自动'}</span>
                  </span>
                </div>
                <p className="mt-2 truncate text-xs text-[var(--pg-text-secondary)]">
                  {sc.label}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Bottom 2-column row: Android Wi-Fi Proxy Card + WARP Line & Event Feed */}
      <section className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Android Wi-Fi proxy quick config */}
        <div className="space-y-4 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 sm:p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Wifi className="h-4 w-4 text-[var(--pg-accent)]" />
              <h2 className="text-base font-semibold text-[var(--pg-text)]">Android Wi-Fi 代理接入</h2>
            </div>
            <CopyButton text={proxyCmds.httpUri} label="复制 HTTP" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/60 p-3.5">
              <div className="text-[11px] text-[var(--pg-text-muted)]">主机名（NAS IP）</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[var(--pg-text)] tabular-nums">
                {config.nasIp}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/60 p-3.5">
              <div className="text-[11px] text-[var(--pg-text-muted)]">手动代理端口</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[var(--pg-text)] tabular-nums">
                {config.httpPort}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <CopyButton text={proxyCmds.socksUri} label="复制 SOCKS5" />
            <CopyButton text={proxyCmds.adbSetProxy} label="复制 ADB 命令" />
            <button
              type="button"
              onClick={() => setGuideOpen((v) => !v)}
              aria-expanded={guideOpen}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 text-xs font-medium text-[var(--pg-text-secondary)] hover:text-[var(--pg-text)]"
            >
              <span>{guideOpen ? '收起步骤' : 'Pixel 4 步设置指南'}</span>
              {guideOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </button>
          </div>

          {guideOpen && (
            <ol className="space-y-2.5 border-t border-[var(--pg-border)] pt-4 text-xs leading-relaxed text-[var(--pg-text-secondary)]">
              {guideSteps.map((s) => (
                <li key={s.step} className="flex gap-2.5">
                  <span className="font-mono font-semibold text-[var(--pg-accent)]">0{s.step}</span>
                  <div>
                    <span className="font-medium text-[var(--pg-text)]">{s.title}：</span>
                    <span>{s.desc}</span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* WARP upstream switcher + recent history log */}
        <div className="space-y-4 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 sm:p-6 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[var(--pg-text)]">底层 WARP 线路与记录</h2>
            <span className="font-mono text-[11px] text-[var(--pg-text-muted)]">mihomo /proxies/WARP</span>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="WARP 上游线路选择">
            {warpLines.map((line) => {
              const active = line.id === selectedWarpLine.id;
              return (
                <button
                  key={line.id}
                  type="button"
                  onClick={() => onSelectWarpLine(line)}
                  className={`min-h-[38px] rounded-xl border px-3 py-1.5 font-mono text-xs font-medium transition-colors tabular-nums ${
                    active
                      ? 'border-[var(--pg-accent)] bg-[var(--pg-accent)] text-white'
                      : 'border-[var(--pg-border)] bg-[var(--pg-elevated)] text-[var(--pg-text)] hover:border-[var(--pg-accent)]/60'
                  }`}
                >
                  {line.id} · {line.transport}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-[var(--pg-text-secondary)]">
            当前节点：{selectedWarpLine.endpoint} · {selectedWarpLine.note}
          </p>

          <div className="rounded-2xl border border-[var(--pg-border)] bg-[#0f0e16] p-3.5">
            <pre className="pg-scroll max-h-32 overflow-y-auto font-mono text-[11px] leading-relaxed text-[#cfcbe0]">
              {events.slice(0, 6).map((ev) => `[${ev.ts}] ${ev.text}`).join('\n')}
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
