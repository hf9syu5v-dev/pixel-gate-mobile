import { COUNTRY_CATALOG, type GatewayConfig } from '../types/gateway';

/**
 * Generates gate-ui.py — a zero-dependency Python 3 stdlib HTTP server
 * deployed inside python:3.12-alpine on Synology NAS (Pixel Gate 1.01).
 * Security notes:
 * - Zero shell calls / subprocess / os.system (immune to command injection)
 * - Strict allowlist validation for region codes & modes
 * - Safe JSON responses & textContent DOM rendering (no XSS)
 * - Optional UI_TOKEN Bearer / X-Gate-Token authentication
 * - Uses atomic temp-file writes for desired-region / mode / switch-now
 */
export function buildGateUiPy(config: GatewayConfig): string {
  const allowedJson = JSON.stringify(COUNTRY_CATALOG.map((c) => c.code));
  const labelsJson = JSON.stringify(
    Object.fromEntries(COUNTRY_CATALOG.map((c) => [c.code, c.name]))
  );

  return `#!/usr/bin/env python3
"""Pixel Gate 1.01 Web Node Manager (zero-dependency Python stdlib server)."""
import hmac
import json
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DATA_DIR = os.environ.get("DATA_DIR", "/d")
IP_WARP = os.environ.get("IP_WARP", "172.31.250.10")
IP_EXIT = os.environ.get("IP_EXIT", "172.31.250.11")
NAS_IP = os.environ.get("NAS_IP", "${config.nasIp}")
HTTP_PORT = os.environ.get("HTTP_PORT", "${config.httpPort}")
SOCKS_PORT = os.environ.get("SOCKS_PORT", "${config.socksPort}")
UI_TOKEN = os.environ.get("UI_TOKEN", "")
BIND_HOST = "0.0.0.0"
BIND_PORT = int(os.environ.get("UI_LISTEN_PORT", "8080"))

ALLOWED_REGIONS = set(${allowedJson})
REGION_LABELS = json.loads(${JSON.stringify(labelsJson)})
SAFE_PROXY_RE = re.compile(r"^[A-Za-z0-9._-]{1,64}$")

HTML_PAGE = r"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Pixel Gate 1.01 · 节点管理</title>
  <style>
    :root { color-scheme: light; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif; background: #f8fafc; color: #0f172a; }
    .wrap { max-width: 960px; margin: 0 auto; padding: 24px 16px 48px; }
    header { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 12px; border-bottom: 1px solid #e2e8f0; padding-bottom: 16px; margin-bottom: 24px; }
    h1 { margin: 0; font-size: 22px; font-weight: 600; letter-spacing: -0.02em; }
    .sub { font-size: 13px; color: #64748b; }
    .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin-bottom: 24px; }
    .stat { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; }
    .stat .k { font-size: 12px; color: #64748b; }
    .stat .v { margin-top: 6px; font-size: 18px; font-weight: 600; font-variant-numeric: tabular-nums; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px; margin-bottom: 18px; }
    .card h2 { margin: 0 0 6px; font-size: 15px; font-weight: 600; }
    .card p.desc { margin: 0 0 14px; font-size: 12px; color: #64748b; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; }
    button.node { text-align: left; background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 12px; cursor: pointer; transition: all .15s; color: #0f172a; }
    button.node:hover { border-color: #0f172a; background: #f1f5f9; }
    button.node.active { background: #0f172a; color: #fff; border-color: #0f172a; }
    button.node .c { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; opacity: .75; }
    button.node .n { font-size: 14px; font-weight: 600; margin-top: 2px; }
    button.node .h { font-size: 11px; opacity: .7; margin-top: 4px; }
    .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
    select, input { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; font-size: 13px; background: #fff; color: #0f172a; }
    .btn { background: #0f172a; color: #fff; border: 0; border-radius: 6px; padding: 8px 14px; font-size: 13px; font-weight: 500; cursor: pointer; }
    .btn.secondary { background: #fff; color: #0f172a; border: 1px solid #cbd5e1; }
    .btn:disabled { opacity: .5; cursor: not-allowed; }
    pre { margin: 0; background: #0f172a; color: #e2e8f0; border-radius: 6px; padding: 12px; font-size: 12px; overflow-x: auto; line-height: 1.5; max-height: 240px; }
    .msg { font-size: 13px; margin-top: 10px; color: #059669; min-height: 18px; }
    .msg.err { color: #dc2626; }
    .hidden { display: none; }
    .warp-btn { border: 1px solid #cbd5e1; background: #fff; border-radius: 6px; padding: 6px 10px; font-size: 12px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; cursor: pointer; }
    .warp-btn.active { background: #0f172a; color: #fff; border-color: #0f172a; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>Pixel Gate 1.01 · 节点管理</h1>
        <div class="sub">HTTP 代理: <span id="proxy-addr"></span> · SOCKS5: <span id="socks-addr"></span></div>
      </div>
      <div class="row">
        <button class="btn secondary" id="btn-probe">实测当前出口</button>
        <button class="btn secondary" id="btn-refresh">刷新状态</button>
      </div>
    </header>

    <div id="auth-box" class="card hidden">
      <h2>访问口令校验</h2>
      <p class="desc">此管理页面已开启 UI_TOKEN 保护，请输入部署时设置的口令。</p>
      <div class="row">
        <input id="token-input" type="password" placeholder="输入 UI_TOKEN" />
        <button class="btn" id="btn-save-token">解锁</button>
      </div>
    </div>

    <div class="stats">
      <div class="stat"><div class="k">网关状态</div><div class="v" id="st-state">-</div></div>
      <div class="stat"><div class="k">当前出口国家</div><div class="v" id="st-country">-</div></div>
      <div class="stat"><div class="k">运行模式</div><div class="v" id="st-mode">-</div></div>
      <div class="stat"><div class="k">目标锁定</div><div class="v" id="st-desired">-</div></div>
    </div>

    <div class="card">
      <h2>常用场景快捷切换</h2>
      <p class="desc">点击后立即写入控制文件，gate.sh 在 2–3 秒内自动切换到对应国家并锁定（不再被自动轮询切走）。</p>
      <div class="grid" id="scenario-grid"></div>
      <div class="msg" id="action-msg"></div>
    </div>

    <div class="card">
      <h2>全部支持国家</h2>
      <p class="desc">注册特定地区账号时建议选「锁定指定国家」，日常灾备请选「自动灾备模式」。</p>
      <div class="row">
        <select id="country-select"></select>
        <button class="btn" id="btn-lock-country">锁定该国家</button>
        <button class="btn secondary" id="btn-auto-mode">恢复自动灾备 (AUTO)</button>
      </div>
    </div>

    <div class="card">
      <h2>底层 WARP 线路切换（mihomo）</h2>
      <p class="desc">当前选中的 WARP 上游节点：<strong id="st-warp">-</strong>。如遇 UDP 波动可手动切换 masque-h2 线路。</p>
      <div class="row" id="warp-list"></div>
    </div>

    <div class="card">
      <h2>实测出口结果</h2>
      <pre id="probe-out">点击右上角「实测当前出口」经由 Psiphon 代理请求 cloudflare trace 与 Google generate_204。</pre>
    </div>

    <div class="card">
      <h2>最近切换日志 (history.log)</h2>
      <pre id="history-out">加载中...</pre>
    </div>
  </div>

  <script>
    const SCENARIOS = [
      { code: "US", name: "美国 · US", hint: "美区 Apple ID / 美区服务", mode: "locked" },
      { code: "JP", name: "日本 · JP", hint: "日区软件 / 游戏账号", mode: "locked" },
      { code: "SG", name: "新加坡 · SG", hint: "Google VPN 推荐 / 稳定", mode: "locked" },
      { code: "GB", name: "英国 · GB", hint: "英区账号 / 欧洲服务", mode: "locked" },
      { code: "DE", name: "德国 · DE", hint: "欧区节点测试", mode: "locked" },
      { code: "NL", name: "荷兰 · NL", hint: "欧洲备选出口", mode: "locked" },
      { code: "AUTO", name: "自动灾备", hint: "按优先级自动保活切换", mode: "auto" }
    ];
    let token = localStorage.getItem("pg_ui_token") || "";
    const qs = (id) => document.getElementById(id);
    const setMsg = (txt, err) => { const el = qs("action-msg"); el.textContent = txt; el.className = err ? "msg err" : "msg"; };
    async function api(path, opts = {}) {
      const headers = Object.assign({}, opts.headers || {});
      if (token) headers["X-Gate-Token"] = token;
      const res = await fetch(path, Object.assign({}, opts, { headers }));
      if (res.status === 401) { qs("auth-box").classList.remove("hidden"); throw new Error("需要有效的 UI_TOKEN"); }
      qs("auth-box").classList.add("hidden");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || ("HTTP " + res.status));
      return data;
    }
    function renderScenarios(desired, mode) {
      const g = qs("scenario-grid");
      g.textContent = "";
      for (const s of SCENARIOS) {
        const b = document.createElement("button");
        b.type = "button";
        const active = (s.mode === "auto" && mode === "auto") || (s.mode === "locked" && mode === "locked" && desired === s.code);
        b.className = active ? "node active" : "node";
        const d1 = document.createElement("div"); d1.className = "c"; d1.textContent = s.mode === "auto" ? "AUTO" : "LOCK";
        const d2 = document.createElement("div"); d2.className = "n"; d2.textContent = s.name;
        const d3 = document.createElement("div"); d3.className = "h"; d3.textContent = s.hint;
        b.append(d1, d2, d3);
        b.onclick = () => switchRegion(s.code, s.mode);
        g.appendChild(b);
      }
    }
    async function switchRegion(region, mode) {
      try {
        setMsg("正在下发切换指令：" + region + " (" + mode + ")...");
        await api("/api/region", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ region, mode })
        });
        setMsg("已下发！gate.sh 将在数秒内切换至 " + region + "（可在下方日志查看进度）。");
        setTimeout(refresh, 1500);
      } catch (e) { setMsg(e.message, true); }
    }
    async function switchWarp(name) {
      try {
        await api("/api/warp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ proxy: name })
        });
        setMsg("已切换 WARP 上游至 " + name);
        setTimeout(refresh, 1000);
      } catch (e) { setMsg(e.message, true); }
    }
    async function refresh() {
      try {
        const d = await api("/api/status");
        qs("proxy-addr").textContent = d.nas_ip + ":" + d.http_port;
        qs("socks-addr").textContent = d.nas_ip + ":" + d.socks_port;
        qs("st-state").textContent = d.state || "UNKNOWN";
        qs("st-country").textContent = d.exit_country || "-";
        qs("st-mode").textContent = d.mode === "locked" ? "锁定单国" : "自动灾备";
        qs("st-desired").textContent = d.desired_region || "AUTO";
        qs("st-warp").textContent = d.warp_now || "-";
        qs("history-out").textContent = (d.history || []).join("\\n") || "暂无日志";
        renderScenarios(d.desired_region, d.mode);
        const sel = qs("country-select");
        if (!sel.options.length) {
          for (const [code, label] of Object.entries(d.regions || {})) {
            const opt = document.createElement("option");
            opt.value = code; opt.textContent = code + " · " + label;
            sel.appendChild(opt);
          }
        }
        const wl = qs("warp-list");
        wl.textContent = "";
        for (const p of (d.warp_proxies || [])) {
          const wb = document.createElement("button");
          wb.type = "button";
          wb.className = p === d.warp_now ? "warp-btn active" : "warp-btn";
          wb.textContent = p;
          wb.onclick = () => switchWarp(p);
          wl.appendChild(wb);
        }
      } catch (e) { setMsg(e.message, true); }
    }
    qs("btn-refresh").onclick = refresh;
    qs("btn-save-token").onclick = () => { token = qs("token-input").value.trim(); localStorage.setItem("pg_ui_token", token); refresh(); };
    qs("btn-lock-country").onclick = () => { const c = qs("country-select").value; switchRegion(c, c === "AUTO" ? "auto" : "locked"); };
    qs("btn-auto-mode").onclick = () => switchRegion("AUTO", "auto");
    qs("btn-probe").onclick = async () => {
      qs("probe-out").textContent = "实测中...";
      try {
        const p = await api("/api/probe", { method: "POST" });
        qs("probe-out").textContent = "HTTP 204 状态: " + p.google_http + "\\n" + (p.trace || "");
      } catch (e) { qs("probe-out").textContent = "测速失败: " + e.message; }
    };
    refresh();
    setInterval(refresh, 5000);
  </script>
</body>
</html>
"""


def read_text(name, default=""):
    path = os.path.join(DATA_DIR, name)
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            return f.read().strip()
    except OSError:
        return default


def write_atomic(name, content):
    target = os.path.join(DATA_DIR, name)
    tmp = target + ".tmp"
    with open(tmp, "w", encoding="utf-8", newline="\\n") as f:
        f.write(content)
    os.replace(tmp, target)


def get_secret():
    return read_text("secret", "")


def mihomo_req(path, method="GET", body=None):
    secret = get_secret()
    url = f"http://{IP_WARP}:9090{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    if secret:
        req.add_header("Authorization", f"Bearer {secret}")
    if data is not None:
        req.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(req, timeout=8) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        return resp.status, (json.loads(raw) if raw else {})


def parse_status_txt():
    text = read_text("status.txt", "")
    state, country, warp_line = "UNKNOWN", "none", "none"
    for line in text.splitlines():
        if line.startswith("STATE:"):
            state = line.split(":", 1)[1].strip()
        elif line.startswith("Exit country:"):
            country = line.split(":", 1)[1].strip()
        elif line.startswith("WARP line:"):
            warp_line = line.split(":", 1)[1].strip()
    return state, country, warp_line


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        return

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def check_auth(self):
        if not UI_TOKEN:
            return True
        tok = self.headers.get("X-Gate-Token", "")
        if not tok:
            auth = self.headers.get("Authorization", "")
            if auth.startswith("Bearer "):
                tok = auth[7:].strip()
        return hmac.compare_digest(tok, UI_TOKEN)

    def do_GET(self):
        if self.path == "/" or self.path.startswith("/?"):
            raw = HTML_PAGE.encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(raw)
            return
        if self.path == "/api/status":
            if not self.check_auth():
                return self.send_json(401, {"error": "unauthorized"})
            state, country, warp_line = parse_status_txt()
            desired = read_text("desired-region", "AUTO").upper() or "AUTO"
            mode = read_text("mode", "auto").lower()
            if mode not in ("auto", "locked"):
                mode = "auto"
            hist_lines = read_text("history.log", "").splitlines()[-25:]
            warp_now, warp_proxies = warp_line, []
            try:
                _, data = mihomo_req("/proxies/WARP")
                warp_now = data.get("now") or warp_line
                warp_proxies = [p for p in data.get("all", []) if isinstance(p, str)]
            except Exception:
                pass
            return self.send_json(200, {
                "nas_ip": NAS_IP,
                "http_port": HTTP_PORT,
                "socks_port": SOCKS_PORT,
                "state": state,
                "exit_country": country,
                "desired_region": desired,
                "mode": mode,
                "warp_now": warp_now,
                "warp_proxies": warp_proxies,
                "history": hist_lines,
                "regions": REGION_LABELS,
            })
        self.send_json(404, {"error": "not found"})

    def do_POST(self):
        if not self.check_auth():
            return self.send_json(401, {"error": "unauthorized"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length > 4096:
                return self.send_json(413, {"error": "payload too large"})
            payload = json.loads(self.rfile.read(length).decode("utf-8")) if length > 0 else {}
        except Exception:
            return self.send_json(400, {"error": "invalid json"})

        if self.path == "/api/region":
            region = str(payload.get("region", "")).upper().strip()
            mode = str(payload.get("mode", "locked")).lower().strip()
            if region not in ALLOWED_REGIONS:
                return self.send_json(400, {"error": f"unsupported region: {region}"})
            if region == "AUTO":
                mode = "auto"
            if mode not in ("auto", "locked"):
                return self.send_json(400, {"error": "mode must be auto or locked"})
            write_atomic("desired-region", region + "\\n")
            write_atomic("mode", mode + "\\n")
            write_atomic("switch-now", str(int(time.time())) + "\\n")
            return self.send_json(200, {"ok": True, "region": region, "mode": mode})

        if self.path == "/api/warp":
            proxy = str(payload.get("proxy", "")).strip()
            if not SAFE_PROXY_RE.match(proxy):
                return self.send_json(400, {"error": "invalid proxy name"})
            try:
                status, _ = mihomo_req("/proxies/WARP", method="PUT", body={"name": proxy})
                return self.send_json(200, {"ok": 200 <= status < 300, "proxy": proxy})
            except Exception as exc:
                return self.send_json(502, {"error": f"mihomo api failed: {exc}"})

        if self.path == "/api/probe":
            proxy_handler = urllib.request.ProxyHandler({
                "http": f"http://{IP_EXIT}:8080",
                "https": f"http://{IP_EXIT}:8080",
            })
            opener = urllib.request.build_opener(proxy_handler)
            trace_out = ""
            google_http = 0
            try:
                with opener.open("https://www.cloudflare.com/cdn-cgi/trace", timeout=12) as r:
                    raw = r.read().decode("utf-8", errors="replace")
                    trace_out = "\\n".join(
                        ln for ln in raw.splitlines()
                        if ln.startswith(("ip=", "loc=", "colo=", "warp="))
                    )
            except Exception as exc:
                trace_out = f"trace error: {exc}"
            try:
                with opener.open("https://www.google.com/generate_204", timeout=12) as r:
                    google_http = r.status
            except urllib.error.HTTPError as he:
                google_http = he.code
            except Exception as exc:
                google_http = 0
                trace_out += f"\\ngoogle error: {exc}"
            return self.send_json(200, {"trace": trace_out, "google_http": google_http})

        self.send_json(404, {"error": "not found"})


if __name__ == "__main__":
    server = ThreadingHTTPServer((BIND_HOST, BIND_PORT), Handler)
    server.serve_forever()
`;
}
