export interface BugLedgerItem {
  id: string;
  severity: '致命' | '严重' | '中度' | '提醒';
  location: string;
  title: string;
  cause: string;
  resolution: string;
}

export const BUG_LEDGER: BugLedgerItem[] = [
  {
    id: 'b1',
    severity: '致命',
    location: 'provision.sh',
    title: 'grep 误抓 torn（被 DPI 掐断）节点',
    cause: 'warpscout-v1.schema.json 定义了 picks / working / torn 三个数组。旧版 grep -o \'"endpoint": *"[^"]*"\' | head -n 4 在有效节点不足 4 个时会把废节点塞进 mihomo。',
    resolution: '改用纯 POSIX awk 状态机，只从 "working" 数组内提取并去重，同时处理引号与转义符避免 IPv6 方括号截断。',
  },
  {
    id: 'b2',
    severity: '致命',
    location: 'provision.sh',
    title: 'MASQUE 从未调用 find-sni',
    cause: '默认 SNI（consumer-masque.cloudflareclient.com）在过滤网络下经常全灭，导致 masque / masque-h2 扫不出可用端点。',
    resolution: '扫描 masque 前自动执行 warpscout find-sni -p "$p" 并动态注入 -masque-sni。',
  },
  {
    id: 'b3',
    severity: '致命',
    location: 'gate.sh',
    title: 'psiphon 秒退后仍空睡 3 分钟并清空报错',
    cause: '旧循环不检查 PID 是否存活，失败后空转 18 次（单地区 3 分钟），切换下一地区时 : > psiphon.log 直接抹掉了原始报错。',
    resolution: '每次探活前先 kill -0 "$PID"，退出立即保存 psiphon.last.log 并立刻切换地区。',
  },
  {
    id: 'b4',
    severity: '严重',
    location: 'install.sh',
    title: '扫描成功前就删掉旧容器',
    cause: 'provision.sh 执行前就运行了 docker rm -f gate-exit gate-warp，一旦新扫描失败就把原有可用备份直接摧毁。',
    resolution: '严格延后至 provision.sh 生成并校验通过 config.yaml 后再替换旧容器；rescan 失败保留旧服务。',
  },
  {
    id: 'b5',
    severity: '严重',
    location: 'provision.sh',
    title: 'warpscout register 传入 -relay none',
    cause: '禁掉了 warpscout 自带的 relay/隧道注册回退机制，代理临时不通时直接失败。',
    resolution: '移除 -relay none，代理注册失败自动回退到 warpscout 内置注册链路。',
  },
  {
    id: 'b6',
    severity: '严重',
    location: 'install.sh',
    title: '默认 bridge 网段访问宿主机代理 + 全局代理污染',
    cause: '容器走 172.17.0.0/16 时可能被 DSM 防火墙挡住宿主机 1080；反过来若宿主机开了全局 TUN，扫出来的节点关掉后失效。',
    resolution: 'provision.sh 改用 --network host，并比对直连 IP 与代理 IP 发出显式碰撞告警。',
  },
  {
    id: 'b7',
    severity: '严重',
    location: 'psiphon.template',
    title: '缺少 LimitTunnelProtocols（UDP 绕过 WARP）',
    cause: 'psiphon-tunnel-core 源码明确说明 UpstreamProxyURL 不用于 UDPDial，QUIC/UDP 会绕过 gate-warp 直连撞墙。',
    resolution: '锁定纯 TCP 隧道协议列表，移除残留 Windows UpgradeDownloadURLs，改为 __IP_WARP__ 动态替换。',
  },
  {
    id: 'b8',
    severity: '中度',
    location: 'provision.sh',
    title: 'IPv6 方括号导致 YAML 解析报错与缺少 /32',
    cause: '${ep%:*} 保留了方括号，YAML 会解析为数组；warpscout 输出的 ip 字段有时缺少 CIDR /32。',
    resolution: '剥离 [] 后对 server 加双引号，mihomo -t 失败时自动为裸 IPv4 补 /32 后重检。',
  },
  {
    id: 'b9',
    severity: '中度',
    location: 'gate.sh',
    title: '缺少长期失效自动重扫',
    cause: '运行数月后若所有 WARP 端点集体失效，gate-warp 会永久死掉，无法实现无人值守灾备。',
    resolution: '连续检测到 WARP 全灭且距上次重扫 ≥ 6 小时，内部调用 provision.sh 并通过 PUT /configs?force=true 热重载。',
  },
  {
    id: 'b10',
    severity: '中度',
    location: 'install.sh',
    title: '无密码代理绑定到全部网卡',
    cause: '-p 17890:8080 将无鉴权代理暴露到 NAS 所有网卡，存在误暴露风险。',
    resolution: '默认绑定到 "$BIND_IP:$HTTP_PORT:8080"（可用 BIND_IP=0.0.0.0 显式覆盖）。',
  },
  {
    id: 'b11',
    severity: '提醒',
    location: 'install.sh',
    title: 'ARM64 分支二进制路径与 Windows 换行符',
    cause: 'ARM64 镜像内 /usr/local/bin/psiphon 路径未实机复核（群晖 x86_64 不受影响）；Windows 上传前必须保证 LF。',
    resolution: '下载器强制以 LF 字节输出，审计器第一时间校验 CRLF。',
  },
];

