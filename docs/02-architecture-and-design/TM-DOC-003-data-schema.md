# TM-DOC-003: Tmoney App — Data Schema & Balance Rules

## Document Metadata
| Attribute | Value |
|---|---|
| Project | Tmoney App |
| Doc ID | TM-DOC-003 |
| Version | 1.0 |
| Status | Approved for v1.0 implementation |
| Last Updated | 2026-11-27 |
| Depends On | TM-DOC-001, TM-DOC-002 |

---

## 1. Conventions
- IDs: immutable UUID v4 strings generated on device.
- Timestamps: ISO-8601 UTC with milliseconds; display in device local time.
- `localDate`: `YYYY-MM-DD` computed in the device's current local time zone at the time of estimate creation/update.
- Money: SQLite stores integer minor units (`amount_minor`); 1 BDT = 100 paisa.
- Strings are trimmed; empty optional strings are stored as null.

## 2. Core Entities
### 2.1 Feature 1 — MoneyReceivedRecord
```ts
export interface MoneyReceivedRecord {
  id: string;
  sourceOptionId?: string;
  sourceLabel: string;
  amountMinor: number;       // > 0
  note?: string;
  occurredAt: string;        // UTC ISO timestamp
  createdAt: string;
  updatedAt: string;
}
```
Feature 1 contains no expense, loan, cash-balance or Net Balance field. `TotalReceived = SUM(amountMinor)` over all Feature 1 records. This total is not an input to Feature 2 calculations.

### 2.2 Feature 2 — CashTransaction
```ts
export type CashTransactionType = 'add_money' | 'expense';
export type DailyTimeSlot = 'morning' | 'afternoon' | 'night';
export interface CashTransaction {
  id: string;
  type: CashTransactionType;
  amountMinor: number;       // > 0
  categoryOptionId?: string;
  categoryLabel: string;
  timeSlot?: DailyTimeSlot;  // required when type='expense'; null for add_money
  counterparty?: string;
  reason?: string;
  note?: string;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
}
```
`add_money` increases Feature 2 Net Balance. `expense` decreases it. Feature 1 records are not cash transactions.

### 2.3 Loans
```ts
export type LoanDirection = 'lent' | 'borrowed';
export type LoanStatus = 'open' | 'settled';
export type LoanEntryType = 'initial' | 'add' | 'repayment';
export interface LoanEntry {
  id: string; loanId: string; type: LoanEntryType;
  amountMinor: number; note?: string; occurredAt: string; createdAt: string;
}
export interface Loan {
  id: string; direction: LoanDirection; personName: string; personLabel?: string;
  amountMinor: number; // derived from entries, >= 0
  note?: string; occurredAt: string; createdAt: string; updatedAt: string;
  status: LoanStatus; settledAt?: string | null;
}
```
Loan amount is derived: initial + add − repayment. Same-name people remain distinct; only `loan.id` identifies a specific loan.

### 2.4 Daily Estimates
```ts
export interface DailyEstimate {
  id: string;
  localDate: string;        // YYYY-MM-DD in device local zone
  timeSlot: DailyTimeSlot;
  estimatedAmountMinor: number; // >= 0
  createdAt: string;
  updatedAt: string;
}
```
- Unique key is `(localDate, timeSlot)`.
- At most one active estimate per slot per date.
- The daily estimate is derived by summing the slot estimates that exist for that date. Missing slot means “not set”, not an implicit user-entered zero.
- Update within the same local date changes the existing row. It must not insert a duplicate row.
- An estimate can be created/updated only if `localDate === currentDeviceLocalDate`. Previous-day rows are read-only.
- v1.0 stores only the latest estimate per slot; no separate edit-history table.

### 2.5 Dropdown Options
```ts
export type DropdownOptionGroup = 'received_source' | 'cash_category' | 'expense_category';
export interface DropdownOption {
  id: string; group: DropdownOptionGroup; label: string;
  normalizedLabel: string; isDefault: boolean; isArchived: boolean;
  createdAt: string; updatedAt: string;
}
```
Loan direction and time slot are fixed enumerations. Option labels used by existing records are preserved. Used options may be archived, not hard-deleted. Normalize by trim + collapse internal spaces + case-insensitive comparison. Default suggestions:
- Received source: Salary, Business, Gift, Other.
- Expense category: Food, Transport, Bills, Shopping, Health, Education, Rent, Other.
- Add Money category: Cash, Bank/ATM, Transfer, Other (custom options allowed).

### 2.6 Dashboard Summary (derived only)
```ts
export interface DashboardSummary {
  totalReceivedMinor: number; // Feature 1 only
  netBalanceMinor: number;    // Feature 2 only
  paonaMinor: number;
  denaMinor: number;
  monthAddMoneyMinor: number;
  monthExpenseMinor: number;
  recentReceived: MoneyReceivedRecord[];
  recentCashTransactions: CashTransaction[];
}
```
Do not combine `totalReceivedMinor` and `netBalanceMinor` into one total.

