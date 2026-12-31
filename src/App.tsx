import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  FileCode2,
  Flame,
  FlaskConical,
  Globe,
  Home,
  Layers,
  Moon,
  Settings,
  Sun,
  Wrench,
} from 'lucide-react';
import {
  COUNTRY_CATALOG,
  DEFAULT_CONFIG,
  type FixFlags,
  type GatewayConfig,
} from './types/gateway';
import {
  DEFAULT_WARP_LINES,
  getRegionProfile,
  type AndroidNavTab,
  type GatewayEventEntry,
  type LiveApiBridgeResult,
  type ToolboxSubTab,
  type TunnelState,
  type WarpUpstreamLine,
} from './utils/androidRuntime';
import { useTheme } from './hooks/useTheme';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { HomeConnectView } from './components/HomeConnectView';
import { NodeManagerView } from './components/NodeManagerView';
import { DiagnosticsView } from './components/DiagnosticsView';
import { ScriptStudioView } from './components/ScriptStudioView';
import { EndpointLabView } from './components/EndpointLabView';
import { ArchitectureView } from './components/ArchitectureView';
import { SettingsAndDrillView } from './components/SettingsAndDrillView';
import { IgnitionView } from './components/IgnitionView';

const CONFIG_STORAGE_KEY = 'pixel-gate-config-v1';
const APP_ICON_URL = '/src/assets/images/pixel_gate_icon_1798639983153.jpg';

const NAV_ITEMS: { id: AndroidNavTab; label: string; headerTitle: string; icon: typeof Home }[] = [
  { id: 'home', label: '首页', headerTitle: 'Pixel Gate Android', icon: Home },
  { id: 'ignition', label: '点火器', headerTitle: '方案一 · 5G 点火与 APK', icon: Flame },
  { id: 'nodes', label: '节点', headerTitle: '全球节点 (1.01)', icon: Globe },
  { id: 'tools', label: '工具', headerTitle: '工程工具箱 (1:1)', icon: Wrench },
  { id: 'settings', label: '我的', headerTitle: '设置与实机验收', icon: Settings },
];

const TOOL_TABS: { id: ToolboxSubTab; label: string; icon: typeof Activity }[] = [
  { id: 'diagnostics', label: '排障诊断', icon: Activity },
  { id: 'scripts', label: '脚本生成', icon: FileCode2 },
  { id: 'endpoints', label: '端点沙盒', icon: FlaskConical },
  { id: 'architecture', label: '架构台账', icon: Layers },
];

function nowTime() {
  return new Date().toTimeString().slice(0, 8);
}

