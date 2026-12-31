import { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  ALL_PSIPHON_PROTOCOLS,
  ALL_PSIPHON_REGIONS,
  ALL_WARP_PROTOCOLS,
  DEFAULT_CONFIG,
  type FixFlags,
  type GatewayConfig,
  type PsiphonProtocol,
  type PsiphonRegion,
  type WarpProtocol,
} from '../types/gateway';
import { auditScript } from '../utils/scriptAuditor';
import { LEGACY_BUGGY_INSTALL_SH, generateArtifacts } from '../utils/scriptGenerator';
import { CopyButton, DownloadButton } from './CopyButton';

type CodeTab =
  | 'installSh'
  | 'provisionSh'
  | 'gateSh'
  | 'psiphonTemplate'
  | 'gateUiPy'
  | 'audit'
  | 'legacyAudit';

const FIX_LABELS: { key: keyof FixFlags; title: string; detail: string }[] = [
  { key: 'filterTornOnly', title: '过滤 torn 节点', detail: '纯 POSIX awk 只取 working 数组' },
  { key: 'safeIpv6AndCidr', title: 'IPv6 去括号与 /32 兜底', detail: '防止 YAML 序列报错' },
  { key: 'capWgMtu', title: 'WireGuard / AWG MTU 限 1280', detail: '修复 write: message too long' },
  { key: 'nonDestructiveDeploy', title: '非破坏式部署顺序', detail: 'mihomo -t 通过后再替换旧容器' },
  { key: 'tcpOnlyPsiphon', title: 'Psiphon 锁定纯 TCP + 动态 IP', detail: '防 QUIC/UDP 绕过上游代理' },
  { key: 'fastCrashCapture', title: '秒退即捕 + 退出码 rc + 诊断通知', detail: '避免 0 字节静默崩溃白等 10 分钟' },
  { key: 'hostNetworkAndIpGuard', title: 'host 网络注册与 IP 碰撞告警', detail: '绕开 DSM 防火墙并防假通' },
  { key: 'autoFindSni', title: 'MASQUE 自动 find-sni', detail: '替代容易被拦的默认 SNI' },
  { key: 'autoRescanWarp', title: 'WARP 全灭 6 小时冷却自动重扫', detail: '经 API 热重载无需 docker.sock' },
];

interface ScriptStudioViewProps {
  config: GatewayConfig;
  onChange: (next: GatewayConfig) => void;
  highlightedFix?: keyof FixFlags | null;
}

