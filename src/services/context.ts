import { Database } from '../data/database';
import { BackupScope } from '../domain/types';
import { uuidV4 } from '../utils/uuid';

export interface Context {
  db: Database;
  clock: () => Date;
  newId: () => string;
  /** Called after a committed mutation, with the feature that changed. */
  changed: (feature: Exclude<BackupScope, 'all'>) => void;
}

export function createContext(
  db: Database,
  overrides: Partial<Context> = {},
): Context {
  return {
    db,
    clock: () => new Date(),
    newId: uuidV4,
    changed: () => undefined,
    ...overrides,
  };
}
