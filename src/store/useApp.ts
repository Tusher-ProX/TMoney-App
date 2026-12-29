/** UI state only. SQLite stays the source of truth: screens re-query when `version` changes. */
import { useCallback, useEffect, useState } from 'react';
import { create } from 'zustand';

export const useStore = create<{ version: number; refresh: () => void }>(
  set => ({
    version: 0,
    refresh: () => set(s => ({ version: s.version + 1 })),
  }),
);

export function useQuery<T>(
  load: () => Promise<T>,
  deps: unknown[],
): T | undefined {
  const version = useStore(s => s.version);
  const [data, setData] = useState<T>();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);
  useEffect(() => {
    let active = true;
    run()
      .then(value => active && setData(value))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [run, version]);
  return data;
}
