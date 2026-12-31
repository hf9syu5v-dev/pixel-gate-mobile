import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG } from '../types/gateway';
import {
  SAMPLE_WARPSCOUT_JSON,
  compareEndpointExtraction,
  extractWorkingEndpoints,
  generateMihomoYaml,
} from './endpointParser';
import { LEGACY_BUGGY_INSTALL_SH, generateArtifacts } from './scriptGenerator';
import { auditScript } from './scriptAuditor';
import { PRESET_LOGS, analyzeLogs, getDiagnosticCommands } from './logAnalyzer';

test('extractWorkingEndpoints ignores picks/torn, strips IPv6 brackets, and deduplicates', () => {
  const endpoints = extractWorkingEndpoints(SAMPLE_WARPSCOUT_JSON, 4);
  assert.equal(endpoints.length, 3);
  assert.deepEqual(
    endpoints.map((e) => ({ host: e.host, port: e.port, isIpv6: e.isIpv6 })),
    [
      { host: '162.159.198.2', port: 1701, isIpv6: false },
      { host: '2606:4700:d0::a29f:c001', port: 2408, isIpv6: true },
      { host: '8.34.146.176', port: 2408, isIpv6: false },
    ]
  );
});

test('extractWorkingEndpoints handles torn-only input and CRLF cleanly', () => {
  const raw = '{\r\n  "working": [],\r\n  "torn": [{"endpoint":"162.159.192.99:500"}]\r\n}';
  assert.deepEqual(extractWorkingEndpoints(raw), []);
});

test('compareEndpointExtraction exposes torn contamination and IPv6 bracket bug in legacy grep', () => {
  const sparseJson = `{
    "picks": [],
    "working": [{ "endpoint": "[2606:4700:d0::a29f:c001]:2408" }],
    "torn": [{ "endpoint": "162.159.192.99:500" }]
  }`;
  const cmp = compareEndpointExtraction(sparseJson, 4);
  assert.equal(cmp.validJson, true);
  assert.equal(cmp.fixedOutput.length, 1);
  assert.equal(cmp.fixedOutput[0].host, '2606:4700:d0::a29f:c001');
  assert.equal(cmp.contaminatedCount, 1);
  assert.equal(cmp.brokenIpv6Count, 1);
});

test('generateMihomoYaml quotes IPv6 hosts and toggles /32 CIDR', () => {
  const eps = extractWorkingEndpoints(SAMPLE_WARPSCOUT_JSON);
  const withCidr = generateMihomoYaml(eps, { protocolTag: 'masque', enforceCidr32: true });
  assert.match(withCidr, /server: "2606:4700:d0::a29f:c001"/);
  assert.match(withCidr, /ip: 172\.16\.0\.2\/32/);

  const withoutCidr = generateMihomoYaml(eps, { protocolTag: 'wg', enforceCidr32: false });
  assert.match(withoutCidr, /ip: 172\.16\.0\.2\n/);
  assert.match(withoutCidr, /type: wireguard/);
});

test('auditScript passes default generated install.sh with zero fatal or warn findings', () => {
  const artifacts = generateArtifacts(DEFAULT_CONFIG);
  assert.equal(artifacts.installSh.includes('\r\n'), false);
  const audit = auditScript(artifacts.installSh);
  assert.equal(audit.fatalCount, 0);
  assert.equal(audit.warnCount, 0);
  assert.equal(audit.passCount, 16);
  assert.match(artifacts.installSh, /psiphon_exec_ok\(\)/);
  assert.doesNotMatch(artifacts.installSh, /psiphon-tunnel-core-x86_64/);
  assert.match(artifacts.installSh, /gate-ui\.py/);
  assert.match(artifacts.gateSh, /read_desired_region/);
});

