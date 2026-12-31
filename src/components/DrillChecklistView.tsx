import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { DRILL_STEPS } from '../data/knowledge';
import { CopyButton } from './CopyButton';

const STORAGE_KEY_CHECKS = 'pixel-gate-drill-checks-v1';
const STORAGE_KEY_NOTES = 'pixel-gate-drill-notes-v1';

export function DrillChecklistView({ nasIp, httpPort }: { nasIp: string; httpPort: number }) {
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY_CHECKS);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [notes, setNotes] = useState<string>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY_NOTES) ?? '';
    } catch {
      return '';
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_CHECKS, JSON.stringify(checkedIds));
    } catch {
      // ignore storage quota errors
    }
  }, [checkedIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY_NOTES, notes);
    } catch {
      // ignore storage quota errors
    }
  }, [notes]);

  const toggle = (id: string) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const resetAll = () => {
    setCheckedIds([]);
    setNotes('');
  };

  const completed = checkedIds.length;
  const total = DRILL_STEPS.length;
  const percent = Math.round((completed / total) * 100);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-[var(--pg-text)]">
            Pixel 实机验收演练清单
          </h2>
          <p className="mt-0.5 text-xs text-[var(--pg-text-secondary)]">
            勾选进度与实测备注自动保存在本地。需 Pixel 7 及更新机型，演练目标：{nasIp}:{httpPort}。
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="text-right tabular-nums">
            <div className="font-mono text-base font-bold text-[var(--pg-text)]">
              {completed} / {total} ({percent}%)
            </div>
            <div className="text-[11px] text-[var(--pg-text-muted)]">验收进度</div>
          </div>
          <button
            type="button"
            onClick={resetAll}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--pg-text)] hover:border-[var(--pg-accent)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>重置进度</span>
          </button>
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--pg-elevated)]">
        <div
          className="h-full origin-left rounded-full bg-[var(--pg-secure)] transition-transform duration-200"
          style={{ transform: `scaleX(${percent / 100})` }}
        />
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="divide-y divide-[var(--pg-border)] rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] xl:col-span-8">
          {DRILL_STEPS.map((step, index) => {
            const done = checkedIds.includes(step.id);
            const resolvedCmd = step.command
              ?.replace(/192\.168\.123\.186/g, nasIp)
              .replace(/17890/g, String(httpPort));

            return (
              <div key={step.id} className="p-5">
                <div className="flex items-start gap-3">
                  <input
                    id={`drill-${step.id}`}
                    type="checkbox"
                    checked={done}
                    onChange={() => toggle(step.id)}
                    className="mt-1 h-4 w-4 shrink-0 cursor-pointer accent-[#6d4aff]"
                  />
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor={`drill-${step.id}`}
                      className={`block cursor-pointer text-sm font-semibold ${
                        done ? 'text-[var(--pg-text-muted)] line-through' : 'text-[var(--pg-text)]'
                      }`}
                    >
                      0{index + 1}. {step.title}
                    </label>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--pg-text-secondary)]">
                      {step.detail.replace(/192\.168\.123\.186:17890/g, `${nasIp}:${httpPort}`)}
                    </p>

                    {resolvedCmd && (
                      <div className="mt-3 flex flex-col gap-2.5 rounded-2xl bg-[#0f0e16] p-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
                        <code className="min-w-0 break-all font-mono text-[11px] leading-relaxed text-[#e6e3f2]">
                          {resolvedCmd}
                        </code>
                        <CopyButton
                          text={resolvedCmd}
                          label="复制"
                          className="self-end border-[#302d40] bg-[#1c1b24] text-[#f3f1fa] hover:border-[#7c5cff] sm:self-start"
                          ariaLabel={`复制步骤 ${index + 1} 命令`}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="space-y-4 xl:col-span-4">
          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
            <label htmlFor="drill-notes" className="block text-sm font-semibold text-[var(--pg-text)]">
              演练实测记录
            </label>
            <p className="mt-1 text-xs text-[var(--pg-text-muted)]">
              记录本次 Psiphon 出口国家、WARP 节点（如 US EWR / SIN）与 Pixel 连接结果。
            </p>
            <textarea
              id="drill-notes"
              rows={9}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="例如：&#10;- 2026-12-30 关闭 sing-box 测试&#10;- Exit country: SG&#10;- WARP line: masque-h2-14&#10;- Pixel VPN by Google: 已连接"
              className="mt-3 w-full rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 p-3 font-mono text-xs leading-relaxed text-[var(--pg-text)] placeholder:text-[var(--pg-text-muted)] focus:border-[var(--pg-accent)] focus:outline-none"
            />
          </div>

          <div className="space-y-2 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 text-xs leading-relaxed text-[var(--pg-text-secondary)]">
            <h3 className="text-sm font-semibold text-[var(--pg-text)]">已知物理边界</h3>
            <p>
              Android 手动 HTTP 代理仅负责协助控制面通过地区校验；如果当地运营商同时封锁 Google VPN 隧道端口（1849/TCP、2153/UDP 或 TCP），任何前置代理都无法接通。
            </p>
            <p>
              代理本身无密码，切勿在路由器上将 {httpPort} 或 17891 映射至公网。
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
