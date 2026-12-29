import { SqlValue } from '../data/database';
import { localRange } from '../domain/date';
import { FilterCriteria, Page } from '../domain/types';

/** Builds WHERE/LIMIT for list filters (FR-17). */
export function buildFilter(
  criteria: FilterCriteria,
  labelColumn: string,
  textColumns: string[],
  page?: Page,
): { tail: string; params: SqlValue[] } {
  const where: string[] = [];
  const params: SqlValue[] = [];
  const add = (clause: string, ...values: SqlValue[]) => {
    where.push(clause);
    params.push(...values);
  };
  if (criteria.fromDate) {
    add(
      'occurred_at >= ?',
      localRange(criteria.fromDate, criteria.fromDate)[0],
    );
  }
  if (criteria.toDate) {
    add('occurred_at < ?', localRange(criteria.toDate, criteria.toDate)[1]);
  }
  if (criteria.label) {
    add(`${labelColumn} = ? COLLATE NOCASE`, criteria.label);
  }
  if (criteria.type) {
    add('type = ?', criteria.type);
  }
  if (criteria.minAmountMinor !== undefined) {
    add('amount_minor >= ?', criteria.minAmountMinor);
  }
  if (criteria.maxAmountMinor !== undefined) {
    add('amount_minor <= ?', criteria.maxAmountMinor);
  }
  const text = criteria.text?.trim();
  if (text) {
    const like = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
    add(
      `(${textColumns.map(c => `${c} LIKE ? ESCAPE '\\'`).join(' OR ')})`,
      ...textColumns.map(() => like),
    );
  }
  let tail = `${
    where.length ? `WHERE ${where.join(' AND ')}` : ''
  } ORDER BY occurred_at DESC, created_at DESC`;
  if (page) {
    tail += ' LIMIT ? OFFSET ?';
    params.push(page.limit, page.offset);
  }
  return { tail, params };
}
