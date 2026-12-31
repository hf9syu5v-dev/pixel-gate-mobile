import { useState } from 'react';
import { ARCH_COMPARISON, BUG_LEDGER } from '../data/knowledge';

type SeverityFilter = '全部' | '致命' | '严重' | '中度' | '提醒';

export function ArchitectureView() {
  const [filter, setFilter] = useState<SeverityFilter>('全部');

  const filteredBugs =
    filter === '全部' ? BUG_LEDGER : BUG_LEDGER.filter((item) => item.severity === filter);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 sm:p-6">
        <h2 className="text-xl font-bold tracking-tight text-[var(--pg-text)]">
          架构对比与已知 Bug 台账
        </h2>
        <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[var(--pg-text-secondary)]">
          基于 Throne、warpscout、mihomo 与 psiphon-tunnel-core 资料核查，客观对比三条灾备路线及旧版源码审计出的 11 项问题。
        </p>
      </section>

      <section className="space-y-3">
        <h3 className="text-base font-semibold text-[var(--pg-text)]">三条灾备路线对比</h3>
        <div className="pg-scroll overflow-x-auto rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)]">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--pg-border)] bg-[var(--pg-elevated)]/60 text-xs font-semibold text-[var(--pg-text-secondary)]">
                <th className="w-[150px] px-4 py-3.5">评估维度</th>
                <th className="px-4 py-3.5 text-[var(--pg-text)]">两段式 Pixel-Gate (mihomo + Psiphon)</th>
                <th className="px-4 py-3.5">Throne Headless Docker</th>
                <th className="px-4 py-3.5">独立境外 VPS（商用基准）</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pg-border)] text-xs leading-relaxed text-[var(--pg-text-secondary)]">
              {ARCH_COMPARISON.map((row) => (
                <tr key={row.dimension} className="align-top hover:bg-[var(--pg-elevated)]/30">
                  <td className="px-4 py-3.5 font-semibold text-[var(--pg-text)]">{row.dimension}</td>
                  <td className="px-4 py-3.5 text-[var(--pg-text)]">{row.pixelGate}</td>
                  <td className="px-4 py-3.5">{row.throneDocker}</td>
                  <td className="px-4 py-3.5">{row.ownVps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-[var(--pg-text)]">
            旧版 install.sh 审计台账（{filteredBugs.length} 项）
          </h3>

          <div className="flex flex-wrap items-center gap-1 rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)] p-1" role="group" aria-label="按严重级别筛选">
            {(['全部', '致命', '严重', '中度', '提醒'] as SeverityFilter[]).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setFilter(sev)}
                className={`min-h-[32px] whitespace-nowrap shrink-0 rounded-xl px-2.5 py-1 text-xs font-medium transition-colors ${
                  filter === sev
                    ? 'bg-[var(--pg-accent)] text-white'
                    : 'text-[var(--pg-text-secondary)] hover:text-[var(--pg-text)]'
                }`}
              >
                {sev}
              </button>
            ))}
          </div>
        </div>

        <div className="pg-scroll overflow-x-auto rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)]">
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--pg-border)] bg-[var(--pg-elevated)]/60 font-semibold text-[var(--pg-text-secondary)]">
                <th className="w-[72px] px-4 py-3.5">级别</th>
                <th className="w-[140px] px-4 py-3.5">位置</th>
                <th className="w-[220px] px-4 py-3.5">问题</th>
                <th className="px-4 py-3.5">原因与修正方式</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--pg-border)] leading-relaxed text-[var(--pg-text-secondary)]">
              {filteredBugs.map((bug) => {
                const sevColor =
                  bug.severity === '致命'
                    ? 'font-semibold text-red-500'
                    : bug.severity === '严重'
                      ? 'font-semibold text-amber-500'
                      : bug.severity === '中度'
                        ? 'font-medium text-[var(--pg-text)]'
                        : 'text-[var(--pg-text-muted)]';
                return (
                  <tr key={bug.id} className="align-top hover:bg-[var(--pg-elevated)]/30">
                    <td className={`whitespace-nowrap px-4 py-3.5 ${sevColor}`}>{bug.severity}</td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[var(--pg-text-muted)]">{bug.location}</td>
                    <td className="px-4 py-3.5 font-semibold text-[var(--pg-text)]">{bug.title}</td>
                    <td className="space-y-1 px-4 py-3.5">
                      <p>{bug.cause}</p>
                      <p className="text-[var(--pg-text-muted)]">修正：{bug.resolution}</p>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
