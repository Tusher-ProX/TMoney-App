import { open } from '@op-engineering/op-sqlite';
import { createDatabase, Database, SqlValue } from './database';

export function openDeviceDatabase(): Database {
  const db = open({ name: 'tmoney.db' });
  return createDatabase({
    all: async (sql: string, params: SqlValue[] = []) =>
      (await db.execute(sql, params)).rows as Record<string, any>[],
    run: async (sql: string, params: SqlValue[] = []) => {
      await db.execute(sql, params);
    },
  });
}
