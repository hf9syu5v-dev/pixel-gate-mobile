import type { DiagnosisIssue, LogAnalysisResult, LogEvidence } from '../types/gateway';

export const PRESET_LOGS: { id: string; label: string; description: string; content: string }[] = [
  {
    id: 'current-real-nas',
    label: '群晖实测日志（最新）',
    description: '已抓到 EXIT_RC=127（glibc 版 Psiphon 在 Alpine 容器下无法执行）；20/21 WARP 线路已通（US EWR 套娃），WG/AWG 报 MTU message too long',
    content: `== WARNING: direct IP equals proxy IP (185.190.56.141)!
== WARNING: NAS default route appears to go through the main VPN (TUN/global mode).
== 1/5 components (main VPN at 192.168.123.186:1080: socks5h://192.168.123.186:1080)
  node: US EWR (162.159.198.1:8443)
masque config for 162.159.198.2:1701 written to /d/warp/template-masque.yaml
configuration file /d/warp/config.new test is successful
21 WARP lines configured
== 5/5 end-to-end check (up to 10 minutes)
STATE: DOWN
Exit country: none (requested AUTO)
WARP line: masque-h2-14
2026-12-30 01:18:30 region GB: psiphon exited early (saved psiphon.last.log)
2026-12-30 01:18:40 region AUTO: psiphon exited early (saved psiphon.last.log)
--- psiphon.last.log ---
--- psiphon.log ---
-rwxr-xr-x  1 root root  11M Dec 30 08:31 /volume1/docker/pixel-gate/data/bin/psiphon
NO_TIMEOUT_RC=127
Error response from daemon: Get "https://registry-1.docker.io/v2/": proxyconnect tcp: dial tcp 192.168.123.186:7890: connect: connection refused
--- gate-warp logs ---
level=error msg="[WG](wg-5) peer(bmXO…fgyo) - Failed to send data packets: write udp 172.31.250.10:44617->8.34.146.176:2408: write: message too long"
level=error msg="[WG](awg-8) peer(bmXO…fgyo) - Failed to send data packets: write udp 172.31.250.10:40329->8.39.125.19:2408: write: message too long"
{"awg-10":746,"awg-7":972,"awg-8":742,"awg-9":1503,"masque-17":758,"masque-18":761,"masque-19":969,"masque-20":764,"masque-21":768,"masque-h2-11":767,"masque-h2-12":765,"masque-h2-13":1013,"masque-h2-14":762,"masque-h2-15":758,"masque-h2-16":995,"wg-1":731,"wg-2":735,"wg-3":961,"wg-4":979,"wg-5":758}
ip=104.28.236.175
colo=EWR
loc=US
warp=on
HTTP 000`,
  },
  {
    id: 'psiphon-crash',
    label: 'Psiphon 证书 / 上游拒绝',
    description: '典型症状：服务端列表失效或上游 SOCKS5 拒绝连接',
    content: `STATE: CONNECTING
region SG: psiphon exited early (saved psiphon.last.log)
--- last crashed psiphon log
{"noticeType":"Alert","data":{"message":"failed to fetch remote server list: x509: certificate signed by unknown authority"}}
{"noticeType":"Alert","data":{"message":"connection refused 172.31.250.10:1080"}}
{"noticeType":"ConnectingServer","data":{"protocol":"FRONTED-MEEK-OSSH"}}
region JP: no connection
all regions failed, retrying in 2 min`,
  },
  {
    id: 'warp-timeout-ipv6',
    label: 'WARP 超时 / IPv6 语法错',
    description: '典型症状：torn 节点混入、YAML 解析报错',
    content: `== WARNING: direct IP equals proxy IP (104.28.200.12)!
time="2026-12-30T01:02:10Z" level=fatal msg="parse config error: yaml: unmarshal errors: cannot unmarshal !!seq into string [2606:4700:d0::a29f:c001]"
WARP line test: {"message":"Timeout"}
STATE: DOWN`,
  },
];

function collectMatches(lines: string[], regex: RegExp, max = 4): LogEvidence[] {
  const hits: LogEvidence[] = [];
  for (let i = 0; i < lines.length; i++) {
    if (regex.test(lines[i])) {
      hits.push({ lineNumber: i + 1, text: lines[i].trim().slice(0, 140) });
      if (hits.length >= max) break;
    }
  }
  return hits;
}