### 2.7 Backup Payload
```ts
export type BackupScope = 'feature1' | 'feature2' | 'all';
export interface BackupPayload {
  schemaVersion: 1;
  appVersion: string;
  exportedAt: string;
  scope: BackupScope;
  data: {
    receivedRecords?: MoneyReceivedRecord[];
    cashTransactions?: CashTransaction[];
    loans?: Loan[];
    loanEntries?: LoanEntry[];
    dailyEstimates?: DailyEstimate[];
    dropdownOptions?: DropdownOption[];
  };
}
```
Scope mapping:
| Scope | Included data |
|---|---|
| `feature1` | received records + received-source dropdown options |
| `feature2` | cash transactions + loans/entries + daily estimates + cash/expense dropdown options |
| `all` | Feature 1 and Feature 2 datasets |

A Feature 1 restore must not write/delete Feature 2 data. A Feature 2 restore must not write/delete Feature 1 data.

## 3. Validation Rules
- Cash/received/loan entry amounts: finite integer minor units, greater than zero, max BDT 999,999,999.99.
- Estimate amount: finite integer minor units, zero or greater, same maximum.
- Source/category label: 1–50 characters after trim.
- Person name: 1–100; person label/counterparty: max 100; reason: max 200; note: max 500.
- Timestamps must parse as ISO-8601. Future timestamps are allowed with a UI warning; never silently rewrite.
- Expense must have a valid time slot; Add Money must not have a time slot.
- Enums must match allowed values. IDs must be non-empty; generated IDs must be UUID v4.
- Daily estimate uniqueness and same-day edit rule are validated in service and enforced by SQLite unique constraint.
- Return all field errors together (`ValidationError.fields`).

## 4. Money Handling
- Never sum JavaScript floating-point amounts.
- Convert validated user amount to integer minor units; reject inputs with more than two decimal places rather than silently rounding.
- SQLite stores and sums integer minor units.
- Format currency in UI only, e.g. `৳ 1,234.50`.

## 5. Calculation Rules
### 5.1 Feature 1 Total Received
`totalReceived = SUM(received_money_records.amount_minor)`.
This calculation reads only Feature 1 records. It does not include Add Money, loans, or expenses. It has no effect on Net Balance.

### 5.2 Feature 2 Net Balance
```text
netBalance = SUM(cash_transactions where type='add_money')
           - SUM(cash_transactions where type='expense')
           - SUM(lent loan entries of type initial/add)
           + SUM(lent loan entries of type repayment)
           + SUM(borrowed loan entries of type initial/add)
           - SUM(borrowed loan entries of type repayment)
```
Feature 1 records and daily estimates are excluded. Loan movements are derived from loan entries only; do not create duplicate cash transactions for loan events. Net Balance may be negative.

### 5.3 Paona and Dena
- `Paona = sum(outstanding amount of open lent loans)`.
- `Dena = sum(outstanding amount of open borrowed loans)`.
- Settled loans remain in history but contribute zero to Paona/Dena.

### 5.4 Loan rules
- Outstanding = initial + add − repayment; must never be negative.
- Repayment above outstanding balance is rejected.
- Balance zero means Settled and sets `settledAt`.
- Adding to a settled loan reopens it and clears `settledAt`.
- Exactly one initial entry per loan; it is the first entry.
- Deleting a loan/entry reverses its cash effect; warn before destructive action.

### 5.5 Daily Estimate and Actual Expense
For date `D` and slot `S`:
- `estimated(D,S)` = one active estimate for `(D,S)`, if set.
- `actual(D,S)` = sum of Feature 2 expense records with local date `D` and `timeSlot=S`.
- `dailyEstimate(D)` = sum of all estimate slots set for D.
- `dailyActual(D)` = sum of all Feature 2 expenses with local date D.
- Status is `under` if actual < estimate, `on` if equal, `over` if actual > estimate. If no estimate is set, status is `no_estimate`.
- Daily trend compares `dailyActual(D)` with the previous calendar day's `dailyActual`; show amount and direction. Average is calculated over the selected visible date range and must state the range.
- Estimate updates do not affect Net Balance. Actual expenses do.
- Time slot uses the transaction's local time at the time of comparison; the stored timestamp is UTC and converted using the device's current time zone.

### 5.6 Worked separation example
- Feature 1 record: Salary ৳10,000 → Total Received ৳10,000; Net Balance unchanged.
- Feature 2 Add Money ৳10,000 → Net Balance increases by ৳10,000.
- Feature 2 Expense ৳300 → Net Balance becomes ৳9,700.
- Daily Estimate ৳500 → no Net Balance change.
This intentionally demonstrates that Feature 1 and Feature 2 are separate ledgers.