export interface ArchRow {
  dimension: string;
  pixelGate: string;
  throneDocker: string;
  ownVps: string;
}

export const ARCH_COMPARISON: ArchRow[] = [
  {
    dimension: '出口国家控制',
    pixelGate: 'Psiphon 提供 SG / JP / DE / NL / US / GB 等境外出口，绕过 Google VPN 对 CN 的封禁',
    throneDocker: '单靠 WARP/MASQUE 出口仍多为 loc=CN；gool 嵌套换国不稳定且需降 MTU',
    ownVps: '完全可控（自选国家与机房 IP）',
  },
  {
    dimension: '原生 Psiphon 支持',
    pixelGate: '支持（独立 gate-exit 容器）',
    throneDocker: '不支持（Issue #2099 仅新增 Tor 出口，易触发 Google 风控）',
    ownVps: '不需要，直接出口',
  },
  {
    dimension: '抗封锁与端点搜索',
    pixelGate: 'warpscout 自动扫 wg / awg / masque-h2 / masque + find-sni',
    throneDocker: '桌面版 Find WARP endpoint 与 QUIC Opener 极适合做交叉探测',
    ownVps: '可自建多协议（如 Hysteria2 + VLESS/TLS）互为备份',
  },
  {
    dimension: '系统依赖与稳定性',
    pixelGate: '基于 Alpine/curl 镜像 + 静态二进制，无 glibc 门槛',
    throneDocker: 'Linux 包依赖 glibc 2.28+，镜像拉取曾报异常（Issue #2050）',
    ownVps: '标准独立服务端，无第三方免费通道依赖',
  },
  {
    dimension: '商用级 SLA 保证',
    pixelGate: '无（纯免费方案里的尽量稳，依赖第三方 Psiphon 参数）',
    throneDocker: '无（同样受限于免费 WARP 政策）',
    ownVps: '最高（与主力 VPN 分离线路与协议）',
  },
  {
    dimension: 'UDP 2153 阻断限制',
    pixelGate: 'HTTP 代理仅协助控制面通过地区校验，若运营商掐死隧道端口则无解',
    throneDocker: '同左',
    ownVps: '不依赖 Google VPN，可自走 TCP/443 等常见端口',
  },
];

export interface DrillStep {
  id: string;
  title: string;
  detail: string;
  command?: string;
}

export const DRILL_STEPS: DrillStep[] = [
  {
    id: 'd1',
    title: '确认群晖双容器健康且 status.txt 为 READY',
    detail: '在 SSH 执行状态检查，确保 Exit country 为允许列表内的非 CN 国家（如 SG / JP / DE / NL）。',
    command: 'sh /volume1/docker/pixel-gate/install.sh status',
  },
  {
    id: 'd2',
    title: '停掉主力 VPN (sing-box) 进行无外援验证',
    detail: '必须确认关闭主力 VPN 后，直连 192.168.123.186:17890 依然能返回非 CN loc 且 Google 204 通过。',
    command: 'curl -s -m 15 -x http://192.168.123.186:17890 https://www.cloudflare.com/cdn-cgi/trace | grep -E "loc|colo|warp"',
  },
  {
    id: 'd3',
    title: '在 Pixel 手机 Wi-Fi 中设置手动代理',
    detail: '断开手机上的其他 VPN → 当前家庭 Wi-Fi 详情 → 修改 → 高级 → 代理选“手动”，主机填 192.168.123.186，端口填 17890。',
  },
  {
    id: 'd4',
    title: '开启 VPN by Google 并观察连接状态',
    detail: '需 Pixel 7 及以上机型。若提示地区不支持，说明当前 Psiphon 出口 IP 被 Google 拒收，需切换出口地区重试。',
  },
  {
    id: 'd5',
    title: '将 Wi-Fi 代理改回“无”并实测连通',
    detail: 'Google VPN 显示“已连接”后，把 Wi-Fi 代理恢复为“无”，访问被墙站点确认数据隧道端口（如 2153/1849）未被运营商封锁。',
  },
  {
    id: 'd6',
    title: '演练失败时的交叉验证步骤',
    detail: '检查 psiphon.last.log 确认是否出口通道报错；同时在 Windows 关闭 sing-box 后打开桌面版 Throne 跑 Find WARP endpoint，对比可用端点与 SNI。',
  },
];
