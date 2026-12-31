import { useMemo, useState } from 'react';
import {
  Check,
  Globe,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Terminal,
  Undo2,
} from 'lucide-react';
import { NODE_SCENARIOS, type GatewayConfig } from '../types/gateway';
import {
  buildRollback10Command,
  buildUpgrade101Command,
  filterRegions,
  getRegionProfile,
  type GatewayEventEntry,
} from '../utils/androidRuntime';
import { generateArtifacts } from '../utils/scriptGenerator';
import { CopyButton, DownloadButton } from './CopyButton';
import { RegionFlagMark } from './RegionFlagMark';

interface NodeManagerViewProps {
  config: GatewayConfig;
  activeRegion: string;
  routingMode: 'locked' | 'auto';
  events: GatewayEventEntry[];
  onChange: (next: GatewayConfig) => void;
  onSelectRegion: (code: string, mode: 'locked' | 'auto', reason?: string) => void;
  onJumpToScripts: () => void;
}

type RegionFilter = 'all' | 'recommended' | 'asia' | 'eu' | 'na';

const FILTER_LABELS: { id: RegionFilter; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'recommended', label: '推荐' },
  { id: 'asia', label: '亚太' },
  { id: 'eu', label: '欧洲' },
  { id: 'na', label: '北美' },
];

