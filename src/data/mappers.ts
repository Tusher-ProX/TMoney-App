import {
  CashTransaction,
  DailyEstimate,
  DropdownOption,
  Loan,
  LoanEntry,
  MoneyReceivedRecord,
} from '../domain/types';
import { Executor, Row, SqlValue } from './database';

/** [property, column] pairs drive both reading and writing. */
export interface Table<T> {
  name: string;
  columns: [keyof T & string, string][];
  booleans?: (keyof T & string)[];
}

export const RECEIVED: Table<MoneyReceivedRecord> = {
  name: 'received_money_records',
  columns: [
    ['id', 'id'],
    ['sourceOptionId', 'source_option_id'],
    ['sourceLabel', 'source_label'],
    ['amountMinor', 'amount_minor'],
    ['note', 'note'],
    ['occurredAt', 'occurred_at'],
    ['createdAt', 'created_at'],
    ['updatedAt', 'updated_at'],
  ],
};
export const CASH: Table<CashTransaction> = {
  name: 'cash_transactions',
  columns: [
    ['id', 'id'],
    ['type', 'type'],
    ['amountMinor', 'amount_minor'],
    ['categoryOptionId', 'category_option_id'],
    ['categoryLabel', 'category_label'],
    ['timeSlot', 'time_slot'],
    ['counterparty', 'counterparty'],
    ['reason', 'reason'],
    ['note', 'note'],
    ['occurredAt', 'occurred_at'],
    ['createdAt', 'created_at'],
    ['updatedAt', 'updated_at'],
  ],
};
export const LOANS: Table<Loan> = {
  name: 'loans',
  columns: [
    ['id', 'id'],
    ['direction', 'direction'],
    ['personName', 'person_name'],
    ['personLabel', 'person_label'],
    ['amountMinor', 'amount_minor'],
    ['note', 'note'],
    ['occurredAt', 'occurred_at'],
    ['createdAt', 'created_at'],
    ['updatedAt', 'updated_at'],
    ['status', 'status'],
    ['settledAt', 'settled_at'],
  ],
};
export const ENTRIES: Table<LoanEntry> = {
  name: 'loan_entries',
  columns: [
    ['id', 'id'],
    ['loanId', 'loan_id'],
    ['type', 'type'],
    ['amountMinor', 'amount_minor'],
    ['note', 'note'],
    ['occurredAt', 'occurred_at'],
    ['createdAt', 'created_at'],
  ],
};
export const ESTIMATES: Table<DailyEstimate> = {
  name: 'daily_estimates',
  columns: [
    ['id', 'id'],
    ['localDate', 'local_date'],
    ['timeSlot', 'time_slot'],
    ['estimatedAmountMinor', 'estimated_amount_minor'],
    ['createdAt', 'created_at'],
    ['updatedAt', 'updated_at'],
  ],
};
export const OPTIONS: Table<DropdownOption> = {
  name: 'dropdown_options',
  columns: [
    ['id', 'id'],
    ['group', 'group_key'],
    ['label', 'label'],
    ['normalizedLabel', 'normalized_label'],
    ['isDefault', 'is_default'],
    ['isArchived', 'is_archived'],
    ['createdAt', 'created_at'],
    ['updatedAt', 'updated_at'],
  ],
  booleans: ['isDefault', 'isArchived'],
};

export function fromRow<T>(table: Table<T>, row: Row): T {
  const out: Record<string, unknown> = {};
  for (const [prop, column] of table.columns) {
    const value = row[column];
    if (table.booleans?.includes(prop)) {
      out[prop] = value === 1;
    } else if (value !== null && value !== undefined) {
      out[prop] = value;
    }
  }
  return out as T;
}

const toSql = (value: unknown): SqlValue =>
  value === undefined || value === null
    ? null
    : typeof value === 'boolean'
    ? Number(value)
    : (value as SqlValue);

export async function insert<T>(
  tx: Executor,
  table: Table<T>,
  item: T,
): Promise<void> {
  const columns = table.columns.map(c => c[1]);
  await tx.run(
    `INSERT INTO ${table.name} (${columns.join(', ')}) VALUES (${columns
      .map(() => '?')
      .join(', ')})`,
    table.columns.map(([prop]) => toSql(item[prop])),
  );
}

export async function update<T extends { id: string }>(
  tx: Executor,
  table: Table<T>,
  item: T,
): Promise<void> {
  const rest = table.columns.filter(([, column]) => column !== 'id');
  await tx.run(
    `UPDATE ${table.name} SET ${rest
      .map(([, c]) => `${c} = ?`)
      .join(', ')} WHERE id = ?`,
    [...rest.map(([prop]) => toSql(item[prop])), item.id],
  );
}

export async function findById<T>(
  tx: Executor,
  table: Table<T>,
  id: string,
): Promise<T | undefined> {
  const [row] = await tx.all(`SELECT * FROM ${table.name} WHERE id = ?`, [id]);
  return row ? fromRow(table, row) : undefined;
}

export async function selectAll<T>(
  tx: Executor,
  table: Table<T>,
  tail = '',
  params: SqlValue[] = [],
): Promise<T[]> {
  const rows = await tx.all(`SELECT * FROM ${table.name} ${tail}`, params);
  return rows.map(row => fromRow(table, row));
}
