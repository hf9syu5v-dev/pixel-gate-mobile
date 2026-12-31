import { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  SAMPLE_WARPSCOUT_JSON,
  compareEndpointExtraction,
  generateMihomoYaml,
} from '../utils/endpointParser';
import { CopyButton, DownloadButton } from './CopyButton';

const SPARSE_TORN_SAMPLE = `{
  "protocol": "masque",
  "picks": [],
  "working": [
    { "endpoint": "[2606:4700:d0::a29f:c001]:2408", "colo": "SIN" }
  ],
  "torn": [
    { "endpoint": "162.159.192.99:500", "reason": "dpi-rst" },
    { "endpoint": "162.159.193.77:2408", "reason": "timeout" },
    { "endpoint": "162.159.198.9:1701", "reason": "packet-drop" }
  ]
}`;

export function EndpointLabView() {
  const [rawJson, setRawJson] = useState(SAMPLE_WARPSCOUT_JSON);
  const [protocolTag, setProtocolTag] = useState<'masque' | 'masque-h2' | 'wg' | 'awg'>('masque');
  const [enforceCidr32, setEnforceCidr32] = useState(true);
  const [quoteHosts, setQuoteHosts] = useState(true);

  const comparison = useMemo(() => compareEndpointExtraction(rawJson, 4), [rawJson]);
  const yamlOutput = useMemo(
    () =>
      generateMihomoYaml(comparison.fixedOutput, {
        protocolTag,
        enforceCidr32,
        quoteHosts,
      }),
    [comparison.fixedOutput, protocolTag, enforceCidr32, quoteHosts]
  );

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 sm:p-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[var(--pg-text)]">
            端点提取与 YAML 验证沙盒
          </h2>
          <p className="mt-1 text-xs text-[var(--pg-text-secondary)]">
            模拟验证 install.sh 内嵌的纯 POSIX awk 提取逻辑，直观对比旧版 grep 误抓 torn 节点与 IPv6 方括号问题。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setRawJson(SAMPLE_WARPSCOUT_JSON)}
            className="min-h-[38px] whitespace-nowrap shrink-0 rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--pg-text)] hover:border-[var(--pg-accent)]"
          >
            标准样本 (含 IPv6)
          </button>
          <button
            type="button"
            onClick={() => setRawJson(SPARSE_TORN_SAMPLE)}
            className="min-h-[38px] whitespace-nowrap shrink-0 rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--pg-text)] hover:border-[var(--pg-accent)]"
          >
            稀疏样本 (触发 torn 污染)
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="space-y-5 xl:col-span-5">
          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="warpscout-json" className="text-sm font-semibold text-[var(--pg-text)]">
                warpscout scan -json 输入
              </label>
              <span className="text-xs text-[var(--pg-text-muted)]">
                {comparison.validJson ? 'JSON 有效' : '待修正 JSON'}
              </span>
            </div>
            <textarea
              id="warpscout-json"
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
              rows={14}
              spellCheck={false}
              className="pg-scroll mt-3 w-full rounded-2xl border border-[var(--pg-border)] bg-[#0f0e16] p-3.5 font-mono text-xs leading-relaxed text-[#e6e3f2] focus:border-[var(--pg-accent)] focus:outline-none"
            />
            {comparison.error && (
              <p className="mt-2 text-xs text-red-500">{comparison.error}</p>
            )}
          </div>

          <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5 space-y-3.5">
            <h3 className="text-sm font-semibold text-[var(--pg-text)]">YAML 生成选项</h3>
            <div>
              <label htmlFor="proto-tag" className="block text-xs font-medium text-[var(--pg-text-secondary)]">
                协议标签
              </label>
              <select
                id="proto-tag"
                value={protocolTag}
                onChange={(e) => setProtocolTag(e.target.value as typeof protocolTag)}
                className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/70 px-3 text-xs text-[var(--pg-text)]"
              >
                <option value="masque">masque</option>
                <option value="masque-h2">masque-h2</option>
                <option value="wg">wg</option>
                <option value="awg">awg</option>
              </select>
            </div>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--pg-text-secondary)]">
              <input
                type="checkbox"
                checked={enforceCidr32}
                onChange={(e) => setEnforceCidr32(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#6d4aff]"
              />
              <span>为 ip 字段自动补齐 /32 CIDR</span>
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--pg-text-secondary)]">
              <input
                type="checkbox"
                checked={quoteHosts}
                onChange={(e) => setQuoteHosts(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#6d4aff]"
              />
              <span>双引号包裹 server 地址（防 IPv6 冒号异常）</span>
            </label>
          </div>
        </div>

        <div className="space-y-5 xl:col-span-7">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--pg-text)]">旧版 grep 结果</h3>
                <span className="font-mono text-xs text-red-500 tabular-nums">
                  污染 {comparison.contaminatedCount} · 括号错 {comparison.brokenIpv6Count}
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--pg-text-muted)]">
                未区分 picks / working / torn，且保留 []。
              </p>

              <ul className="mt-4 divide-y divide-[var(--pg-border)] text-xs">
                {comparison.legacyOutput.length === 0 ? (
                  <li className="py-3 text-[var(--pg-text-muted)]">未匹配到节点</li>
                ) : (
                  comparison.legacyOutput.map((ep, idx) => {
                    const isBad = ep.sourceBucket === 'torn' || ep.host.includes('[') || ep.host.includes(']');
                    return (
                      <li key={idx} className="flex items-start justify-between gap-2 py-2.5 font-mono">
                        <span className="min-w-0 break-all text-[var(--pg-text)]">
                          {ep.host}:{ep.port}
                        </span>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 font-sans text-[11px] ${
                            isBad ? 'font-semibold text-red-500' : 'text-[var(--pg-text-muted)]'
                          }`}
                        >
                          {isBad && <AlertCircle className="h-3 w-3" />}
                          {ep.sourceBucket}
                        </span>
                      </li>
                    );
                  })
                )}
              </ul>
            </div>

            <div className="rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--pg-text)]">新版 awk 状态机</h3>
                <span className="font-mono text-xs text-[var(--pg-secure)] tabular-nums">
                  有效 {comparison.fixedOutput.length} · 已去重
                </span>
              </div>
              <p className="mt-1 text-xs text-[var(--pg-text-muted)]">
                仅提取 working，自动剔除 torn 并剥离 []。
              </p>

              <ul className="mt-4 divide-y divide-[var(--pg-border)] text-xs">
                {comparison.fixedOutput.length === 0 ? (
                  <li className="py-3 text-[var(--pg-text-muted)]">working 为空，将安全跳过</li>
                ) : (
                  comparison.fixedOutput.map((ep, idx) => (
                    <li key={idx} className="flex items-start justify-between gap-2 py-2.5 font-mono">
                      <span className="min-w-0 break-all text-[var(--pg-text)]">
                        {ep.host}:{ep.port}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-sans text-[11px] font-semibold text-[var(--pg-secure)]">
                        <CheckCircle2 className="h-3 w-3" />
                        working{ep.isIpv6 ? ' · IPv6' : ''}
                      </span>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-[var(--pg-border)] bg-[var(--pg-surface)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--pg-border)] px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-[var(--pg-text)]">生成的 mihomo YAML 片段</h3>
                <p className="text-xs text-[var(--pg-text-muted)]">仅使用新版提取的干净 working 节点</p>
              </div>
              <div className="flex items-center gap-2">
                <CopyButton text={yamlOutput} label="复制 YAML" />
                <DownloadButton filename={`warp-${protocolTag}.yaml`} content={yamlOutput} label="下载 YAML" />
              </div>
            </div>
            <pre className="pg-scroll max-h-[380px] overflow-auto bg-[#0f0e16] p-4 font-mono text-xs leading-relaxed text-[#e6e3f2]">
              {yamlOutput}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
