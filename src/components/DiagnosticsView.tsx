import { useMemo, useState } from 'react';
import { AlertCircle, AlertTriangle, ArrowRight, CheckCircle2, Trash2 } from 'lucide-react';
import type { FixFlags } from '../types/gateway';
import { PRESET_LOGS, analyzeLogs, getDiagnosticCommands } from '../utils/logAnalyzer';
import { CopyButton } from './CopyButton';

interface DiagnosticsViewProps {
  nasIp: string;
  httpPort: number;
  onJumpToTab: (
    tab: 'diagnostics' | 'nodes' | 'scripts' | 'endpoints' | 'architecture' | 'drill',
    recommendedFix?: keyof FixFlags
  ) => void;
}

export function DiagnosticsView({ nasIp, httpPort, onJumpToTab }: DiagnosticsViewProps) {
  const [logText, setLogText] = useState(PRESET_LOGS[0].content);
  const [activePreset, setActivePreset] = useState<string>(PRESET_LOGS[0].id);

  const result = useMemo(() => analyzeLogs(logText, nasIp, httpPort), [logText, nasIp, httpPort]);
  const commands = useMemo(() => getDiagnosticCommands(nasIp, httpPort), [nasIp, httpPort]);

  const handleLoadPreset = (id: string, content: string) => {
    setActivePreset(id);
    setLogText(content);
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 sm:p-6">
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-[var(--pg-text)]">排障诊断台</h2>
          <p className="text-xs leading-relaxed text-[var(--pg-text-secondary)] text-pretty">
            当前处于安装第 {result.detectedStep ?? '—'} 步 · 纯本地解析，不直接连接内网群晖 {nasIp}。粘贴 SSH 输出、status.txt、psiphon.log 或 gate-warp 日志即可定位根因。
          </p>
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-[var(--pg-border)] pt-4 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-[var(--pg-text-muted)]">WARP 实测响应</dt>
            <dd className="mt-1 font-mono text-lg font-bold text-[var(--pg-text)] tabular-nums">
              {result.warpOkCount !== null
                ? `${result.warpOkCount} 条`
                : result.warpLineCount !== null
                  ? `${result.warpLineCount} 条`
                  : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--pg-text-muted)]">延迟区间 / 出口</dt>
            <dd className="mt-1 font-mono text-lg font-bold text-[var(--pg-text)] tabular-nums">
              {result.warpLatencyRange
                ? result.warpLatencyRange
                : result.warpExitLoc
                  ? `loc=${result.warpExitLoc}`
                  : result.detectedNodes[0] ?? '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--pg-text-muted)]">Pixel 入口 (:{httpPort})</dt>
            <dd className="mt-1 font-mono text-lg font-bold text-[var(--pg-text)] tabular-nums">
              {result.proxyHttpCode ? `HTTP ${result.proxyHttpCode}` : result.stateValue ?? '待测'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[var(--pg-text-muted)]">命中问题数</dt>
            <dd className="mt-1 font-mono text-lg font-bold text-[var(--pg-text)] tabular-nums">
              {result.issues.filter((i) => i.severity !== 'info').length} 项
            </dd>
          </div>
        </dl>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-7">
          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-[var(--pg-border)] px-5 py-3.5">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="日志样本切换">
                {PRESET_LOGS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleLoadPreset(preset.id, preset.content)}
                    className={`min-h-[34px] whitespace-nowrap shrink-0 rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                      activePreset === preset.id
                        ? 'bg-[var(--pg-accent)] text-white'
                        : 'bg-[var(--pg-elevated)] text-[var(--pg-text-secondary)] hover:text-[var(--pg-text)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setActivePreset('');
                  setLogText('');
                }}
                aria-label="清空日志输入"
                className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap shrink-0 px-2 text-xs font-medium text-[var(--pg-text-muted)] hover:text-[var(--pg-text)]"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>清空</span>
              </button>
            </div>

            <div className="p-5">
              <label htmlFor="log-input" className="block text-xs font-medium text-[var(--pg-text-secondary)]">
                粘贴群晖终端输出或日志内容
              </label>
              <textarea
                id="log-input"
                value={logText}
                onChange={(e) => {
                  setActivePreset('');
                  setLogText(e.target.value);
                }}
                rows={9}
                spellCheck={false}
                placeholder="在此粘贴 install.sh 输出、status.txt、psiphon.log 或 docker logs gate-warp..."
                className="pg-scroll mt-2 w-full rounded-2xl border border-[var(--pg-border)] bg-[#0f0e16] p-3.5 font-mono text-xs leading-relaxed text-[#e6e3f2] placeholder:text-[#7f7999] focus:border-[var(--pg-accent)] focus:outline-none"
              />
              {result.detectedEndpoints.length > 0 && (
                <p className="mt-2.5 text-xs text-[var(--pg-text-muted)]">
                  已提取端点：<span className="font-mono text-[var(--pg-text)]">{result.detectedEndpoints.join(' · ')}</span>
                </p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-[var(--pg-text)]">诊断结论</h3>
              <span className="text-xs text-[var(--pg-text-secondary)]">{result.summaryHeadline}</span>
            </div>

            {result.issues.length === 0 ? (
              <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-6 text-sm text-[var(--pg-text-secondary)]">
                尚未匹配到已知故障模式。你可以点击上方样本体验，或把群晖上的完整日志粘贴进来继续排查。
              </div>
            ) : (
              <div className="divide-y divide-[var(--pg-border)] rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)]">
                {result.issues.map((issue) => {
                  const Icon =
                    issue.severity === 'fatal'
                      ? AlertCircle
                      : issue.severity === 'warn'
                        ? AlertTriangle
                        : CheckCircle2;
                  const tone =
                    issue.severity === 'fatal'
                      ? 'text-red-500'
                      : issue.severity === 'warn'
                        ? 'text-amber-500'
                        : 'text-[var(--pg-secure)]';
                  const labelText =
                    issue.severity === 'fatal' ? '严重故障' : issue.severity === 'warn' ? '需关注' : '正常';

                  return (
                    <article key={issue.id} className="p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone}`} />
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--pg-text-muted)]">
                              <span className={`font-semibold ${tone}`}>{labelText}</span>
                              {issue.evidence[0] && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">第 {issue.evidence[0].lineNumber} 行</span>
                                </>
                              )}
                            </div>
                            <h4 className="mt-1 text-sm font-semibold text-[var(--pg-text)]">{issue.title}</h4>
                          </div>
                        </div>

                        {issue.suggestedTab && issue.suggestedTab !== 'diagnostics' && (
                          <button
                            type="button"
                            onClick={() => onJumpToTab(issue.suggestedTab!, issue.recommendedFix)}
                            className="inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap shrink-0 text-xs font-medium text-[var(--pg-accent)] hover:underline"
                          >
                            <span>
                              {issue.suggestedTab === 'scripts'
                                ? '前往脚本修复'
                                : issue.suggestedTab === 'endpoints'
                                  ? '打开端点沙盒'
                                  : issue.suggestedTab === 'drill'
                                    ? '打开验收清单'
                                    : '查看架构说明'}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <p className="mt-2.5 text-xs leading-relaxed text-[var(--pg-text-secondary)]">
                        {issue.summary}
                      </p>

                      {issue.evidence.length > 0 && (
                        <pre className="pg-scroll mt-3 overflow-x-auto rounded-xl bg-[#0f0e16] px-3 py-2 font-mono text-[11px] leading-relaxed text-[#cfcbe0]">
                          {issue.evidence.map((ev) => `${String(ev.lineNumber).padStart(3, ' ')} | ${ev.text}`).join('\n')}
                        </pre>
                      )}

                      <ul className="mt-3 space-y-1 text-xs leading-relaxed text-[var(--pg-text-secondary)]">
                        {issue.actions.map((act, idx) => (
                          <li key={idx} className="flex gap-2">
                            <span className="font-mono text-[var(--pg-text-muted)]">{idx + 1}.</span>
                            <span>{act}</span>
                          </li>
                        ))}
                      </ul>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <aside className="space-y-4 xl:col-span-5">
          <div>
            <h3 className="text-base font-semibold text-[var(--pg-text)]">群晖只读排查命令</h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--pg-text-muted)]">
              在 MobaXterm / SSH 窗口执行。先查清卡在 WARP 层还是 Psiphon 层，不要盲目 Ctrl+C 重跑。
            </p>
          </div>

          <div className="divide-y divide-[var(--pg-border)] rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)]">
            {commands.map((cmd) => (
              <div key={cmd.id} className="p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-semibold text-[var(--pg-text)]">{cmd.label}</h4>
                    <p className="mt-0.5 text-xs text-[var(--pg-text-muted)]">{cmd.note}</p>
                  </div>
                  <CopyButton text={cmd.command} ariaLabel={`复制命令：${cmd.label}`} />
                </div>
                <pre className="pg-scroll mt-3 overflow-x-auto whitespace-pre rounded-2xl bg-[#0f0e16] p-3.5 font-mono text-[11px] leading-relaxed text-[#e6e3f2]">
                  {cmd.command}
                </pre>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
