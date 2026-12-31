import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG } from '../types/gateway';
import {
  buildAndroidProxyCommands,
  buildBridgeBaseUrl,
  buildRollback10Command,
  buildUpgrade101Command,
  classifyBridgeError,
  filterRegions,
  formatDuration,
  getRegionProfile,
  parseConfigBundle,
  serializeConfigBundle,
} from './androidRuntime';

test('filterRegions matches by code, Chinese name, city, and region bucket', () => {
  assert.equal(filterRegions('', 'all').length, 25);
  assert.ok(filterRegions('', 'recommended').some((r) => r.code === 'SG'));
  assert.ok(filterRegions('', 'asia').some((r) => r.code === 'JP'));
  assert.ok(filterRegions('', 'eu').some((r) => r.code === 'DE'));
  assert.ok(filterRegions('', 'na').some((r) => r.code === 'US'));
  assert.deepEqual(
    filterRegions('日本', 'all').map((r) => r.code),
    ['JP']
  );
  assert.deepEqual(
    filterRegions('EWR', 'all').map((r) => r.code),
    ['US']
  );
  assert.equal(filterRegions('nonexistent-xyz', 'all').length, 0);
});

test('getRegionProfile falls back cleanly to AUTO for unknown region codes', () => {
  assert.equal(getRegionProfile('us').code, 'US');
  assert.equal(getRegionProfile('ZZ').code, 'AUTO');
});

test('formatDuration formats HH:MM:SS deterministically and clamps negatives', () => {
  assert.equal(formatDuration(-5), '00:00:00');
  assert.equal(formatDuration(0), '00:00:00');
  assert.equal(formatDuration(65), '00:01:05');
  assert.equal(formatDuration(3661), '01:01:01');
});

test('buildAndroidProxyCommands builds valid HTTP, SOCKS5, ADB, and Termux strings', () => {
  const cmds = buildAndroidProxyCommands('192.168.123.200', 18890, 18891);
  assert.equal(cmds.httpUri, 'http://192.168.123.200:18890');
  assert.equal(cmds.socksUri, 'socks5://192.168.123.200:18891');
  assert.match(cmds.adbSetProxy, /http_proxy 192\.168\.123\.200:18890/);
  assert.match(cmds.termuxEnv, /all_proxy=socks5h:\/\/192\.168\.123\.200:18891/);
});

test('upgrade and rollback commands sanitize UI_TOKEN and preserve crane bypass', () => {
  const up = buildUpgrade101Command({
    ...DEFAULT_CONFIG,
    uiAuthToken: "a'b\"c\\d",
    uiPort: 19999,
  });
  assert.match(up, /UI_TOKEN='abcd'/);
  assert.match(up, /19999:8080/);
  assert.match(up, /crane/);

  const rb = buildRollback10Command();
  assert.match(rb, /docker rm -f gate-ui/);
});

test('config bundle serialize and parse round-trip safely and reject malformed input', () => {
  const custom = { ...DEFAULT_CONFIG, nasIp: '10.0.0.5', httpPort: 19000 };
  const raw = serializeConfigBundle(custom);
  const parsed = parseConfigBundle(raw);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.config.nasIp, '10.0.0.5');
    assert.equal(parsed.config.httpPort, 19000);
    assert.equal(parsed.config.fixes.capWgMtu, true);
  }

  const bad = parseConfigBundle('{invalid');
  assert.equal(bad.ok, false);
  const badIp = parseConfigBundle('{"nasIp":"a"}');
  assert.equal(badIp.ok, false);
});

test('bridge URL builder and error classifier handle invalid ports and HTTPS mixed content', () => {
  assert.equal(buildBridgeBaseUrl('192.168.123.186', 17892), 'http://192.168.123.186:17892');
  assert.equal(buildBridgeBaseUrl('', 17892), null);
  assert.equal(buildBridgeBaseUrl('192.168.123.186', 99999), null);

  const mixed = classifyBridgeError(new Error('fail'), 'http://192.168.123.186:17892/api/status', 'https:');
  assert.equal(mixed.errorType, 'mixed_content');

  const net = classifyBridgeError(new Error('fail'), 'http://192.168.123.186:17892/api/status', 'http:');
  assert.equal(net.errorType, 'network');
});
