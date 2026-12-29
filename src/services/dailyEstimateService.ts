import { CASH, ESTIMATES, selectAll } from '../data/mappers';
import { Executor } from '../data/database';
import { compare, dailyEstimateTotal, trend } from '../domain/dailyPlan';
import { addDays, localRange, toLocalDate } from '../domain/date';
import { EstimateLockedError } from '../domain/errors';
import { DailyEstimate, DailyTimeSlot, TIME_SLOTS } from '../domain/types';
import { Validator } from '../domain/validation';
import { Context } from './context';

/** Latest local date the app has seen. Stops a clock set backwards from unlocking old days. */
export async function latestSeenDate(tx: Executor): Promise<string> {
  const [row] = await tx.all(
    `SELECT value FROM backup_settings WHERE key = 'latest_seen_date'`,
  );
  return row?.value ?? '';
}

export async function rememberDate(tx: Executor, date: string): Promise<void> {
  await tx.run(
    `INSERT INTO backup_settings (key, value) VALUES ('latest_seen_date', ?)
     ON CONFLICT(key) DO UPDATE SET value = MAX(value, excluded.value)`,
    [date],
  );
}

export function dailyEstimateService(ctx: Context) {
  const today = () => toLocalDate(ctx.clock());

  /** Totals of actual expenses, keyed by local date then slot. */
  const actuals = async (from: string, to: string) => {
    const [start, end] = localRange(from, to);
    const expenses = await selectAll(
      ctx.db,
      CASH,
      `WHERE type = 'expense' AND occurred_at >= ? AND occurred_at < ?`,
      [start, end],
    );
    const map = new Map<string, Record<DailyTimeSlot, number>>();
    for (const item of expenses) {
      const day = toLocalDate(new Date(item.occurredAt));
      const slots = map.get(day) ?? { morning: 0, afternoon: 0, night: 0 };
      slots[item.timeSlot!] += item.amountMinor;
      map.set(day, slots);
    }
    return map;
  };
  const sumSlots = (slots?: Record<DailyTimeSlot, number>) =>
    slots ? slots.morning + slots.afternoon + slots.night : 0;

  const trendRange = async (startDate: string, endDate: string) => {
    const spent = await actuals(startDate, endDate);
    const estimates = await selectAll(
      ctx.db,
      ESTIMATES,
      'WHERE local_date >= ? AND local_date <= ?',
      [startDate, endDate],
    );
    const days: {
      date: string;
      actualMinor: number;
      estimateMinor: number | null;
    }[] = [];
    for (let date = startDate; date <= endDate; date = addDays(date, 1)) {
      const rows = estimates.filter(e => e.localDate === date);
      days.push({
        date,
        actualMinor: sumSlots(spent.get(date)),
        estimateMinor: rows.length
          ? rows.reduce((a, e) => a + e.estimatedAmountMinor, 0)
          : null,
      });
    }
    return days;
  };

  return {
    today,
    async isEditable(localDate: string): Promise<boolean> {
      return (
        localDate === today() && localDate >= (await latestSeenDate(ctx.db))
      );
    },
    async upsert(input: {
      localDate: string;
      timeSlot: DailyTimeSlot;
      estimatedAmountMinor: number;
    }) {
      const v = new Validator();
      v.oneOf('timeSlot', input.timeSlot, TIME_SLOTS);
      v.amount('amount', input.estimatedAmountMinor, true);
      v.check();
      const row = await ctx.db.transaction(async tx => {
        if (
          input.localDate !== today() ||
          input.localDate < (await latestSeenDate(tx))
        ) {
          throw new EstimateLockedError();
        }
        const now = ctx.clock().toISOString();
        await tx.run(
          `INSERT INTO daily_estimates (id, local_date, time_slot, estimated_amount_minor, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(local_date, time_slot) DO UPDATE SET
             estimated_amount_minor = excluded.estimated_amount_minor, updated_at = excluded.updated_at`,
          [
            ctx.newId(),
            input.localDate,
            input.timeSlot,
            input.estimatedAmountMinor,
            now,
            now,
          ],
        );
        await rememberDate(tx, input.localDate);
        const [saved] = await selectAll(
          tx,
          ESTIMATES,
          'WHERE local_date = ? AND time_slot = ?',
          [input.localDate, input.timeSlot],
        );
        return saved as DailyEstimate;
      });
      ctx.changed('feature2');
      return row;
    },
    async analysis(localDate: string, rangeDays = 7) {
      const estimates = await selectAll(
        ctx.db,
        ESTIMATES,
        'WHERE local_date = ?',
        [localDate],
      );
      const bySlot: Partial<Record<DailyTimeSlot, number>> = {};
      estimates.forEach(e => (bySlot[e.timeSlot] = e.estimatedAmountMinor));
      const rangeStart = addDays(localDate, -(rangeDays - 1));
      const spent = await actuals(addDays(localDate, -1), localDate);
      const todaySpent = spent.get(localDate);
      const days = await trendRange(rangeStart, localDate);
      const dailyActual = sumSlots(todaySpent);
      const previousActual = sumSlots(spent.get(addDays(localDate, -1)));
      return {
        localDate,
        slots: TIME_SLOTS.map(slot => ({
          slot,
          ...compare(bySlot[slot] ?? null, todaySpent?.[slot] ?? 0),
        })),
        day: compare(dailyEstimateTotal(bySlot), dailyActual),
        previousActualMinor: previousActual,
        trend: trend(dailyActual, previousActual),
        rangeStart,
        rangeEnd: localDate,
        averageMinor: Math.round(
          days.reduce((a, d) => a + d.actualMinor, 0) / days.length,
        ),
        days,
      };
    },
    trendRange,
  };
}
