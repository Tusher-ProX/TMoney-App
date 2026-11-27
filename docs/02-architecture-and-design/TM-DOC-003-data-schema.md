# TM-DOC-003: Tmoney App — Data Schema & Balance Rules

## Document Metadata
| Attribute | Value |
| :--- | :--- |
| **Project** | Tmoney App |
| **Doc ID** | TM-DOC-003 |
| **Doc Title** | Data Schema & Balance Rules |
| **Version** | 0.1 |
| **Status** | Draft — pending owner review for v1.0 |
| **Last Updated** | 2026-11-27 |
| **Depends On** | TM-DOC-001, TM-DOC-002 |

---

## 1. Conventions
- **IDs:** UUID v4 strings, generated on the device (`id` is immutable).
- **Timestamps:** ISO-8601 **UTC** strings with milliseconds, e.g. `2026-11-27T10:15:00.000Z`. Displayed in device local time.
- **Money:** see §4. Domain objects expose `amount` as a `number` with **at most 2 decimal places**.
- **Strings:** trimmed on input; empty optional strings are stored as `null`/omitted.

## 2. Core Entities

### 2.1 Transaction (`Income` & `Expense`)
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Yes | Unique transaction identifier |
| `type` | `'income' \| 'expense'` | Yes | Entry type |
| `amount` | `number` | Yes | Positive number (`> 0`) |
| `categoryOrSource` | `string` | Yes | Expense category or income source |
| `counterparty` | `string` | Optional | Who gave money or received expense |
| `reason` | `string` | Optional | Purpose/reason |
| `note` | `string` | Optional | Additional note |
| `timestamp` | `string` | Yes | ISO-8601 date-time (auto-filled, editable including past dates) |
| `createdAt` | `string` | Yes | Creation timestamp (ISO-8601); never changes |
| `updatedAt` | `string` | Yes | Last edit timestamp (ISO-8601) |

```ts
export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  categoryOrSource: string;
  counterparty?: string;
  reason?: string;
  note?: string;
  timestamp: string;
  createdAt: string;
  updatedAt: string;
}
```

### 2.2 Loan (`Lent` & `Borrowed`)
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Yes | Unique loan identifier (prevents collision for same names) |
| `direction` | `'lent' \| 'borrowed'` | Yes | `'lent'` (receivable / Paona) or `'borrowed'` (payable / Dena) |
| `personName` | `string` | Yes | Display name of the person |
| `personLabel` | `string` | Optional | Disambiguator (phone/relation/note) when multiple people share a name |
| `amount` | `number` | Yes | **Current outstanding balance** (`>= 0`). Derived from `entries` (§5.4) |
| `entries` | `LoanAdjustment[]` | Yes | Chronological history: initial amount, additions, repayments |
| `note` | `string` | Optional | General note |
| `timestamp` | `string` | Yes | ISO-8601 date-time the loan started (auto-filled, editable) |
| `createdAt` | `string` | Yes | Creation timestamp |
| `updatedAt` | `string` | Yes | Last update timestamp (ISO-8601) |
| `status` | `'open' \| 'settled'` | Yes | `settled` when `amount === 0` |
| `settledAt` | `string \| null` | Optional | Settlement timestamp; `null` while open |

> **Change vs. earlier draft:** `amount` is now `>= 0` (was `> 0`) so a fully repaid loan can remain as history; `createdAt` added for traceability.

```ts
export type LoanDirection = 'lent' | 'borrowed';
export type LoanStatus = 'open' | 'settled';
export type LoanAdjustmentType = 'initial' | 'add' | 'repayment';

export interface LoanAdjustment {
  id: string;                 // unique entry id
  type: LoanAdjustmentType;   // 'initial' (exactly one, first), 'add' (+), 'repayment' (-)
  amount: number;             // always > 0; sign is determined by `type`
  note?: string;
  timestamp: string;          // ISO-8601
}

export interface Loan {
  id: string;
  direction: LoanDirection;
  personName: string;
  personLabel?: string;
  amount: number;             // derived: see §5.4
  entries: LoanAdjustment[];
  note?: string;
  timestamp: string;
  createdAt: string;
  updatedAt: string;
  status: LoanStatus;
  settledAt?: string | null;
}
```

