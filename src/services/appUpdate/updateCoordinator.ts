/** Orchestrates check → confirm → download → verify → install. No financial data is touched. */
import {
  autoCheckDue,
  decide,
  shouldPrompt,
} from '../../domain/appUpdate/decision';
import {
  UpdateError,
  UpdateErrorCode,
  UPDATE_MESSAGES,
} from '../../domain/appUpdate/errors';
import { canDownload, NetworkKind } from '../../domain/appUpdate/network';
import {
  API_HEADERS,
  API_HOSTS,
  APPLICATION_ID,
  buildUpdateInfo,
  DOWNLOAD_HOSTS,
  LATEST_RELEASE_URL,
  parseManifest,
  parseRelease,
  parseSidecar,
  UpdateInfo,
} from '../../domain/appUpdate/release';
import {
  BUSY_STATES,
  canTransition,
  UpdateState,
} from '../../domain/appUpdate/state';
import { compareVersions, isVersion } from '../../domain/appUpdate/version';
import {
  InstalledApp,
  NetworkReader,
  PreferenceStore,
  UpdatePlatform,
  UpdatePreferences,
} from './ports';

export interface UpdateSnapshot {
  state: UpdateState;
  installed: InstalledApp | null;
  info: UpdateInfo | null;
  mandatory: UpdatePreferences['mandatory'];
  allowMobileData: boolean;
  lastSuccessfulCheck: number | null;
  network: NetworkKind;
  received: number;
  message: string;
  error: UpdateErrorCode | null;
  dialog: boolean;
  needsPermission: boolean;
}

