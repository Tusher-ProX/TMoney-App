/** Acceptance tests T1–T18 (TM-DOC-004 §7). */
import { parseAmountToMinor, formatMoney } from '../src/domain/money';
import {
  EstimateLockedError,
  NotFoundError,
  ValidationError,
} from '../src/domain/errors';
import { checkClock } from '../src/services/clockGuard';
import { setup, taka } from './helpers';

const net = async (s: Awaited<ReturnType<typeof setup>>) =>
  (await s.services.dashboard()).netBalanceMinor;
const today = '2026-12-29';

test('money parsing uses integer paisa and rejects a third decimal', () => {
  expect(parseAmountToMinor('1,234.50')).toBe(123450);
  expect(parseAmountToMinor('০.০৫')).toBe(5);
  expect(parseAmountToMinor('1.005')).toBeNull();
  expect(parseAmountToMinor('-1')).toBeNull();
  expect(parseAmountToMinor('1000000000')).toBeNull();
  expect(formatMoney(-123450)).toBe('-৳ 1,234.50');
});

test('T1, T2: Feature 1 changes only Total Received', async () => {
  const s = await setup();
  const record = await s.services.received.create({
    sourceLabel: 'Salary',
    amountMinor: taka(10000),
  });
  expect(await s.services.received.total()).toBe(taka(10000));
  expect(await net(s)).toBe(0);
  await s.services.received.update(record.id, { amountMinor: taka(9000) });
  expect(await s.services.received.total()).toBe(taka(9000));
  await s.services.received.remove(record.id);
  expect(await s.services.received.total()).toBe(0);
  expect(await net(s)).toBe(0);
  await expect(s.services.received.remove(record.id)).rejects.toThrow(
    NotFoundError,
  );
});

test('T3–T5: add money, expense with slot, expense without slot', async () => {
  const s = await setup();
  await s.services.cash.create({
    type: 'add_money',
    amountMinor: taka(10000),
    categoryLabel: 'Cash',
  });
  await s.services.cash.create({
    type: 'expense',
    amountMinor: taka(300),
    categoryLabel: 'Food',
    timeSlot: 'morning',
  });
  expect(await net(s)).toBe(taka(9700));
  expect((await s.services.daily.analysis(today)).slots[0].actualMinor).toBe(
    taka(300),
  );
  await expect(
    s.services.cash.create({
      type: 'expense',
      amountMinor: taka(1),
      categoryLabel: 'Food',
    }),
  ).rejects.toThrow(ValidationError);
  await expect(
    s.services.cash.create({
      type: 'add_money',
      amountMinor: 0,
      categoryLabel: '',
      timeSlot: 'night',
    }),
  ).rejects.toMatchObject({
    fields: {
      amount: expect.any(String),
      category: expect.any(String),
      timeSlot: expect.any(String),
    },
  });
  expect(await s.count('cash_transactions')).toBe(2);
});

test('T6–T9: loans', async () => {
  const s = await setup();
  const lent = await s.services.loans.create({
    direction: 'lent',
    personName: 'Rahim',
    amountMinor: taka(500),
  });
  const borrowed = await s.services.loans.create({
    direction: 'borrowed',
    personName: 'Karim',
    amountMinor: taka(800),
  });
  let home = await s.services.dashboard();
  expect([home.netBalanceMinor, home.paonaMinor, home.denaMinor]).toEqual([
    taka(300),
    taka(500),
    taka(800),
  ]);
  expect(await s.count('cash_transactions')).toBe(0);

  const twin = await s.services.loans.create({
    direction: 'lent',
    personName: 'Rahim',
    amountMinor: taka(100),
  });
  expect(await s.services.loans.candidates('rahim', 'lent')).toHaveLength(2);
  await s.services.loans.addMore(twin.id, taka(50));
  expect((await s.services.loans.get(twin.id))!.amountMinor).toBe(taka(150));
  expect((await s.services.loans.get(lent.id))!.amountMinor).toBe(taka(500));

  await expect(s.services.loans.repay(lent.id, taka(501))).rejects.toThrow(
    ValidationError,
  );
  expect(await s.services.loans.entries(lent.id)).toHaveLength(1);

  const settled = await s.services.loans.repay(lent.id, taka(500));
  expect(settled.status).toBe('settled');
  expect(settled.settledAt).toBeTruthy();
  await s.services.loans.settle(lent.id);
  expect(await s.services.loans.entries(lent.id)).toHaveLength(2);
  const reopened = await s.services.loans.addMore(lent.id, taka(10));
  expect([reopened.status, reopened.settledAt]).toEqual(['open', null]);

  await s.services.loans.settle(borrowed.id);
  home = await s.services.dashboard();
  expect(home.denaMinor).toBe(0);
});

test('loan entry deletion reverses cash and keeps the balance non-negative', async () => {
  const s = await setup();
  const loan = await s.services.loans.create({
    direction: 'lent',
    personName: 'A',
    amountMinor: taka(100),
  });
  await s.services.loans.addMore(loan.id, taka(100));
  await s.services.loans.repay(loan.id, taka(150));
  const [initial, add] = await s.services.loans.entries(loan.id);
  await expect(s.services.loans.removeEntry(loan.id, add.id)).rejects.toThrow(
    ValidationError,
  );
  await expect(
    s.services.loans.removeEntry(loan.id, initial.id),
  ).rejects.toThrow(ValidationError);
  expect(await net(s)).toBe(-taka(50));
  await s.services.loans.remove(loan.id);
  expect(await net(s)).toBe(0);
  expect(await s.count('loan_entries')).toBe(0);
});