export function getDiagnosticCommands(nasIp = '192.168.123.186', httpPort = 17890) {
  return [
    {
      id: 'fix-psiphon-alpine',
      label: '经 crane 绕开失效 7890 代理并替换为 Alpine 版 Psiphon',
      note: '先用真实 rc=$? 确认旧二进制报 127，再用 crane 走 1080（失败自动直连）拉取镜像导入，避免 Docker 守护进程卡在失效的 7890 代理',
      command: `S=/volume1/docker/pixel-gate/data
ARCH=amd64; C=x86_64
if [ ! -x "$S/bin/crane" ]; then
  curl -fL --retry 3 -m 120 -x socks5h://192.168.123.186:1080 -o "$S/bin/crane.tgz" "https://github.com/google/go-containerregistry/releases/latest/download/go-containerregistry_Linux_$C.tar.gz" \\
    || curl -fL --retry 3 -m 120 -o "$S/bin/crane.tgz" "https://github.com/google/go-containerregistry/releases/latest/download/go-containerregistry_Linux_$C.tar.gz"
  tar xzf "$S/bin/crane.tgz" -C "$S/bin" crane && chmod +x "$S/bin/crane"
fi
HTTPS_PROXY=socks5://192.168.123.186:1080 HTTP_PROXY=socks5://192.168.123.186:1080 "$S/bin/crane" pull --platform linux/$ARCH swarupsengupta2007/psiphon:latest "$S/bin/img.tar" \\
  || "$S/bin/crane" pull --platform linux/$ARCH swarupsengupta2007/psiphon:latest "$S/bin/img.tar"
docker load -i "$S/bin/img.tar" && rm -f "$S/bin/img.tar"
c=$(docker create --platform linux/$ARCH swarupsengupta2007/psiphon:latest) && \\
  docker cp "$c:/usr/local/bin/psiphon" "$S/bin/psiphon.new" && \\
  docker rm "$c" >/dev/null && \\
  mv "$S/bin/psiphon.new" "$S/bin/psiphon" && chmod +x "$S/bin/psiphon"
docker run --rm -u 0 -v "$S:/d" --entrypoint sh curlimages/curl:latest -c '/d/bin/psiphon -h >/tmp/h 2>&1; rc=$?; head -n 5 /tmp/h; echo "NEW_RC=$rc"'
docker restart gate-exit`,
    },
    {
      id: 'check-psiphon-json',
      label: '核对 psiphon.json 与数据目录权限',
      note: '排除 JSON 语法错误或 EmitDiagnosticNotices 缺失导致无声退出',
      command: `head -n 30 /volume1/docker/pixel-gate/data/psiphon.json
echo "--- psiphon-data ---"
ls -la /volume1/docker/pixel-gate/data/psiphon-data`,
    },
    {
      id: 'warp-delay',
      label: '单独实测 gate-warp 延迟与出口',
      note: '验证关闭 sing-box 后，WARP 是否真能直连出海（非 185.190.56.141 套娃）',
      command: `SECRET=$(cat /volume1/docker/pixel-gate/data/secret)
docker run --rm --network pixelgate curlimages/curl:latest -s -m 25 \\
  -H "Authorization: Bearer $SECRET" \\
  "http://172.31.250.10:9090/group/WARP/delay?timeout=5000&url=https://www.gstatic.com/generate_204"
echo
docker run --rm --network pixelgate curlimages/curl:latest -s -m 15 \\
  -x socks5h://172.31.250.10:1080 https://www.cloudflare.com/cdn-cgi/trace | grep -E 'ip|loc|colo|warp'`,
    },
    {
      id: 'exit-verify',
      label: '实测 Pixel 代理入口 (17890)',
      note: '与手机 Wi-Fi 代理完全一致的请求路径，HTTP 204 才算真正就绪',
      command: `curl -s -m 15 -x http://${nasIp}:${httpPort} https://www.cloudflare.com/cdn-cgi/trace | grep -E 'ip|loc|colo|warp'
curl -s -m 15 -o /dev/null -w 'HTTP %{http_code}\\n' -x http://${nasIp}:${httpPort} https://www.google.com/generate_204`,
    },
  ];
}

