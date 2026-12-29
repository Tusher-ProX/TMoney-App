/** Backup modes, network policy, one-at-a-time queue and debounce (TM-DOC-002 §8). */
import { Database } from '../data/database';
import {
  AuthRequiredError,
  NetworkPolicyError,
  SyncError,
  TmoneyError,
} from '../domain/errors';
import { BackupPayload, BackupScope, ImportMode } from '../domain/types';
import { BackupService } from '../services/backupService';

export type BackupMode = 'manual' | 'on_change' | 'daily';
export type NetworkPolicy = 'wifi_only' | 'any_network';
export interface BackupSettings {
  mode: BackupMode;
  network: NetworkPolicy;
  autoScope: BackupScope;
}
export interface NetworkState {
  connected: boolean;
  type: string;
}
export interface CloudStore {
  userId(): string | null;
  upload(uid: string, scope: BackupScope, content: string): Promise<void>;
  download(uid: string, scope: BackupScope): Promise<string>;
}
export interface BackupResult {
  scope: BackupScope;
  uploadedAt: string;
  counts: Record<string, number>;
}
export interface BackupStatus {
  lastSuccess: string | null;
  pending: boolean;
  error: string | null;
}

export const DEBOUNCE_MS = 30_000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function createBackupEngine(deps: {
  db: Database;
  backup: BackupService;
  cloud: CloudStore;
  network: () => Promise<NetworkState>;
  clock: () => Date;
  onStatus?: () => void;
}) {
  const { db, backup, cloud, network, clock } = deps;
  const notify = () => deps.onStatus?.();

  const get = async (key: string): Promise<string | null> => {
    const [row] = await db.all(
      'SELECT value FROM backup_settings WHERE key = ?',
      [key],
    );
    return row ? String(row.value) : null;
  };
  const set = (key: string, value: string) =>
    db.run(
      'INSERT INTO backup_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      [key, value],
    );

  const settings = async (): Promise<BackupSettings> => ({
    mode: ((await get('mode')) as BackupMode) ?? 'manual',
    network: ((await get('network')) as NetworkPolicy) ?? 'wifi_only',
    autoScope: ((await get('auto_scope')) as BackupScope) ?? 'all',
  });

  const requireAccess = async (): Promise<string> => {
    const uid = cloud.userId();
    if (!uid) {
      throw new AuthRequiredError();
    }
    const policy = (await settings()).network;
    const state = await network();
    if (!state.connected) {
      throw new NetworkPolicyError('No internet connection.');
    }
    if (
      policy === 'wifi_only' &&
      state.type !== 'wifi' &&
      state.type !== 'ethernet'
    ) {
      throw new NetworkPolicyError(
        'Backup is set to Wi-Fi only. Connect to Wi-Fi and retry.',
      );
    }
    return uid;
  };

  // One upload or restore at a time.
  let chain: Promise<unknown> = Promise.resolve();
  const exclusive = <T>(task: () => Promise<T>): Promise<T> => {
    const result = chain.then(task);
    chain = result.catch(() => undefined);
    return result;
  };

  const waiting = new Map<BackupScope, Promise<BackupResult>>();

  const upload = async (scope: BackupScope): Promise<BackupResult> => {
    try {
      const uid = await requireAccess();
      const payload: BackupPayload = await backup.snapshot(scope);
      await set(`pending_${scope}`, '');
      try {
        await cloud.upload(uid, scope, JSON.stringify(payload));
      } catch (error) {
        throw new SyncError(
          `Upload failed. Your data on this phone is safe. ${
            (error as Error).message
          }`,
        );
      }
      const uploadedAt = clock().toISOString();
      await set(`success_${scope}`, uploadedAt);
      await set(`error_${scope}`, '');
      const counts = Object.fromEntries(
        Object.entries(payload.data).map(([k, v]) => [
          k,
          (v as unknown[]).length,
        ]),
      );
      return { scope, uploadedAt, counts };
    } catch (error) {
      await set(`pending_${scope}`, '1');
      await set(`error_${scope}`, (error as TmoneyError).message);
      throw error;
    } finally {
      notify();
    }
  };

  /** Coalesces repeated requests for a scope that has not started yet. */
  const run = (scope: BackupScope): Promise<BackupResult> => {
    let queued = waiting.get(scope);
    if (!queued) {
      queued = exclusive(() => {
        waiting.delete(scope);
        return upload(scope);
      });
      waiting.set(scope, queued);
    }
    return queued;
  };

  const quietly = (scope: BackupScope) => run(scope).catch(() => undefined);
  let timer: ReturnType<typeof setTimeout> | null = null;

  return {
    settings,
    run,
    async saveSettings(next: BackupSettings) {
      await set('mode', next.mode);
      await set('network', next.network);
      await set('auto_scope', next.autoScope);
      if (next.mode !== 'on_change' && timer) {
        clearTimeout(timer);
        timer = null;
      }
      notify();
    },
    async status(scope: BackupScope): Promise<BackupStatus> {
      return {
        lastSuccess: (await get(`success_${scope}`)) || null,
        pending: (await get(`pending_${scope}`)) === '1',
        error: (await get(`error_${scope}`)) || null,
      };
    },
    async onChange(feature: 'feature1' | 'feature2') {
      const s = await settings();
      if (
        s.mode !== 'on_change' ||
        (s.autoScope !== 'all' && s.autoScope !== feature)
      ) {
        return;
      }
      await set(`pending_${s.autoScope}`, '1');
      if (timer) {
        clearTimeout(timer);
      }
      timer = setTimeout(() => {
        timer = null;
        quietly(s.autoScope);
      }, DEBOUNCE_MS);
    },
    /** Call when the app comes to the foreground or connectivity returns. */
    async onForeground() {
      const s = await settings();
      if (!cloud.userId() || s.mode === 'manual') {
        return;
      }
      const pending = (await get(`pending_${s.autoScope}`)) === '1';
      const last = await get(`success_${s.autoScope}`);
      const stale = !last || clock().getTime() - Date.parse(last) >= DAY_MS;
      if (
        (s.mode === 'daily' && stale) ||
        (s.mode === 'on_change' && pending && !timer)
      ) {
        await quietly(s.autoScope);
      }
    },
    /** Downloads a cloud backup; the caller previews and imports it through the normal pipeline. */
    fetch(scope: BackupScope): Promise<string> {
      return exclusive(async () => {
        const uid = await requireAccess();
        try {
          return await cloud.download(uid, scope);
        } catch (error) {
          throw new SyncError(`Download failed. ${(error as Error).message}`);
        }
      });
    },
    restore(content: string, mode: ImportMode) {
      return exclusive(() => backup.importJson(content, mode));
    },
  };
}
export type BackupEngine = ReturnType<typeof createBackupEngine>;
