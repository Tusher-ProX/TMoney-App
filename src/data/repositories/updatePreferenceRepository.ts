/** Updater preferences live in their own file, fully separate from the financial database. */
import {
  PreferenceStore,
  UpdatePreferences,
} from '../../services/appUpdate/ports';

export interface TextFile {
  read(): Promise<string | null>;
  write(content: string): Promise<void>;
}

const DEFAULTS: UpdatePreferences = {
  allowMobileData: false,
  lastSuccessfulCheck: null,
  postponed: null,
  mandatory: null,
  pendingInstall: null,
};

export function updatePreferenceRepository(file: TextFile): PreferenceStore {
  let queue: Promise<unknown> = Promise.resolve();
  const read = async (): Promise<UpdatePreferences> => {
    try {
      const saved = JSON.parse((await file.read()) ?? '{}');
      return {
        ...DEFAULTS,
        ...saved,
        allowMobileData: saved.allowMobileData === true,
      };
    } catch {
      return { ...DEFAULTS };
    }
  };
  const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
    const result = queue.then(task);
    queue = result.catch(() => undefined);
    return result;
  };
  return {
    load: () => enqueue(read),
    save: patch =>
      enqueue(async () => {
        const next = { ...(await read()), ...patch };
        await file.write(JSON.stringify(next));
        return next;
      }),
  };
}
