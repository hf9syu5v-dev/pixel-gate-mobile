import type { GatewayConfig, ScriptArtifacts } from '../types/gateway';
import { buildGateUiPy } from './webUiGenerator';

export function buildPsiphonTemplate(config: GatewayConfig): string {
  const ipWarpRef = config.fixes.tcpOnlyPsiphon ? '__IP_WARP__' : '172.31.250.10';
  const obj: Record<string, unknown> = {
    DataRootDirectory: '/d/psiphon-data/',
    DeviceRegion: 'CN',
    EgressRegion: '__REGION__',
  };

  if (config.fixes.tcpOnlyPsiphon && config.tunnelProtocols.length > 0) {
    obj.LimitTunnelProtocols = [...config.tunnelProtocols];
  }

  if (config.fixes.fastCrashCapture) {
    obj.EmitDiagnosticNotices = true;
    obj.EnableFeedbackUpload = false;
  }

  obj.ListenInterface = 'any';
  obj.LocalHttpProxyPort = 8080;
  obj.LocalSocksProxyPort = 1080;
  obj.NetworkID = '949F2E962ED7A9165B81E977A3B4758B';
  obj.ObfuscatedServerListRootURLs = [
    {
      OnlyAfterAttempts: 0,
      SkipVerify: false,
      URL: 'aHR0cHM6Ly9zMy5hbWF6b25hd3MuY29tL3BzaXBob24vd2ViL21qcjQtcDIzci1wdXdsL29zbA==',
    },
    {
      OnlyAfterAttempts: 2,
      SkipVerify: true,
      URL: 'aHR0cHM6Ly93d3cuc3lzdGVtc2FmYXJpdW5pdmVyc2l0eWRlYnQuY29tL3dlYi9tanI0LXAyM3ItcHV3bC9vc2w=',
    },
    {
      OnlyAfterAttempts: 2,
      SkipVerify: true,
      URL: 'aHR0cHM6Ly93d3cueHlkaWFtb25kZGJleHBlcnQuY29tL3dlYi9tanI0LXAyM3ItcHV3bC9vc2w=',
    },
    {
      OnlyAfterAttempts: 2,
      SkipVerify: true,
      URL: 'aHR0cHM6Ly93d3cuYmxvZ3NmbWNhbmNlcmNpdGl6ZW4uY29tL3dlYi9tanI0LXAyM3ItcHV3bC9vc2w=',
    },
  ];
  obj.PropagationChannelId = '92AACC5BABE0944C';
  obj.RemoteServerListSignaturePublicKey =
    'MIICIDANBgkqhkiG9w0BAQEFAAOCAg0AMIICCAKCAgEAt7Ls+/39r+T6zNW7GiVpJfzq/xvL9SBH5rIFnk0RXYEYavax3WS6HOD35eTAqn8AniOwiH+DOkvgSKF2caqk/y1dfq47Pdymtwzp9ikpB1C5OfAysXzBiwVJlCdajBKvBZDerV1cMvRzCKvKwRmvDmHgphQQ7WfXIGbRbmmk6opMBh3roE42KcotLFtqp0RRwLtcBRNtCdsrVsjiI1Lqz/lH+T61sGjSjQ3CHMuZYSQJZo/KrvzgQXpkaCTdbObxHqb6/+i1qaVOfEsvjoiyzTxJADvSytVtcTjijhPEV6XskJVHE1Zgl+7rATr/pDQkw6DPCNBS1+Y6fy7GstZALQXwEDN/qhQI9kWkHijT8ns+i1vGg00Mk/6J75arLhqcodWsdeG/M/moWgqQAnlZAGVtJI1OgeF5fsPpXu4kctOfuZlGjVZXQNW34aOzm8r8S0eVZitPlbhcPiR4gT/aSMz/wd8lZlzZYsje/Jr8u/YtlwjjreZrGRmG8KMOzukV3lLmMppXFMvl4bxv6YFEmIuTsOhbLTwFgh7KYNjodLj/LsqRVfwz31PgWQFTEPICV7GCvgVlPRxnofqKSjgTWI4mxDhBpVcATvaoBl1L/6WLbFvBsoAUBItWwctO2xalKxF5szhGm8lccoc5MZr8kfE0uxMgsxz4er68iCID+rsCAQM=';
  obj.RemoteServerListURLs = [
    {
      OnlyAfterAttempts: 0,
      SkipVerify: false,
      URL: 'aHR0cHM6Ly9zMy5hbWF6b25hd3MuY29tL3BzaXBob24vd2ViL21qcjQtcDIzci1wdXdsL3NlcnZlcl9saXN0X2NvbXByZXNzZWQ=',
    },
    {
      OnlyAfterAttempts: 2,
      SkipVerify: true,
      URL: 'aHR0cHM6Ly93d3cuc3lzdGVtc2FmYXJpdW5pdmVyc2l0eWRlYnQuY29tL3dlYi9tanI0LXAyM3ItcHV3bC9zZXJ2ZXJfbGlzdF9jb21wcmVzc2Vk',
    },
    {
      OnlyAfterAttempts: 2,
      SkipVerify: true,
      URL: 'aHR0cHM6Ly93d3cueHlkaWFtb25kZGJleHBlcnQuY29tL3dlYi9tanI0LXAyM3ItcHV3bC9zZXJ2ZXJfbGlzdF9jb21wcmVzc2Vk',
    },
    {
      OnlyAfterAttempts: 2,
      SkipVerify: true,
      URL: 'aHR0cHM6Ly93d3cuYmxvZ3NmbWNhbmNlcmNpdGl6ZW4uY29tL3dlYi9tanI0LXAyM3ItcHV3bC9zZXJ2ZXJfbGlzdF9jb21wcmVzc2Vk',
    },
  ];
  obj.ServerEntrySignaturePublicKey = 'sHuUVTWaRyh5pZwy4UguSgkwmBe0EHtJJkoF5WrxmvA=';
  obj.SponsorId = '1BC527D3D09985CF';

  if (!config.fixes.tcpOnlyPsiphon) {
    obj.UpgradeDownloadURLs = [
      {
        OnlyAfterAttempts: 0,
        SkipVerify: true,
        URL: 'https://s3.amazonaws.com/psiphon/web/mjr4-p23r-puwl/psiphon3.exe.upgrade',
      },
    ];
  }

  obj.UseIndistinguishableTLS = true;
  obj.UpstreamProxyURL = `socks5://${ipWarpRef}:1080`;

  return JSON.stringify(obj, null, 2);
}

