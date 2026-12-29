/** Acceptance tests T19–T27 (TM-DOC-004 §7). */
import {
  AuthRequiredError,
  ImportError,
  NetworkPolicyError,
  SyncError,
} from '../src/domain/errors';
import { BackupScope } from '../src/domain/types';
import {
  CloudStore,
  createBackupEngine,
  DEBOUNCE_MS,
} from '../src/sync/policyEngine';
import { setup, taka } from './helpers';

type S = Awaited<ReturnType<typeof setup>>;

async function filled() {
  const s = await setup();
  await s.services.received.create({
    sourceLabel: 'Salary',
    amountMinor: taka(1000),
  });
  await s.services.cash.create({
    type: 'add_money',
    amountMinor: taka(400),
    categoryLabel: 'Cash',
  });
  const loan = await s.services.loans.create({
    direction: 'lent',
    personName: 'Rahim',
    amountMinor: taka(100),
  });
  await s.services.loans.repay(loan.id, taka(40));
  await s.services.daily.upsert({
    localDate: '2026-12-29',
    timeSlot: 'morning',
    estimatedAmountMinor: taka(50),
  });
  return s;
}

const tables = [
  'received_money_records',
  'cash_transactions',
  'loans',
  'loan_entries',
  'daily_estimates',
];
const counts = (s: S) => Promise.all(tables.map(t => s.count(t)));

test.each<[BackupScope, number[]]>([
  ['feature1', [1, 0, 0, 0, 0]],
  ['feature2', [0, 1, 1, 2, 1]],
  ['all', [1, 1, 1, 2, 1]],
])(
  'T19–T21: %s backup restores only its own scope',
  async (scope, expected) => {
    const source = await filled();
    const json = await source.backup.exportJson(scope);
    const target = await setup();
    await target.backup.importJson(json);
    expect(await counts(target)).toEqual(expected);
    await target.backup.importJson(json); // repeating a merge adds nothing
    expect(await counts(target)).toEqual(expected);
    if (scope !== 'feature1') {
      expect((await target.services.dashboard()).paonaMinor).toBe(taka(60));
    }
  },
);

test('T22: one invalid record rejects the whole import', async () => {
  const source = await filled();
  const payload = JSON.parse(await source.backup.exportJson('all'));
  payload.data.cashTransactions[0].amountMinor = 1.5;
  const target = await setup();
  await expect(
    target.backup.importJson(JSON.stringify(payload)),
  ).rejects.toThrow(ImportError);
  expect(await counts(target)).toEqual([0, 0, 0, 0, 0]);
  await expect(target.backup.preview('{oops')).rejects.toMatchObject({
    reason: 'invalid_json',
  });
  await expect(
    target.backup.preview('{"schemaVersion":2}'),
  ).rejects.toMatchObject({ reason: 'unsupported_schema' });
});

test('a failure while writing rolls back everything', async () => {
  const source = await filled();
  const json = await source.backup.exportJson('all');
  const target = await setup();
  await target.db.run(
    `CREATE TRIGGER fail BEFORE INSERT ON daily_estimates BEGIN SELECT RAISE(ABORT, 'disk'); END`,
  );
  await expect(target.backup.importJson(json)).rejects.toThrow(ImportError);
  expect(await counts(target)).toEqual([0, 0, 0, 0, 0]);
});

test('T23: merge updates the existing estimate slot', async () => {
  const source = await filled();
  source.clock.now = new Date(2026, 11, 29, 20);
  await source.services.daily.upsert({
    localDate: '2026-12-29',
    timeSlot: 'morning',
    estimatedAmountMinor: taka(75),
  });
  const target = await setup(new Date(2026, 11, 29, 8));
  const local = await target.services.daily.upsert({
    localDate: '2026-12-29',
    timeSlot: 'morning',
    estimatedAmountMinor: 1,
  });
  await target.backup.importJson(await source.backup.exportJson('feature2'));
  const rows = await target.db.all('SELECT * FROM daily_estimates');
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    id: local.id,
    estimated_amount_minor: taka(75),
  });
});

test('T24: replace Feature 2 keeps Feature 1 and saves a safety copy', async () => {
  const source = await filled();
  const json = await source.backup.exportJson('feature2');
  const target = await filled();
  await target.services.cash.create({
    type: 'add_money',
    amountMinor: 1,
    categoryLabel: 'Cash',
  });
  const before = await target.db.all('SELECT * FROM received_money_records');
  const preview = await target.backup.preview(json, 'replace');
  expect(preview.entities.cashTransactions).toMatchObject({
    inFile: 1,
    remove: 2,
  });
  await target.backup.importJson(json, 'replace');
  expect(await target.db.all('SELECT * FROM received_money_records')).toEqual(
    before,
  );
  expect(await counts(target)).toEqual([1, 1, 1, 2, 1]);
  expect(JSON.parse(target.snapshots[0]).data.cashTransactions).toHaveLength(2);
});

function engineFor(s: S) {
  const uploads: BackupScope[] = [];
  const state = { uid: 'u1' as string | null, type: 'wifi', fail: false };
  const cloud: CloudStore = {
    userId: () => state.uid,
    upload: async (_uid, scope) => {
      if (state.fail) {
        throw new Error('boom');
      }
      uploads.push(scope);
    },
    download: async () => '',
  };
  const engine = createBackupEngine({
    db: s.db,
    backup: s.backup,
    cloud,
    clock: () => s.clock.now,
    network: async () => ({ connected: true, type: state.type }),
  });
  return { engine, uploads, state };
}

test('T25, T26: network policy, sign-in and upload failure', async () => {
  const s = await filled();
  const { engine, uploads, state } = engineFor(s);
  const before = await counts(s);
  state.type = 'cellular';
  await expect(engine.run('all')).rejects.toThrow(NetworkPolicyError);
  state.type = 'wifi';
  state.uid = null;
  await expect(engine.run('all')).rejects.toThrow(AuthRequiredError);
  state.uid = 'u1';
  state.fail = true;
  await expect(engine.run('all')).rejects.toThrow(SyncError);
  expect(await engine.status('all')).toMatchObject({
    lastSuccess: null,
    pending: true,
  });
  expect(await counts(s)).toEqual(before);
  state.fail = false;
  await engine.run('all');
  expect(uploads).toEqual(['all']);
  expect(await engine.status('all')).toMatchObject({
    pending: false,
    error: null,
  });
});

test('T27: five changes inside the debounce window make one backup', async () => {
  const s = await filled();
  const { engine, uploads } = engineFor(s);
  await engine.saveSettings({
    mode: 'on_change',
    network: 'wifi_only',
    autoScope: 'feature2',
  });
  jest.useFakeTimers();
  try {
    for (let i = 0; i < 5; i++) {
      await engine.onChange('feature2');
    }
    await engine.onChange('feature1'); // out of scope
    await jest.advanceTimersByTimeAsync(DEBOUNCE_MS);
  } finally {
    jest.useRealTimers();
  }
  await new Promise<void>(resolve => setTimeout(() => resolve(), 50));
  expect(uploads).toEqual(['feature2']);
});