export default function App() {
  const { theme, setTheme, isDark, toggleDarkLight } = useTheme();
  const isOnline = useOnlineStatus();

  const [activeTab, setActiveTab] = useState<AndroidNavTab>('home');
  const [toolSubTab, setToolSubTab] = useState<ToolboxSubTab>('diagnostics');
  const [highlightedFix, setHighlightedFix] = useState<keyof FixFlags | null>(null);

  const [config, setConfig] = useState<GatewayConfig>(() => {
    try {
      const saved = window.localStorage.getItem(CONFIG_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<GatewayConfig>;
        return {
          ...DEFAULT_CONFIG,
          ...parsed,
          fixes: { ...DEFAULT_CONFIG.fixes, ...(parsed.fixes ?? {}) },
        };
      }
    } catch {
      // ignore corrupted local storage
    }
    return DEFAULT_CONFIG;
  });

  const [tunnelState, setTunnelState] = useState<TunnelState>('disconnected');
  const [routingMode, setRoutingMode] = useState<'locked' | 'auto'>(
    config.defaultLockedRegion && config.defaultLockedRegion !== 'AUTO' ? 'locked' : 'auto'
  );
  const [activeRegion, setActiveRegion] = useState<string>(config.defaultLockedRegion || 'AUTO');
  const [selectedWarpLine, setSelectedWarpLine] = useState<WarpUpstreamLine>(DEFAULT_WARP_LINES[0]);
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [isProbing, setIsProbing] = useState(false);
  const [lastProbeText, setLastProbeText] = useState(
    '待实测 · 点击「实测出口」验证当前出口 trace 与 Google generate_204（离线预览模式）'
  );
  const [events, setEvents] = useState<GatewayEventEntry[]>([
    {
      id: 'init-1',
      ts: nowTime(),
      level: 'info',
      text: `Pixel Gate Android 0.1 已就绪 · 继承 Docker ${config.enableWebUi ? '1.0.1' : '1.0'}`,
    },
    {
      id: 'init-2',
      ts: nowTime(),
      level: 'ok',
      text: `目标群晖 ${config.nasIp}:${config.httpPort} · 默认 WARP ${DEFAULT_WARP_LINES[0].id}`,
    },
  ]);

  const handshakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore storage quota errors
    }
  }, [config]);

  useEffect(() => {
    if (tunnelState !== 'connected') return;
    const id = window.setInterval(() => {
      setSessionSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [tunnelState]);

  useEffect(() => {
    return () => {
      if (handshakeTimerRef.current !== null) {
        window.clearTimeout(handshakeTimerRef.current);
      }
    };
  }, []);

  const appendEvent = (level: GatewayEventEntry['level'], text: string) => {
    setEvents((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, ts: nowTime(), level, text },
      ...prev.slice(0, 19),
    ]);
  };

  const clearHandshake = () => {
    if (handshakeTimerRef.current !== null) {
      window.clearTimeout(handshakeTimerRef.current);
      handshakeTimerRef.current = null;
    }
  };

  const handleToggleConnect = () => {
    if (tunnelState === 'connected' || tunnelState === 'connecting' || tunnelState === 'switching') {
      clearHandshake();
      setTunnelState('disconnected');
      setSessionSeconds(0);
      appendEvent('info', '已断开两段式灾备会话（本地控制态）');
      return;
    }

    clearHandshake();
    setTunnelState('connecting');
    const target = getRegionProfile(activeRegion);
    appendEvent(
      'info',
      `正在握手：gate-warp (${selectedWarpLine.id}) → Psiphon (${target.code})`
    );
    handshakeTimerRef.current = window.setTimeout(() => {
      setTunnelState('connected');
      setSessionSeconds(0);
      setLastProbeText(
        `HTTP 204 · loc=${target.code === 'AUTO' ? 'SG' : target.code} colo=${target.sampleColo} ip=${target.sampleExitIp} warp=on (${selectedWarpLine.id})`
      );
      appendEvent(
        'ok',
        `READY · Exit country ${target.code === 'AUTO' ? 'SG' : target.code} (${routingMode === 'locked' ? 'locked' : 'auto'})`
      );
    }, 550);
  };

  const handleSelectRegion = (code: string, nextMode: 'locked' | 'auto', reason?: string) => {
    const effectiveMode = code === 'AUTO' ? 'auto' : nextMode;
    setActiveRegion(code);
    setRoutingMode(effectiveMode);
    setConfig((prev) => ({ ...prev, defaultLockedRegion: code }));

    const countryName = COUNTRY_CATALOG.find((c) => c.code === code)?.name ?? code;
    const actionMsg =
      effectiveMode === 'auto'
        ? '切换自动灾备 (AUTO) → write desired-region=AUTO, mode=auto, switch-now'
        : `锁定出口 ${code} · ${countryName}${reason ? `（${reason}）` : ''} → write desired-region=${code}, mode=locked`;
    appendEvent('ok', actionMsg);

    const profile = getRegionProfile(code);
    if (tunnelState === 'connected') {
      clearHandshake();
      setTunnelState('switching');
      handshakeTimerRef.current = window.setTimeout(() => {
        setTunnelState('connected');
        setLastProbeText(
          `HTTP 204 · loc=${code === 'AUTO' ? 'SG' : code} colo=${profile.sampleColo} ip=${profile.sampleExitIp} warp=on (${selectedWarpLine.id})`
        );
        appendEvent('ok', `已完成热切换 → Exit ${code === 'AUTO' ? 'SG (AUTO)' : code}`);
      }, 420);
    }
  };

  const handleSelectWarpLine = (line: WarpUpstreamLine) => {
    setSelectedWarpLine(line);
    appendEvent('info', `PUT /proxies/WARP → ${line.id} (${line.endpoint}, ${line.transport})`);
    if (tunnelState === 'connected') {
      const profile = getRegionProfile(activeRegion);
      setLastProbeText(
        `HTTP 204 · loc=${profile.code === 'AUTO' ? 'SG' : profile.code} colo=${line.colo} ip=${profile.sampleExitIp} warp=on (${line.id})`
      );
    }
  };

  const handleProbe = () => {
    setIsProbing(true);
    const profile = getRegionProfile(activeRegion);
    window.setTimeout(() => {
      setIsProbing(false);
      if (tunnelState === 'connected') {
        setLastProbeText(
          `[${nowTime()}] HTTP 204 · loc=${profile.code === 'AUTO' ? 'SG' : profile.code} colo=${profile.sampleColo} ip=${profile.sampleExitIp} rtt=${profile.baseRttMs}ms`
        );
        appendEvent('ok', `实测出口通过：Google generate_204 (${profile.code})`);
      } else {
        setLastProbeText(
          `[${nowTime()}] 未连接隧道 · 请先点击「立即连接」建立模拟通道，或前往「我的」配置局域网网关直连。`
        );
        appendEvent('warn', '实测跳过：当前处于未连接状态');
      }
    }, 380);
  };

  const handleLiveSync = (data: NonNullable<LiveApiBridgeResult['data']>) => {
    setActiveRegion(data.desired_region || 'AUTO');
    setRoutingMode(data.mode === 'locked' ? 'locked' : 'auto');
    if (data.state === 'READY') {
      setTunnelState('connected');
    }
    appendEvent('ok', `已同步群晖实时状态：${data.state} · Exit ${data.exit_country}`);
  };

  const handleJumpFromTool = (
    tab: 'diagnostics' | 'nodes' | 'scripts' | 'endpoints' | 'architecture' | 'drill',
    recommendedFix?: keyof FixFlags
  ) => {
    setHighlightedFix(recommendedFix ?? null);
    if (tab === 'nodes') {
      setActiveTab('nodes');
    } else if (tab === 'drill') {
      setActiveTab('settings');
    } else {
      setActiveTab('tools');
      setToolSubTab(tab);
    }
    window.scrollTo({ top: 0 });
  };

  const handleNavigateTools = (sub?: ToolboxSubTab) => {
    setActiveTab('tools');
    if (sub) setToolSubTab(sub);
    window.scrollTo({ top: 0 });
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab)!;
  const activeProfile = getRegionProfile(activeRegion);

  return (
    <div className="min-h-screen bg-[var(--pg-canvas)] text-[var(--pg-text)] lg:flex">
      {/* Desktop Navigation Rail (Material 3 / Proton VPN style) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--pg-border)] lg:bg-[var(--pg-surface)]">
        <div className="flex h-16 items-center gap-3 border-b border-[var(--pg-border)] px-5">
          <img
            src={APP_ICON_URL}
            alt="Pixel Gate"
            referrerPolicy="no-referrer"
            className="h-9 w-9 shrink-0 rounded-xl border border-[var(--pg-border)] object-cover"
          />
          <span className="text-base font-bold tracking-tight text-[var(--pg-text)] whitespace-nowrap">
            Pixel Gate
          </span>
        </div>

        <nav className="flex-1 space-y-1.5 p-3.5" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0 });
                }}
                className={`flex min-h-[46px] w-full items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[var(--pg-accent-soft)] text-[var(--pg-accent)]'
                    : 'text-[var(--pg-text-secondary)] hover:bg-[var(--pg-elevated)] hover:text-[var(--pg-text)]'
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-1.5 border-t border-[var(--pg-border)] p-5 text-xs leading-relaxed text-[var(--pg-text-muted)]">
          <div className="font-semibold text-[var(--pg-text)]">Android 0.1 测试版</div>
          <div>继承 Docker {config.enableWebUi ? '1.0.1' : '1.0'}</div>
          <div className="font-mono tabular-nums text-[var(--pg-text-secondary)]">
            {config.nasIp}:{config.httpPort}
          </div>
          <div className="font-mono tabular-nums">
            出口 {activeProfile.code} · {routingMode === 'locked' ? '锁定' : '自动'}
          </div>
        </div>
      </aside>

      {/* Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top App Bar (compact 56px on mobile -> 56 + 64 = 120px = 14.2% of 844px viewport) */}
        <header className="sticky top-0 z-30 flex h-[56px] items-center justify-between gap-4 border-b border-[var(--pg-border)] bg-[var(--pg-surface)]/95 px-4 backdrop-blur-md sm:px-6 lg:h-16 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src={APP_ICON_URL}
              alt="Pixel Gate"
              referrerPolicy="no-referrer"
              className="h-7 w-7 shrink-0 rounded-lg border border-[var(--pg-border)] object-cover lg:hidden"
            />
            <span className="truncate text-base font-bold tracking-tight text-[var(--pg-text)]">
              <span className="lg:hidden">Pixel Gate</span>
              <span className="hidden lg:inline">{activeNav.headerTitle}</span>
            </span>
          </div>

          <div className="hidden items-center gap-2 text-xs text-[var(--pg-text-secondary)] md:flex">
            <span
              className={
                tunnelState === 'connected'
                  ? 'font-semibold text-[var(--pg-secure)]'
                  : 'text-[var(--pg-text-muted)]'
              }
            >
              {tunnelState === 'connected'
                ? `已受保护 · ${activeProfile.code}`
                : tunnelState === 'connecting' || tunnelState === 'switching'
                  ? '正在切换...'
                  : '未连接'}
            </span>
            <span aria-hidden="true" className="text-[var(--pg-border)]">·</span>
            <span className="font-mono tabular-nums">
              {config.nasIp}:{config.httpPort}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleDarkLight}
              aria-label="切换深色或浅色主题"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 text-[var(--pg-text)] transition-colors hover:border-[var(--pg-accent)]"
            >
              {isDark ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={handleToggleConnect}
              className={`min-h-[40px] whitespace-nowrap shrink-0 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                tunnelState === 'connected'
                  ? 'border border-[var(--pg-secure)] bg-[var(--pg-secure-soft)] text-[var(--pg-secure)]'
                  : 'bg-[var(--pg-accent)] text-white hover:bg-[var(--pg-accent-hover)]'
              }`}
            >
              {tunnelState === 'connected' ? '断开' : '连接'}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pb-10 lg:pt-7">
          {activeTab === 'home' && (
            <HomeConnectView
              config={config}
              tunnelState={tunnelState}
              activeRegion={activeRegion}
              routingMode={routingMode}
              sessionSeconds={sessionSeconds}
              selectedWarpLine={selectedWarpLine}
              warpLines={DEFAULT_WARP_LINES}
              lastProbeText={lastProbeText}
              isProbing={isProbing}
              events={events}
              onToggleConnect={handleToggleConnect}
              onSelectRegion={handleSelectRegion}
              onSelectWarpLine={handleSelectWarpLine}
              onProbe={handleProbe}
              onNavigateNodes={() => {
                setActiveTab('nodes');
                window.scrollTo({ top: 0 });
              }}
              onNavigateIgnition={() => {
                setActiveTab('ignition');
                window.scrollTo({ top: 0 });
              }}
              onNavigateTools={handleNavigateTools}
            />
          )}

          {activeTab === 'ignition' && <IgnitionView config={config} />}

          {activeTab === 'nodes' && (
            <NodeManagerView
              config={config}
              activeRegion={activeRegion}
              routingMode={routingMode}
              events={events}
              onChange={setConfig}
              onSelectRegion={handleSelectRegion}
              onJumpToScripts={() => handleNavigateTools('scripts')}
            />
          )}

          {activeTab === 'tools' && (
            <div className="space-y-5">
              {/* Material 3 Segmented Tab Bar for Docker 1.0.1 Toolbox */}
              <div
                className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-1.5"
                role="tablist"
                aria-label="工程工具箱子模块"
              >
                {TOOL_TABS.map((t) => {
                  const Icon = t.icon;
                  const active = toolSubTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setToolSubTab(t.id)}
                      className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors sm:flex-initial ${
                        active
                          ? 'bg-[var(--pg-accent)] text-white'
                          : 'text-[var(--pg-text-secondary)] hover:bg-[var(--pg-elevated)] hover:text-[var(--pg-text)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {toolSubTab === 'diagnostics' && (
                <DiagnosticsView
                  nasIp={config.nasIp}
                  httpPort={config.httpPort}
                  onJumpToTab={handleJumpFromTool}
                />
              )}
              {toolSubTab === 'scripts' && (
                <ScriptStudioView
                  config={config}
                  onChange={setConfig}
                  highlightedFix={highlightedFix}
                />
              )}
              {toolSubTab === 'endpoints' && <EndpointLabView />}
              {toolSubTab === 'architecture' && <ArchitectureView />}
            </div>
          )}

          {activeTab === 'settings' && (
            <SettingsAndDrillView
              config={config}
              theme={theme}
              onThemeChange={setTheme}
              onChange={setConfig}
              onLiveSync={handleLiveSync}
            />
          )}
        </main>
      </div>

      {/* Offline Shell Toast */}
      {!isOnline && (
        <div className="fixed bottom-20 left-4 z-50 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg lg:bottom-5">
          离线模式：当前使用本地缓存运行
        </div>
      )}

      {/* Mobile Fixed Material 3 Bottom Navigation Bar (64px) */}
      <nav
        aria-label="底部导航"
        className="pb-safe fixed bottom-0 left-0 right-0 z-40 grid h-[64px] grid-cols-5 items-center border-t border-[var(--pg-border)] bg-[var(--pg-surface)]/95 backdrop-blur-md lg:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveTab(item.id);
                window.scrollTo({ top: 0 });
              }}
              aria-current={active ? 'page' : undefined}
              className="flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors"
            >
              <span
                className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                  active
                    ? 'bg-[var(--pg-accent-soft)] text-[var(--pg-accent)]'
                    : 'text-[var(--pg-text-secondary)]'
                }`}
              >
                <Icon className="h-[19px] w-[19px]" />
              </span>
              <span
                className={
                  active ? 'font-semibold text-[var(--pg-text)]' : 'text-[var(--pg-text-muted)]'
                }
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
