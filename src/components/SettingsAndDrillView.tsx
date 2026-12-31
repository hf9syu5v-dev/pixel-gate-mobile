import { useState } from 'react';
import {
  Download,
  Monitor,
  Moon,
  Radio,
  Smartphone,
  Sun,
  Upload,
} from 'lucide-react';
import type { GatewayConfig } from '../types/gateway';
import type { ThemeMode } from '../hooks/useTheme';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  buildAndroidProxyCommands,
  fetchGatewayStatus,
  parseConfigBundle,
  serializeConfigBundle,
  type LiveApiBridgeResult,
} from '../utils/androidRuntime';
import { CopyButton, DownloadButton } from './CopyButton';
import { DrillChecklistView } from './DrillChecklistView';

const APP_ICON_URL = '/src/assets/images/pixel_gate_icon_1798639983153.jpg';

interface SettingsAndDrillViewProps {
  config: GatewayConfig;
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  onChange: (next: GatewayConfig) => void;
  onLiveSync: (result: NonNullable<LiveApiBridgeResult['data']>) => void;
}

export function SettingsAndDrillView({
  config,
  theme,
  onThemeChange,
  onChange,
  onLiveSync,
}: SettingsAndDrillViewProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  const [bridgeLoading, setBridgeLoading] = useState(false);
  const [bridgeMsg, setBridgeMsg] = useState<string | null>(null);
  const [bridgeOk, setBridgeOk] = useState<boolean>(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importFeedback, setImportFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const proxyCmds = buildAndroidProxyCommands(config.nasIp, config.httpPort, config.socksPort);
  const bundleJson = serializeConfigBundle(config);

  const handleTestBridge = async () => {
    setBridgeLoading(true);
    setBridgeMsg('正在探测群晖 LAN 管理端 /api/status ...');
    const res = await fetchGatewayStatus(config);
    setBridgeLoading(false);
    setBridgeOk(res.ok);
    setBridgeMsg(res.message);
    if (res.ok && res.data) {
      onLiveSync(res.data);
    }
  };

  const handleImportConfig = () => {
    const parsed = parseConfigBundle(importText);
    if (!parsed.ok) {
      setImportFeedback({ ok: false, text: parsed.error });
      return;
    }
    onChange(parsed.config);
    setImportFeedback({ ok: true, text: `已导入配置（NAS ${parsed.config.nasIp}:${parsed.config.httpPort}）` });
    setImportText('');
    setImportOpen(false);
  };

  return (
    <div className="space-y-8">
      {/* Android Client Profile Header */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-[var(--pg-border)] bg-[#1c1b24]">
            <img
              src={APP_ICON_URL}
              alt="Pixel Gate Android 图标"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[var(--pg-text)]">
              Pixel Gate Android 0.1 测试版
            </h1>
            <p className="mt-0.5 text-xs text-[var(--pg-text-secondary)]">
              1:1 继承 Docker 1.0.1 全部核心功能 · NAS {config.nasIp} · HTTP :{config.httpPort}
            </p>
          </div>
        </div>

        {/* PWA Android Install Button */}
        <div className="flex flex-wrap items-center gap-2">
          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={install}
              className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--pg-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--pg-accent-hover)]"
            >
              <Download className="h-4 w-4" />
              <span>安装到 Android 桌面</span>
            </button>
          )}
          {!isInstalled && !isInstallable && (
            <button
              type="button"
              onClick={() => setShowInstallHelp((v) => !v)}
              className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)] px-4 py-2 text-xs font-medium text-[var(--pg-text)] hover:border-[var(--pg-accent)]"
            >
              <Smartphone className="h-4 w-4 text-[var(--pg-accent)]" />
              <span>{isIOS ? '添加到 iPhone 主屏幕' : '安装 Android 应用指引'}</span>
            </button>
          )}
          {isInstalled && (
            <span className="text-xs font-medium text-[var(--pg-secure)]">已以独立应用模式运行</span>
          )}
        </div>
      </section>

      {showInstallHelp && !isInstalled && (
        <div className="rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)] p-4 text-xs leading-relaxed text-[var(--pg-text-secondary)]">
          {isIOS ? (
            <p>
              在 Safari 点击底部分享图标 → 选择「添加到主屏幕」，即可作为独立全屏代理控制台启动。
            </p>
          ) : (
            <p>
              在 Pixel / Android Chrome 中打开右上角菜单（⋮）→ 点击「安装应用」或「添加到主屏幕」。安装后支持离线缓存并隐藏浏览器地址栏，体验与原生 Android App 一致。
            </p>
          )}
        </div>
      )}

      {/* Settings Grid: Theme + Connection Params + LAN Bridge + Backup */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left column: Appearance + Core Gateway Params */}
        <div className="space-y-5 lg:col-span-6">
          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--pg-text)]">外观主题（Material 3）</h2>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="外观主题选择">
              {(
                [
                  { id: 'dark', label: '深色', icon: Moon },
                  { id: 'light', label: '浅色', icon: Sun },
                  { id: 'system', label: '跟随系统', icon: Monitor },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = theme === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onThemeChange(item.id)}
                    className={`flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-xs font-medium transition-colors ${
                      active
                        ? 'border-[var(--pg-accent)] bg-[var(--pg-accent-soft)] text-[var(--pg-accent)]'
                        : 'border-[var(--pg-border)] bg-[var(--pg-elevated)]/50 text-[var(--pg-text-secondary)] hover:text-[var(--pg-text)]'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--pg-text)]">连接与群晖网关参数</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label htmlFor="settings-nas-ip" className="block text-xs font-medium text-[var(--pg-text-secondary)]">
                  群晖 NAS IP
                </label>
                <input
                  id="settings-nas-ip"
                  type="text"
                  value={config.nasIp}
                  onChange={(e) => onChange({ ...config, nasIp: e.target.value.trim() || '192.168.123.186' })}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="settings-http-port" className="block text-xs font-medium text-[var(--pg-text-secondary)]">
                  HTTP 代理端口
                </label>
                <input
                  id="settings-http-port"
                  type="number"
                  value={config.httpPort}
                  onChange={(e) => onChange({ ...config, httpPort: Number(e.target.value) || 17890 })}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] tabular-nums focus:border-[var(--pg-accent)] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="settings-socks-port" className="block text-xs font-medium text-[var(--pg-text-secondary)]">
                  SOCKS5 端口
                </label>
                <input
                  id="settings-socks-port"
                  type="number"
                  value={config.socksPort}
                  onChange={(e) => onChange({ ...config, socksPort: Number(e.target.value) || 17891 })}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] tabular-nums focus:border-[var(--pg-accent)] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="settings-main-port" className="block text-xs font-medium text-[var(--pg-text-secondary)]">
                  主力代理端口
                </label>
                <input
                  id="settings-main-port"
                  type="number"
                  value={config.mainProxyPort}
                  onChange={(e) => onChange({ ...config, mainProxyPort: Number(e.target.value) || 1080 })}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] tabular-nums focus:border-[var(--pg-accent)] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="settings-ui-port" className="block text-xs font-medium text-[var(--pg-text-secondary)]">
                  1.01 Web 端口
                </label>
                <input
                  id="settings-ui-port"
                  type="number"
                  value={config.uiPort}
                  onChange={(e) => onChange({ ...config, uiPort: Number(e.target.value) || 17892 })}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 font-mono text-xs text-[var(--pg-text)] tabular-nums focus:border-[var(--pg-accent)] focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right column: LAN Live Bridge + Android ADB / Backup */}
        <div className="space-y-5 lg:col-span-6">
          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-[var(--pg-accent)]" />
                <h2 className="text-sm font-semibold text-[var(--pg-text)]">局域网群晖网关直连桥接</h2>
              </div>
              <button
                type="button"
                onClick={handleTestBridge}
                disabled={bridgeLoading}
                className="min-h-[38px] rounded-xl bg-[var(--pg-accent)] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[var(--pg-accent-hover)] disabled:opacity-50 whitespace-nowrap"
              >
                {bridgeLoading ? '探测中...' : '同步 /api/status'}
              </button>
            </div>
            <p className="text-xs leading-relaxed text-[var(--pg-text-secondary)]">
              目标接口：<code className="font-mono text-[var(--pg-text)]">http://{config.nasIp}:{config.uiPort}/api/status</code>。当此应用在本地 HTTP 或安卓封装环境运行时，可直接同步群晖真实状态与节点列表。
            </p>
            {bridgeMsg && (
              <div
                className={`rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  bridgeOk
                    ? 'bg-[var(--pg-secure-soft)] text-[var(--pg-secure)]'
                    : 'bg-[var(--pg-elevated)] text-[var(--pg-text-secondary)]'
                }`}
              >
                {bridgeMsg}
              </div>
            )}
          </div>

          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 space-y-3.5">
            <h2 className="text-sm font-semibold text-[var(--pg-text)]">Android / Termux 快捷命令与备份</h2>
            <div className="flex flex-wrap gap-2">
              <CopyButton text={proxyCmds.adbSetProxy} label="ADB 启用代理" />
              <CopyButton text={proxyCmds.adbClearProxy} label="ADB 清除代理" />
              <CopyButton text={proxyCmds.termuxEnv} label="Termux 环境变量" />
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--pg-border)] pt-3.5">
              <DownloadButton
                filename="pixel-gate-android-config.json"
                content={bundleJson}
                label="导出配置 JSON"
              />
              <button
                type="button"
                onClick={() => setImportOpen((v) => !v)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--pg-text)] hover:border-[var(--pg-accent)]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>导入配置 JSON</span>
              </button>
            </div>

            {importFeedback && (
              <p className={`text-xs ${importFeedback.ok ? 'text-[var(--pg-secure)]' : 'text-red-500'}`}>
                {importFeedback.text}
              </p>
            )}

            {importOpen && (
              <div className="space-y-2.5 pt-1">
                <label htmlFor="config-import-json" className="sr-only">粘贴配置 JSON</label>
                <textarea
                  id="config-import-json"
                  rows={5}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder='{"nasIp":"192.168.123.186","httpPort":17890,...}'
                  className="w-full rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 p-3 font-mono text-xs text-[var(--pg-text)] focus:border-[var(--pg-accent)] focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setImportOpen(false)}
                    className="min-h-[36px] rounded-xl px-3 text-xs text-[var(--pg-text-secondary)]"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={handleImportConfig}
                    className="min-h-[36px] rounded-xl bg-[var(--pg-accent)] px-3.5 text-xs font-medium text-white hover:bg-[var(--pg-accent-hover)]"
                  >
                    应用导入
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Embedded Pixel Real-Device Acceptance Checklist */}
      <section className="border-t border-[var(--pg-border)] pt-7">
        <DrillChecklistView nasIp={config.nasIp} httpPort={config.httpPort} />
      </section>
    </div>
  );
}
