import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_CONFIG } from '../types/gateway';
import {
  DEFAULT_IGNITION_SETTINGS,
  auditSingboxProfile,
  buildApkGuideCommands,
  buildNasLockRegionCurl,
  buildSingboxImportUrl,
  generateSingboxProfile,
  parseBackupNodeUri,
  parseExitProbeText,
  parseReservedBytes,
} from './singboxIgnition';

test('parseReservedBytes parses valid triplets and rejects invalid values', () => {
  assert.deepEqual(parseReservedBytes('0,0,0'), [0, 0, 0]);
  assert.deepEqual(parseReservedBytes(' 12, 240, 7 '), [12, 240, 7]);
  assert.equal(parseReservedBytes('0,300,1'), null);
  assert.equal(parseReservedBytes('1,2'), null);
  assert.equal(parseReservedBytes(''), null);
});

test('parseBackupNodeUri supports socks5, http, vless reality, and ss URIs', () => {
  const s5 = parseBackupNodeUri('socks5://user:pass@1.2.3.4:1080#MyNode');
  assert.equal(s5.ok, true);
  if (s5.ok) {
    assert.equal(s5.protocol, 'socks');
    assert.equal(s5.label, 'MyNode');
    assert.equal(s5.outbound.server_port, 1080);
  }

  const vless = parseBackupNodeUri(
    'vless://11111111-2222-3333-4444-555555555555@example.com:443?security=reality&sni=www.microsoft.com&fp=chrome&pbk=abc123&sid=deadbeef&flow=xtls-rprx-vision#JP-Backup'
  );
  assert.equal(vless.ok, true);
  if (vless.ok) {
    assert.equal(vless.protocol, 'vless');
    assert.equal(vless.label, 'JP-Backup');
    assert.equal((vless.outbound.tls as Record<string, unknown>).server_name, 'www.microsoft.com');
  }

  const ss = parseBackupNodeUri(`ss://${Buffer.from('aes-256-gcm:secretpass').toString('base64')}@8.8.4.4:8388#SS-US`);
  assert.equal(ss.ok, true);
  if (ss.ok) {
    assert.equal(ss.protocol, 'shadowsocks');
    assert.equal(ss.outbound.method, 'aes-256-gcm');
    assert.equal(ss.outbound.server, '8.8.4.4');
  }

  const bad = parseBackupNodeUri('vmess://unsupported');
  assert.equal(bad.ok, false);
});

test('generateSingboxProfile produces valid 1.12 endpoints and 1.10 legacy profiles with LF endings', () => {
  const modern = generateSingboxProfile(DEFAULT_CONFIG, {
    ...DEFAULT_IGNITION_SETTINGS,
    mode: '5g-standalone',
    schemaTarget: '1.12',
    targetRegion: 'JP',
    warp: {
      ...DEFAULT_IGNITION_SETTINGS.warp,
      privateKey: 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
    },
  });
  assert.equal(modern.json.includes('\r\n'), false);
  assert.equal(modern.hasPlaceholderWarpKey, false);
  const parsedModern = JSON.parse(modern.json) as Record<string, unknown>;
  assert.ok(Array.isArray(parsedModern.endpoints));
  const auditModern = auditSingboxProfile(modern.json);
  assert.equal(auditModern.fatalCount, 0);
  assert.equal(auditModern.warnCount, 0);

  const homeNas = generateSingboxProfile(
    { ...DEFAULT_CONFIG, nasIp: '192.168.123.200', socksPort: 18891 },
    {
      ...DEFAULT_IGNITION_SETTINGS,
      mode: 'home-nas',
      schemaTarget: '1.10',
      warp: { ...DEFAULT_IGNITION_SETTINGS.warp, enabled: false },
    }
  );
  const parsedHome = JSON.parse(homeNas.json) as { outbounds: Record<string, unknown>[] };
  const nasNode = parsedHome.outbounds.find((o) => o.tag === 'nas-pixel-gate');
  assert.ok(nasNode);
  assert.equal(nasNode.server, '192.168.123.200');
  assert.equal(nasNode.server_port, 18891);
  assert.equal(auditSingboxProfile(homeNas.json).fatalCount, 0);
});