## 6. SQLite Schema
```sql
PRAGMA foreign_keys = ON;

CREATE TABLE received_money_records (
  id TEXT PRIMARY KEY,
  source_option_id TEXT,
  source_label TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  note TEXT,
  occurred_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE cash_transactions (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('add_money','expense')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  category_option_id TEXT,
  category_label TEXT NOT NULL,
  time_slot TEXT CHECK (time_slot IN ('morning','afternoon','night')),
  counterparty TEXT, reason TEXT, note TEXT,
  occurred_at TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  CHECK ((type = 'expense' AND time_slot IS NOT NULL) OR (type = 'add_money' AND time_slot IS NULL))
);

CREATE TABLE loans (
  id TEXT PRIMARY KEY,
  direction TEXT NOT NULL CHECK (direction IN ('lent','borrowed')),
  person_name TEXT NOT NULL, person_label TEXT,
  amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
  note TEXT, occurred_at TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open','settled')), settled_at TEXT
);

CREATE TABLE loan_entries (
  id TEXT PRIMARY KEY,
  loan_id TEXT NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('initial','add','repayment')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  note TEXT, occurred_at TEXT NOT NULL, created_at TEXT NOT NULL
);

CREATE TABLE daily_estimates (
  id TEXT PRIMARY KEY,
  local_date TEXT NOT NULL,
  time_slot TEXT NOT NULL CHECK (time_slot IN ('morning','afternoon','night')),
  estimated_amount_minor INTEGER NOT NULL CHECK (estimated_amount_minor >= 0),
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE(local_date, time_slot)
);

CREATE TABLE dropdown_options (
  id TEXT PRIMARY KEY,
  group_key TEXT NOT NULL CHECK (group_key IN ('received_source','cash_category','expense_category')),
  label TEXT NOT NULL,
  normalized_label TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE(group_key, normalized_label)
);

CREATE TABLE backup_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
```

`ON DELETE CASCADE` on loan entries means deleting a loan deletes its history. Daily estimate updates must use an upsert on `(local_date,time_slot)` inside a transaction. Do not delete dropdown options referenced by historical records.

## 7. Indexes and Migrations
```sql
CREATE INDEX idx_received_occurred ON received_money_records(occurred_at DESC);
CREATE INDEX idx_cash_occurred ON cash_transactions(occurred_at DESC);
CREATE INDEX idx_cash_type_date ON cash_transactions(type, occurred_at DESC);
CREATE INDEX idx_cash_category ON cash_transactions(category_label);
CREATE INDEX idx_loans_direction_status ON loans(direction, status);
CREATE INDEX idx_loans_name ON loans(person_name COLLATE NOCASE);
CREATE INDEX idx_loan_entries_loan ON loan_entries(loan_id, occurred_at);
CREATE INDEX idx_estimate_date ON daily_estimates(local_date);
CREATE INDEX idx_dropdown_group ON dropdown_options(group_key, is_archived, label);
```
Migrations are numbered, forward-only, transactional and recorded in `schema_migrations`. Never edit an already-applied migration. App refuses to open a database schema newer than it supports.

## 8. Firebase Storage and Security
- Latest snapshot per scope: `users/{uid}/backups/{scope}.json`, where scope is `feature1`, `feature2`, or `all`.
- Upload replaces the latest snapshot for that scope. Historical backup versions are post-v1.0.
- Rules must require authenticated owner UID, allowed file names, JSON content type, and a configured size cap. Validate actual payload schema in the app before restore; Storage Rules are not a substitute for payload validation.
- Test rules with Firebase Emulator before release.

Example Storage rule pattern (review against current Firebase syntax at implementation):
```text
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /users/{uid}/backups/{file} {
      function isOwner() { return request.auth != null && request.auth.uid == uid; }
      function validFile() { return file.matches('(feature1|feature2|all)\\.json'); }
      allow read: if isOwner() && validFile();
      allow create, update: if isOwner() && validFile()
        && request.resource.size < 20 * 1024 * 1024
        && request.resource.contentType == 'application/json';
      allow delete: if isOwner() && validFile();
    }
  }
}
```

## 9. Import and Restore Rules
1. Parse JSON and validate schema version, scope, every entity, references, enums and amounts. One invalid record rejects the entire import.
2. Show preview counts by entity: received records, cash transactions, loans/entries, estimates, options.
3. `merge` is default: match by stable ID; insert missing IDs; for existing IDs keep later `updatedAt` where the entity supports it. Daily estimates match by `(localDate,timeSlot)` and update the existing slot row; never duplicate.
4. `replace` deletes and replaces only the selected feature scope. Feature 1 replace must not touch Feature 2; Feature 2 replace must not touch Feature 1.
5. Create a safety snapshot before replace (one latest local safety snapshot per operation).
6. Apply the whole import in one SQLite transaction. On any error, rollback everything.
7. Recompute loan balances from entries; do not trust serialized derived amounts. Recompute all dashboard totals after commit.

## 10. Important Time Limitation
Daily estimate same-day restriction is based on the device's local date and device clock. Offline software cannot guarantee tamper-proof wall-clock time. Detect significant clock/time-zone changes where feasible, warn, and never silently change an estimate's stored date. A trusted server-time enforcement service is not part of v1.0.