export function buildProvisionSh(config: GatewayConfig): string {
  const protos = config.protocols.length > 0 ? config.protocols.join(' ') : 'wg';
  const registerBlock = config.fixes.hostNetworkAndIpGuard
    ? `if [ ! -s warpscout-account.json ]; then
  if [ -n "$REG" ]; then
    "$W" register -plain -x "$REG" || { echo "proxy register failed, trying built-in fallback"; "$W" register -plain || exit 1; }
  else
    "$W" register -plain || exit 1
  fi
fi`
    : `if [ ! -s warpscout-account.json ]; then
  "$W" register -plain -relay none \${REG:+-x "$REG"} || exit 1
fi`;

  const extractBlock = config.fixes.filterTornOnly
    ? `# Parse only endpoints inside the "working" JSON array (ignores "picks" and "torn"; handles IPv6 brackets).
extract_working() {
  tr -d '\\r\\n' | awk '
  { s = s $0 }
  END {
    if (s !~ /"working"[ \\t]*:[ \\t]*\\[/) exit
    sub(/.*"working"[ \\t]*:[ \\t]*\\[/, "", s)
    len = length(s); instr = 0; esc = 0; end = 0
    for (i = 1; i <= len; i++) {
      c = substr(s, i, 1)
      if (esc) { esc = 0; continue }
      if (c == "\\\\" && instr) { esc = 1; continue }
      if (c == "\\\"") { instr = !instr; continue }
      if (!instr && c == "]") { end = i - 1; break }
    }
    if (end <= 0) exit
    s = substr(s, 1, end)
    while (n < 4 && match(s, /"endpoint"[ \\t]*:[ \\t]*"[^"]*"/)) {
      e = substr(s, RSTART, RLENGTH)
      sub(/^.*"endpoint"[ \\t]*:[ \\t]*"/, "", e)
      sub(/"$/, "", e)
      if (e != "" && !seen[e]++) { print e; n++ }
      s = substr(s, RSTART + RLENGTH)
    }
  }'
}`
    : `# Legacy extractor (WARNING: mixes "torn" endpoints with "working")
extract_working() {
  grep -o '"endpoint": *"[^"]*"' | head -n 4 | cut -d'"' -f4
}`;

  const addFn = config.fixes.safeIpv6AndCidr
    ? `add() { # template endpoint tag
  ep=$2
  port=\${ep##*:}
  host=\${ep%:*}
  host=\${host#\\[}; host=\${host%\\]}
  [ -n "$host" ] && [ -n "$port" ] || return 0
  n=$((n+1)); name="$3-$n"
  sed -e '/^proxies:/d' \\
      -e "s/\\(name: \\).*/\\1\\"$name\\"/" \\
      -e "s/\\(server: \\).*/\\1\\"$host\\"/" \\
      -e "s/\\([ -]port: \\).*/\\1$port/"${
        config.fixes.capWgMtu
          ? ' \\\n      -e "s/^\\( *mtu: \\).*/\\11280/"'
          : ''
      } "$1" >> /d/warp/proxies.new${
        config.fixes.capWgMtu
          ? '\n  case $3 in wg|awg) grep -q "mtu:" "$1" || printf \'    mtu: 1280\\n\' >> /d/warp/proxies.new ;; esac'
          : ''
      }
  names="$names\${names:+, }$name"
}`
    : `add() { # template endpoint tag (WARNING: preserves IPv6 brackets)
  ep=$2
  n=$((n+1)); name="$3-$n"
  sed -e '/^proxies:/d' \\
      -e "s/name: .*/name: $name/" \\
      -e "s/server: .*/server: \${ep%:*}/" \\
      -e "s/port: .*/port: \${ep##*:}/" "$1" >> /d/warp/proxies.new
  names="$names\${names:+, }$name"
}`;

  const awgBlock = config.awgFallbackDns
    ? `      echo "scanning awg (quic) ..."
      found=$(scan_one awg "-gen-i1 quic" "$t")
      if [ ! -s "$t" ] || [ -z "$found" ]; then
        echo "awg (quic): nothing found, trying -gen-i1 dns ..."
        rm -f "$t"
        found=$(scan_one awg "-gen-i1 dns" "$t")
      fi`
    : `      echo "scanning awg (quic) ..."
      found=$(scan_one awg "-gen-i1 quic" "$t")`;

  const masqueSniBlock = config.fixes.autoFindSni
    ? `      echo "finding SNI for $p ..."
      sni=$(timeout 120 "$W" find-sni -p "$p" 2>/dev/null | sed -n 's/.*-masque-sni[ =]\\([A-Za-z0-9.-]*\\).*/\\1/p' | tail -n 1)
      if [ -n "$sni" ]; then
        echo "using SNI $sni for $p"
        extra="-masque-sni $sni"
      fi`
    : `      # find-sni disabled; using default consumer-masque.cloudflareclient.com`;

  const mihomoValidate = config.fixes.safeIpv6AndCidr
    ? `if ! /d/bin/mihomo -t -d /d/warp -f /d/warp/config.new; then
  echo "mihomo -t failed, retrying with /32 CIDR on bare IPv4 ip fields"
  sed -i 's/^\\( *ip: [0-9.]*\\)$/\\1\\/32/' /d/warp/config.new
  /d/bin/mihomo -t -d /d/warp -f /d/warp/config.new || exit 1
fi`
    : `/d/bin/mihomo -t -d /d/warp -f /d/warp/config.new || exit 1`;

  return `#!/bin/sh
cd /d/acct || exit 1
W=/d/bin/warpscout
SCAN_TIMEOUT=\${SCAN_TIMEOUT:-${config.scanTimeoutSec}}

${registerBlock}

HAS_MASQUE=0
grep -q '"masque"' warpscout-account.json && HAS_MASQUE=1
[ "$HAS_MASQUE" = 1 ] || echo "note: warpscout-account.json has no masque device; skipping MASQUE scans"

${extractBlock}

scan_one() { # proto extra template
  timeout "$SCAN_TIMEOUT" "$W" scan -p "$1" $2 -P -json -plain -no-report -conf "$3" -conf-type mihomo | extract_working
}

: > /d/warp/proxies.new
names=""; n=0
${addFn}

for p in ${protos}; do
  extra=""; known=""; found=""
  t=/d/warp/template-$p.yaml; rm -f "$t"
  case $p in
    wg)
      known="8.34.146.176:2408 162.159.192.1:2408"
      echo "scanning $p ..."
      found=$(scan_one "$p" "" "$t")
      ;;
    awg)
${awgBlock}
      ;;
    masque-h2|masque)
      [ "$HAS_MASQUE" = 1 ] || continue
      [ "$p" = masque-h2 ] && known="162.159.199.176:500 162.159.198.2:443" || known="162.159.198.2:443"
${masqueSniBlock}
      echo "scanning $p ..."
      found=$(scan_one "$p" "$extra" "$t")
      ;;
  esac
  if [ ! -s "$t" ] || [ -z "$found" ]; then
    echo "$p: no working endpoints found"
    rm -f "$t"
    continue
  fi
  for e in $(printf '%s\\n' $found $known | awk 'NF && !seen[$0]++'); do add "$t" "$e" "$p"; done
done

[ -n "$names" ] || { echo "no working WARP line at all"; exit 1; }
{
  cat <<CFG
mixed-port: 1080
allow-lan: true
bind-address: "*"
mode: rule
log-level: warning
ipv6: false
external-controller: 0.0.0.0:9090
secret: "$SECRET"
proxies:
CFG
  cat /d/warp/proxies.new
  cat <<CFG
proxy-groups:
  - name: WARP
    type: url-test
    proxies: [$names]
    url: https://www.gstatic.com/generate_204
    interval: 120
    timeout: 5000
    tolerance: 200
    lazy: false
    max-failed-times: 2
rules:
  - MATCH,WARP
CFG
} > /d/warp/config.new

${mihomoValidate}
mv /d/warp/config.new /d/warp/config.yaml
rm -f /d/warp/proxies.new
echo "$n WARP lines configured"`;
}

