# Pixel Gate 1.0（含 1.01 Web 节点管理扩展）

面向群晖 NAS（Synology DSM / Container Manager）的双层灾备代理网关与排障工作台。当主力代理（如 `sing-box`）故障或需要特定国家出口时，提供一条独立可控、可一键回退的 HTTP / SOCKS5 代理入口。

- **稳定基线版**：`v1.0.0`（`Pixel Gate 1.0` — 两段式核心网关 + 全部真实排障修复）
- **扩展版本**：`v1.0.1`（`Pixel Gate 1.01` — 新增群晖端轻量 Web 节点管理界面 `gate-ui`，支持按场景自由锁定美国、日本等国家出口）

---

## 一、核心架构

```text
Pixel 7+ / 电脑 / iPhone（Wi-Fi HTTP 代理: 192.168.123.186:17890）
        │
        ▼
┌──────────────────────────────────────────────────────────┐
│  gate-exit  (curlimages/curl:latest · Alpine / musl)     │
│  ├─ psiphon (多架构 Alpine 版，来自 swarupsengupta2007/psiphon) │
│  ├─ gate.sh (守护进程：自动保活 / 退出码捕获 / 地区锁定联动)    │
│  └─ 监听 17890 (HTTP) / 17891 (SOCKS5)，默认仅绑定 NAS_IP   │
└──────────────────────────┬───────────────────────────────┘
                           │ socks5://172.31.250.10:1080
                           ▼
┌──────────────────────────────────────────────────────────┐
│  gate-warp  (curlimages/curl:latest + mihomo)            │
│  ├─ wg / awg (强制 mtu: 1280) + masque-h2 + masque       │
│  ├─ url-test 自动优选 + 6 小时冷却自动重扫热重载             │
│  └─ 控制 API :9090 (Bearer SECRET，仅内网 pixelgate 可达)  │
└──────────────────────────────────────────────────────────┘
                           │
                           ▼  (v1.01 可选组件)
┌──────────────────────────────────────────────────────────┐
│  gate-ui  (python:3.12-alpine · 纯标准库零依赖)            │
│  ├─ 监听 192.168.123.186:17892                            │
│  ├─ 场景快捷切换：美区 Apple ID (US) / 日区 (JP) / 新加坡 (SG) │
│  └─ 支持「锁定国家」与「自动灾备轮询」，写入 desired-region 联动 │
└──────────────────────────────────────────────────────────┘
```

---

## 二、工作台主要功能

1. **排障诊断台**：纯浏览器本地解析群晖 SSH 输出、`status.txt`、`psiphon.log` 与 `gate-warp` 日志；内置真实实测日志识别（`EXIT_RC=127` glibc/musl 不兼容、Docker 守护进程 `:7890` 失效代理、`write: message too long` MTU 1420、`direct IP equals proxy IP` 套娃告警、`HTTP 000` 与 WARP 延迟 JSON 解析）。
2. **脚本生成器与实时审计**：一键导出纯 Linux LF 换行符的 `install.sh`、`provision.sh`、`gate.sh`、`psiphon.template` 及 v1.01 `gate-ui.py`；支持在 `Pixel Gate 1.0`（纯净核心版）与 `Pixel Gate 1.01`（含 Web 节点管理）之间切换；内置静态规则实时审计。
3. **Web 节点管理（v1.01 新增）**：在工作台预览按场景选择特定国家节点的交互流程，自定义 Web 管理端口（默认 `17892`）与可选访问口令（`UI_TOKEN`），一键复制群晖升级 / 回退命令。
4. **端点提取沙盒**：对比旧版 `grep -o`（误抓 `torn` 节点且保留 IPv6 方括号）与修复版纯 POSIX `awk` 状态机（仅提取 `working` 数组并安全剥离 `[]`）。
5. **架构与 Bug 台账**：对比 `Pixel-Gate`、`Throne Headless Docker` 与独立境外 VPS 三条路线，记录旧版源码审计缺陷及修正方案。
6. **Pixel 验收清单**：持久化保存于浏览器 `localStorage`，逐项核对断主梯测试、Wi-Fi 代理填入及 VPN by Google 激活结果。

---

## 三、完整可复现部署流程（群晖 NAS）