export function NodeManagerView({
  config,
  activeRegion,
  routingMode,
  events,
  onChange,
  onSelectRegion,
  onJumpToScripts,
}: NodeManagerViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('all');

  const artifacts = useMemo(() => generateArtifacts(config), [config]);
  const filtered = useMemo(() => filterRegions(searchQuery, regionFilter), [searchQuery, regionFilter]);
  const activeProfile = getRegionProfile(activeRegion);

  const upgradeCmd = useMemo(() => buildUpgrade101Command(config), [config]);
  const rollbackCmd = useMemo(() => buildRollback10Command(), []);
  const uiUrl = `http://${config.nasIp}:${config.uiPort}`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--pg-border)] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--pg-text-muted)]">
            <span>Pixel Gate 1.01 节点管理</span>
            <span aria-hidden="true">·</span>
            <span>25 个 Google VPN 允许地区 + AUTO</span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--pg-text)]">
            全球节点与地区锁定
          </h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-[var(--pg-text-secondary)]">
            选中任一国家即可写入控制语义（<code className="font-mono text-[var(--pg-text)]">desired-region / mode</code>），同时保留 Docker 1.01 群晖 Web 管理端部署与回退脚本。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onChange({ ...config, enableWebUi: !config.enableWebUi })}
            className={`min-h-[40px] whitespace-nowrap shrink-0 rounded-xl px-3.5 py-2 text-xs font-medium transition-colors ${
              config.enableWebUi
                ? 'bg-[var(--pg-accent)] text-white hover:bg-[var(--pg-accent-hover)]'
                : 'border border-[var(--pg-border)] bg-[var(--pg-surface)] text-[var(--pg-text)] hover:border-[var(--pg-accent)]'
            }`}
          >
            {config.enableWebUi ? '模式：1.01（含 Web 端）' : '模式：1.0（纯净核心）'}
          </button>
          <button
            type="button"
            onClick={onJumpToScripts}
            className="min-h-[40px] whitespace-nowrap shrink-0 rounded-xl border border-[var(--pg-border)] bg-[var(--pg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--pg-text)] hover:border-[var(--pg-accent)]"
          >
            下载完整脚本包
          </button>
        </div>
      </section>

      {/* Active Node Summary Strip */}
      <section className="grid grid-cols-2 gap-4 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 sm:grid-cols-4">
        <div>
          <div className="text-xs text-[var(--pg-text-muted)]">当前锁定目标</div>
          <div className="mt-1 font-mono text-lg font-bold text-[var(--pg-text)] tabular-nums">
            {activeProfile.code}
            <span className="ml-1.5 font-sans text-xs font-normal text-[var(--pg-text-secondary)]">
              {activeProfile.name}
            </span>
          </div>
        </div>
        <div>
          <div className="text-xs text-[var(--pg-text-muted)]">运行策略</div>
          <div className="mt-1 text-lg font-semibold text-[var(--pg-text)]">
            {routingMode === 'locked' ? '锁定单国' : '自动灾备'}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <div className="text-xs text-[var(--pg-text-muted)]">群晖管理地址</div>
          <div className="mt-1 font-mono text-sm font-semibold text-[var(--pg-text)] tabular-nums break-all sm:truncate">
            {config.nasIp}:{config.uiPort}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <div className="text-xs text-[var(--pg-text-muted)]">访问保护</div>
          <div className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-[var(--pg-text)]">
            <ShieldCheck
              className={`h-4 w-4 shrink-0 ${
                config.uiAuthToken ? 'text-[var(--pg-secure)]' : 'text-amber-500'
              }`}
            />
            <span className="truncate">{config.uiAuthToken ? '已设口令' : '仅局域网 IP'}</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        {/* Left: Proton VPN Android Countries List */}
        <div className="space-y-5 xl:col-span-7">
          {/* Quick Scenario Buttons */}
          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--pg-text)]">常用场景一键切节点</h2>
              <button
                type="button"
                onClick={() => onSelectRegion('AUTO', 'auto', '恢复灾备自动轮询')}
                className="text-xs font-medium text-[var(--pg-accent)] hover:underline whitespace-nowrap"
              >
                恢复 AUTO
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {NODE_SCENARIOS.map((sc) => {
                const isActive =
                  (sc.recommendedMode === 'auto' && routingMode === 'auto') ||
                  (sc.recommendedMode === 'locked' && routingMode === 'locked' && activeRegion === sc.code);
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => onSelectRegion(sc.code, sc.recommendedMode, sc.label)}
                    className={`flex min-h-[60px] items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-colors ${
                      isActive
                        ? 'border-[var(--pg-accent)] bg-[var(--pg-accent-soft)]'
                        : 'border-[var(--pg-border)] bg-[var(--pg-elevated)]/40 hover:border-[var(--pg-accent)]/60'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <RegionFlagMark code={sc.code} active={isActive} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[var(--pg-text)]">
                          {sc.code} · {sc.countryName}
                        </div>
                        <div className="truncate text-xs text-[var(--pg-text-secondary)]">
                          {sc.label}
                        </div>
                      </div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--pg-text-secondary)]">
                      {sc.recommendedMode === 'locked' ? (
                        <Lock className="h-3 w-3" />
                      ) : (
                        <RefreshCw className="h-3 w-3" />
                      )}
                      {sc.recommendedMode === 'locked' ? '锁定' : '自动'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Searchable 25-country directory */}
          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] overflow-hidden">
            <div className="space-y-3 border-b border-[var(--pg-border)] p-5">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--pg-text-muted)]" />
                <label htmlFor="node-search" className="sr-only">搜索国家、城市或代码</label>
                <input
                  id="node-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索国家、城市或机场代码（如 US / 日本 / SIN）..."
                  className="min-h-[44px] w-full rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 pl-10 pr-4 text-sm text-[var(--pg-text)] placeholder:text-[var(--pg-text-muted)] focus:border-[var(--pg-accent)] focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="按大区筛选">
                {FILTER_LABELS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setRegionFilter(f.id)}
                    className={`min-h-[34px] whitespace-nowrap shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                      regionFilter === f.id
                        ? 'bg-[var(--pg-accent)] text-white'
                        : 'bg-[var(--pg-elevated)] text-[var(--pg-text-secondary)] hover:text-[var(--pg-text)]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
                <span className="ml-auto text-xs text-[var(--pg-text-muted)] tabular-nums">
                  {filtered.length} 个地区
                </span>
              </div>
            </div>

            <div className="pg-scroll max-h-[440px] divide-y divide-[var(--pg-border)] overflow-y-auto">
              {filtered.length === 0 ? (
                <div className="p-8 text-center text-sm text-[var(--pg-text-muted)]">
                  未匹配到符合「{searchQuery}」的节点地区。
                </div>
              ) : (
                filtered.map((item) => {
                  const isActive =
                    (item.code === 'AUTO' && routingMode === 'auto') ||
                    (item.code !== 'AUTO' && routingMode === 'locked' && activeRegion === item.code);
                  return (
                    <button
                      key={item.code}
                      type="button"
                      onClick={() =>
                        onSelectRegion(
                          item.code,
                          item.code === 'AUTO' ? 'auto' : 'locked',
                          item.code === 'AUTO' ? '恢复灾备自动轮询' : '节点列表选择'
                        )
                      }
                      className={`flex min-h-[64px] w-full items-center justify-between gap-3 px-5 py-3 text-left transition-colors ${
                        isActive
                          ? 'bg-[var(--pg-accent-soft)]'
                          : 'hover:bg-[var(--pg-elevated)]/60'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <RegionFlagMark code={item.code} active={isActive} />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-[var(--pg-text)]">
                              {item.name}
                            </span>
                            <span className="font-mono text-xs text-[var(--pg-text-muted)]">
                              {item.code}
                            </span>
                          </div>
                          <div className="truncate text-xs text-[var(--pg-text-secondary)]">
                            {item.city} · 出口 {item.sampleColo}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-4">
                        <div className="hidden text-right sm:block">
                          <div className="font-mono text-xs font-medium text-[var(--pg-text)] tabular-nums">
                            {item.baseRttMs} ms
                          </div>
                          <div className="mt-1 flex items-center justify-end gap-1.5">
                            <div className="h-1.5 w-12 overflow-hidden rounded-full bg-[var(--pg-border)]">
                              <div
                                className="h-full rounded-full bg-[var(--pg-secure)]"
                                style={{ width: `${item.loadPct}%` }}
                              />
                            </div>
                            <span className="font-mono text-[10px] text-[var(--pg-text-muted)] tabular-nums">
                              {item.loadPct}%
                            </span>
                          </div>
                        </div>
                        {isActive ? (
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[var(--pg-accent)] text-white">
                            <Check className="h-4 w-4" />
                          </span>
                        ) : (
                          <Globe className="h-4 w-4 text-[var(--pg-text-muted)]" />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right: Docker 1.01 Web UI Config, History & Upgrade/Rollback */}
        <div className="space-y-5 xl:col-span-5">
          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--pg-text)]">1.01 Web 管理端参数</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="ui-port" className="block text-xs font-medium text-[var(--pg-text-secondary)]">
                  Web 管理端口
                </label>
                <input
                  id="ui-port"
                  type="number"
                  value={config.uiPort}
                  onChange={(e) => onChange({ ...config, uiPort: Number(e.target.value) || 17892 })}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] tabular-nums focus:border-[var(--pg-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="ui-token" className="block text-xs font-medium text-[var(--pg-text-secondary)]">
                  访问口令 UI_TOKEN（可选）
                </label>
                <input
                  id="ui-token"
                  type="password"
                  placeholder="留空则仅靠局域网限制"
                  value={config.uiAuthToken}
                  onChange={(e) => onChange({ ...config, uiAuthToken: e.target.value })}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <DownloadButton
                filename="gate-ui.py"
                content={artifacts.gateUiPy}
                label="下载 gate-ui.py"
              />
              <CopyButton
                text={artifacts.gateUiPy}
                label="复制源码"
                ariaLabel="复制 gate-ui.py 源码"
              />
            </div>

            <p className="text-xs leading-relaxed text-[var(--pg-text-muted)]">
              纯 Python 标准库实现（{uiUrl}），零 <code className="font-mono">os.system/subprocess</code> 调用，地区码经严格白名单校验后原子写入 <code className="font-mono">/d/desired-region</code>。
            </p>
          </div>

          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--pg-text)]">控制文件联动记录</h2>
            <pre className="pg-scroll max-h-36 overflow-auto rounded-2xl border border-[var(--pg-border)] bg-[#0f0e16] p-3.5 font-mono text-[11px] leading-relaxed text-[#cfcbe0]">
              {events.map((h) => `[${h.ts}] ${h.text}`).join('\n')}
            </pre>
          </div>

          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-[var(--pg-accent)]" />
                <h2 className="text-sm font-semibold text-[var(--pg-text)]">群晖升级到 1.01（crane 绕代理）</h2>
              </div>
              <CopyButton text={upgradeCmd} label="复制" ariaLabel="复制升级 1.01 命令" />
            </div>
            <pre className="pg-scroll max-h-56 overflow-auto whitespace-pre-wrap break-all rounded-2xl bg-[#0f0e16] p-3.5 font-mono text-[11px] leading-relaxed text-[#e6e3f2]">
              {upgradeCmd}
            </pre>
          </div>

          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Undo2 className="h-4 w-4 text-[var(--pg-text-secondary)]" />
                <h2 className="text-sm font-semibold text-[var(--pg-text)]">秒级回退到 1.0</h2>
              </div>
              <CopyButton text={rollbackCmd} label="复制" ariaLabel="复制回退 1.0 命令" />
            </div>
            <pre className="whitespace-pre-wrap break-all rounded-2xl bg-[#0f0e16] p-3.5 font-mono text-[11px] leading-relaxed text-[#e6e3f2]">
              {rollbackCmd}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
