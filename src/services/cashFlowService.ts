/** Feature 2. This file must never query received_money_records. */
import { CASH, findById, insert, selectAll, update } from '../data/mappers';
import { monthRange } from '../domain/date';
import { NotFoundError } from '../domain/errors';
import {
  CashTransaction,
  CashTransactionType,
  DailyTimeSlot,
  FilterCriteria,
  Page,
  TIME_SLOTS,
} from '../domain/types';
import { Validator } from '../domain/validation';
import { Context } from './context';
import { buildFilter } from './query';

export interface CashInput {
  type: CashTransactionType;
  amountMinor: number;
  categoryLabel: string;
  categoryOptionId?: string;
  timeSlot?: DailyTimeSlot;
  counterparty?: string;
  reason?: string;
  note?: string;
  occurredAt?: string;
}

export function cashFlowService(ctx: Context) {
  const validate = (input: CashInput) => {
    const v = new Validator();
    const type = v.oneOf('type', input.type, ['add_money', 'expense'] as const);
    v.amount('amount', input.amountMinor);
    if (
      type === 'expense' &&
      !TIME_SLOTS.includes(input.timeSlot as DailyTimeSlot)
    ) {
      v.fail('timeSlot', 'Select Morning, Afternoon or Night.');
    }
    if (type === 'add_money' && input.timeSlot) {
      v.fail('timeSlot', 'Add Money must not have a time slot.');
    }
    const result = {
      type,
      amountMinor: input.amountMinor,
      categoryLabel: v.required(
        'category',
        input.categoryLabel,
        50,
        'Category',
      ),
      categoryOptionId: input.categoryOptionId,
      timeSlot: input.timeSlot,
      counterparty: v.optional(
        'counterparty',
        input.counterparty,
        100,
        'Counterparty',
      ),
      reason: v.optional('reason', input.reason, 200, 'Reason'),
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
    async create(input: CashInput): Promise<CashTransaction> {
      const now = ctx.clock().toISOString();
      const record = {
        id: ctx.newId(),
        ...validate(input),
        createdAt: now,
        updatedAt: now,
      };
      await ctx.db.transaction(tx => insert(tx, CASH, record));
      ctx.changed('feature2');
      return record;
    },
    async update(
      id: string,
      updates: Partial<CashInput>,
    ): Promise<CashTransaction> {
      const record = await ctx.db.transaction(async tx => {
        const old = await findById(tx, CASH, id);
        if (!old) {
          throw new NotFoundError('Transaction', id);
        }
        const merged = { ...old, ...updates };
        if (merged.type === 'add_money') {
          merged.timeSlot = updates.timeSlot;
        }
        const next = {
          id,
          ...validate(merged),
          createdAt: old.createdAt,
          updatedAt: ctx.clock().toISOString(),
        };
        await update(tx, CASH, next);
        return next;
      });
      ctx.changed('feature2');
      return record;
    },
    async remove(id: string): Promise<void> {
      await ctx.db.transaction(async tx => {
        if (!(await findById(tx, CASH, id))) {
          throw new NotFoundError('Transaction', id);
        }
        await tx.run('DELETE FROM cash_transactions WHERE id = ?', [id]);
      });
      ctx.changed('feature2');
    },
    list(
      criteria: FilterCriteria = {},
      page?: Page,
    ): Promise<CashTransaction[]> {
      const { tail, params } = buildFilter(
        criteria,
        'category_label',
        ['category_label', 'counterparty', 'reason', 'note'],
        page,
      );
      return selectAll(ctx.db, CASH, tail, params);
    },
    async summary() {
      const [from, to] = monthRange(ctx.clock());
      const [row] = await ctx.db.all(
        `SELECT
          (SELECT COALESCE(SUM(CASE WHEN type = 'add_money' THEN amount_minor ELSE -amount_minor END), 0)
             FROM cash_transactions) AS cash,
          (SELECT COALESCE(SUM(
              CASE WHEN (l.direction = 'borrowed') = (e.type != 'repayment') THEN e.amount_minor ELSE -e.amount_minor END), 0)
             FROM loan_entries e JOIN loans l ON l.id = e.loan_id) AS loan_cash,
          (SELECT COALESCE(SUM(amount_minor), 0) FROM loans WHERE direction = 'lent' AND status = 'open') AS paona,
          (SELECT COALESCE(SUM(amount_minor), 0) FROM loans WHERE direction = 'borrowed' AND status = 'open') AS dena,
          (SELECT COALESCE(SUM(amount_minor), 0) FROM cash_transactions
             WHERE type = 'add_money' AND occurred_at >= ? AND occurred_at < ?) AS month_add,
          (SELECT COALESCE(SUM(amount_minor), 0) FROM cash_transactions
             WHERE type = 'expense' AND occurred_at >= ? AND occurred_at < ?) AS month_expense`,
        [from, to, from, to],
      );
      return {
        netBalanceMinor: Number(row.cash) + Number(row.loan_cash),
        paonaMinor: Number(row.paona),
        denaMinor: Number(row.dena),
        monthAddMoneyMinor: Number(row.month_add),
        monthExpenseMinor: Number(row.month_expense),
        recentCashTransactions: await selectAll(
          ctx.db,
          CASH,
          'ORDER BY occurred_at DESC LIMIT 5',
        ),
      };
    },
  };
}