### 前置条件
- 群晖 DSM 已安装 **Container Manager**（`docker` 可用）
- SSH 登录并执行 `sudo -i` 切到 `root`
- 已知你的群晖内网 IP（示例：`192.168.123.186`）及主力代理端口（示例：`1080`）

### 步骤 1：准备目录并备份（首次可跳过备份）
```sh
mkdir -p /volume1/docker/pixel-gate
# 如已有旧版运行，先留一份快照便于随时回退
cp -a /volume1/docker/pixel-gate /volume1/docker/pixel-gate-backup-$(date +%F) 2>/dev/null || true
```

### 步骤 2：上传修复版 `install.sh` 并执行
1. 打开 **Pixel Gate 工作台 → 脚本生成器**：
   - 如需稳定基线版：选择 **Pixel Gate 1.0**
   - 如需网页自由切节点：选择 **Pixel Gate 1.01（含 Web 节点管理）**
2. 点击 **下载 `install.sh`**（已强制输出纯 Linux `LF` 换行符），上传至 `/volume1/docker/pixel-gate/install.sh`。
3. 在群晖 SSH 中执行：
```sh
sh /volume1/docker/pixel-gate/install.sh
```

说明：
- 若群晖 Docker 守护进程残留了失效代理（例如 `192.168.123.186:7890: connection refused`），脚本内置 `get_image()` 会自动下载 `crane`，先尝试通过主力代理 `:1080` 拉取镜像 tar，失败再尝试直连，然后 `docker load` 导入。
- Step `1/5` 会统一从 `swarupsengupta2007/psiphon:latest`（多架构 Alpine 构建）提取 `psiphon` 并在 `curlimages/curl:latest` 内做 `psiphon_exec_ok` 预检，彻底避免 `EXIT_RC=127`。
- Step `2/5` 会在 `mihomo -t` 校验通过后才替换旧容器，失败绝不破坏当前运行服务。

### 步骤 3：断主梯“真灾备”验收（关键）
1. 首次安装若日志出现 `WARNING: direct IP equals proxy IP`，说明当时群晖默认路由正走主力 `sing-box`（双层套娃）。
2. **彻底关闭群晖上的 `sing-box`（TUN / 全局模式）**，然后重扫：
```sh
sh /volume1/docker/pixel-gate/install.sh rescan
```
3. 验证两个核心指标：
```sh
# 1) 查看当前出口 IP / 国家 / colo
curl -s -m 15 -x http://192.168.123.186:17890 https://www.cloudflare.com/cdn-cgi/trace | grep -E 'ip|loc|colo|warp'

# 2) 必须返回 HTTP 204
curl -s -m 15 -o /dev/null -w 'HTTP %{http_code}\n' -x http://192.168.123.186:17890 https://www.google.com/generate_204
```
4. 查看状态摘要：
```sh
sh /volume1/docker/pixel-gate/install.sh status
```

### 步骤 4：Pixel 7+ 实机演练
1. 手机连接同一局域网 Wi-Fi → 长按 Wi-Fi → **修改网络 → 高级选项 → 代理：手动**。
2. 主机名填 `192.168.123.186`，端口填 `17890`，保存。
3. 开启 Google 自带 VPN 确认激活成功，完成后记下可用出口国家与延迟。

### 步骤 5（v1.01 可选）：使用 Web 节点管理界面
部署 1.01 版后，浏览器访问：
```text
http://192.168.123.186:17892
```
- **注册美区 Apple ID**：点击 `US · 美国（锁定）`，等待数秒后 `17890` 出口切换为 `loc=US`。
- **注册日区软件 / 账号**：点击 `JP · 日本（锁定）`，等待出口切换为 `loc=JP`。
- **恢复灾备默认模式**：点击 `恢复自动灾备 (AUTO)`，自动在允许国家中寻找可用节点。
- 如配置了 `UI_TOKEN`，登录页面输入口令后方可切换节点。

---

## 四、已修复的实测关键问题