export function buildGateSh(config: GatewayConfig): string {
  const regionList = config.regions.length > 0 ? config.regions.join(' ') : 'SG JP AUTO';
  const rescanGapSec = Math.max(1, config.rescanCooldownHours) * 3600;

  const autoRescanBlock = config.fixes.autoRescanWarp
    ? `warp_ok() {
  curl -sf -m 20 -H "Authorization: Bearer $SECRET" \\
    "http://$IP_WARP:9090/group/WARP/delay?timeout=5000&url=https://www.gstatic.com/generate_204" | grep -qE ':[0-9]+'
}
maybe_rescan_warp() {
  if warp_ok; then WARP_FAILS=0; return 0; fi
  WARP_FAILS=$((WARP_FAILS+1))
  [ "$WARP_FAILS" -ge 2 ] || return 0
  now=$(date +%s); last_ts=$(cat last_rescan 2>/dev/null || echo 0)
  [ $((now - last_ts)) -ge "$RESCAN_GAP" ] || return 0
  echo "$now" > last_rescan
  log "WARP dead ($WARP_FAILS checks), starting auto-rescan"
  status RESCANNING_WARP
  if REG="" SCAN_TIMEOUT=180 SECRET="$SECRET" sh "$D/provision.sh" >> rescan.log 2>&1; then
    code=$(curl -s -o /dev/null -w '%{http_code}' -m 15 -X PUT \\
      -H "Authorization: Bearer $SECRET" -H "Content-Type: application/json" \\
      -d '{"path":"/d/warp/config.yaml"}' "http://$IP_WARP:9090/configs?force=true")
    curl -s -m 5 -X DELETE -H "Authorization: Bearer $SECRET" "http://$IP_WARP:9090/connections" >/dev/null
    log "WARP auto-rescan applied (reload HTTP $code)"
    WARP_FAILS=0
  else
    log "WARP auto-rescan failed (see rescan.log)"
  fi
}`
    : `maybe_rescan_warp() {
  log "auto-rescan disabled; run 'sh install.sh rescan' manually"
}`;

  const crashCheckBlock = config.fixes.fastCrashCapture
    ? `    if ! kill -0 "$PID" 2>/dev/null; then
      wait "$PID" 2>/dev/null; rc=$?
      {
        echo "[gate.sh] $(date '+%F %T') region $R exited early (rc=$rc)"
        cat psiphon.log 2>/dev/null
      } > psiphon.last.log
      log "region $R: psiphon exited early (rc=$rc, saved psiphon.last.log)"
      return 1
    fi`
    : `    # legacy: does not detect immediate psiphon exit`;

  const controlHelpers = config.enableWebUi
    ? `read_desired_region() {
  dr=$(tr -d ' \\r\\n\\t' < "$D/desired-region" 2>/dev/null | tr 'a-z' 'A-Z')
  case "$dr" in
    AUTO|US|JP|SG|GB|DE|NL|CA|AU|KR|TW|FR|CH|SE|NO|FI|DK|IE|IT|ES|AT|BE|PL|CZ|MX) echo "$dr" ;;
    *) echo "AUTO" ;;
  esac
}
read_mode() {
  dm=$(tr -d ' \\r\\n\\t' < "$D/mode" 2>/dev/null | tr 'A-Z' 'a-z')
  [ "$dm" = locked ] && echo locked || echo auto
}
SW_MARK=$(cat "$D/switch-now" 2>/dev/null || echo 0)
switch_requested() {
  cur=$(cat "$D/switch-now" 2>/dev/null || echo 0)
  if [ "$cur" != "$SW_MARK" ]; then
    SW_MARK="$cur"
    return 0
  fi
  return 1
}
sleep_watch() {
  left=$1
  while [ "$left" -gt 0 ]; do
    switch_requested && return 10
    if [ "$left" -gt 2 ]; then step=2; else step=$left; fi
    sleep "$step" & wait $!
    left=$((left - step))
  done
  return 0
}`
    : `sleep_watch() {
  sleep "$1" & wait $!
  return 0
}`;

  const runRegionHeader = config.enableWebUi
    ? `  WANT_MODE=$(read_mode); WANT_R=$(read_desired_region)
  # When user locks a specific country in gate-ui, force probe to accept that country
  eff_allowed="$ALLOWED"
  [ "$WANT_MODE" = locked ] && [ "$WANT_R" != AUTO ] && eff_allowed=" $WANT_R "`
    : `  eff_allowed="$ALLOWED"`;

  const mainLoopBlock = config.enableWebUi
    ? `while true; do
  WANT_MODE=$(read_mode); WANT_R=$(read_desired_region)
  if [ "$WANT_MODE" = locked ] && [ "$WANT_R" != AUTO ]; then
    list="$WANT_R"
  else
    last=$(cat region 2>/dev/null)
    list=""
    for r in $last $REGIONS; do
      case " $list " in *" $r "*) ;; *) list="$list $r" ;; esac
    done
  fi
  ok=0
  for r in $list; do
    run_region "$r"
    rc=$?
    if [ "$rc" -eq 10 ]; then ok=1; break; fi
    if [ "$rc" -eq 0 ]; then ok=1; break; fi
  done
  if [ $ok != 1 ]; then
    status DOWN
    maybe_rescan_warp
    log "all regions failed, retrying in 2 min"
    sleep_watch $((WAIT*12))
  fi
done`
    : `while true; do
  last=$(cat region 2>/dev/null)
  list=""
  for r in $last $REGIONS; do
    case " $list " in *" $r "*) ;; *) list="$list $r" ;; esac
  done
  ok=0
  for r in $list; do
    if run_region "$r"; then ok=1; break; fi
  done
  if [ $ok != 1 ]; then
    status DOWN
    maybe_rescan_warp
    log "all regions failed, retrying in 2 min"
    sleep $((WAIT*12)) & wait $!
  fi
done`;

  return `#!/bin/sh
# Keeps the Psiphon exit alive in a country Google VPN accepts.
D=\${D:-/d}
cd "$D" || exit 1
REGIONS=\${REGIONS:-"${regionList}"}
ALLOWED=" AU AT BE CA CH CZ DE DK EE ES FI FR GB HU IE IS IT JP KR LT LV MX NL NO PL RO SE SG SI SK TW US "
WAIT=\${WAIT:-10}; EVERY=\${EVERY:-${config.probeIntervalSec}}
RESCAN_GAP=\${RESCAN_GAP:-${rescanGapSec}}
PID=""; LOC=""; R=""; SINCE=-; WARP_FAILS=0
log() { echo "$(date '+%F %T') $*" >> history.log; echo "$*"; tail -n 300 history.log > history.tmp && mv history.tmp history.log; }
stop() { [ -n "$PID" ] && kill "$PID" 2>/dev/null && wait "$PID" 2>/dev/null; PID=""; }
trap 'stop; exit 0' TERM INT
${controlHelpers}
status() {
  line=$(curl -s -m 5 -H "Authorization: Bearer $SECRET" "http://$IP_WARP:9090/proxies/WARP" | sed -n 's/.*"now":"\\([^"]*\\)".*/\\1/p')
  printf 'STATE: %s\\nChecked: %s\\nExit country: %s (requested %s)\\nWARP line: %s\\nHealthy since: %s\\nPixel Wi-Fi proxy: %s port %s\\n' \\
    "$1" "$(date '+%F %T')" "\${LOC:-none}" "$R" "\${line:-none}" "$SINCE" "$NAS_IP" "$HTTP_PORT" > status.txt
  chmod 644 status.txt history.log 2>/dev/null
}
${autoRescanBlock}
probe() {
  kill -0 "$PID" 2>/dev/null || return 1
  LOC=$(curl -s -m 15 -x http://127.0.0.1:8080 https://www.cloudflare.com/cdn-cgi/trace | sed -n 's/^loc=//p')
  [ -n "$LOC" ] || return 1
  case "\${eff_allowed:-$ALLOWED}" in *" $LOC "*) ;; *) return 1 ;; esac
  [ "$(curl -s -m 15 -o /dev/null -w '%{http_code}' -x http://127.0.0.1:8080 https://www.google.com/generate_204)" = 204 ]
}
run_region() {
  R=$1; eff_r=$R; [ "$R" = AUTO ] && eff_r=""
${runRegionHeader}
  LOC=""; SINCE=-; stop
  sed "s/__REGION__/$eff_r/" psiphon.template > psiphon.json
  : > psiphon.log
  "$D/bin/psiphon" -config "$D/psiphon.json" >> psiphon.log 2>&1 &
  PID=$!
  status CONNECTING
  i=0
  while true; do
${crashCheckBlock}
    probe && break
    i=$((i+1)); [ $i -ge ${config.regionConnectAttempts} ] && { log "region $R: no connection"; return 1; }
    if ! sleep_watch $WAIT; then
      log "manual switch requested via gate-ui, leaving region $R"
      return 10
    fi
  done
  WARP_FAILS=0
  rm -f psiphon.last.log
  SINCE=$(date '+%F %T'); echo "$R" > region; log "READY, exit country $LOC (region $R)"; status READY
  fails=0
  while [ $fails -lt 3 ]; do
    if ! sleep_watch $EVERY; then
      log "manual switch requested via gate-ui, restarting exit"
      return 10
    fi
    if probe; then fails=0; status READY; else fails=$((fails+1)); status "DEGRADED ($fails/3)"; fi
    [ "$(wc -c < psiphon.log)" -gt 5000000 ] && : > psiphon.log
  done
  log "region $R: connection lost"; return 0
}
${mainLoopBlock}`;
}

