import {
  ENTRIES,
  findById,
  insert,
  LOANS,
  selectAll,
  update,
} from '../data/mappers';
import { Executor } from '../data/database';
import { NotFoundError, ValidationError } from '../domain/errors';
import { Loan, LoanDirection, LoanEntry, LoanEntryType } from '../domain/types';
import { Validator } from '../domain/validation';
import { Context } from './context';

export interface LoanInput {
  direction: LoanDirection;
  personName: string;
  personLabel?: string;
  amountMinor: number;
  note?: string;
  occurredAt?: string;
}

/** Recomputes the derived balance and status from entries. Rejects a negative balance. */
export async function recomputeLoan(
  tx: Executor,
  loanId: string,
  now: string,
): Promise<Loan> {
  const loan = await findById(tx, LOANS, loanId);
  if (!loan) {
    throw new NotFoundError('Loan', loanId);
  }
  const [row] = await tx.all(
    `SELECT COALESCE(SUM(CASE WHEN type = 'repayment' THEN -amount_minor ELSE amount_minor END), 0) AS balance
       FROM loan_entries WHERE loan_id = ?`,
    [loanId],
  );
  const balance = Number(row.balance);
  if (balance < 0) {
    throw new ValidationError({
      amount: 'Repayments cannot be more than the loan amount.',
    });
  }
  const next: Loan = {
    ...loan,
    amountMinor: balance,
    status: balance === 0 ? 'settled' : 'open',
    settledAt: balance === 0 ? loan.settledAt ?? now : null,
    updatedAt: now,
  };
  await update(tx, LOANS, next);
  return next;
}

