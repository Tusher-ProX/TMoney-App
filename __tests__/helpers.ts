import { createDatabase, SqlValue } from '../src/data/database';
import { migrate } from '../src/data/migrations';
import { createServices } from '../src/services';
import { backupService } from '../src/services/backupService';
import { createContext } from '../src/services/context';
import { uuidV4 } from '../src/utils/uuid';

// Node globals are used only in tests; @types/node would clash with React Native's types.
declare const process: { getBuiltinModule(id: string): any };

// Real SQLite (built into Node 22.13+), so constraints and transactions behave as on the device.
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
const nodeCrypto = process.getBuiltinModule('node:crypto');
(globalThis as any).crypto ??= nodeCrypto.webcrypto;

export async function setup(start = new Date(2026, 11, 29, 10, 0)) {
  const sqlite = new DatabaseSync(':memory:');
  const db = createDatabase({
    all: async (sql: string, params: SqlValue[] = []) =>
      sqlite
        .prepare(sql)
        .all(...params)
        .map((r: any) => ({ ...r })),
    run: async (sql: string, params: SqlValue[] = []) => {
      sqlite.prepare(sql).run(...params);
    },
  });
  await migrate(db);
  const clock = { now: start };
  const changes: string[] = [];
  const context = createContext(db, {
    clock: () => clock.now,
    newId: uuidV4,
    changed: f => changes.push(f),
  });
  const services = createServices(context);
  await services.options.seedDefaults();
  const snapshots: string[] = [];
  const backup = backupService(context, 'test', async (_scope, content) => {
    snapshots.push(content);
  });
  const count = async (table: string) =>
    Number((await db.all(`SELECT COUNT(*) AS n FROM ${table}`))[0].n);
  return { db, clock, services, backup, snapshots, changes, count };
}

export const taka = (n: number) => n * 100;