| 问题现象 | 根因 | 修复方案 |
| :--- | :--- | :--- |
| `EXIT_RC=127`，`psiphon.log` 与 `psiphon-data/` 为空 | `amd64` 旧脚本下载了 glibc 版 `psiphon-tunnel-core-x86_64`，而 `curlimages/curl:latest` 是 Alpine (`musl`) | 统一改用 `swarupsengupta2007/psiphon:latest` 多架构 Alpine 二进制 + Step 1/5 `psiphon_exec_ok` 自检 |
| `docker pull` 报 `192.168.123.186:7890: connection refused` | 群晖 Docker 守护进程残留失效代理 | `get_image()` 内置 `crane` 兜底（优先 `:1080`，失败直连）并 `docker load` |
| `gate-warp` 大量报 `write: message too long` | 默认 WireGuard / AWG MTU 1420 大于外层 PPPoE/TUN | `provision.sh` 对 `wg`/`awg` 强制写入 `mtu: 1280` |
| `psiphon` 秒退后 `install.sh` 白等 10 分钟 | 空日志导致 `[ -s psiphon.last.log ]` 未触发 | 开启 `EmitDiagnosticNotices: true` 且强制写入 `rc=$rc` |
| 旧版 `grep` 误抓 `torn` 节点及 IPv6 方括号 | 未限定 `"working"` 数组、`sed` 保留 `[...]` | 改用纯 POSIX `awk` 状态机提取并剥离 IPv6 方括号 + `/32` CIDR 兜底 |
| `NEW_RC=0` 假阳性误判 | 管道 `cmd \| head -n 5` 后取 `$?` 读到的是 `head` 的退出码 | 先重定向到 `/tmp/h` 并立即保存 `rc=$?`，再输出内容 |

---

## 五、发布到 GitHub 并保证随时可回退到 1.0

### 1. 打上 `v1.0.0` 基线标签（在本地仓库目录执行）
```sh
git init
git add .
git commit -m "release: Pixel Gate 1.0 (stable NAS gateway & workbench)"
git tag -a v1.0.0 -m "Pixel Gate 1.0 stable baseline"
git branch -M main
git remote add origin https://github.com/<你的用户名>/pixel-gate.git
git push -u origin main --tags
```
*(若通过工作台 GitHub 同步按钮推送，推送完成后只需补打标签：`git tag -a v1.0.0 -m "Pixel Gate 1.0" && git push origin v1.0.0`)*

### 2. 发布 `v1.0.1`（Web 节点管理）
```sh
git add .
git commit -m "feat: Pixel Gate 1.01 web node manager (gate-ui)"
git tag -a v1.0.1 -m "Pixel Gate 1.01 with Web Node Manager"
git push origin main --tags
```

### 3. 随时无损回退到 `Pixel Gate 1.0`

**方式 A：在 Git 仓库回退**
```sh
# 仅查看或新建分支基于 1.0 运行（不丢弃 1.01 历史）
git checkout -b rollback-v1.0 v1.0.0
```

**方式 B：在群晖 NAS 秒级回退（仅移除 Web UI，保留已验证的 WARP/Psiphon 数据）**
```sh
# 1. 移除 1.01 新增的 Web 管理容器并清除地区锁定
docker rm -f gate-ui 2>/dev/null || true
rm -f /volume1/docker/pixel-gate/data/desired-region \
      /volume1/docker/pixel-gate/data/mode \
      /volume1/docker/pixel-gate/data/switch-now
# 2. 若需完全回到 1.0 脚本，从备份或 v1.0.0 分支上传 install.sh 后执行：
# sh /volume1/docker/pixel-gate/install.sh
```

**方式 C：在工作台直接导出纯净 1.0 版**
打开 **脚本生成器 → 切换至「Pixel Gate 1.0（稳定核心）」**，下载的 `install.sh` 与 `gate.sh` 即为不含 `gate-ui` 的纯净 1.0 基线。

---

## 六、开发与本地验证

```sh
npm install
npx tsx --test src/utils/gatewayCore.test.ts   # 运行核心逻辑单元测试
npm run lint                                    # TypeScript 类型检查
npm run build                                   # 生产构建
```

---

## 七、安全与合规提醒
- 默认代理端口（`17890`/`17891`）与 Web 管理端口（`17892`）均仅绑定至 `BIND_IP`（默认 `NAS_IP`），请勿无鉴权映射至公网。
- 强烈建议在跨设备共享局域网环境时为 `1.01` Web 管理界面配置 `UI_TOKEN` 访问口令。
- WARP 与 Psiphon 均为公共共享出口，重要银行/支付账号不建议长期挂用；使用请遵守当地法律法规与服务条款。