export function loanService(ctx: Context) {
  const nowIso = () => ctx.clock().toISOString();

  const makeEntry = (
    loanId: string,
    type: LoanEntryType,
    amountMinor: number,
    note?: string,
    occurredAt?: string,
  ) => {
    const v = new Validator();
    v.amount('amount', amountMinor);
    const entry: LoanEntry = {
      id: ctx.newId(),
      loanId,
      type,
      amountMinor,
      note: v.optional('note', note, 500, 'Note'),
      occurredAt: v.timestamp('date', occurredAt ?? nowIso()),
      createdAt: nowIso(),
    };
    v.check();
    return entry;
  };

  const addEntry = async (
    id: string,
    type: LoanEntryType,
    amount: number,
    note?: string,
    occurredAt?: string,
  ) => {
    const loan = await ctx.db
      .transaction(async tx => {
        const entry = makeEntry(id, type, amount, note, occurredAt);
        const [first] = await tx.all(
          `SELECT occurred_at FROM loan_entries WHERE loan_id = ? AND type = 'initial'`,
          [id],
        );
        if (
          first &&
          entry.occurredAt.slice(0, 16) < String(first.occurred_at).slice(0, 16)
        ) {
          throw new ValidationError({
            date: 'The date cannot be before the loan started.',
          });
        }
        await insert(tx, ENTRIES, entry);
        return recomputeLoan(tx, id, nowIso());
      })
      .catch(async error => {
        if (!(await findById(ctx.db, LOANS, id))) {
          throw new NotFoundError('Loan', id);
        }
        throw error;
      });
    ctx.changed('feature2');
    return loan;
  };

  const describe = (input: {
    personName: string;
    personLabel?: string;
    note?: string;
  }) => {
    const v = new Validator();
    const out = {
      personName: v.required(
        'personName',
        input.personName,
        100,
        'Person name',
      ),
      personLabel: v.optional('personLabel', input.personLabel, 100, 'Label'),
      note: v.optional('note', input.note, 500, 'Note'),
    };
    v.check();
    return out;
  };

  return {
    async create(input: LoanInput): Promise<Loan> {
      const id = ctx.newId();
      const entry = makeEntry(
        id,
        'initial',
        input.amountMinor,
        input.note,
        input.occurredAt,
      );
      const v = new Validator();
      v.oneOf('direction', input.direction, ['lent', 'borrowed'] as const);
      v.check();
      const loan: Loan = {
        id,
        direction: input.direction,
        ...describe(input),
        amountMinor: input.amountMinor,
        occurredAt: entry.occurredAt,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        status: 'open',
        settledAt: null,
      };
      await ctx.db.transaction(async tx => {
        await insert(tx, LOANS, loan);
        await insert(tx, ENTRIES, entry);
      });
      ctx.changed('feature2');
      return loan;
    },
    addMore: (
      id: string,
      amountMinor: number,
      note?: string,
      occurredAt?: string,
    ) => addEntry(id, 'add', amountMinor, note, occurredAt),
    repay: (
      id: string,
      amountMinor: number,
      note?: string,
      occurredAt?: string,
    ) => addEntry(id, 'repayment', amountMinor, note, occurredAt),
    /** Repays the full remaining balance. Does nothing if already settled. */
    async settle(id: string): Promise<Loan> {
      const loan = await ctx.db.transaction(async tx => {
        const current = await recomputeLoan(tx, id, nowIso());
        if (current.amountMinor === 0) {
          return current;
        }
        await insert(
          tx,
          ENTRIES,
          makeEntry(id, 'repayment', current.amountMinor, 'Settled'),
        );
        return recomputeLoan(tx, id, nowIso());
      });
      ctx.changed('feature2');
      return loan;
    },
    async updateDetails(
      id: string,
      updates: { personName?: string; personLabel?: string; note?: string },
    ) {
      await ctx.db.transaction(async tx => {
        const old = await findById(tx, LOANS, id);
        if (!old) {
          throw new NotFoundError('Loan', id);
        }
        await update(tx, LOANS, {
          ...old,
          ...describe({ ...old, ...updates }),
          updatedAt: nowIso(),
        });
      });
      ctx.changed('feature2');
    },
    async removeEntry(loanId: string, entryId: string): Promise<void> {
      await ctx.db.transaction(async tx => {
        const entry = await findById(tx, ENTRIES, entryId);
        if (!entry || entry.loanId !== loanId) {
          throw new NotFoundError('Loan entry', entryId);
        }
        if (entry.type === 'initial') {
          throw new ValidationError({
            entry:
              'The first entry cannot be deleted. Delete the whole loan instead.',
          });
        }
        await tx.run('DELETE FROM loan_entries WHERE id = ?', [entryId]);
        await recomputeLoan(tx, loanId, nowIso());
      });
      ctx.changed('feature2');
    },
    async remove(id: string): Promise<void> {
      await ctx.db.transaction(async tx => {
        if (!(await findById(tx, LOANS, id))) {
          throw new NotFoundError('Loan', id);
        }
        await tx.run('DELETE FROM loan_entries WHERE loan_id = ?', [id]);
        await tx.run('DELETE FROM loans WHERE id = ?', [id]);
      });
      ctx.changed('feature2');
    },
    list(direction?: LoanDirection, text = ''): Promise<Loan[]> {
      return selectAll(
        ctx.db,
        LOANS,
        `WHERE (? = '' OR direction = ?) AND (instr(lower(person_name || ' ' || COALESCE(person_label, '') || ' ' || COALESCE(note, '')), lower(?)) > 0 OR ? = '')
         ORDER BY status ASC, updated_at DESC`,
        [direction ?? '', direction ?? '', text.trim(), text.trim()],
      );
    },
    get: (id: string) => findById(ctx.db, LOANS, id),
    entries: (loanId: string) =>
      selectAll(
        ctx.db,
        ENTRIES,
        'WHERE loan_id = ? ORDER BY occurred_at, created_at',
        [loanId],
      ),
    /** Suggestions only; never merges records. */
    candidates(personName: string, direction: LoanDirection): Promise<Loan[]> {
      return selectAll(
        ctx.db,
        LOANS,
        `WHERE direction = ? AND status = 'open' AND person_name = ? COLLATE NOCASE`,
        [direction, personName.trim()],
      );
    },
  };
}
