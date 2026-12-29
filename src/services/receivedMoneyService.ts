/** Feature 1. This file must never query Feature 2 tables. */
import { findById, insert, RECEIVED, selectAll, update } from '../data/mappers';
import { NotFoundError } from '../domain/errors';
import { FilterCriteria, MoneyReceivedRecord, Page } from '../domain/types';
import { Validator } from '../domain/validation';
import { Context } from './context';
import { buildFilter } from './query';

export interface ReceivedInput {
  sourceLabel: string;
  sourceOptionId?: string;
  amountMinor: number;
  note?: string;
  occurredAt?: string;
}

export function receivedMoneyService(ctx: Context) {
  const validate = (input: ReceivedInput) => {
    const v = new Validator();
    v.amount('amount', input.amountMinor);
    const result = {
      sourceLabel: v.required('source', input.sourceLabel, 50, 'Source'),
      sourceOptionId: input.sourceOptionId,
      amountMinor: input.amountMinor,
      note: v.optional('note', input.note, 500, 'Note'),
      occurredAt: v.timestamp(
        'date',
        input.occurredAt ?? ctx.clock().toISOString(),
      ),
    };
    v.check();
    return result;
  };

  return {
    async create(input: ReceivedInput): Promise<MoneyReceivedRecord> {
      const now = ctx.clock().toISOString();
      const record = {
        id: ctx.newId(),
        ...validate(input),
        createdAt: now,
        updatedAt: now,
      };
      await ctx.db.transaction(tx => insert(tx, RECEIVED, record));
      ctx.changed('feature1');
      return record;
    },
    async update(
      id: string,
      updates: Partial<ReceivedInput>,
    ): Promise<MoneyReceivedRecord> {
      const record = await ctx.db.transaction(async tx => {
        const old = await findById(tx, RECEIVED, id);
        if (!old) {
          throw new NotFoundError('Record', id);
        }
        const next = {
          id,
          ...validate({ ...old, ...updates }),
          createdAt: old.createdAt,
          updatedAt: ctx.clock().toISOString(),
        };
        await update(tx, RECEIVED, next);
        return next;
      });
      ctx.changed('feature1');
      return record;
    },
    async remove(id: string): Promise<void> {
      await ctx.db.transaction(async tx => {
        if (!(await findById(tx, RECEIVED, id))) {
          throw new NotFoundError('Record', id);
        }
        await tx.run('DELETE FROM received_money_records WHERE id = ?', [id]);
      });
      ctx.changed('feature1');
    },
    async total(): Promise<number> {
      const [row] = await ctx.db.all(
        'SELECT COALESCE(SUM(amount_minor), 0) AS total FROM received_money_records',
      );
      return Number(row.total);
    },
    list(
      criteria: FilterCriteria = {},
      page?: Page,
    ): Promise<MoneyReceivedRecord[]> {
      const { tail, params } = buildFilter(
        criteria,
        'source_label',
        ['source_label', 'note'],
        page,
      );
      return selectAll(ctx.db, RECEIVED, tail, params);
    },
  };
}
