/** JSON export/import shared by local files and cloud restore (FR-14, FR-15). */
import { Executor } from '../data/database';
import {
  CASH,
  ENTRIES,
  ESTIMATES,
  insert,
  LOANS,
  OPTIONS,
  RECEIVED,
  selectAll,
  Table,
  update,
} from '../data/mappers';
import { ImportError } from '../domain/errors';
import {
  BackupData,
  BackupPayload,
  BackupScope,
  ImportMode,
} from '../domain/types';
import { parseBackup, SCOPE_KEYS } from './backupValidation';
import { Context } from './context';
import { recomputeLoan } from './loanService';

export interface EntityPreview {
  inFile: number;
  add: number;
  update: number;
  remove: number;
}
export interface ImportPreview {
  scope: BackupScope;
  mode: ImportMode;
  exportedAt: string;
  entities: Partial<Record<keyof BackupData, EntityPreview>>;
}

/** Stores the pre-replace snapshot. Must throw if it cannot save. */
export type SnapshotWriter = (
  scope: BackupScope,
  content: string,
) => Promise<void>;

const TABLES: Record<keyof BackupData, Table<any>> = {
  receivedRecords: RECEIVED,
  cashTransactions: CASH,
  loans: LOANS,
  loanEntries: ENTRIES,
  dailyEstimates: ESTIMATES,
  dropdownOptions: OPTIONS,
};

const optionFilter = (scope: BackupScope) =>
  scope === 'feature1'
    ? `WHERE group_key = 'received_source'`
    : scope === 'feature2'
    ? `WHERE group_key IN ('cash_category', 'expense_category')`
    : '';

const rows = (db: Executor, scope: BackupScope, key: keyof BackupData) =>
  selectAll<any>(
    db,
    TABLES[key],
    key === 'dropdownOptions' ? optionFilter(scope) : '',
  );

/** How an incoming record is matched to a local one. */
const matchKeys = (key: keyof BackupData, item: any): string[] => {
  if (key === 'dailyEstimates') {
    return [`slot:${item.localDate}|${item.timeSlot}`];
  }
  if (key === 'dropdownOptions') {
    return [`label:${item.group}|${item.normalizedLabel}`, `id:${item.id}`];
  }
  return [`id:${item.id}`];
};

interface Plan {
  add: any[];
  change: any[];
}

async function plan(
  db: Executor,
  scope: BackupScope,
  key: keyof BackupData,
  incoming: any[],
): Promise<Plan> {
  const local = await rows(db, scope, key);
  const index = new Map<string, any>();
  local.forEach(item => matchKeys(key, item).forEach(k => index.set(k, item)));
  const usedIds = new Set<string>(local.map(item => item.id));
  const result: Plan = { add: [], change: [] };
  for (const item of incoming) {
    const existing = matchKeys(key, item)
      .map(k => index.get(k))
      .find(Boolean);
    if (!existing) {
      if (usedIds.has(item.id)) {
        throw new ImportError(
          'invalid_record',
          `A record in ${key} reuses an ID that belongs to another record.`,
        );
      }
      result.add.push(item);
    } else if (item.updatedAt && item.updatedAt > existing.updatedAt) {
      // Keep the local identity; take the newer content.
      const merged = {
        ...item,
        id: existing.id,
        createdAt: existing.createdAt,
      };
      if (key === 'dropdownOptions') {
        merged.label = existing.label;
        merged.normalizedLabel = existing.normalizedLabel;
        merged.group = existing.group;
      }
      result.change.push(merged);
    }
  }
  return result;
}

async function removeScope(tx: Executor, scope: BackupScope) {
  if (scope !== 'feature2') {
    await tx.run('DELETE FROM received_money_records');
  }
  if (scope !== 'feature1') {
    await tx.run('DELETE FROM cash_transactions');
    await tx.run('DELETE FROM loan_entries');
    await tx.run('DELETE FROM loans');
    await tx.run('DELETE FROM daily_estimates');
  }
  await tx.run(`DELETE FROM dropdown_options ${optionFilter(scope)}`);
}

export function backupService(
  ctx: Context,
  appVersion: string,
  saveSnapshot: SnapshotWriter,
) {
  const build = async (
    db: Executor,
    scope: BackupScope,
  ): Promise<BackupPayload> => {
    const data: Record<string, unknown> = {};
    for (const key of SCOPE_KEYS[scope]) {
      data[key] = await rows(db, scope, key);
    }
    return {
      schemaVersion: 1,
      appVersion,
      exportedAt: ctx.clock().toISOString(),
      scope,
      data,
    };
  };

  /** Read inside a transaction so the snapshot is consistent. */
  const snapshot = (scope: BackupScope) =>
    ctx.db.transaction(tx => build(tx, scope));

  return {
    snapshot,
    async exportJson(scope: BackupScope): Promise<string> {
      return JSON.stringify(await snapshot(scope));
    },
    async preview(
      content: string,
      mode: ImportMode = 'merge',
    ): Promise<ImportPreview> {
      const payload = parseBackup(content);
      const entities: ImportPreview['entities'] = {};
      await ctx.db.transaction(async tx => {
        for (const key of SCOPE_KEYS[payload.scope]) {
          const incoming = payload.data[key] as any[];
          if (mode === 'replace') {
            const local = await rows(tx, payload.scope, key);
            entities[key] = {
              inFile: incoming.length,
              add: incoming.length,
              update: 0,
              remove: local.length,
            };
          } else {
            const p = await plan(tx, payload.scope, key, incoming);
            entities[key] = {
              inFile: incoming.length,
              add: p.add.length,
              update: p.change.length,
              remove: 0,
            };
          }
        }
      });
      return {
        scope: payload.scope,
        mode,
        exportedAt: payload.exportedAt,
        entities,
      };
    },
    async importJson(
      content: string,
      mode: ImportMode = 'merge',
    ): Promise<BackupScope> {
      const payload = parseBackup(content);
      const { scope, data } = payload;
      if (mode === 'replace') {
        await saveSnapshot(scope, JSON.stringify(await snapshot(scope)));
      }
      try {
        await ctx.db.transaction(async tx => {
          if (mode === 'replace') {
            await removeScope(tx, scope);
          }
          // SCOPE_KEYS lists loans before their entries, so foreign keys hold.
          for (const key of SCOPE_KEYS[scope]) {
            const p = await plan(tx, scope, key, data[key] as any[]);
            for (const item of p.add) {
              await insert(tx, TABLES[key], item);
            }
            for (const item of p.change) {
              await update(tx, TABLES[key], item);
            }
          }
          if (scope !== 'feature1') {
            const bad = await tx.all(
              `SELECT loan_id FROM loan_entries WHERE type = 'initial' GROUP BY loan_id HAVING COUNT(*) > 1`,
            );
            if (bad.length) {
              throw new ImportError(
                'invalid_record',
                'Merging would give a loan two initial entries.',
              );
            }
            for (const loan of await selectAll(tx, LOANS)) {
              // Keep the loan's own updatedAt so a later merge still compares correctly.
              await recomputeLoan(tx, loan.id, loan.updatedAt);
            }
          }
        });
      } catch (error) {
        if (error instanceof ImportError) {
          throw error;
        }
        throw new ImportError(
          'invalid_record',
          `Nothing was imported. ${(error as Error).message}`,
        );
      }
      if (scope !== 'feature2') {
        ctx.changed('feature1');
      }
      if (scope !== 'feature1') {
        ctx.changed('feature2');
      }
      return scope;
    },
  };
}
export type BackupService = ReturnType<typeof backupService>;