export function createUpdateCoordinator(deps: {
  platform: UpdatePlatform;
  preferences: PreferenceStore;
  network: NetworkReader;
  clock: () => number;
}) {
  const { platform, preferences, network, clock } = deps;
  let snap: UpdateSnapshot = {
    state: 'idle',
    installed: null,
    info: null,
    mandatory: null,
    allowMobileData: false,
    lastSuccessfulCheck: null,
    network: 'none',
    received: 0,
    message: '',
    error: null,
    dialog: false,
    needsPermission: false,
  };
  const listeners = new Set<() => void>();
  const set = (patch: Partial<UpdateSnapshot>) => {
    snap = { ...snap, ...patch };
    listeners.forEach(l => l());
  };
  const to = (state: UpdateState, patch: Partial<UpdateSnapshot> = {}) => {
    if (state !== snap.state && !canTransition(snap.state, state)) {
      throw new Error(`Invalid update transition ${snap.state} -> ${state}`);
    }
    set({ message: '', error: null, ...patch, state });
  };
  const codeOf = (
    error: unknown,
    fallback: UpdateErrorCode,
  ): UpdateErrorCode => {
    const code = (error as { code?: string })?.code;
    return code && code in UPDATE_MESSAGES
      ? (code as UpdateErrorCode)
      : fallback;
  };

  let initialised: Promise<void> | null = null;
  let checking: Promise<void> | null = null;
  let prompted = false;
  let installing = false;
  let downloading = false;

  const init = () => {
    initialised ??= (async () => {
      const installed = await platform.installed();
      let prefs = await preferences.load();
      // A forced update stays in force until the installed version satisfies it.
      const required = prefs.mandatory;
      if (
        required &&
        !(
          isVersion(required.minimumSupportedVersion) &&
          compareVersions(installed.version, required.minimumSupportedVersion) <
            0
        )
      ) {
        prefs = await preferences.save({ mandatory: null });
      }
      await platform.deleteDownload().catch(() => undefined);
      set({
        installed,
        mandatory: prefs.mandatory,
        allowMobileData: prefs.allowMobileData,
        lastSuccessfulCheck: prefs.lastSuccessfulCheck,
      });
      if (prefs.pendingInstall) {
        await preferences.save({ pendingInstall: null });
        if (prefs.pendingInstall === installed.version) {
          to('completed', {
            message: `Updated to version ${installed.version}.`,
            dialog: true,
          });
        }
      }
    })();
    return initialised;
  };

  const fetchText = async (
    url: string,
    hosts: string[],
    headers: Record<string, string>,
    max: number,
  ) => {
    let response;
    try {
      response = await platform.getText(url, hosts, headers, max);
    } catch (error) {
      throw new UpdateError(codeOf(error, 'SERVICE_UNAVAILABLE'));
    }
    if (response.status !== 200) {
      throw new UpdateError('SERVICE_UNAVAILABLE', `HTTP ${response.status}`);
    }
    return response.body;
  };

  const fetchLatest = async (): Promise<UpdateInfo> => {
    const release = parseRelease(
      await fetchText(LATEST_RELEASE_URL, API_HOSTS, API_HEADERS, 1_000_000),
    );
    const manifest = parseManifest(
      await fetchText(release.manifest.url, DOWNLOAD_HOSTS, {}, 64_000),
    );
    const sha = parseSidecar(
      await fetchText(release.sidecar.url, DOWNLOAD_HOSTS, {}, 1_000),
      release.apk.name,
    );
    return buildUpdateInfo(release, manifest, sha);
  };

  const runCheck = async (manual: boolean) => {
    to('checking');
    try {
      if ((await network()) === 'none') {
        throw new UpdateError('NO_INTERNET');
      }
      const info = await fetchLatest();
      const decision = decide(snap.installed!, info);
      const mandatory =
        decision === 'mandatory'
          ? {
              version: info.version,
              minimumSupportedVersion: info.minimumSupportedVersion,
              notes: info.notes,
            }
          : null;
      const prefs = await preferences.save({
        lastSuccessfulCheck: clock(),
        mandatory,
      });
      set({ mandatory, lastSuccessfulCheck: prefs.lastSuccessfulCheck });
      if (decision === 'none') {
        to('idle', {
          info: null,
          message: 'You have the latest version.',
          dialog: false,
        });
        return;
      }
      const prompt =
        manual ||
        (!prompted && shouldPrompt(info.version, prefs.postponed, clock()));
      prompted ||= prompt;
      to('updateAvailable', {
        info,
        dialog: decision === 'optional' && prompt,
      });
    } catch (error) {
      const code = codeOf(error, 'SERVICE_UNAVAILABLE');
      // Automatic failures stay quiet; a known mandatory update stays in force.
      to('failed', {
        error: code,
        message: UPDATE_MESSAGES[code],
        dialog: false,
        info: null,
      });
    }
  };

  const check = async (manual: boolean): Promise<void> => {
    await init();
    if (checking) {
      return checking;
    }
    // Do not let an automatic check replace the "Updated" confirmation.
    if (
      BUSY_STATES.includes(snap.state) ||
      (!manual && snap.state === 'completed' && snap.dialog)
    ) {
      return;
    }
    // Claimed before any await, so a double tap cannot start two checks.
    checking = (async () => {
      const prefs = await preferences.load();
      // A mandatory screen needs release details, so it may check again after a restart.
      if (
        !manual &&
        !autoCheckDue(prefs.lastSuccessfulCheck, clock()) &&
        !(prefs.mandatory && !snap.info)
      ) {
        return;
      }
      await runCheck(manual);
    })().finally(() => {
      checking = null;
    });
    return checking;
  };

  const discard = () => platform.deleteDownload().catch(() => undefined);

  return {
    getSnapshot: () => snap,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    init,
    check,
    async setAllowMobileData(value: boolean) {
      await preferences.save({ allowMobileData: value });
      set({ allowMobileData: value });
    },
    async later() {
      if (snap.info && !snap.mandatory) {
        await preferences.save({
          postponed: { version: snap.info.version, at: clock() },
        });
      }
      set({ dialog: false });
    },
    showDialog() {
      set({ dialog: true });
    },
    closeDialog() {
      if (snap.state === 'downloading' || snap.state === 'verifying') {
        return;
      }
      if (snap.state === 'awaitingConfirmation') {
        to('updateAvailable', { dialog: false });
      } else {
        set({ dialog: false });
      }
    },
    /** "Update now": show size and network before anything is downloaded. */
    async requestDownload() {
      if (
        !snap.info ||
        ![
          'updateAvailable',
          'paused',
          'failed',
          'cancelled',
          'awaitingConfirmation',
        ].includes(snap.state)
      ) {
        return;
      }
      const kind = await network();
      to('awaitingConfirmation', { network: kind, dialog: true, received: 0 });
    },
    /** allowOnce applies to this call only and is never stored. */
    async startDownload(allowOnce = false) {
      const info = snap.info;
      if (downloading || !info || snap.state !== 'awaitingConfirmation') {
        return;
      }
      downloading = true;
      try {
        const kind = await network();
        set({ network: kind });
        if (!canDownload(kind, snap.allowMobileData, allowOnce)) {
          return;
        }
        to('downloading', { received: 0 });
        try {
          const file = await platform.download(
            info.apk.url,
            DOWNLOAD_HOSTS,
            info.apk.size,
            snap.allowMobileData || allowOnce,
            received => set({ received }),
          );
          to('verifying');
          if (
            file.size !== info.apk.size ||
            file.sha256.toLowerCase() !== info.sha256
          ) {
            throw new UpdateError('CHECKSUM_MISMATCH');
          }
          const apk = await platform.inspectApk();
          if (
            apk.packageName !== APPLICATION_ID ||
            apk.version !== info.version ||
            apk.versionCode !== info.versionCode ||
            apk.versionCode <= snap.installed!.versionCode ||
            apk.signatureMatches === false
          ) {
            throw new UpdateError('INVALID_APK');
          }
          to('verified', {
            message: 'APK verified successfully. Ready to install.',
          });
        } catch (error) {
          const code = codeOf(
            error,
            (snap.state as UpdateState) === 'verifying'
              ? 'INVALID_APK'
              : 'DOWNLOAD_FAILED',
          );
          await discard();
          const next =
            code === 'CANCELLED'
              ? 'cancelled'
              : code === 'NETWORK_CHANGED'
              ? 'paused'
              : 'failed';
          to(next, {
            error: code,
            message: UPDATE_MESSAGES[code],
            dialog: true,
          });
        }
      } finally {
        downloading = false;
      }
    },
    cancelDownload() {
      if (snap.state === 'downloading') {
        platform.cancelDownload();
      }
    },
    async install() {
      if (installing || snap.state !== 'verified' || !snap.info) {
        return;
      }
      installing = true;
      try {
        if (!(await platform.canInstall())) {
          set({
            needsPermission: true,
            message:
              'Please allow TMoney to install updates in Android settings.',
          });
          return;
        }
        await preferences.save({ pendingInstall: snap.info.version });
        to('installing', { needsPermission: false });
        await platform.install(snap.info.sha256);
      } catch {
        await preferences.save({ pendingInstall: null });
        await discard();
        to('failed', {
          error: 'INVALID_APK',
          message: UPDATE_MESSAGES.INVALID_APK,
        });
      } finally {
        installing = false;
      }
    },
    openInstallSettings: () => platform.openInstallSettings(),
    async onForeground() {
      await init();
      if (snap.state === 'installing') {
        const installed = await platform.installed();
        await preferences.save({ pendingInstall: null });
        if (installed.version === snap.info?.version) {
          to('completed', {
            installed,
            message: `Updated to version ${installed.version}.`,
            mandatory: null,
          });
        } else {
          to('verified', {
            message:
              'Installation was not completed. Your existing data is safe.',
          });
        }
        return;
      }
      if (
        snap.state === 'verified' &&
        snap.needsPermission &&
        (await platform.canInstall())
      ) {
        set({
          needsPermission: false,
          message: 'Permission granted. Ready to install.',
        });
        return;
      }
      await check(false);
    },
  };
}
export type UpdateCoordinator = ReturnType<typeof createUpdateCoordinator>;