export function generateArtifacts(config: GatewayConfig): ScriptArtifacts {
  const bindVal = config.bindMode === 'nas_ip' ? '$NAS_IP' : '0.0.0.0';
  const provisionSh = buildProvisionSh(config);
  const psiphonTemplate = buildPsiphonTemplate(config);
  const gateSh = buildGateSh(config);
  const gateUiPy = buildGateUiPy(config);
  const versionLabel = config.enableWebUi ? 'Pixel Gate 1.01' : 'Pixel Gate 1.0';
  const safeUiToken = config.uiAuthToken.replace(/['"\\]/g, '');

  const ipCollisionCheck = config.fixes.hostNetworkAndIpGuard
    ? `DIRECT_IP=$(curl -s -m 8 https://www.cloudflare.com/cdn-cgi/trace | sed -n 's/^ip=//p')
if [ -n "$DIRECT_IP" ] && [ -n "$PROXY_IP" ] && [ "$DIRECT_IP" = "$PROXY_IP" ]; then
  say "WARNING: direct IP equals proxy IP ($DIRECT_IP)!"
  say "WARNING: NAS default route appears to go through the main VPN (TUN/global mode)."
  say "WARNING: scanned WARP endpoints may STOP working once the main VPN is turned off."
fi`
    : `# direct IP vs proxy IP collision check disabled`;

  const provisionNetworkFlag = config.fixes.hostNetworkAndIpGuard ? '--network host ' : '';
  const destructivePreClean = config.fixes.nonDestructiveDeploy
    ? ''
    : `docker rm -f warp-auto warp-masque >/dev/null 2>&1; rm -f /usr/local/bin/warpctl
docker rm -f gate-exit gate-warp >/dev/null 2>&1\n`;
  const safePostClean = config.fixes.nonDestructiveDeploy
    ? `# Remove earlier experiments and old gate containers only after config.yaml is ready.
docker rm -f warp-auto warp-masque >/dev/null 2>&1; rm -f /usr/local/bin/warpctl
docker rm -f gate-exit gate-warp >/dev/null 2>&1\n`
    : '';

  const installSh = `#!/bin/sh
# ${versionLabel} — Pixel standby gateway for Synology. Run as root:
#   sh install.sh            install or repair
#   sh install.sh status     show health
#   sh install.sh rescan     search for new WARP endpoints (keeps old running on failure)
#   sh install.sh uninstall
NAS_IP=\${NAS_IP:-${config.nasIp}}
BIND_IP=\${BIND_IP:-${bindVal}}
MAIN=\${MAIN:-$NAS_IP:${config.mainProxyPort}}
BASE=$(cd "$(dirname "$0")" && pwd)
S=$BASE/data
HTTP_PORT=${config.httpPort}; SOCKS_PORT=${config.socksPort}${
    config.enableWebUi ? `; UI_PORT=${config.uiPort}` : ''
  }
NET=pixelgate; SUBNET=172.31.250.0/24; IP_WARP=172.31.250.10; IP_EXIT=172.31.250.11${
    config.enableWebUi ? '; IP_UI=172.31.250.12' : ''
  }
IMG=curlimages/curl:latest${config.enableWebUi ? '\nUI_IMG=python:3.12-alpine' : ''}
WS_VER=${config.warpscoutVersion}; MH_VER=${config.mihomoVersion}
PATH=$PATH:/usr/local/bin
say() { echo "== $*"; }
die() { echo "ERROR: $*" >&2; exit 1; }
[ "$(id -u)" = 0 ] || die "run 'sudo -i' first"
command -v docker >/dev/null || die "Container Manager (docker) is not installed"
case $(uname -m) in
  x86_64) ARCH=amd64; MH=amd64-compatible ;;
  aarch64) ARCH=arm64; MH=arm64 ;;
  *) die "unsupported CPU $(uname -m)" ;;
esac

show_status() {
  cat "$S/status.txt" 2>/dev/null || echo "No status yet."
  echo "--- recent events"; tail -n 8 "$S/history.log" 2>/dev/null
  if [ -s "$S/psiphon.last.log" ]; then
    echo "--- last crashed psiphon log"; tail -n 10 "$S/psiphon.last.log"
  fi
  docker ps -a --filter name=gate- --format '{{.Names}}: {{.Status}}'
}

MODE=\${1:-install}
case $MODE in
  status) show_status; exit 0 ;;
  uninstall)
    docker rm -f gate-ui gate-exit gate-warp >/dev/null 2>&1; docker network rm $NET >/dev/null 2>&1
    echo "Removed. You can now delete $BASE"; exit 0 ;;
  install|rescan) ;;
  *) die "unknown command $MODE" ;;
esac

mkdir -p "$S/bin" "$S/acct" "$S/warp" "$S/psiphon-data"
PROXY=""
PROXY_IP=""
for scheme in socks5h http; do
  trace=$(curl -s -m 10 -x "$scheme://$MAIN" https://www.cloudflare.com/cdn-cgi/trace)
  ip=$(printf '%s\\n' "$trace" | sed -n 's/^ip=//p')
  [ -n "$ip" ] && { PROXY="$scheme://$MAIN"; PROXY_IP="$ip"; break; }
done
REG=$(echo "$PROXY" | sed 's/^socks5h/socks5/')

${ipCollisionCheck}

fetch() {
  [ -s "$2" ] && return 0
  echo "download $(basename "$2")"
  if [ -n "$PROXY" ]; then
    curl -fL --retry 3 -m 600 -x "$PROXY" -o "$2.part" "$1"
  else
    curl -fL --retry 3 -m 600 -o "$2.part" "$1"
  fi || { rm -f "$2.part"; return 1; }
  mv "$2.part" "$2"
}
get_image() {
  docker image inspect "$1" >/dev/null 2>&1 && return 0
  docker pull "$1" && return 0
  echo "docker pull failed, fetching through the proxy instead"
  case $ARCH in amd64) C=x86_64 ;; *) C=arm64 ;; esac
  fetch "https://github.com/google/go-containerregistry/releases/latest/download/go-containerregistry_Linux_$C.tar.gz" "$S/bin/crane.tgz" &&
  tar xzf "$S/bin/crane.tgz" -C "$S/bin" crane &&
  { HTTPS_PROXY="$REG" HTTP_PROXY="$REG" "$S/bin/crane" pull --platform "linux/$ARCH" "$1" "$S/bin/img.tar" || "$S/bin/crane" pull --platform "linux/$ARCH" "$1" "$S/bin/img.tar"; } &&
  docker load -i "$S/bin/img.tar" && rm -f "$S/bin/img.tar" || { rm -f "$S/bin/img.tar"; return 1; }
}

say "1/5 components (main VPN at $MAIN: \${PROXY:-not reachable})"
get_image $IMG || die "cannot get the $IMG image; turn the main VPN on and retry"
if [ ! -x "$S/bin/warpscout" ]; then
  fetch "https://github.com/vernette/warpscout/releases/download/v$WS_VER/warpscout_\${WS_VER}_linux_$ARCH.tar.gz" "$S/bin/ws.tgz" || die "warpscout download failed"
  tar xzf "$S/bin/ws.tgz" -C "$S/bin" warpscout && chmod +x "$S/bin/warpscout" || die "warpscout unpack failed"
fi
if [ ! -x "$S/bin/mihomo" ]; then
  fetch "https://github.com/MetaCubeX/mihomo/releases/download/$MH_VER/mihomo-linux-$MH-$MH_VER.gz" "$S/bin/mihomo.gz" || die "mihomo download failed"
  gunzip -c "$S/bin/mihomo.gz" > "$S/bin/mihomo" && chmod +x "$S/bin/mihomo" || die "mihomo unpack failed"
fi
psiphon_exec_ok() {
  [ -x "$S/bin/psiphon" ] || return 1
  docker run --rm -u 0 --entrypoint sh -v "$S:/d" $IMG -c '/d/bin/psiphon -h >/dev/null 2>&1; rc=$?; [ "$rc" -ne 126 ] && [ "$rc" -ne 127 ]'
}
if ! psiphon_exec_ok; then
  [ -f "$S/bin/psiphon" ] && say "existing psiphon failed to run inside $IMG (likely glibc binary on Alpine), replacing with Alpine build"
  get_image swarupsengupta2007/psiphon:latest || die "Psiphon image download failed"
  c=$(docker create --platform "linux/$ARCH" swarupsengupta2007/psiphon:latest) && docker cp "$c:/usr/local/bin/psiphon" "$S/bin/psiphon.new" && docker rm "$c" >/dev/null 2>&1
  [ -s "$S/bin/psiphon.new" ] && mv "$S/bin/psiphon.new" "$S/bin/psiphon" && chmod +x "$S/bin/psiphon" || die "Psiphon missing in image"
  psiphon_exec_ok || die "Psiphon binary still cannot execute inside $IMG (rc 126/127)"
fi

say "2/5 WARP account and endpoint search (before touching running containers)"
${destructivePreClean}cat > "$S/provision.sh" <<'PROVISION'
${provisionSh}
PROVISION
chmod +x "$S/provision.sh"

[ -s "$S/secret" ] || head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \\n' > "$S/secret"
SECRET=$(cat "$S/secret")

if ! docker run --rm ${provisionNetworkFlag}-u 0 --entrypoint sh -e REG="$REG" -e SECRET="$SECRET" -v "$S:/d" $IMG /d/provision.sh; then
  if [ "$MODE" = rescan ]; then
    die "rescan failed; existing containers and config.yaml were left untouched"
  fi
  [ -s "$S/warp/config.yaml" ] || die "WARP setup failed (check main VPN / terminal output above)"
  say "WARNING: provision.sh failed, continuing with existing config.yaml"
fi

say "3/5 network and WARP layer"
${safePostClean}docker network inspect $NET >/dev/null 2>&1 || docker network create --subnet $SUBNET $NET >/dev/null || die "cannot create docker network (subnet $SUBNET in use?)"
LOGOPT="--log-opt max-size=5m --log-opt max-file=3"
docker run -d --name gate-warp --restart unless-stopped --network $NET --ip $IP_WARP $LOGOPT \\
  -u 0 --entrypoint /d/bin/mihomo -v "$S:/d" $IMG -d /d/warp >/dev/null || die "gate-warp failed to start"

say "4/5 exit layer"
cat > "$S/psiphon.template.raw" <<'PSI'
${psiphonTemplate}
PSI
sed "s/__IP_WARP__/$IP_WARP/g" "$S/psiphon.template.raw" > "$S/psiphon.template"
rm -f "$S/psiphon.template.raw"

cat > "$S/gate.sh" <<'GATE'
${gateSh}
GATE
chmod +x "$S/gate.sh"

rm -f "$S/status.txt" "$S/psiphon.last.log"
docker run -d --name gate-exit --restart unless-stopped --network $NET --ip $IP_EXIT $LOGOPT \\
  -p "$BIND_IP:$HTTP_PORT:8080" -p "$BIND_IP:$SOCKS_PORT:1080" -u 0 --entrypoint sh -v "$S:/d" \\
  -e SECRET="$SECRET" -e IP_WARP=$IP_WARP -e NAS_IP="$NAS_IP" -e HTTP_PORT=$HTTP_PORT \\
  $IMG /d/gate.sh >/dev/null || die "gate-exit failed to start (ports $HTTP_PORT/$SOCKS_PORT in use or BIND_IP invalid?)"${
    config.enableWebUi
      ? `

say "4b/5 Web node manager (Pixel Gate 1.01)"
cat > "$S/gate-ui.py" <<'GATEUI'
${gateUiPy}
GATEUI
chmod 644 "$S/gate-ui.py"
[ -s "$S/desired-region" ] || echo "${config.defaultLockedRegion || 'AUTO'}" > "$S/desired-region"
[ -s "$S/mode" ] || echo "${
          config.defaultLockedRegion && config.defaultLockedRegion !== 'AUTO' ? 'locked' : 'auto'
        }" > "$S/mode"
get_image $UI_IMG || die "cannot get $UI_IMG for gate-ui"
docker rm -f gate-ui >/dev/null 2>&1 || true
docker run -d --name gate-ui --restart unless-stopped --network $NET --ip $IP_UI $LOGOPT \\
  -p "$BIND_IP:$UI_PORT:8080" -u 0 -v "$S:/d" \\
  -e DATA_DIR=/d -e IP_WARP=$IP_WARP -e IP_EXIT=$IP_EXIT \\
  -e NAS_IP="$NAS_IP" -e HTTP_PORT=$HTTP_PORT -e SOCKS_PORT=$SOCKS_PORT \\
  -e UI_TOKEN='${safeUiToken}' \\
  $UI_IMG python3 /d/gate-ui.py >/dev/null || die "gate-ui failed to start (port $UI_PORT in use?)"
say "Web UI ready at http://$NAS_IP:$UI_PORT"`
      : ''
  }

say "5/5 end-to-end check (up to 10 minutes)"
i=0
while [ $i -lt 60 ]; do
  grep -q '^STATE: READY' "$S/status.txt" 2>/dev/null && { echo; show_status; echo; echo "SUCCESS. Now do the drill on the Pixel."; exit 0; }
  if [ -z "$(docker ps -q -f name=^gate-exit$)" ]; then
    echo; show_status
    docker logs --tail 20 gate-exit
    die "gate-exit stopped unexpectedly"
  fi
  if [ -s "$S/psiphon.last.log" ]; then
    echo; show_status
    die "psiphon exited immediately; inspect output above"
  fi
  sleep 10; i=$((i+1)); printf .
done
echo; show_status
echo "--- WARP line test"
docker run --rm --network $NET $IMG -s -m 30 -H "Authorization: Bearer $SECRET" "http://$IP_WARP:9090/group/WARP/delay?timeout=5000&url=https://www.gstatic.com/generate_204"; echo
echo "--- Psiphon log"; tail -n 20 "$S/psiphon.log"
die "not ready yet. It keeps retrying; send me everything above."
`;

  // Guarantee pure LF line endings
  return {
    installSh: installSh.replace(/\r\n/g, '\n'),
    provisionSh: provisionSh.replace(/\r\n/g, '\n'),
    gateSh: gateSh.replace(/\r\n/g, '\n'),
    psiphonTemplate: psiphonTemplate.replace(/\r\n/g, '\n'),
    gateUiPy: gateUiPy.replace(/\r\n/g, '\n'),
  };
}

/**
 * Representative snapshot of the legacy buggy install.sh before fixes,
 * used strictly so the user can audit & diff defects transparently.
 */
export const LEGACY_BUGGY_INSTALL_SH = `#!/bin/sh
NAS_IP=192.168.123.186
MAIN=$NAS_IP:1080
docker rm -f warp-auto warp-masque gate-exit gate-warp >/dev/null 2>&1
cat > "$S/provision.sh" <<'PROVISION'
/d/bin/warpscout register -plain -relay none -x "$REG" || exit 1
found=$(/d/bin/warpscout scan -p masque -P -json -conf /d/warp/t.yaml -conf-type mihomo | grep -o '"endpoint": *"[^"]*"' | head -n 4 | cut -d'"' -f4)
for ep in $found; do
  sed -e "s/server: .*/server: \${ep%:*}/" -e "s/port: .*/port: \${ep##*:}/" /d/warp/t.yaml >> /d/warp/proxies.new
done
/d/bin/mihomo -t -d /d/warp -f /d/warp/config.new || exit 1
PROVISION
docker run --rm -e REG="$REG" -v "$S:/d" curlimages/curl:latest /d/provision.sh || true
cat > "$S/psiphon.template" <<'PSI'
{
  "DataRootDirectory": "/d/psiphon-data/",
  "DeviceRegion": "CN",
  "EgressRegion": "__REGION__",
  "UpgradeDownloadURLs": [
    { "OnlyAfterAttempts": 0, "SkipVerify": true, "URL": "https://s3.amazonaws.com/psiphon/web/mjr4-p23r-puwl/psiphon3.exe.upgrade" }
  ],
  "UpstreamProxyURL": "socks5://172.31.250.10:1080"
}
PSI
curl -fsSL https://raw.githubusercontent.com/Psiphon-Labs/psiphon-tunnel-core-binaries/master/linux/psiphon-tunnel-core-x86_64 -o "$S/bin/psiphon"
docker run -d --name gate-exit -p 17890:8080 -p 17891:1080 -v "$S:/d" curlimages/curl:latest /d/gate.sh
`;
