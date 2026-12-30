import { updatePreferenceRepository } from '../../src/data/repositories/updatePreferenceRepository';
import { CHECK_INTERVAL_MS } from '../../src/domain/appUpdate/decision';
import { UpdateError } from '../../src/domain/appUpdate/errors';
import { NetworkKind } from '../../src/domain/appUpdate/network';
import { ApkInfo, UpdatePlatform } from '../../src/services/appUpdate/ports';
import { createUpdateCoordinator } from '../../src/services/appUpdate/updateCoordinator';
import { manifestFor, releaseFor, SHA } from './fixtures';

function world() {
  const w = {
    version: '1.1.0',
    minimum: '1.0.0',
    network: 'wifi' as NetworkKind,
    now: 1_000_000,
    file: null as string | null,
    installed: { version: '1.1.0', versionCode: 3 },
    latest: '1.2.0',
    apiStatus: 200,
    sha: SHA,
    apk: {
      packageName: 'com.tmoney.app',
      version: '1.2.0',
      versionCode: 5,
      signatureMatches: true,
    } as ApkInfo,
    downloadError: null as null | string,
    canInstall: true,
    calls: [] as string[],
  };
  const platform: UpdatePlatform = {
    installed: async () => ({ ...w.installed }),
    async getText(url) {
      w.calls.push('get');
      if (url.includes('api.github.com')) {
        return {
          status: w.apiStatus,
          body: JSON.stringify(releaseFor(w.latest)),
        };
      }
      const body = url.endsWith('.json')
        ? JSON.stringify(manifestFor(w.latest, w.minimum))
        : `${SHA}  Tmoney-v${w.latest}.apk`;
      return { status: 200, body };
    },
    async download(_url, _hosts, size, _mobile, progress) {
      w.calls.push('download');
      if (w.downloadError) {
        throw new UpdateError(w.downloadError as any);
      }
      progress(size);
      return { size, sha256: w.sha };
    },
    cancelDownload: () => undefined,
    inspectApk: async () => w.apk,
    canInstall: async () => w.canInstall,
    openInstallSettings: async () => undefined,
    install: async () => {
      w.calls.push('install');
    },
    deleteDownload: async () => undefined,
  };
  const start = () =>
    createUpdateCoordinator({
      platform,
      preferences: updatePreferenceRepository({
        read: async () => w.file,
        write: async content => {
          w.file = content;
        },
      }),
      network: async () => w.network,
      clock: () => w.now,
    });
  return { w, start };
}

test('happy path: check, confirm, download, verify, install, confirm after restart', async () => {
  const { w, start } = world();
  const c = start();
  await c.onForeground();
  expect(c.getSnapshot()).toMatchObject({
    state: 'updateAvailable',
    dialog: true,
    mandatory: null,
  });
  await c.requestDownload();
  expect(w.calls).not.toContain('download');
  await c.startDownload();
  expect(c.getSnapshot().state).toBe('verified');
  await c.install();
  expect(c.getSnapshot().state).toBe('installing');
  w.installed = { version: '1.2.0', versionCode: 5 };
  const next = start();
  await next.init();
  expect(next.getSnapshot()).toMatchObject({
    state: 'completed',
    message: 'Updated to version 1.2.0.',
  });
});

test('cancelled installer is not reported as success', async () => {
  const { start } = world();
  const c = start();
  await c.onForeground();
  await c.requestDownload();
  await c.startDownload();
  await c.install();
  await c.onForeground();
  expect(c.getSnapshot().state).toBe('verified');
  expect(c.getSnapshot().message).toMatch(/not completed/);
});

test('automatic check once per 24 hours; failures do not count; no duplicate checks', async () => {
  const { w, start } = world();
  w.apiStatus = 503;
  const c = start();
  await c.onForeground();
  expect(c.getSnapshot()).toMatchObject({
    error: 'SERVICE_UNAVAILABLE',
    lastSuccessfulCheck: null,
    dialog: false,
  });
  w.apiStatus = 200;
  w.latest = '1.1.0';
  await Promise.all([c.check(true), c.check(true)]);
  expect(w.calls).toHaveLength(4); // one failed request, then one full check
  await c.onForeground();
  expect(w.calls).toHaveLength(4);
  w.now += CHECK_INTERVAL_MS;
  await c.onForeground();
  expect(w.calls.length).toBeGreaterThan(4);
});

test('Later hides the prompt for three days', async () => {
  const { w, start } = world();
  const first = start();
  await first.onForeground();
  await first.later();
  for (const [days, dialog] of [
    [1, false],
    [3, true],
  ] as const) {
    w.now = 1_000_000 + days * CHECK_INTERVAL_MS;
    const c = start();
    await c.onForeground();
    expect(c.getSnapshot()).toMatchObject({ state: 'updateAvailable', dialog });
  }
});

test('mandatory update survives restart and API failure, and clears once installed', async () => {
  const { w, start } = world();
  w.minimum = '1.2.0';
  await start().onForeground();
  w.apiStatus = 500;
  const offline = start();
  await offline.onForeground();
  expect(offline.getSnapshot().mandatory).toMatchObject({
    minimumSupportedVersion: '1.2.0',
  });
  w.installed = { version: '1.2.0', versionCode: 5 };
  const updated = start();
  await updated.init();
  expect(updated.getSnapshot().mandatory).toBeNull();
});

test('mobile data: blocked, allow once is not remembered', async () => {
  const { w, start } = world();
  w.network = 'mobile';
  const c = start();
  await c.onForeground();
  await c.requestDownload();
  await c.startDownload();
  expect(w.calls).not.toContain('download');
  w.downloadError = 'NETWORK_CHANGED';
  await c.startDownload(true);
  expect(c.getSnapshot().state).toBe('paused');
  await c.requestDownload();
  await c.startDownload();
  expect(c.getSnapshot().state).toBe('awaitingConfirmation');
  expect(JSON.parse(w.file!).allowMobileData).toBe(false);
});

test.each([
  ['checksum', { sha: 'b'.repeat(64) }, 'CHECKSUM_MISMATCH'],
  [
    'package',
    {
      apk: {
        packageName: 'x',
        version: '1.2.0',
        versionCode: 5,
        signatureMatches: true,
      },
    },
    'INVALID_APK',
  ],
  [
    'signature',
    {
      apk: {
        packageName: 'com.tmoney.app',
        version: '1.2.0',
        versionCode: 5,
        signatureMatches: false,
      },
    },
    'INVALID_APK',
  ],
  [
    'versionCode',
    {
      apk: {
        packageName: 'com.tmoney.app',
        version: '1.2.0',
        versionCode: 6,
        signatureMatches: true,
      },
    },
    'INVALID_APK',
  ],
])('a bad %s never reaches the installer', async (_name, change, code) => {
  const { w, start } = world();
  Object.assign(w, change);
  const c = start();
  await c.onForeground();
  await c.requestDownload();
  await c.startDownload();
  await c.install();
  expect(c.getSnapshot()).toMatchObject({ state: 'failed', error: code });
  expect(w.calls).not.toContain('install');
});

test('missing install permission keeps the verified file and waits', async () => {
  const { w, start } = world();
  w.canInstall = false;
  const c = start();
  await c.onForeground();
  await c.requestDownload();
  await c.startDownload();
  await c.install();
  expect(c.getSnapshot()).toMatchObject({
    state: 'verified',
    needsPermission: true,
  });
  w.canInstall = true;
  await c.onForeground();
  expect(c.getSnapshot().needsPermission).toBe(false);
});
