/** T28 on the development machine only. The device benchmark (NFR-01/02) must still be run on a phone. */
import { setup } from './helpers';

test('10,000 records: filter and summary stay within 300 ms', async () => {
  const s = await setup();
  await s.db.transaction(async tx => {
    for (let i = 0; i < 10_000; i++) {
      const at = new Date(2026, i % 12, 1 + (i % 28), 10).toISOString();
      await tx.run(
        `INSERT INTO cash_transactions (id, type, amount_minor, category_label, time_slot, note, occurred_at, created_at, updated_at)
         VALUES (?, 'expense', ?, 'Food', 'morning', ?, ?, ?, ?)`,
        [`id-${i}`, i + 1, `note ${i}`, at, at, at],
      );
    }
  });
  let start = Date.now();
  await s.services.cash.list(
    { text: 'note 99', label: 'Food' },
    { limit: 20, offset: 0 },
  );
  expect(Date.now() - start).toBeLessThan(300);
  start = Date.now();
  await s.services.cash.summary();
  expect(Date.now() - start).toBeLessThan(300);
});