test('auditSingboxProfile flags placeholder WARP key, strict_route, and non-1280 MTU', () => {
  const res = generateSingboxProfile(DEFAULT_CONFIG, {
    ...DEFAULT_IGNITION_SETTINGS,
    strictRoute: true,
    warp: { ...DEFAULT_IGNITION_SETTINGS.warp, privateKey: '', mtu: 1420 },
  });
  const audit = auditSingboxProfile(res.json);
  assert.equal(audit.fatalCount, 0);
  assert.ok(audit.items.some((i) => i.id === 'warp-key' && i.severity === 'warn'));
  assert.ok(audit.items.some((i) => i.id === 'handoff' && i.severity === 'warn'));
  assert.ok(audit.items.some((i) => i.id === 'mtu' && i.severity === 'warn'));
});

test('parseExitProbeText accurately classifies Google VPN, Cloudflare WARP, and unknown text', () => {
  const google = parseExitProbeText(
    JSON.stringify({ ip: '104.132.10.2', country: 'JP', org: 'AS15169 Google LLC' })
  );
  assert.equal(google.ok, true);
  assert.equal(google.kind, 'google_vpn');
  assert.equal(google.country, 'JP');

  const warp = parseExitProbeText('fl=42f1\nip=104.28.198.19\nloc=SG\ncolo=SIN\nwarp=on');
  assert.equal(warp.ok, true);
  assert.equal(warp.kind, 'cloudflare_warp');
  assert.equal(warp.colo, 'SIN');

  const unknown = parseExitProbeText('hello world');
  assert.equal(unknown.ok, false);
  assert.equal(unknown.kind, 'unknown');
});

test('buildSingboxImportUrl and helper commands format cleanly', () => {
  const deepLink = buildSingboxImportUrl('https://example.com/pixel-gate.json', 'Pixel Gate JP');
  assert.ok(deepLink?.startsWith('sing-box://import-remote-profile?url='));
  assert.ok(deepLink?.includes('#Pixel%20Gate%20JP'));
  assert.equal(buildSingboxImportUrl('javascript:alert(1)'), null);

  const nasCurl = buildNasLockRegionCurl({ ...DEFAULT_CONFIG, uiAuthToken: 'tok123' }, 'JP');
  assert.match(nasCurl, /X-Gate-Token: tok123/);
  assert.match(nasCurl, /"region":"JP"/);

  const guide = buildApkGuideCommands('192.168.123.186');
  assert.match(guide.winAdbInstall, /adb install -r pixel-gate-mobile-debug\.apk/);
});

test('Android APK CI files satisfy repo contracts and avoid missing-lockfile / secrets traps', () => {
  const root = process.cwd();
  const cap = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8')) as Record<string, unknown>;
  assert.equal(cap.appId, 'io.pixelgate.mobile');
  assert.equal(cap.webDir, 'dist');
  assert.equal('bundledWebRuntime' in cap, false);

  const netCfg = fs.readFileSync(path.join(root, 'android-patches/network_security_config.xml'), 'utf8');
  assert.match(netCfg, /cleartextTrafficPermitted="true"/);

  const workflow = fs.readFileSync(path.join(root, '.github/workflows/build-android-apk.yml'), 'utf8');
  assert.doesNotMatch(workflow, /if:\s*\$\{\{[^}]*secrets\./);
  assert.doesNotMatch(workflow, /android-actions\/setup-android@v3/);
  assert.match(workflow, /android-actions\/setup-android@v4/);
  assert.match(workflow, /actions\/checkout@v7/);
  assert.match(workflow, /actions\/setup-node@v7/);
  assert.match(workflow, /actions\/setup-java@v6/);
  assert.match(workflow, /actions\/upload-artifact@v7/);
  assert.match(workflow, /assembleDebug/);
  assert.match(workflow, /apply-android-config\.mjs/);
  assert.match(workflow, /node-version:\s*'22'/);
  assert.match(workflow, /platforms;android-34/);

  // Contract check: never enable cache: 'npm' unless an npm/yarn lockfile actually exists in repo root
  const hasNpmCache = /^\s*cache:\s*['"]?npm['"]?/m.test(workflow);
  const hasNpmLock =
    fs.existsSync(path.join(root, 'package-lock.json')) ||
    fs.existsSync(path.join(root, 'npm-shrinkwrap.json')) ||
    fs.existsSync(path.join(root, 'yarn.lock'));
  assert.equal(
    hasNpmCache && !hasNpmLock,
    false,
    'workflow enables cache: npm without package-lock.json / yarn.lock in repo root'
  );
});