export function analyzeLogs(rawText: string, nasIp = '192.168.123.186', httpPort = 17890): LogAnalysisResult {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const issues: DiagnosisIssue[] = [];

  let detectedStep: number | null = null;
  for (const line of lines) {
    const m = /==\s*([1-5])\/5/.exec(line);
    if (m) detectedStep = Number(m[1]);
  }

  const warpCountMatch = /(\d+)\s+WARP\s+lines\s+configured/i.exec(rawText);
  const warpLineCount = warpCountMatch ? Number(warpCountMatch[1]) : null;

  // Parse WARP delay JSON e.g. {"awg-10":746,"masque-h2-14":762,...}
  let warpOkCount: number | null = null;
  let warpLatencyRange: string | null = null;
  const delayLine = lines.find((l) => /^\s*\{"(?:wg|awg|masque)[^}]+\}\s*$/.test(l) && !/Timeout/i.test(l));
  if (delayLine) {
    try {
      const obj = JSON.parse(delayLine.trim()) as Record<string, unknown>;
      const vals = Object.values(obj).filter((v): v is number => typeof v === 'number' && v > 0);
      if (vals.length > 0) {
        warpOkCount = vals.length;
        const min = Math.min(...vals);
        const max = Math.max(...vals);
        warpLatencyRange = `${min}–${max} ms`;
      }
    } catch {
      // ignore malformed JSON
    }
  }

  const warpLocMatch = /^loc=([A-Z]{2})$/m.exec(rawText);
  const warpExitLoc = warpLocMatch ? warpLocMatch[1] : null;
  const httpCodeMatch = /^HTTP\s+(\d{3})$/m.exec(rawText);
  const proxyHttpCode = httpCodeMatch ? httpCodeMatch[1] : null;

  const detectedNodes = Array.from(
    new Set(Array.from(rawText.matchAll(/node:\s*([A-Z]{2}\s+[A-Z]{3})/g)).map((m) => m[1]))
  );
  const detectedEndpoints = Array.from(
    new Set(Array.from(rawText.matchAll(/(\d{1,3}(?:\.\d{1,3}){3}:\d{2,5})/g)).map((m) => m[1]))
  ).slice(0, 8);

  let progressDots = 0;
  for (const line of lines) {
    const trimmed = line.trim();
    if (/^\.{5,}$/.test(trimmed)) progressDots += trimmed.length;
  }

  const stateMatch = /^STATE:\s*(.+)$/m.exec(rawText);
  const stateValue = stateMatch ? stateMatch[1].trim() : null;
  const locMatch = /Exit country:\s*([A-Z]{2}|none)/i.exec(rawText);
  const exitCountry = locMatch ? locMatch[1].toUpperCase() : null;

  // Detect confirmed EXIT_RC=127 (glibc psiphon binary running in Alpine/musl container)
  const rc127Hits = collectMatches(lines, /(?:EXIT_RC|NEW_RC|NO_TIMEOUT_RC|rc)\s*=\s*127\b/i);
  const hasPsiphonEarly = /psiphon exited early/i.test(rawText);
  const emptyLastLog =
    /---\s*psiphon\.last\.log\s*---\s*\n\s*(?:---\s*psiphon\.log|root@|$)/m.test(rawText);
  if (rc127Hits.length > 0) {
    issues.push({
      id: 'psiphon-rc-127',
      severity: 'fatal',
      title: 'Psiphon 退出码 127（glibc 二进制与 Alpine 容器不兼容）',
      summary:
        'curlimages/curl:latest 基于 Alpine (musl)，缺少 GNU 动态链接器 /lib64/ld-linux-x86-64.so.2；旧脚本在 amd64 下下载的 psiphon-tunnel-core-x86_64 无法在容器内 execve，导致 0 字节瞬退。',
      evidence: rc127Hits,
      actions: [
        '直接复制右侧「一键核验并替换为 Alpine 版 Psiphon」，从 swarupsengupta2007/psiphon:latest 提取 Alpine 兼容版二进制并重启 gate-exit。',
        '前往「脚本生成器」获取新版 install.sh（已统一改用多架构 Alpine 镜像并加入 Step 1/5 可执行性预检）。',
      ],
      recommendedFix: 'fastCrashCapture',
      suggestedTab: 'scripts',
    });
  } else if (hasPsiphonEarly && emptyLastLog) {
    issues.push({
      id: 'psiphon-silent-exit',
      severity: 'fatal',
      title: 'Psiphon 静默秒退（psiphon.last.log 为 0 字节）',
      summary:
        'gate-warp 已实测连通，但 psiphon 在启动后不到 10 秒即退出且未写任何 stdout/stderr 日志。旧版脚本未开启 EmitDiagnosticNotices 且未记录退出码 rc，导致 [ -s psiphon.last.log ] 无法触发、白等 10 分钟。',
      evidence: collectMatches(lines, /psiphon exited early|---\s*psiphon\.last\.log|---\s*psiphon\.log/),
      actions: [
        '立即在 SSH 执行右侧「一键核验并替换为 Alpine 版 Psiphon」，先确认不加 timeout 的真实退出码。',
        '前往「脚本生成器」下载新版 install.sh（已开启 EmitDiagnosticNotices: true 并强制写入 rc=$rc）。',
      ],
      recommendedFix: 'fastCrashCapture',
      suggestedTab: 'scripts',
    });
  } else if (hasPsiphonEarly || /no connection|all regions failed/i.test(rawText)) {
    issues.push({
      id: 'psiphon-exit',
      severity: 'fatal',
      title: 'Psiphon 出口层未能在指定地区建立隧道',
      summary: '出口层已尝试连接但失败或提前退出。建议区分是二进制退出码异常、参数/证书报错，还是上游通道被阻断。',
      evidence: collectMatches(lines, /psiphon exited early|no connection|all regions failed/i),
      actions: [
        '运行右侧「一键核验并替换为 Alpine 版 Psiphon」确认容器内真实报错。',
        '在脚本生成器中确保已开启「秒退即捕 + 退出码 rc + 诊断通知」。',
      ],
      recommendedFix: 'fastCrashCapture',
      suggestedTab: 'scripts',
    });
  }

  // Real finding: Synology Docker daemon stale proxy (e.g. 192.168.123.186:7890 connection refused)
  const dockerProxyHits = collectMatches(lines, /proxyconnect tcp: dial tcp .+ connection refused/i);
  if (dockerProxyHits.length > 0) {
    issues.push({
      id: 'docker-proxy-refused',
      severity: 'fatal',
      title: '群晖 Docker 守护进程残留了失效代理（connection refused）',
      summary:
        'Container Manager / Docker daemon 正尝试通过旧代理地址拉取镜像，所以 docker pull 直接报错失败；与你的主力 1080 代理端口不一致。',
      evidence: dockerProxyHits,
      actions: [
        '无需先重启 Docker：直接执行右侧「经 crane 绕开失效 7890 代理」命令，通过 crane 拉取 tar 后 docker load 导入。',
        '后续有空可在群晖 Container Manager → 注册表/代理设置里把失效的 7890 改成实际端口或关闭。',
      ],
      suggestedTab: 'diagnostics',
    });
  }

  // Real finding: WireGuard / AWG MTU write: message too long
  const mtuHits = collectMatches(lines, /write:\s*message too long|read:\s*message too long/i);
  if (mtuHits.length > 0) {
    issues.push({
      id: 'wg-mtu-too-long',
      severity: 'warn',
      title: 'WireGuard / AWG 触发 MTU 过大（message too long）',
      summary:
        'gate-warp 日志大量报 write udp ... write: message too long。在 PPPoE 或嵌套 VPN TUN 上跑默认 1420 MTU 会丢包分片；应强制限制为 mtu: 1280。',
      evidence: mtuHits,
      actions: [
        '在「脚本生成器」确认已勾选「WireGuard / AWG MTU 限 1280」。',
        '临时排查期优先观察 masque-h2（走 TCP，不受 UDP MTU 报错影响）。',
      ],
      recommendedFix: 'capWgMtu',
      suggestedTab: 'scripts',
    });
  }

  // Real finding: direct IP equals proxy IP (double-hop on main VPN!)
  const ipCollision = collectMatches(lines, /direct IP equals proxy IP/i);
  if (ipCollision.length > 0) {
    issues.push({
      id: 'ip-collision',
      severity: 'fatal',
      title: '宿主机默认路由正走主力 VPN（双层套娃假通）',
      summary:
        warpExitLoc === 'US'
          ? `直连 IP 与代理 IP 相同，导致 gate-warp 目前在主力 VPN 隧道里二次出海（所以看到 colo=EWR / loc=US 与 700–1500ms 延迟）。这不能证明关掉主力 VPN 后仍可用。`
          : '直连 IP 与代理 IP 完全相同，意味着扫描 WARP 端点时走了 TUN/全局代理；一旦关闭主力 VPN，选出来的节点很可能集体失效。',
      evidence: ipCollision,
      actions: [
        '先解决 Psiphon 静默秒退问题；再彻底关闭群晖上的 sing-box 全局/TUN 模式执行 install.sh rescan。',
        '切勿在扫描期间按 Ctrl+C 中断（当前非破坏式脚本已安全保留旧容器）。',
      ],
      recommendedFix: 'hostNetworkAndIpGuard',
      suggestedTab: 'scripts',
    });
  }

  // Real finding: HTTP 000 on 17890 while gate-warp is UP
  if (proxyHttpCode === '000') {
    issues.push({
      id: 'proxy-http-000',
      severity: 'warn',
      title: `Pixel 入口 (${nasIp}:${httpPort}) 返回 HTTP 000`,
      summary: 'gate-exit 容器内的 Psiphon 未成功启动监听或已退出，所以手机 Wi-Fi 代理端口暂时无法连通任何请求。',
      evidence: collectMatches(lines, /HTTP\s+000/),
      actions: ['必须先修好 Psiphon 进程秒退，再测 17890 端口。'],
      suggestedTab: 'diagnostics',
    });
  }

  // Positive signal when WARP delay test JSON succeeds
  if (warpOkCount !== null && warpLatencyRange) {
    issues.push({
      id: 'warp-healthy',
      severity: 'info',
      title: `gate-warp 已验证连通（${warpOkCount} 条线路响应，${warpLatencyRange}）`,
      summary: `当前问题不在 WARP 配置或 mihomo 容器，而在出口层 gate-exit（Psiphon）${
        warpExitLoc ? `；另注当前 WARP trace 出口为 loc=${warpExitLoc}。` : '。'
      }`,
      evidence: collectMatches(lines, /^\s*\{"(?:wg|awg|masque)|^loc=|^colo=/),
      actions: ['无需折腾 mihomo 配置，把精力集中在右侧前台排查 Psiphon 即可。'],
      suggestedTab: 'diagnostics',
    });
  }

  const ipv6Yaml = collectMatches(lines, /cannot unmarshal !!seq into string|yaml:\s*unmarshal errors/i);
  if (ipv6Yaml.length > 0) {
    issues.push({
      id: 'ipv6-yaml',
      severity: 'fatal',
      title: 'YAML 解析失败：IPv6 方括号被当作数组',
      summary: '旧版 sed 脚本未剥离 [addr]:port 中的方括号且未加引号，mihomo 将其解析为 YAML 序列直接崩溃。',
      evidence: ipv6Yaml,
      actions: ['在脚本生成器中确保「IPv6 方括号安全剥离与 /32 CIDR 兜底」已开启。', '可在「端点提取沙盒」中粘贴原始 JSON 验证输出。'],
      recommendedFix: 'safeIpv6AndCidr',
      suggestedTab: 'endpoints',
    });
  }

  const x509Err = collectMatches(lines, /x509:\s*certificate|unknown authority/i);
  if (x509Err.length > 0) {
    issues.push({
      id: 'x509-ca',
      severity: 'fatal',
      title: '容器内 TLS 证书校验失败（x509）',
      summary: 'Psiphon 拉取远程服务器列表时无法验证 HTTPS 证书，常见于镜像缺失 CA 证书包或系统时间偏差。',
      evidence: x509Err,
      actions: ['核对群晖系统时间（NTP 自动同步）是否准确。', '确认 curlimages/curl:latest 内置 CA 证书未被覆盖或篡改。'],
      suggestedTab: 'diagnostics',
    });
  }

  const connRefused = collectMatches(lines, /connection refused\s+172\.31\.250\.10:1080|UpstreamProxyURL.*refused/i);
  if (connRefused.length > 0) {
    issues.push({
      id: 'warp-refused',
      severity: 'fatal',
      title: 'gate-exit 无法连上上游 gate-warp (172.31.250.10:1080)',
      summary: 'Psiphon 配置的上游 SOCKS5 代理拒绝连接，通常是 gate-warp 尚未启动或启动报错退出。',
      evidence: connRefused,
      actions: ['执行 docker logs --tail 30 gate-warp 查看 mihomo 启动报错。', '确认 psiphon.template 使用动态 __IP_WARP__ 而非硬编码地址。'],
      recommendedFix: 'tcpOnlyPsiphon',
      suggestedTab: 'scripts',
    });
  }

  const warpTimeout = collectMatches(lines, /"message":"Timeout"|WARP line test.*Timeout/i);
  if (warpTimeout.length > 0) {
    issues.push({
      id: 'warp-timeout',
      severity: 'warn',
      title: 'WARP 代理组实测延迟超时',
      summary: '即使 mihomo -t 通过，节点仍可能因运营商 UDP/QUIC 干扰或 torn 节点混入而无法出网。',
      evidence: warpTimeout,
      actions: ['在脚本生成器确认已开启「过滤 torn 节点」和「MASQUE 自动 find-sni」。', '用桌面版 Throne 关掉主力 VPN 后交叉验证可用端点与 SNI。'],
      recommendedFix: 'filterTornOnly',
      suggestedTab: 'architecture',
    });
  }

  const step5Stuck =
    detectedStep === 5 &&
    progressDots >= 10 &&
    !/STATE:\s*READY/.test(rawText) &&
    !/SUCCESS\./.test(rawText) &&
    !hasPsiphonEarly;
  if (step5Stuck) {
    const minutes = ((progressDots * 10) / 60).toFixed(1);
    issues.push({
      id: 'step5-wait',
      severity: 'warn',
      title: `Step 5 端到端检查等待中（${progressDots} 个点，约 ${minutes} 分钟）`,
      summary:
        '前四步均已通过，当前正在轮询 Psiphon 握手与地区验证。建议另开 SSH 窗口运行右侧前台排查命令。',
      evidence: collectMatches(lines, /5\/5 end-to-end|\.{10,}|WARP lines configured/),
      actions: ['运行右侧「前台直跑 Psiphon 抓真实退出码」确认是否卡在静默退出或连接超时。'],
      suggestedTab: 'diagnostics',
    });
  }

  if (/STATE:\s*READY|SUCCESS\./.test(rawText)) {
    issues.push({
      id: 'ready',
      severity: 'info',
      title: '网关已进入 READY 状态',
      summary: '两端隧道均已连通并完成 Google generate_204 校验，可进入 Pixel 实机验收演练。',
      evidence: collectMatches(lines, /STATE:\s*READY|SUCCESS\./),
      actions: ['打开「Pixel 验收清单」，按步骤在手机 Wi-Fi 填代理演练 VPN by Google。'],
      suggestedTab: 'drill',
    });
  }

  const fatalCount = issues.filter((i) => i.severity === 'fatal').length;
  let summaryHeadline = '未识别到明确异常，请粘贴完整的 status.txt / psiphon.log / gate-warp 日志。';
  if (rc127Hits.length > 0 && warpOkCount !== null) {
    summaryHeadline = `已锁定根因：Psiphon EXIT_RC=127（glibc 与 Alpine 容器不兼容）；WARP 层 ${warpOkCount} 条已通（${warpLatencyRange}）。`;
  } else if (hasPsiphonEarly && emptyLastLog && warpOkCount !== null) {
    summaryHeadline = `WARP 层已通（${warpOkCount} 条响应，${warpLatencyRange}），真凶是 Psiphon 0 字节静默秒退 + 套娃路由与 MTU 过大。`;
  } else if (fatalCount > 0) {
    summaryHeadline = `发现 ${fatalCount} 项关键故障，建议按下方证据与步骤逐项排查。`;
  } else if (step5Stuck) {
    summaryHeadline = `前 4 步已完成（已配 ${warpLineCount ?? '?'} 条线路），当前正在等待 Step 5 出口握手。`;
  } else if (/STATE:\s*READY|SUCCESS\./.test(rawText)) {
    summaryHeadline = '当前日志显示双层隧道已就绪，请立即执行 Pixel 实机演练。';
  }

  return {
    detectedStep,
    warpLineCount,
    warpOkCount,
    warpLatencyRange,
    warpExitLoc,
    proxyHttpCode,
    detectedNodes,
    detectedEndpoints,
    progressDots,
    stateValue,
    exitCountry,
    summaryHeadline,
    issues,
    nextCommands: getDiagnosticCommands(nasIp, httpPort).map((c) => ({
      label: c.label,
      command: c.command,
    })),
  };
}