### 2.3 Backup Settings
```ts
export type BackupScope = 'all' | 'income' | 'expense' | 'loans';
export type SyncMode = 'manual' | 'on_change' | 'daily';
export type NetworkPolicy = 'wifi_only' | 'any_network';

export interface BackupSettings {
  scope: BackupScope;
  syncMode: SyncMode;
  networkPolicy: NetworkPolicy;
  lastBackupAt: string | null;
}

export const DEFAULT_BACKUP_SETTINGS: BackupSettings = {
  scope: 'all',
  syncMode: 'manual',
  networkPolicy: 'wifi_only',
  lastBackupAt: null,
};
```

### 2.4 Backup Payload (Firebase file & JSON export share this format)
```ts
export interface BackupPayload {
  schemaVersion: 1;            // bump on breaking format change
  appVersion: string;          // e.g. "1.0.0"
  exportedAt: string;          // ISO-8601
  scope: BackupScope;
  data: {
    transactions?: Transaction[];   // present for scope all | income | expense
    loans?: Loan[];                 // present for scope all | loans
  };
}
```

**Scope → content mapping**
| Scope | `transactions` | `loans` |
| :--- | :--- | :--- |
| `all` | all income + expense | all (open + settled) |
| `income` | only `type = 'income'` | omitted |
| `expense` | only `type = 'expense'` | omitted |
| `loans` | omitted | all (open + settled) |

### 2.5 Filter Criteria
```ts
export interface FilterCriteria {
  startDate?: string;            // ISO; inclusive; interpreted as start of that local day
  endDate?: string;              // ISO; inclusive; interpreted as end of that local day
  type?: TransactionType;
  categoriesOrSources?: string[]; // any-of match, case-insensitive
  minAmount?: number;
  maxAmount?: number;
  exactAmount?: number;          // cannot be combined with min/max
  text?: string;                 // case-insensitive; matches counterparty, reason, note, categoryOrSource
}
```
**Rules:** all provided criteria are combined with **AND**. `startDate <= endDate`; `minAmount <= maxAmount`; `exactAmount` together with `minAmount`/`maxAmount` → `ValidationError`. Result order: `timestamp` desc, then `createdAt` desc, then `id`.

### 2.6 Dashboard Summary (derived, never stored)
```ts
export interface DashboardSummary {
  netBalance: number;       // §5.1
  paona: number;            // §5.2
  dena: number;             // §5.3
  monthIncome: number;      // current local month
  monthExpense: number;
  recent: Transaction[];    // latest 10 by timestamp
}
```

## 3. Validation Rules
| Field | Rule |
| :--- | :--- |
| `amount` / `additionalAmount` / entry `amount` | Finite number, `> 0`, max 2 decimal places, `≤ 999,999,999.99` |
| `categoryOrSource` | 1–50 chars after trim |
| `counterparty`, `personLabel` | ≤ 100 chars |
| `reason` | ≤ 200 chars |
| `note` | ≤ 500 chars |
| `personName` | 1–100 chars after trim |
| `timestamp` | Valid ISO-8601. Future dates are **allowed** (UI shows a warning), never silently changed |
| `type`, `direction`, `status`, scope/mode/policy | Must be one of the enumerated values |
| `id` | Non-empty string; UUID v4 format for generated ids |

Validation returns **all** field errors at once (`ValidationError.fields`), not just the first.

### 3.1 Categories & Sources (OD-05, decided)
Users pick a **suggestion** or **type their own** value for `categoryOrSource`.

| Type | Default suggestions |
| :--- | :--- |
| `expense` | Food, Transport, Bills, Shopping, Health, Education, Rent, Other |
| `income` | Salary, Business, Gift, Other |

- **Suggestion list** = default list for the type ∪ distinct values already used in saved transactions of that type, ordered by usage count (most used first).
- **Normalization:** trim and collapse repeated spaces. Matching is **case-insensitive**: if the typed value equals an existing one ignoring case (e.g., `food` vs `Food`), the existing spelling is reused so the same category never splits in two.
- Filtering by category (`categoriesOrSources`) is case-insensitive.
- There is no separate category table in v1.0; categories live on the transactions themselves. A category manager (rename/merge/delete) is a possible later feature.