test('T10–T14: estimates upsert one row, lock past days, never touch Net Balance', async () => {
  const s = await setup();
  const set = (
    timeSlot: 'morning' | 'afternoon' | 'night',
    value: number,
    localDate = today,
  ) =>
    s.services.daily.upsert({
      localDate,
      timeSlot,
      estimatedAmountMinor: value,
    });
  const first = await set('morning', taka(100));
  s.clock.now = new Date(2026, 11, 29, 23, 59);
  const second = await set('morning', taka(200));
  expect([second.id, second.createdAt]).toEqual([first.id, first.createdAt]);
  expect(await s.count('daily_estimates')).toBe(1);
  await set('morning', taka(100));
  await set('afternoon', taka(200));
  await set('night', taka(50));
  expect((await s.services.daily.analysis(today)).day.estimatedMinor).toBe(
    taka(350),
  );
  expect(await net(s)).toBe(0);
  await expect(set('night', -1)).rejects.toThrow(ValidationError);

  s.clock.now = new Date(2026, 11, 30, 0, 0);
  await expect(set('morning', taka(999))).rejects.toThrow(EstimateLockedError);
  expect((await s.services.daily.analysis(today)).slots[0].estimatedMinor).toBe(
    taka(100),
  );
});

test('setting the clock back does not unlock an earlier day, and warns', async () => {
  const s = await setup();
  expect(await checkClock(s.db, new Date(2026, 11, 29, 9))).toBeNull();
  expect(await checkClock(s.db, new Date(2026, 11, 30, 9))).toBeNull();
  expect(await checkClock(s.db, new Date(2026, 11, 29, 9))).toMatch(
    /backwards/,
  );
  s.clock.now = new Date(2026, 11, 29, 9);
  await expect(
    s.services.daily.upsert({
      localDate: today,
      timeSlot: 'morning',
      estimatedAmountMinor: 1,
    }),
  ).rejects.toThrow(EstimateLockedError);
});

test('T15, T16: comparison, no estimate, trend and average', async () => {
  const s = await setup();
  await s.services.daily.upsert({
    localDate: today,
    timeSlot: 'morning',
    estimatedAmountMinor: taka(100),
  });
  const spend = (amount: number, timeSlot: 'morning' | 'night', day: number) =>
    s.services.cash.create({
      type: 'expense',
      amountMinor: taka(amount),
      categoryLabel: 'Food',
      timeSlot,
      occurredAt: new Date(2026, 11, day, 0, 30).toISOString(),
    });
  await spend(150, 'morning', 29);
  await spend(20, 'night', 29);
  await spend(50, 'night', 28);
  const plan = await s.services.daily.analysis(today);
  expect(plan.slots[0]).toMatchObject({
    status: 'over',
    varianceMinor: taka(50),
  });
  expect(plan.slots[2]).toMatchObject({
    status: 'no_estimate',
    estimatedMinor: null,
    actualMinor: taka(20),
  });
  expect(plan.trend).toEqual({ direction: 'up', differenceMinor: taka(120) });
  expect(plan.days).toHaveLength(7);
  expect(plan.averageMinor).toBe(Math.round(taka(220) / 7));
});

test('T17, T18: dropdown options', async () => {
  const s = await setup();
  const a = await s.services.options.create(
    'expense_category',
    '  Pet   Care ',
  );
  const b = await s.services.options.create('expense_category', 'pet care');
  expect(b.id).toBe(a.id);
  expect(a.label).toBe('Pet Care');
  await s.services.cash.create({
    type: 'expense',
    amountMinor: 100,
    categoryLabel: a.label,
    timeSlot: 'night',
  });
  await s.services.options.archive(a.id);
  expect(
    (await s.services.options.list('expense_category')).map(o => o.label),
  ).not.toContain('Pet Care');
  expect((await s.services.cash.list())[0].categoryLabel).toBe('Pet Care');
  await s.services.options.seedDefaults();
  expect(await s.services.options.list('received_source')).toHaveLength(4);
});

test('FR-17: filters by date, category, amount and text', async () => {
  const s = await setup();
  await s.services.cash.create({
    type: 'expense',
    amountMinor: taka(10),
    categoryLabel: 'Food',
    timeSlot: 'night',
    note: '100% tea',
    occurredAt: new Date(2026, 11, 1).toISOString(),
  });
  await s.services.cash.create({
    type: 'add_money',
    amountMinor: taka(500),
    categoryLabel: 'Cash',
  });
  const list = async (c: object) => (await s.services.cash.list(c)).length;
  expect(await list({ text: '100%' })).toBe(1);
  expect(await list({ text: '%' })).toBe(1);
  expect(await list({ fromDate: '2026-12-01', toDate: '2026-12-01' })).toBe(1);
  expect(await list({ label: 'food', type: 'expense' })).toBe(1);
  expect(await list({ minAmountMinor: taka(100) })).toBe(1);
});
