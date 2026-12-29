import { Database } from './database';

/** Forward-only. Never edit an applied migration; append a new one. Matches TM-DOC-003 §6–7. */
export const MIGRATIONS: string[][] = [
  [
    `CREATE TABLE received_money_records (
  id TEXT PRIMARY KEY,
  source_option_id TEXT,
  source_label TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  note TEXT,
  occurred_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
)`,
    `CREATE TABLE cash_transactions (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('add_money','expense')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  category_option_id TEXT,
  category_label TEXT NOT NULL,
  time_slot TEXT CHECK (time_slot IN ('morning','afternoon','night')),
  counterparty TEXT, reason TEXT, note TEXT,
  occurred_at TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  CHECK ((type = 'expense' AND time_slot IS NOT NULL) OR (type = 'add_money' AND time_slot IS NULL))
)`,
    `CREATE TABLE loans (
  id TEXT PRIMARY KEY,
  direction TEXT NOT NULL CHECK (direction IN ('lent','borrowed')),
  person_name TEXT NOT NULL, person_label TEXT,
  amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
  note TEXT, occurred_at TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open','settled')), settled_at TEXT
)`,
    `CREATE TABLE loan_entries (
  id TEXT PRIMARY KEY,
  loan_id TEXT NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('initial','add','repayment')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  note TEXT, occurred_at TEXT NOT NULL, created_at TEXT NOT NULL
)`,
    `CREATE TABLE daily_estimates (
  id TEXT PRIMARY KEY,
  local_date TEXT NOT NULL,
  time_slot TEXT NOT NULL CHECK (time_slot IN ('morning','afternoon','night')),
  estimated_amount_minor INTEGER NOT NULL CHECK (estimated_amount_minor >= 0),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE(local_date, time_slot)
)`,
    `CREATE TABLE dropdown_options (
  id TEXT PRIMARY KEY,
  group_key TEXT NOT NULL CHECK (group_key IN ('received_source','cash_category','expense_category')),
  label TEXT NOT NULL,
  normalized_label TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE(group_key, normalized_label)
)`,
    `CREATE TABLE backup_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
    `CREATE INDEX idx_received_occurred ON received_money_records(occurred_at DESC)`,
    `CREATE INDEX idx_cash_occurred ON cash_transactions(occurred_at DESC)`,
    `CREATE INDEX idx_cash_type_date ON cash_transactions(type, occurred_at DESC)`,
    `CREATE INDEX idx_cash_category ON cash_transactions(category_label)`,
    `CREATE INDEX idx_loans_direction_status ON loans(direction, status)`,
    `CREATE INDEX idx_loans_name ON loans(person_name COLLATE NOCASE)`,
    `CREATE INDEX idx_loan_entries_loan ON loan_entries(loan_id, occurred_at)`,
    `CREATE INDEX idx_estimate_date ON daily_estimates(local_date)`,
    `CREATE INDEX idx_dropdown_group ON dropdown_options(group_key, is_archived, label)`,
  ],
];

export async function migrate(
  db: Database,
  now: () => Date = () => new Date(),
): Promise<void> {
  await db.run('PRAGMA foreign_keys = ON');
  await db.run(
    'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)',
  );
  const [row] = await db.all(
    'SELECT COALESCE(MAX(version), 0) AS v FROM schema_migrations',
  );
  const current = Number(row.v);
  if (current > MIGRATIONS.length) {
    throw new Error(
      'This data was created by a newer version of Tmoney. Please update the app.',
    );
  }
  for (let version = current + 1; version <= MIGRATIONS.length; version++) {
    await db.transaction(async tx => {
      for (const sql of MIGRATIONS[version - 1]) {
        await tx.run(sql);
      }
      await tx.run(
        'INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)',
        [version, now().toISOString()],
      );
    });
  }
}