export function ScriptStudioView({ config, onChange, highlightedFix }: ScriptStudioViewProps) {
  const [activeTab, setActiveTab] = useState<CodeTab>('installSh');

  const artifacts = useMemo(() => generateArtifacts(config), [config]);
  const currentAudit = useMemo(() => auditScript(artifacts.installSh), [artifacts.installSh]);
  const legacyAudit = useMemo(() => auditScript(LEGACY_BUGGY_INSTALL_SH), []);

  const toggleProtocol = (id: WarpProtocol) => {
    const exists = config.protocols.includes(id);
    const next = exists ? config.protocols.filter((p) => p !== id) : [...config.protocols, id];
    if (next.length === 0) return;
    onChange({ ...config, protocols: next });
  };

  const toggleRegion = (id: PsiphonRegion) => {
    const exists = config.regions.includes(id);
    const next = exists ? config.regions.filter((r) => r !== id) : [...config.regions, id];
    if (next.length === 0) return;
    onChange({ ...config, regions: next });
  };

  const toggleTunnelProto = (id: PsiphonProtocol) => {
    const exists = config.tunnelProtocols.includes(id);
    const next = exists ? config.tunnelProtocols.filter((p) => p !== id) : [...config.tunnelProtocols, id];
    if (next.length === 0) return;
    onChange({ ...config, tunnelProtocols: next });
  };

  const toggleFix = (key: keyof FixFlags) => {
    onChange({
      ...config,
      fixes: { ...config.fixes, [key]: !config.fixes[key] },
    });
  };

  const activeFileMeta: Record<Exclude<CodeTab, 'audit' | 'legacyAudit'>, { filename: string; content: string }> = {
    installSh: { filename: 'install.sh', content: artifacts.installSh },
    provisionSh: { filename: 'provision.sh', content: artifacts.provisionSh },
    gateSh: { filename: 'gate.sh', content: artifacts.gateSh },
    psiphonTemplate: { filename: 'psiphon.template', content: artifacts.psiphonTemplate },
    gateUiPy: { filename: 'gate-ui.py', content: artifacts.gateUiPy },
  };

  const displayedAudit = activeTab === 'legacyAudit' ? legacyAudit : currentAudit;

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 sm:p-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[var(--pg-text)]">
            脚本生成器与实时审计
          </h2>
          <p className="mt-1 text-xs text-[var(--pg-text-secondary)]">
            1:1 继承 Docker 1.0.1 全部 5 份产物与 {currentAudit.findings.length} 项静态安全规则检查；下载强制 Linux LF 换行符。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
          <div className="inline-flex rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)] p-0.5" role="group" aria-label="生成版本切换">
            <button
              type="button"
              onClick={() => onChange({ ...config, enableWebUi: false })}
              className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                !config.enableWebUi ? 'bg-[var(--pg-accent)] text-white' : 'text-[var(--pg-text-secondary)] hover:text-[var(--pg-text)]'
              }`}
            >
              1.0 核心版
            </button>
            <button
              type="button"
              onClick={() => onChange({ ...config, enableWebUi: true })}
              className={`min-h-[32px] rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                config.enableWebUi ? 'bg-[var(--pg-accent)] text-white' : 'text-[var(--pg-text-secondary)] hover:text-[var(--pg-text)]'
              }`}
            >
              1.01 含 Web 管理
            </button>
          </div>
          <span className={currentAudit.fatalCount > 0 ? 'font-semibold text-red-500' : 'text-[var(--pg-text-secondary)]'}>
            致命 {currentAudit.fatalCount}
          </span>
          <span aria-hidden="true" className="text-[var(--pg-border)]">·</span>
          <span className={currentAudit.warnCount > 0 ? 'font-semibold text-amber-500' : 'text-[var(--pg-text-secondary)]'}>
            警告 {currentAudit.warnCount}
          </span>
          <span aria-hidden="true" className="text-[var(--pg-border)]">·</span>
          <span className="font-semibold text-[var(--pg-secure)]">
            通过 {currentAudit.passCount}/{currentAudit.findings.length}
          </span>
          <button
            type="button"
            onClick={() => onChange(DEFAULT_CONFIG)}
            className="inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap shrink-0 px-1.5 text-[var(--pg-text-secondary)] hover:text-[var(--pg-text)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>恢复默认</span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-4">
          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[var(--pg-text)]">网络与端口</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label htmlFor="nas-ip" className="block text-xs font-medium text-[var(--pg-text-secondary)]">
                  群晖 NAS IP
                </label>
                <input
                  id="nas-ip"
                  type="text"
                  value={config.nasIp}
                  onChange={(e) => onChange({ ...config, nasIp: e.target.value.trim() || '192.168.123.186' })}
                  className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="main-port" className="block text-xs font-medium text-[var(--pg-text-secondary)]">
                  主力代理端口
                </label>
                <input
                  id="main-port"
                  type="number"
                  value={config.mainProxyPort}
                  onChange={(e) => onChange({ ...config, mainProxyPort: Number(e.target.value) || 1080 })}
                  className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] tabular-nums focus:border-[var(--pg-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="http-port" className="block text-xs font-medium text-[var(--pg-text-secondary)]">
                  Pixel HTTP 端口
                </label>
                <input
                  id="http-port"
                  type="number"
                  value={config.httpPort}
                  onChange={(e) => onChange({ ...config, httpPort: Number(e.target.value) || 17890 })}
                  className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] tabular-nums focus:border-[var(--pg-accent)] focus:outline-none"
                />
              </div>

              <div className="col-span-2">
                <label htmlFor="bind-mode" className="block text-xs font-medium text-[var(--pg-text-secondary)]">
                  代理监听网卡
                </label>
                <select
                  id="bind-mode"
                  value={config.bindMode}
                  onChange={(e) =>
                    onChange({ ...config, bindMode: e.target.value as GatewayConfig['bindMode'] })
                  }
                  className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
                >
                  <option value="nas_ip">仅绑定 NAS IP（推荐，防误暴露）</option>
                  <option value="all_interfaces">绑定 0.0.0.0（DHCP 变动时使用）</option>
                </select>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[var(--pg-text)]">WARP 扫描与出口地区</h3>

            <fieldset>
              <legend className="text-xs font-medium text-[var(--pg-text-secondary)]">扫描协议</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {ALL_WARP_PROTOCOLS.map((proto) => {
                  const checked = config.protocols.includes(proto.id);
                  return (
                    <label
                      key={proto.id}
                      className="flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/40 px-2.5 py-2 text-xs hover:border-[var(--pg-accent)]/60"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleProtocol(proto.id)}
                        className="h-3.5 w-3.5 accent-[#6d4aff]"
                      />
                      <span className="truncate font-medium text-[var(--pg-text)]">{proto.label}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-xs font-medium text-[var(--pg-text-secondary)]">Psiphon 优先出口地区</legend>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ALL_PSIPHON_REGIONS.map((region) => {
                  const active = config.regions.includes(region.id);
                  return (
                    <button
                      key={region.id}
                      type="button"
                      onClick={() => toggleRegion(region.id)}
                      className={`min-h-[34px] whitespace-nowrap shrink-0 rounded-xl px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'bg-[var(--pg-accent)] text-white'
                          : 'border border-[var(--pg-border)] bg-[var(--pg-elevated)]/50 text-[var(--pg-text-secondary)] hover:text-[var(--pg-text)]'
                      }`}
                    >
                      {region.id}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="text-xs font-medium text-[var(--pg-text-secondary)]">LimitTunnelProtocols（纯 TCP）</legend>
              <div className="pg-scroll mt-2 max-h-36 space-y-1.5 overflow-y-auto pr-1">
                {ALL_PSIPHON_PROTOCOLS.map((p) => (
                  <label key={p.id} className="flex cursor-pointer items-center gap-2 text-xs text-[var(--pg-text-secondary)]">
                    <input
                      type="checkbox"
                      checked={config.tunnelProtocols.includes(p.id)}
                      onChange={() => toggleTunnelProto(p.id)}
                      disabled={!config.fixes.tcpOnlyPsiphon}
                      className="h-3.5 w-3.5 accent-[#6d4aff] disabled:opacity-40"
                    />
                    <span className="font-mono text-[11px]">{p.id}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[var(--pg-text)]">旧版 Bug 修复开关</h3>
              <span className="text-[11px] text-[var(--pg-text-muted)]">可逐项关闭测试审计</span>
            </div>

            <div className="divide-y divide-[var(--pg-border)]">
              {FIX_LABELS.map((item) => {
                const isHighlighted = highlightedFix === item.key;
                return (
                  <label
                    key={item.key}
                    className={`flex cursor-pointer items-start gap-2.5 py-2.5 ${
                      isHighlighted ? '-mx-2 rounded-xl bg-[var(--pg-accent-soft)] px-2' : ''
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={config.fixes[item.key]}
                      onChange={() => toggleFix(item.key)}
                      className="mt-0.5 h-3.5 w-3.5 accent-[#6d4aff]"
                    />
                    <span className="text-xs">
                      <span className="block font-medium text-[var(--pg-text)]">{item.title}</span>
                      <span className="block text-[var(--pg-text-muted)]">{item.detail}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-col self-start overflow-hidden rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] xl:sticky xl:top-20 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pg-border)] px-4 py-3">
            <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="生成文件与审计视图">
              {(
                [
                  { id: 'installSh', label: 'install.sh' },
                  { id: 'provisionSh', label: 'provision.sh' },
                  { id: 'gateSh', label: 'gate.sh' },
                  { id: 'psiphonTemplate', label: 'psiphon.template' },
                  { id: 'gateUiPy', label: 'gate-ui.py' },
                  { id: 'audit', label: `实时审计 (${currentAudit.fatalCount}/${currentAudit.warnCount})` },
                  { id: 'legacyAudit', label: '旧版对照' },
                ] as { id: CodeTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[34px] whitespace-nowrap shrink-0 rounded-xl px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'bg-[var(--pg-accent)] text-white'
                      : 'text-[var(--pg-text-secondary)] hover:bg-[var(--pg-elevated)] hover:text-[var(--pg-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {activeTab !== 'audit' && activeTab !== 'legacyAudit' && (
              <div className="flex items-center gap-2">
                <CopyButton
                  text={activeFileMeta[activeTab].content}
                  label="复制"
                  ariaLabel={`复制 ${activeFileMeta[activeTab].filename}`}
                />
                <DownloadButton
                  filename={activeFileMeta[activeTab].filename}
                  content={activeFileMeta[activeTab].content}
                  label={`下载 ${activeFileMeta[activeTab].filename}`}
                />
              </div>
            )}
          </div>

          {activeTab === 'audit' || activeTab === 'legacyAudit' ? (
            <div className="space-y-4 p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-[var(--pg-text)]">
                    {activeTab === 'legacyAudit' ? 'Chrome 旧版问题源码审计报告' : '当前生成脚本审计报告'}
                  </h4>
                  <p className="mt-0.5 text-xs text-[var(--pg-text-muted)]">
                    共扫描 {displayedAudit.lineCount} 行 · 换行符 {displayedAudit.hasCrlf ? 'CRLF（错误）' : 'LF（安全）'}
                  </p>
                </div>
                <div className="text-xs font-medium tabular-nums">
                  <span className="text-red-500">致命 {displayedAudit.fatalCount}</span>
                  <span className="mx-2 text-[var(--pg-border)]">·</span>
                  <span className="text-amber-500">警告 {displayedAudit.warnCount}</span>
                  <span className="mx-2 text-[var(--pg-border)]">·</span>
                  <span className="text-[var(--pg-secure)]">通过 {displayedAudit.passCount}</span>
                </div>
              </div>

              <div className="divide-y divide-[var(--pg-border)] rounded-2xl border border-[var(--pg-border)]">
                {displayedAudit.findings.map((f) => {
                  const Icon =
                    f.severity === 'fatal'
                      ? AlertCircle
                      : f.severity === 'warn'
                        ? AlertTriangle
                        : CheckCircle2;
                  const tone =
                    f.severity === 'fatal'
                      ? 'text-red-500'
                      : f.severity === 'warn'
                        ? 'text-amber-500'
                        : 'text-[var(--pg-secure)]';
                  const tag = f.severity === 'fatal' ? '致命' : f.severity === 'warn' ? '警告' : '通过';

                  return (
                    <div key={f.id} className="p-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2">
                          <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone}`} />
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className={`font-semibold ${tone}`}>{tag}</span>
                              {f.line !== null && (
                                <span className="font-mono text-[var(--pg-text-muted)]">第 {f.line} 行</span>
                              )}
                            </div>
                            <div className="mt-0.5 text-sm font-medium text-[var(--pg-text)]">{f.title}</div>
                            <p className="mt-0.5 text-xs leading-relaxed text-[var(--pg-text-secondary)]">{f.description}</p>
                            {f.snippet && (
                              <pre className="pg-scroll mt-2 overflow-x-auto rounded-lg bg-[#0f0e16] px-2.5 py-1.5 font-mono text-[11px] text-[#cfcbe0]">
                                {f.snippet}
                              </pre>
                            )}
                          </div>
                        </div>

                        {f.severity !== 'pass' && f.fixKey && !config.fixes[f.fixKey] && (
                          <button
                            type="button"
                            onClick={() => toggleFix(f.fixKey!)}
                            className="min-h-[32px] whitespace-nowrap shrink-0 rounded-xl bg-[var(--pg-accent)] px-3 py-1 text-xs font-medium text-white hover:bg-[var(--pg-accent-hover)]"
                          >
                            一键启用修复
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-hidden">
              <div className="flex items-center justify-between border-b border-[var(--pg-border)] bg-[var(--pg-elevated)]/60 px-4 py-2 text-xs text-[var(--pg-text-muted)]">
                <span className="font-mono text-[var(--pg-text)]">{activeFileMeta[activeTab].filename}</span>
                <span className="tabular-nums">
                  {activeFileMeta[activeTab].content.split('\n').length} 行 · 纯 LF
                </span>
              </div>
              <pre className="pg-scroll max-h-[640px] overflow-auto bg-[#0f0e16] p-4 font-mono text-[12px] leading-relaxed text-[#e6e3f2]">
                {activeFileMeta[activeTab].content}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
