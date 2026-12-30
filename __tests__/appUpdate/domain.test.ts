import {
  autoCheckDue,
  decide,
  shouldPrompt,
  CHECK_INTERVAL_MS,
} from '../../src/domain/appUpdate/decision';
import { canDownload, toNetworkKind } from '../../src/domain/appUpdate/network';
import {
  parseManifest,
  parseRelease,
  parseSidecar,
  UpdateInfo,
} from '../../src/domain/appUpdate/release';
import { canTransition } from '../../src/domain/appUpdate/state';
import { compareVersions, isVersion } from '../../src/domain/appUpdate/version';
import { manifestFor, releaseFor, SHA } from './fixtures';

test('versions', () => {
  expect(compareVersions('1.10.0', '1.9.9')).toBe(1);
  expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
  expect(['1.0', 'v1.0.0', '01.0.0', '1.0.0-rc1'].some(isVersion)).toBe(false);
});

test('decision: optional, mandatory, none, downgrade, versionCode', () => {
  const latest = {
    version: '1.2.0',
    versionCode: 5,
    minimumSupportedVersion: '1.1.0',
  } as UpdateInfo;
  expect(decide({ version: '1.1.0', versionCode: 3 }, latest)).toBe('optional');
  expect(decide({ version: '1.0.0', versionCode: 1 }, latest)).toBe(
    'mandatory',
  );
  expect(decide({ version: '1.2.0', versionCode: 5 }, latest)).toBe('none');
  expect(() => decide({ version: '1.3.0', versionCode: 4 }, latest)).toThrow();
  expect(() => decide({ version: '1.1.0', versionCode: 5 }, latest)).toThrow();
});

test('24-hour check interval and 3-day reminder', () => {
  expect(autoCheckDue(null, 0)).toBe(true);
  expect(autoCheckDue(1000, 1000 + CHECK_INTERVAL_MS - 1)).toBe(false);
  expect(autoCheckDue(1000, 1000 + CHECK_INTERVAL_MS)).toBe(true);
  expect(autoCheckDue(1000, 999)).toBe(true);
  const postponed = { version: '1.2.0', at: 0 };
  expect(shouldPrompt('1.2.0', postponed, 2 * CHECK_INTERVAL_MS)).toBe(false);
  expect(shouldPrompt('1.2.0', postponed, 3 * CHECK_INTERVAL_MS)).toBe(true);
  expect(shouldPrompt('1.3.0', postponed, 1)).toBe(true);
});

test('network policy', () => {
  expect(canDownload('wifi', false, false)).toBe(true);
  expect(canDownload('mobile', false, false)).toBe(false);
  expect(canDownload('mobile', false, true)).toBe(true);
  expect(canDownload('mobile', true, false)).toBe(true);
  expect(canDownload('none', true, true)).toBe(false);
  expect(toNetworkKind('cellular', true)).toBe('mobile');
});

test('install is reachable only after verification', () => {
  expect(canTransition('verified', 'installing')).toBe(true);
  expect(canTransition('downloading', 'installing')).toBe(false);
  expect(canTransition('updateAvailable', 'completed')).toBe(false);
});

test('rejects bad releases, manifests and checksum files', () => {
  const bad = (change: object) => () =>
    parseRelease(JSON.stringify({ ...releaseFor('1.2.0'), ...change }));
  expect(bad({})).not.toThrow();
  expect(bad({ draft: true })).toThrow();
  expect(bad({ prerelease: true })).toThrow();
  expect(bad({ tag_name: 'latest' })).toThrow();
  expect(bad({ assets: [] })).toThrow();
  const evil = releaseFor('1.2.0');
  evil.assets[0].browser_download_url = 'https://github.com.evil.test/x.apk';
  expect(() => parseRelease(JSON.stringify(evil))).toThrow();

  const manifest = (change: object) => () =>
    parseManifest(JSON.stringify({ ...manifestFor('1.2.0'), ...change }));
  expect(manifest({})).not.toThrow();
  for (const change of [
    { schemaVersion: 2 },
    { applicationId: 'com.other' },
    { versionCode: 0 },
    { releaseChannel: 'beta' },
    { minimumSupportedVersion: '2.0.0' },
    { apkAssetName: 'other.apk' },
    { sha256: 'abc' },
  ]) {
    expect(manifest(change)).toThrow();
  }
  expect(parseSidecar(`${SHA}  Tmoney-v1.2.0.apk\n`, 'Tmoney-v1.2.0.apk')).toBe(
    SHA,
  );
  expect(() =>
    parseSidecar(`${SHA}  other.apk`, 'Tmoney-v1.2.0.apk'),
  ).toThrow();
});