test('Pixel Gate 1.0 mode omits gate-ui container while 1.01 emits safe gate-ui.py', () => {
  const v1 = generateArtifacts({ ...DEFAULT_CONFIG, enableWebUi: false });
  assert.match(v1.installSh, /# Pixel Gate 1\.0 —/);
  assert.doesNotMatch(v1.installSh, /--name gate-ui/);
  assert.doesNotMatch(v1.gateSh, /read_desired_region/);
  assert.equal(auditScript(v1.installSh).fatalCount, 0);

  const v101 = generateArtifacts({ ...DEFAULT_CONFIG, enableWebUi: true, uiPort: 18892, uiAuthToken: "s'e\"c" });
  assert.match(v101.installSh, /# Pixel Gate 1\.01 —/);
  assert.match(v101.installSh, /UI_PORT=18892/);
  assert.match(v101.installSh, /UI_TOKEN='sec'/);
  assert.match(v101.gateUiPy, /ALLOWED_REGIONS = set\(/);
  assert.doesNotMatch(v101.gateUiPy, /subprocess\.|os\.system/);
});

test('auditScript catches CRLF and legacy bugs when fix flags are disabled or scanning legacy script', () => {
  const legacyAudit = auditScript(LEGACY_BUGGY_INSTALL_SH);
  assert.ok(legacyAudit.fatalCount >= 5, `expected >= 5 fatal, got ${legacyAudit.fatalCount}`);
  assert.ok(legacyAudit.findings.some((f) => f.id === 'psiphon-alpine-compat' && f.severity === 'fatal'));
  assert.ok(legacyAudit.warnCount >= 4, `expected >= 4 warn, got ${legacyAudit.warnCount}`);

  const crlfAudit = auditScript(generateArtifacts(DEFAULT_CONFIG).installSh.replace(/\n/g, '\r\n'));
  assert.equal(crlfAudit.hasCrlf, true);
  assert.ok(crlfAudit.findings.some((f) => f.id === 'crlf' && f.severity === 'fatal'));

  const disabledTorn = generateArtifacts({
    ...DEFAULT_CONFIG,
    fixes: { ...DEFAULT_CONFIG.fixes, filterTornOnly: false },
  });
  const tornAudit = auditScript(disabledTorn.installSh);
  assert.ok(tornAudit.findings.some((f) => f.id === 'torn-grep' && f.severity === 'fatal'));
  const disabledMtu = generateArtifacts({
    ...DEFAULT_CONFIG,
    fixes: { ...DEFAULT_CONFIG.fixes, capWgMtu: false },
  });
  assert.ok(auditScript(disabledMtu.installSh).findings.some((f) => f.id === 'wg-mtu' && f.severity === 'warn'));
});

test('generateArtifacts reflects custom NAS_IP, BIND_IP, ports, and regions', () => {
  const artifacts = generateArtifacts({
    ...DEFAULT_CONFIG,
    nasIp: '192.168.123.200',
    bindMode: 'all_interfaces',
    httpPort: 18890,
    regions: ['JP', 'NL'],
  });
  assert.match(artifacts.installSh, /NAS_IP=\$\{NAS_IP:-192\.168\.123\.200\}/);
  assert.match(artifacts.installSh, /BIND_IP=\$\{BIND_IP:-0\.0\.0\.0\}/);
  assert.match(artifacts.installSh, /HTTP_PORT=18890;/);
  assert.match(artifacts.gateSh, /REGIONS=\$\{REGIONS:-"JP NL"\}/);
  assert.match(artifacts.psiphonTemplate, /"UpstreamProxyURL": "socks5:\/\/__IP_WARP__:1080"/);
  assert.match(artifacts.psiphonTemplate, /"EmitDiagnosticNotices": true/);
  assert.match(artifacts.gateSh, /exited early \(rc=\$rc/);
});

test('analyzeLogs diagnoses real Synology log: silent 0-byte psiphon exit, MTU too long, double-hop, and WARP stats', () => {
  const realNas = analyzeLogs(PRESET_LOGS[0].content);
  assert.equal(realNas.warpOkCount, 20);
  assert.equal(realNas.warpLatencyRange, '731–1503 ms');
  assert.equal(realNas.warpExitLoc, 'US');
  assert.equal(realNas.proxyHttpCode, '000');
  assert.ok(realNas.issues.some((i) => i.id === 'psiphon-rc-127'));
  assert.ok(realNas.issues.some((i) => i.id === 'docker-proxy-refused'));
  assert.ok(realNas.issues.some((i) => i.id === 'wg-mtu-too-long'));
  assert.ok(realNas.issues.some((i) => i.id === 'ip-collision'));
  assert.ok(realNas.issues.some((i) => i.id === 'proxy-http-000'));
  assert.ok(realNas.issues.some((i) => i.id === 'warp-healthy'));

  const cmds = getDiagnosticCommands();
  assert.doesNotMatch(cmds[0].command, /\|\s*head[^\n]*\$\?/);
  assert.match(cmds[0].command, /rc=\$\?;\s*head -n 5 \/tmp\/h;\s*echo "NEW_RC=\$rc"/);

  const silentOnly = analyzeLogs(PRESET_LOGS[0].content.replace(/NO_TIMEOUT_RC=127\n?/, ''));
  assert.ok(silentOnly.issues.some((i) => i.id === 'psiphon-silent-exit'));

  const crash = analyzeLogs(PRESET_LOGS[1].content);
  assert.ok(crash.issues.some((i) => i.id === 'x509-ca'));
  assert.ok(crash.issues.some((i) => i.id === 'warp-refused'));
  assert.ok(crash.issues.some((i) => i.id === 'psiphon-exit'));

  const ipv6 = analyzeLogs(PRESET_LOGS[2].content);
  assert.ok(ipv6.issues.some((i) => i.id === 'ip-collision'));
  assert.ok(ipv6.issues.some((i) => i.id === 'ipv6-yaml'));
  assert.ok(ipv6.issues.some((i) => i.id === 'warp-timeout'));
});