## 4. Money Handling (NFR-04)
- Floating-point arithmetic is **forbidden** for sums. Convert with `toMinor(amount) = Math.round(amount * 100)` and back with `fromMinor(minor) = minor / 100`.
- Inputs with more than 2 decimals are rejected (not rounded silently).
- SQLite stores `amount_minor INTEGER`. Sums are done on integers.
- Display: `৳ 1,234.50` (grouping/locale formatting in UI layer only).

## 5. Balance Rules (Single Source of Truth)
Totals are **always derived** from stored records. They are recomputed (or re-queried) after any create/update/delete.

### 5.1 Net Balance (cash in hand) — loans are linked (OD-01, decided)
```
netBalance =  Σ income
            − Σ expense
            − Σ lent.entries(initial, add)        // cash given out
            + Σ lent.entries(repayment)           // cash received back
            + Σ borrowed.entries(initial, add)    // cash received
            − Σ borrowed.entries(repayment)       // cash paid back
```
| Loan event | Direction | Effect on Net Balance |
| :--- | :--- | :--- |
| `initial` / `add` | lent | **decreases** (money left your hand) |
| `repayment` | lent | **increases** (money came back) |
| `initial` / `add` | borrowed | **increases** (money came to your hand) |
| `repayment` | borrowed | **decreases** (you paid back) |

- Computed purely from `entries` — **no extra transaction records** are created for loans (so there is no double counting and nothing to keep in sync).
- Covers **all time**, independent of filters, backup scope, or loan status (settled loans still count).
- May be negative; it is shown (e.g., in red), never blocked.
- Deleting a loan entry or a whole loan **reverses its cash effect** (the UI warns before confirming).
- Monthly income/expense (§5.5) count **only** income/expense transactions, not loan movements.
- *Settle* is treated as a full repayment (OD-11), so it moves cash.

### 5.2 Paona (lent)
```
paona = Σ amount of loans where direction = 'lent' AND status = 'open'
```

### 5.3 Dena (borrowed)
```
dena = Σ amount of loans where direction = 'borrowed' AND status = 'open'
```

### 5.4 Loan balance
```
loan.amount = Σ entries(type ∈ {initial, add}) − Σ entries(type = repayment)
```
- Must be `>= 0`; a repayment greater than the balance → `ValidationError`.
- When `amount` becomes `0`: `status = 'settled'`, `settledAt = now`.
- Adding (`add`) to a `settled` loan: `status = 'open'`, `settledAt = null`.
- Exactly one `initial` entry, always first by `timestamp`/creation order.

### 5.5 Monthly totals
```
monthIncome  = Σ income  where timestamp ∈ [startOfMonth(local), startOfNextMonth(local))
monthExpense = Σ expense where timestamp ∈ [startOfMonth(local), startOfNextMonth(local))
```
Editing an entry's `timestamp` moves it between months automatically.

### 5.6 Worked Example
| # | Action | Net Balance | Paona | Dena |
| :-- | :--- | :--- | :--- | :--- |
| 1 | Income ৳ 20,000 (salary) | 20,000 | 0 | 0 |
| 2 | Expense ৳ 3,500 (grocery) | 16,500 | 0 | 0 |
| 3 | Loan **lent** ৳ 5,000 to Rahim | 11,500 | 5,000 | 0 |
| 4 | Add ৳ 1,000 to Rahim's loan (by ID) | 10,500 | 6,000 | 0 |
| 5 | Rahim repays ৳ 2,000 | 12,500 | 4,000 | 0 |
| 6 | Edit #2 amount to ৳ 4,000 (old entry) | 12,000 | 4,000 | 0 |
| 7 | Delete #1 (the ৳ 20,000 income) | −8,000 | 4,000 | 0 |
| 8 | Loan **borrowed** ৳ 3,000 from Karim | −5,000 | 4,000 | 3,000 |
| 9 | You repay Karim ৳ 1,000 | −6,000 | 4,000 | 2,000 |

*Check for row 9:* `0 − 4,000 − 6,000 + 2,000 + 3,000 − 1,000 = −6,000` ✓

