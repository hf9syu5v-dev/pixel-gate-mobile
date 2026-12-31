import type { AuditFinding, AuditResult } from '../types/gateway';

function findLine(lines: string[], pattern: RegExp): { line: number; snippet: string } | null {
  for (let i = 0; i < lines.length; i++) {
    if (pattern.test(lines[i])) {
      return { line: i + 1, snippet: lines[i].trim().slice(0, 110) };
    }
  }
  return null;
}

export function auditScript(content: string): AuditResult {
  const hasCrlf = content.includes('\r\n');
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const findings: AuditFinding[] = [];

  // 1. CRLF check
  findings.push(
    hasCrlf
      ? {
          id: 'crlf',
          severity: 'fatal',
          title: '检测到 Windows CRLF 换行符',
          description: '群晖 Linux shell 会把 \\r 当作命令或参数的一部分，直接导致 #!/bin/sh\\r 报错。',
          line: 1,
          snippet: lines[0]?.trim() ?? null,
        }
      : {
          id: 'crlf',
          severity: 'pass',
          title: '纯 LF 换行符',
          description: '可直接上传至 Synology DSM 执行，无需 dos2unix。',
          line: null,
          snippet: null,
        }
  );

  // 2. Torn endpoint grep bug
  const badGrep = findLine(lines, /grep\s+-o\s+['"]"endpoint"/);
  const goodAwk = findLine(lines, /extract_working\s*\(\)/);
  findings.push(
    badGrep
      ? {
          id: 'torn-grep',
          severity: 'fatal',
          title: '误抓 torn（DPI 掐断）节点',
          description: 'grep -o \'"endpoint": *"[^"]*"\' 会同时抓取 picks、working 和 torn 三个数组，污染 mihomo 配置。',
          line: badGrep.line,
          snippet: badGrep.snippet,
          fixKey: 'filterTornOnly',
        }
      : {
          id: 'torn-grep',
          severity: 'pass',
          title: '仅提取 working 数组节点',
          description: goodAwk
            ? '使用纯 POSIX awk 状态机隔离 working 数组并过滤 torn 节点。'
            : '未发现危险的全局 endpoint grep。',
          line: goodAwk?.line ?? null,
          snippet: goodAwk?.snippet ?? null,
        }
  );

  // 3. IPv6 bracket handling
  const badIpv6 = findLine(lines, /server:\s*\$\{ep%:\*\}/);
  const goodIpv6 = findLine(lines, /host=\$\{host#\\\[\}/);
  findings.push(
    badIpv6
      ? {
          id: 'ipv6-brackets',
          severity: 'fatal',
          title: 'IPv6 方括号未剥离',
          description: '${ep%:*} 会把 [2606:...]:2408 变成 [2606:...]，在 YAML 里会被解析为数组导致 mihomo -t 失败。',
          line: badIpv6.line,
          snippet: badIpv6.snippet,
          fixKey: 'safeIpv6AndCidr',
        }
      : {
          id: 'ipv6-brackets',
          severity: 'pass',
          title: 'IPv6 方括号安全剥离与引号包裹',
          description: '剥离 [] 并给 server 值加引号，同时保留 mihomo -t 失败后补 /32 CIDR 的兜底。',
          line: goodIpv6?.line ?? null,
          snippet: goodIpv6?.snippet ?? null,
        }
  );

  // 4. find-sni for MASQUE
  const hasFindSni = findLine(lines, /find-sni/);
  findings.push(
    hasFindSni
      ? {
          id: 'masque-sni',
          severity: 'pass',
          title: 'MASQUE 自动探测 SNI',
          description: '已调用 warpscout find-sni，避免默认 SNI 在过滤网络下全灭。',
          line: hasFindSni.line,
          snippet: hasFindSni.snippet,
        }
      : {
          id: 'masque-sni',
          severity: 'warn',
          title: '未调用 find-sni 探测 MASQUE SNI',
          description: '默认 consumer-masque.cloudflareclient.com 在部分地区容易被拦截，建议开启 find-sni。',
          line: null,
          snippet: null,
          fixKey: 'autoFindSni',
        }
  );

  // 5. Destructive container removal before provision succeeds (ignoring uninstall) branch)
  let rmMatch: { line: number; snippet: string } | null = null;
  let inUninstall = false;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (/^uninstall\)/.test(trimmed)) {
      inUninstall = true;
      continue;
    }
    if (inUninstall && /;;\s*$/.test(trimmed)) {
      inUninstall = false;
      continue;
    }
    if (!inUninstall && /docker\s+rm\s+-f.*gate-exit/.test(lines[i])) {
      rmMatch = { line: i + 1, snippet: trimmed.slice(0, 110) };
      break;
    }
  }
  const provMatch = findLine(lines, /\/d\/provision\.sh/);
  const rmBeforeProv = rmMatch && provMatch && rmMatch.line < provMatch.line;
  findings.push(
    rmBeforeProv && rmMatch
      ? {
          id: 'destructive-order',
          severity: 'fatal',
          title: '扫描成功前就删掉了旧容器',
          description: '若 provision.sh 在扫描阶段失败，现有可工作的 gate-warp / gate-exit 会被提前销毁。',
          line: rmMatch.line,
          snippet: rmMatch.snippet,
          fixKey: 'nonDestructiveDeploy',
        }
      : {
          id: 'destructive-order',
          severity: 'pass',
          title: '非破坏式部署顺序',
          description: '仅在 provision.sh 产出并通过 mihomo -t 后才替换旧容器，rescan 失败不中断原服务。',
          line: rmMatch?.line ?? null,
          snippet: rmMatch?.snippet ?? null,
        }
  );

  // 6. warpscout -relay none blocking fallback
  const relayNone = findLine(lines, /warpscout\s+register[^\n]*-relay\s+none/);
  findings.push(
    relayNone
      ? {
          id: 'relay-none',
          severity: 'warn',
          title: '禁用了 warpscout 内置注册回退 (-relay none)',
          description: '代理失败时会直接退出注册，建议移除 -relay none 并保留直连/内置回退重试。',
          line: relayNone.line,
          snippet: relayNone.snippet,
          fixKey: 'hostNetworkAndIpGuard',
        }
      : {
          id: 'relay-none',
          severity: 'pass',
          title: '保留注册回退机制',
          description: '代理注册失败时可回退至 warpscout 自带注册链路。',
          line: null,
          snippet: null,
        }
  );

  // 7. --network host for provision.sh
  const hostNet = findLine(lines, /docker\s+run\s+--rm\s+--network\s+host/);
  findings.push(
    hostNet
      ? {
          id: 'provision-net',
          severity: 'pass',
          title: 'provision.sh 使用 --network host',
          description: '避免 DSM 防火墙拦截默认 bridge 网段访问宿主机代理端口。',
          line: hostNet.line,
          snippet: hostNet.snippet,
        }
      : {
          id: 'provision-net',
          severity: 'warn',
          title: 'provision.sh 未指定 --network host',
          description: '容器走默认 bridge 网段（172.17.0.0/16）时可能被群晖防火墙或代理监听地址拦住。',
          line: provMatch?.line ?? null,
          snippet: provMatch?.snippet ?? null,
          fixKey: 'hostNetworkAndIpGuard',
        }
  );

  // 8. Hardcoded UpstreamProxyURL
  const hardcodedUpstream = findLine(lines, /"UpstreamProxyURL"\s*:\s*"socks5:\/\/172\.31\.250\.10:1080"/);
  findings.push(
    hardcodedUpstream
      ? {
          id: 'hardcoded-ip',
          severity: 'warn',
          title: 'psiphon.template 硬编码了上游 IP',
          description: '建议改为 __IP_WARP__ 占位符并由 sed 动态替换，避免改动子网后静默失效。',
          line: hardcodedUpstream.line,
          snippet: hardcodedUpstream.snippet,
          fixKey: 'tcpOnlyPsiphon',
        }
      : {
          id: 'hardcoded-ip',
          severity: 'pass',
          title: '动态注入上游 WARP 地址',
          description: '使用 __IP_WARP__ 占位符在运行时与容器 IP 保持一致。',
          line: null,
          snippet: null,
        }
  );

  // 9. LimitTunnelProtocols (prevent UDP bypass)
  const hasLimitProto = findLine(lines, /"LimitTunnelProtocols"/);
  findings.push(
    hasLimitProto
      ? {
          id: 'tcp-only',
          severity: 'pass',
          title: 'Psiphon 已锁定纯 TCP 隧道协议',
          description: '防止 QUIC/UDP 绕过 UpstreamProxyURL 直连撞墙。',
          line: hasLimitProto.line,
          snippet: hasLimitProto.snippet,
        }
      : {
          id: 'tcp-only',
          severity: 'fatal',
          title: '缺少 LimitTunnelProtocols（UDP 会绕过 WARP）',
          description: 'psiphon-tunnel-core 官方实现不将 UpstreamProxyURL 应用于 UDPDial，未限制协议时 QUIC 会直连失败。',
          line: null,
          snippet: null,
          fixKey: 'tcpOnlyPsiphon',
        }
  );

  // 10. Windows upgrade URL residue
  const winUpgrade = findLine(lines, /UpgradeDownloadURLs/);
  findings.push(
    winUpgrade
      ? {
          id: 'win-upgrade',
          severity: 'warn',
          title: '残留 Windows 更新地址 UpgradeDownloadURLs',
          description: 'Linux 容器不需要 psiphon3.exe.upgrade，建议移除以减少无效请求和噪音日志。',
          line: winUpgrade.line,
          snippet: winUpgrade.snippet,
          fixKey: 'tcpOnlyPsiphon',
        }
      : {
          id: 'win-upgrade',
          severity: 'pass',
          title: '已清理 Windows 更新地址残留',
          description: 'psiphon.template 仅保留 Linux 隧道运行必需字段。',
          line: null,
          snippet: null,
        }
  );

  // 11. Unauthenticated 0.0.0.0 port bind
  const openBind = findLine(lines, /-p\s+17890:8080/);
  findings.push(
    openBind
      ? {
          id: 'open-bind',
          severity: 'warn',
          title: '无密码代理绑定到了全部网卡',
          description: '-p 17890:8080 会暴露到 NAS 所有网卡，建议默认改为 "$BIND_IP:$HTTP_PORT:8080"。',
          line: openBind.line,
          snippet: openBind.snippet,
        }
      : {
          id: 'open-bind',
          severity: 'pass',
          title: '代理端口受 BIND_IP 变量控制',
          description: '默认仅绑定至指定 NAS IP，减少局域网外误暴露风险。',
          line: null,
          snippet: null,
        }
  );

  // 12. Fast crash capture in gate.sh
  const hasCrashCapture = findLine(lines, /psiphon\.last\.log/);
  findings.push(
    hasCrashCapture
      ? {
          id: 'crash-capture',
          severity: 'pass',
          title: '启用 Psiphon 秒退即捕与错误保留',
          description: '进程退出立即中断等待并保存 psiphon.last.log，避免每个地区空转 3 分钟。',
          line: hasCrashCapture.line,
          snippet: hasCrashCapture.snippet,
        }
      : {
          id: 'crash-capture',
          severity: 'warn',
          title: '缺少 Psiphon 秒退检测与日志快照',
          description: '进程崩溃后循环仍会空睡等待，且切换下个地区时会被 : > psiphon.log 清空。',
          line: null,
          snippet: null,
          fixKey: 'fastCrashCapture',
        }
  );

  // 13. Psiphon exit code + EmitDiagnosticNotices (avoid silent 0-byte crash)
  const hasRcAndNotices =
    /exited early \(rc=\$rc\)/.test(content) && /"EmitDiagnosticNotices":\s*true/.test(content);
  const rcLine = findLine(lines, /exited early \(rc=\$rc\)/);
  findings.push(
    hasRcAndNotices
      ? {
          id: 'psiphon-rc',
          severity: 'pass',
          title: '记录 Psiphon 退出码并开启诊断通知',
          description: '即使 Psiphon 静默退出（0 字节输出），也会把 rc=$rc 写入 psiphon.last.log 让 install.sh 立即停下来。',
          line: rcLine?.line ?? null,
          snippet: rcLine?.snippet ?? null,
        }
      : {
          id: 'psiphon-rc',
          severity: 'warn',
          title: '未记录 Psiphon 退出码或未开启 EmitDiagnosticNotices',
          description: '若 psiphon 0 字节静默秒退，空文件会导致 [ -s psiphon.last.log ] 失效并白等 10 分钟。',
          line: null,
          snippet: null,
          fixKey: 'fastCrashCapture',
        }
  );

  // 14. WireGuard / AmneziaWG MTU 1280 cap (prevent write: message too long)
  const hasMtuCap = findLine(lines, /mtu:\s*1280/);
  findings.push(
    hasMtuCap
      ? {
          id: 'wg-mtu',
          severity: 'pass',
          title: '已限制 WireGuard / AWG MTU 为 1280',
          description: '避免在 PPPoE 或嵌套 TUN 环境下触发 write: message too long 报错。',
          line: hasMtuCap.line,
          snippet: hasMtuCap.snippet,
        }
      : {
          id: 'wg-mtu',
          severity: 'warn',
          title: '未限制 WireGuard / AWG MTU（易报 message too long）',
          description: '实测群晖嵌套路由或 PPPoE 下默认 1420 MTU 会持续报 write udp ... message too long，建议强制 mtu: 1280。',
          line: null,
          snippet: null,
          fixKey: 'capWgMtu',
        }
  );

  // 15. Alpine/musl compatibility for Psiphon binary (prevent EXIT_RC=127)
  const badGlibcPsiphon = findLine(lines, /psiphon-tunnel-core-x86_64/);
  const hasAlpinePsiphonCheck =
    /swarupsengupta2007\/psiphon:latest/.test(content) && /psiphon_exec_ok/.test(content);
  const alpineCheckLine = findLine(lines, /psiphon_exec_ok\s*\(\)/);
  findings.push(
    badGlibcPsiphon
      ? {
          id: 'psiphon-alpine-compat',
          severity: 'fatal',
          title: '下载了 glibc 版 Psiphon 二进制（Alpine 容器下会 EXIT_RC=127）',
          description:
            'curlimages/curl:latest 是 Alpine (musl) 镜像，缺少 /lib64/ld-linux-x86-64.so.2；直下 psiphon-tunnel-core-x86_64 会导致静默秒退（退出码 127）。',
          line: badGlibcPsiphon.line,
          snippet: badGlibcPsiphon.snippet,
        }
      : hasAlpinePsiphonCheck
        ? {
            id: 'psiphon-alpine-compat',
            severity: 'pass',
            title: '使用 Alpine 兼容版 Psiphon 并含容器内自检',
            description: '统一从 swarupsengupta2007/psiphon:latest 提取多架构二进制，并在 Step 1/5 先实测可执行性（拦截 rc 126/127）。',
            line: alpineCheckLine?.line ?? null,
            snippet: alpineCheckLine?.snippet ?? null,
          }
        : {
            id: 'psiphon-alpine-compat',
            severity: 'warn',
            title: '缺少 Psiphon 在容器内的可执行性预检',
            description: '建议在 Step 1/5 调用 psiphon -h 校验退出码非 126/127，提前拦截动态链接不兼容问题。',
            line: null,
            snippet: null,
          }
  );

  // 16. Web UI (v1.01) safety & allowlist check
  const hasWebUi = /gate-ui\.py/.test(content);
  const unsafeSubprocess = findLine(lines, /\b(os\.system|subprocess\.|shell\s*=\s*True)/);
  const hasRegionAllowlist = /ALLOWED_REGIONS\s*=/.test(content);
  const uiLine = findLine(lines, /gate-ui\.py/);
  findings.push(
    hasWebUi && unsafeSubprocess
      ? {
          id: 'web-ui-safety',
          severity: 'fatal',
          title: 'Web 管理界面存在命令执行风险',
          description: '检测到 os.system / subprocess 调用，存在命令注入隐患；应仅通过白名单校验与原子写文件联动 gate.sh。',
          line: unsafeSubprocess.line,
          snippet: unsafeSubprocess.snippet,
        }
      : hasWebUi && !hasRegionAllowlist
        ? {
            id: 'web-ui-safety',
            severity: 'warn',
            title: 'Web 管理界面缺少地区码白名单校验',
            description: '建议通过 ALLOWED_REGIONS 严格限制允许写入 desired-region 的国家码。',
            line: uiLine?.line ?? null,
            snippet: uiLine?.snippet ?? null,
          }
        : {
            id: 'web-ui-safety',
            severity: 'pass',
            title: hasWebUi
              ? 'Web 节点管理 (1.01) 已通过安全检查'
              : '纯净 Pixel Gate 1.0 模式（未启用 Web 管理端）',
            description: hasWebUi
              ? 'gate-ui.py 仅使用 Python 标准库、零 shell 调用、严格地区白名单并默认绑定 BIND_IP。'
              : '仅运行核心代理网关，随时可在脚本生成器或节点管理页开启 1.01 Web 界面。',
            line: hasWebUi ? (uiLine?.line ?? null) : null,
            snippet: hasWebUi ? (uiLine?.snippet ?? null) : null,
          }
  );

  const fatalCount = findings.filter((f) => f.severity === 'fatal').length;
  const warnCount = findings.filter((f) => f.severity === 'warn').length;
  const passCount = findings.filter((f) => f.severity === 'pass').length;

  return {
    findings,
    fatalCount,
    warnCount,
    passCount,
    hasCrlf,
    lineCount: lines.length,
  };
}
