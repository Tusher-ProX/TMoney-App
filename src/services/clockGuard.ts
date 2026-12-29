/** Warns about clock or time-zone changes and remembers the latest date seen (TM-DOC-001 §5.3). */
import { Database } from '../data/database';
import { toLocalDate } from '../domain/date';
import { rememberDate } from './dailyEstimateService';

const TOLERANCE_MS = 5 * 60 * 1000;

export async function checkClock(
  db: Database,
  now: Date,
): Promise<string | null> {
  return db.transaction(async tx => {
    const rows = await tx.all(
      `SELECT key, value FROM backup_settings WHERE key IN ('clock_time', 'clock_offset')`,
    );
    const saved = Object.fromEntries(rows.map(r => [r.key, Number(r.value)]));
    const offset = now.getTimezoneOffset();
    for (const [key, value] of [
      ['clock_time', now.getTime()],
      ['clock_offset', offset],
    ] as const) {
      await tx.run(
        'INSERT INTO backup_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        [key, String(value)],
      );
    }
    await rememberDate(tx, toLocalDate(now));
    if (saved.clock_offset !== undefined && saved.clock_offset !== offset) {
      return 'Your time zone changed. Daily dates may look different. Earlier estimates stay locked.';
    }
    if (
      saved.clock_time !== undefined &&
      now.getTime() < saved.clock_time - TOLERANCE_MS
    ) {
      return 'The device clock moved backwards. Earlier estimates stay locked.';
    }
    return null;
  });
}