## 6. Identity Rules for Loans
- Two loans with the same `personName` are **distinct** unless the user explicitly adds to one by `id`.
- `personName + direction + personLabel` is *not* a unique key; only `id` is.
- Loan ID Matcher (`findLoanCandidates`) only **suggests**; it never merges.

## 7. Local Database (SQLite, proposed — OD-03)
```sql
PRAGMA foreign_keys = ON;

CREATE TABLE transactions (
  id                  TEXT PRIMARY KEY,
  type                TEXT NOT NULL CHECK (type IN ('income','expense')),
  amount_minor        INTEGER NOT NULL CHECK (amount_minor > 0),
  category_or_source  TEXT NOT NULL,
  counterparty        TEXT,
  reason              TEXT,
  note                TEXT,
  timestamp           TEXT NOT NULL,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL
);

CREATE TABLE loans (
  id            TEXT PRIMARY KEY,
  direction     TEXT NOT NULL CHECK (direction IN ('lent','borrowed')),
  person_name   TEXT NOT NULL,
  person_label  TEXT,
  amount_minor  INTEGER NOT NULL CHECK (amount_minor >= 0),
  note          TEXT,
  timestamp     TEXT NOT NULL,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('open','settled')),
  settled_at    TEXT
);

CREATE TABLE loan_entries (
  id            TEXT PRIMARY KEY,
  loan_id       TEXT NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  type          TEXT NOT NULL CHECK (type IN ('initial','add','repayment')),
  amount_minor  INTEGER NOT NULL CHECK (amount_minor > 0),
  note          TEXT,
  timestamp     TEXT NOT NULL,
  created_at    TEXT NOT NULL
);

CREATE TABLE settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL            -- JSON-encoded
);

CREATE TABLE schema_migrations (
  version     INTEGER PRIMARY KEY,
  applied_at  TEXT NOT NULL
);
```

## 8. Indexes
```sql
CREATE INDEX idx_tx_timestamp       ON transactions (timestamp DESC);
CREATE INDEX idx_tx_type_timestamp  ON transactions (type, timestamp DESC);
CREATE INDEX idx_tx_amount          ON transactions (amount_minor);
CREATE INDEX idx_tx_category        ON transactions (category_or_source);
CREATE INDEX idx_loans_dir_status   ON loans (direction, status);
CREATE INDEX idx_loans_name         ON loans (person_name COLLATE NOCASE);
CREATE INDEX idx_entries_loan       ON loan_entries (loan_id, timestamp);
```

**Migrations:** numbered, forward-only, each run inside a transaction and recorded in `schema_migrations`. The app refuses to open a DB whose version is **newer** than it understands.

## 9. Firebase Layout & Security Rules
- **Cloud Storage path (latest snapshot per scope):**
  `users/{uid}/backups/{scope}.json` where `scope ∈ {all, income, expense, loans}`
- Each upload **overwrites** the previous snapshot for that scope (v0.1). Versioned history is a future option.
- Size note: a single JSON file avoids Firestore's 1 MB document limit.

```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /users/{uid}/backups/{file} {
      function isOwner() {
        return request.auth != null && request.auth.uid == uid;
      }
      function validFile() {
        return file.matches('(all|income|expense|loans)\\.json');
      }
      allow read:   if isOwner() && validFile();
      allow create, update: if isOwner() && validFile()
                            && request.resource.size < 20 * 1024 * 1024
                            && request.resource.contentType == 'application/json';
      allow delete: if isOwner() && validFile();
    }
  }
}
```
> The rule above is a starting point; verify it with the Firebase Emulator before release (TM-DOC-006 §5).

## 10. Import Rules
1. Parse JSON → validate `schemaVersion`, structure, and **every record** (§3). Any invalid record → whole import rejected (`ImportError`), nothing written.
2. Show a **preview** (counts of transactions/loans to add/update).
3. Modes:
   - **`merge` (default, OD-10):** match by `id`; if it exists keep the record with the **later `updatedAt`**; otherwise insert.
   - **`replace`:** deletes existing records **only for the payload's scope**, then inserts payload records.
4. A **safety snapshot** of the current local DB is kept before `replace` (last one only).
5. The whole import runs in **one DB transaction** (all-or-nothing).
6. Loan balances are **recomputed** from entries on import (the stored `amount` is not trusted).
