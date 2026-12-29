/** Minimal SQLite port: op-sqlite on device, node:sqlite in tests. */
export type SqlValue = string | number | null;
export type Row = Record<string, any>;

export interface Executor {
  all(sql: string, params?: SqlValue[]): Promise<Row[]>;
  run(sql: string, params?: SqlValue[]): Promise<void>;
}

export interface Database extends Executor {
  /** Commits if fn resolves, rolls everything back if it throws. */
  transaction<T>(fn: (tx: Executor) => Promise<T>): Promise<T>;
}

/** Serialises all access so a read never sees another call's half-written transaction. */
export function createDatabase(raw: Executor): Database {
  let queue: Promise<unknown> = Promise.resolve();
  const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
    const result = queue.then(task);
    queue = result.catch(() => undefined);
    return result;
  };
  return {
    all: (sql, params) => enqueue(() => raw.all(sql, params)),
    run: (sql, params) => enqueue(() => raw.run(sql, params)),
    transaction: fn =>
      enqueue(async () => {
        await raw.run('BEGIN IMMEDIATE');
        try {
          const value = await fn(raw);
          await raw.run('COMMIT');
          return value;
        } catch (error) {
          await raw.run('ROLLBACK').catch(() => undefined);
          throw error;
        }
      }),
  };
}
