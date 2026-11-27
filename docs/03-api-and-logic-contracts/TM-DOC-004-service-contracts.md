# TM-DOC-004: Tmoney App — Service & Logic Contracts

## Document Metadata
| Attribute | Value |
| :--- | :--- |
| **Project** | Tmoney App |
| **Doc ID** | TM-DOC-004 |
| **Doc Title** | Service & Logic Contracts |
| **Version** | 0.1 |
| **Status** | Draft — pending owner review for v1.0 |
| **Last Updated** | 2026-11-27 |
| **Depends On** | TM-DOC-001, TM-DOC-002, TM-DOC-003 |

---

## 0. General Conventions
- All service functions are `async` and return plain domain objects (types in TM-DOC-003).
- **Atomicity:** every mutating function runs inside **one DB transaction**; on any error, nothing is written.
- **Time & IDs are injected** (`clock.now()`, `idGenerator.next()`) so tests are deterministic.
- On every successful mutation: `updatedAt = now`; then the `on_change` backup rule is evaluated (§4.5).
- Input is trimmed and validated per TM-DOC-003 §3 **before** touching the DB.

### 0.1 Error Types
```ts
export class TmoneyError extends Error { constructor(public code: string, message: string) { super(message); } }

export class ValidationError   extends TmoneyError { fields: Record<string, string>; }   // all field errors
export class NotFoundError     extends TmoneyError { entity: 'transaction'|'loan'|'loanEntry'; id: string; }
export class NetworkPolicyError extends TmoneyError {}      // Wi-Fi required but unavailable / offline
export class AuthRequiredError extends TmoneyError {}       // cloud action without sign-in
export class SyncError         extends TmoneyError { cause?: unknown; }  // Firebase failure
export class ImportError       extends TmoneyError {
  reason: 'invalid_json' | 'unsupported_schema' | 'invalid_record' | 'too_large';
  details?: string[];
}
```

---

## 1. Transaction & Filter Service Contract  *(FR-01 – FR-04)*

### `createTransaction(input)`
```ts
createTransaction(input: {
  type: TransactionType; amount: number; categoryOrSource: string;
  counterparty?: string; reason?: string; note?: string; timestamp?: string;
}): Promise<Transaction>
```
- **Behavior:** Validates fields, creates record with unique `id`, `createdAt = updatedAt = now`, `timestamp` defaults to `now`; persists locally; evaluates `on_change` backup rule; returns created `Transaction`.
- **Errors:** `ValidationError` on invalid amount or missing required fields.

### `updateTransaction(id, updates)`
```ts
updateTransaction(id: string, updates: Partial<Pick<Transaction,
  'type'|'amount'|'categoryOrSource'|'counterparty'|'reason'|'note'|'timestamp'>>): Promise<Transaction>
```
- **Behavior:** Finds record by `id` (regardless of age/position in history), merges and validates the **resulting** record, updates `updatedAt`, persists, triggers `on_change` sync if configured. `id`, `createdAt` can never change. Passing `null` for an optional field clears it.
- **Errors:** `NotFoundError` if `id` is not found; `ValidationError` if invalid.

### `deleteTransaction(id)`
```ts
deleteTransaction(id: string): Promise<void>
```
- **Behavior:** Deletes transaction by `id` and persists. UI must confirm before calling. Totals are derived, so nothing else needs fixing.
- **Errors:** `NotFoundError` if `id` is not found.

### `getTransaction(id)` / `listTransactions(criteria?, page?)`
```ts
getTransaction(id: string): Promise<Transaction>             // NotFoundError if missing
listTransactions(criteria?: FilterCriteria, page?: { limit: number; offset: number }):
  Promise<{ items: Transaction[]; total: number }>
```
- **Behavior:** Executes the Filter Engine (SQL-backed). Default page: `limit 20, offset 0`. Sorted newest-first.
- **Errors:** `ValidationError` for invalid criteria (see TM-DOC-003 §2.5).

### `filterTransactions(transactions, criteria)` *(pure function)*
- **Input:** `transactions: Transaction[]`, `criteria: FilterCriteria`
- **Behavior:** Applies date range (`startDate`..`endDate`, inclusive, local-day boundaries), type, category/source, amount (`minAmount`, `maxAmount`, `exactAmount`), and text search filters (AND-combined); returns matching records sorted newest-first. Used for in-memory lists and as the **reference implementation** that the SQL path must match in tests.

### `getDashboardSummary(now?)`
```ts
getDashboardSummary(now?: Date): Promise<DashboardSummary>
```
- **Behavior:** Computes Net Balance, Paona, Dena, current-month income/expense, and latest 10 transactions per TM-DOC-003 §5.

### `getCategorySuggestions(type)`  *(OD-05)*
```ts
getCategorySuggestions(type: TransactionType): Promise<string[]>
```
- **Behavior:** Returns default suggestions plus previously used values for that `type`, de-duplicated case-insensitively, most-used first (TM-DOC-003 §3.1). Also used to normalize a typed value to an existing spelling before save.

---

## 2. Loan Service Contract (Unique ID & Accumulation)  *(FR-05 – FR-07)*

### `findLoanCandidates(personName, direction)`
```ts
findLoanCandidates(personName: string, direction: LoanDirection): Promise<Loan[]>
```
- **Behavior:** Returns **open** loans of that `direction` whose `personName` matches case-insensitively (trimmed, internal whitespace collapsed). Used by the UI to ask *"Add to existing, or create a separate person?"*. **Never merges anything itself.**

### `createLoan(input)`
```ts
createLoan(input: {
  direction: LoanDirection; personName: string; personLabel?: string;
  amount: number; note?: string; timestamp?: string;
}): Promise<Loan>
```
- **Behavior:** Generates a unique `id`, creates the `initial` entry, sets `amount`, `status: 'open'`, and saves. Always creates a **new** record, even if the name already exists.
- **Errors:** `ValidationError`.

### `addToExistingLoan(id, additionalAmount, note?, timestamp?)`
```ts
addToExistingLoan(id: string, additionalAmount: number, note?: string, timestamp?: string): Promise<Loan>
```
- **Behavior:** Targets the exact loan by unique `id` (avoiding confusion between two people with the same name), appends an `add` entry, recomputes `amount` (§5.4), updates `updatedAt`, persists. If the loan was `settled`, it is re-opened (`status='open'`, `settledAt=null`).
- **Errors:** `NotFoundError` if `id` does not exist; `ValidationError` if `additionalAmount <= 0`.

### `recordLoanRepayment(id, repaymentAmount, note?, timestamp?)`  *(new — OD-08)*
```ts
recordLoanRepayment(id: string, repaymentAmount: number, note?: string, timestamp?: string): Promise<Loan>
```
- **Behavior:** Appends a `repayment` entry; recomputes `amount`; if it reaches `0` → `status='settled'`, `settledAt=now`.
- **Errors:** `NotFoundError`; `ValidationError` if `repaymentAmount <= 0` or **exceeds** current balance.

### `updateLoan(id, updates)`
```ts
updateLoan(id: string, updates: Partial<Pick<Loan,'personName'|'personLabel'|'note'|'timestamp'>>): Promise<Loan>
```
- **Behavior:** Edits descriptive details only. `direction`, `amount`, `status` are **not** editable here (amounts change only via entries).
- **Errors:** `NotFoundError`; `ValidationError`.

### `settleLoan(id)`
```ts
settleLoan(id: string): Promise<Loan>
```
- **Behavior:** Appends a `repayment` entry for the **full remaining balance** (note `"Settled"`), sets `amount=0`, `status='settled'`, `settledAt=now`. Idempotent if already settled (returns loan unchanged).
- **Errors:** `NotFoundError`.

### `deleteLoanEntry(loanId, entryId)` / `deleteLoan(id)`  *(new)*
- `deleteLoanEntry`: removes one entry to fix a mistake, recomputes `amount`/`status`; the entry's cash effect on Net Balance is reversed. The `initial` entry **cannot** be deleted (delete the loan instead). Rejected with `ValidationError` if the result would make the balance negative.
- `deleteLoan`: removes the loan and all its entries (UI must confirm). **Net Balance changes** because the loan's cash movements are reversed (TM-DOC-003 §5.1); the confirm dialog must say so.
- **Errors:** `NotFoundError`.

### `getLoan(id)` / `listLoans(filter?)`
```ts
getLoan(id: string): Promise<Loan>   // includes entries
listLoans(filter?: { direction?: LoanDirection; status?: LoanStatus; text?: string }): Promise<Loan[]>
```
- Sorted by `updatedAt` desc. `text` matches `personName`, `personLabel`, `note` (case-insensitive).

---

## 3. Settings Contract

### `getBackupSettings()` / `updateBackupSettings(settings)`
```ts
getBackupSettings(): Promise<BackupSettings>
updateBackupSettings(settings: Partial<Pick<BackupSettings,'scope'|'syncMode'|'networkPolicy'>>): Promise<BackupSettings>
```
- **Behavior:** Persists backup preferences locally (returns defaults from TM-DOC-003 §2.3 if none saved) and updates scheduling/sync behavior immediately (e.g., switching to `daily` registers the daily check; switching away cancels it). `lastBackupAt` cannot be set by callers.
- **Errors:** `ValidationError` for unknown enum values.

---

## 4. Backup, Sync & Export/Import Service Contract  *(FR-09 – FR-10)*

### 4.1 `runFirebaseBackup(overrideScope?)`
```ts
runFirebaseBackup(overrideScope?: BackupScope): Promise<{ scope: BackupScope; uploadedAt: string; counts: { transactions: number; loans: number } }>
```
- **Behavior (in order):**
  1. Require signed-in user → else `AuthRequiredError`.
  2. Check connectivity against `networkPolicy` (`wifi_only` vs. `any_network`) → else `NetworkPolicyError`.
  3. Build `BackupPayload` for `overrideScope ?? settings.scope` (TM-DOC-003 §2.4).
  4. Upload to `users/{uid}/backups/{scope}.json` (user-scoped Firebase storage).
  5. **Only after a successful upload**, set `lastBackupAt = now`.
- **Errors:** `AuthRequiredError`, `NetworkPolicyError` if Wi-Fi is required but unavailable, `SyncError` on Firebase failure (local data unchanged).
- **Concurrency:** if a backup is already running, the call joins/queues behind it (no parallel uploads).

### 4.2 `restoreFromFirebase(scope, mode?)`  *(new — "restore via Firebase" was in FR-09 but had no contract)*
```ts
restoreFromFirebase(scope: BackupScope, mode?: 'merge' | 'replace'): Promise<ImportResult>
```
- **Behavior:** Same auth/network checks as backup → download `users/{uid}/backups/{scope}.json` → run the **same validation/import pipeline** as `importBackupFile` (TM-DOC-003 §10). Default `mode` = `'merge'`.
- **Errors:** `AuthRequiredError`, `NetworkPolicyError`, `SyncError` (including "no backup found"), `ImportError`.

### 4.3 `exportBackupFile(scope?)`
```ts
exportBackupFile(scope?: BackupScope): Promise<{ fileName: string; content: string }>
```
- **Behavior:** Builds `BackupPayload` JSON (pretty-printed). File name: `tmoney-{scope}-{YYYYMMDD-HHmm}.json`. The UI hands the file to the OS share/save sheet. Works offline.

### 4.4 `importBackupFile(fileContent, mode?)`
```ts
interface ImportResult { added: number; updated: number; skipped: number; replaced: number }
previewImport(fileContent: string): Promise<{ scope: BackupScope; transactions: number; loans: number }>
importBackupFile(fileContent: string, mode?: 'merge' | 'replace'): Promise<ImportResult>
```
- **Behavior:** Validates then imports per TM-DOC-003 §10 (all-or-nothing transaction, default `merge`, safety snapshot before `replace`, loan balances recomputed).
- **Errors:** `ImportError` (`invalid_json`, `unsupported_schema`, `invalid_record`, `too_large`). Nothing is written on error.

### 4.5 `on_change` / `daily` Trigger Rules
- **`on_change`:** after any successful mutation that affects the configured scope, schedule a backup **30 s later** (debounced; new changes reset the timer). If blocked by `NetworkPolicyError`/offline/signed-out, record status `pending` and retry on connectivity change or app foreground. Failures never throw into the mutating call.
- **`daily`:** on app foreground, run if `lastBackupAt` is `null` or older than 24 h; also register a best-effort background task. Same pending/retry handling.
- **`manual`:** no automatic triggers.
- A mutation outside the selected scope does **not** trigger a backup.

---

## 5. Acceptance Cases (Given / When / Then)
These become the minimum automated test set (T1–T24).

| # | Given | When | Then |
| :-- | :--- | :--- | :--- |
| T1 | No data | `createTransaction({type:'income', amount:0})` | `ValidationError` with `fields.amount` |
| T2 | 500 transactions, target is the oldest | `updateTransaction(oldId, {amount:4000})` | Record updated; Net Balance changes by the delta; list order unchanged unless `timestamp` edited |
| T3 | Transaction exists | `updateTransaction(id, {timestamp:'<last month>'})` | Moves out of this month's totals; appears in the correct place in history |
| T4 | Unknown id | `deleteTransaction('x')` | `NotFoundError`; no change |
| T5 | Mixed data | `filterTransactions` with `exactAmount:10000` | Only entries of exactly 10000 |
| T6 | Any | criteria with `exactAmount` **and** `minAmount` | `ValidationError` |
| T7 | Two loans named "Rahim" (different ids) | `addToExistingLoan(idA, 1000)` | Only loan A changes; loan B unchanged |
| T8 | Loan balance 5000 | `recordLoanRepayment(id, 6000)` | `ValidationError`; unchanged |
| T9 | Loan balance 5000 | `recordLoanRepayment(id, 5000)` | `amount=0`, `status='settled'`, `settledAt` set |
| T10 | Settled loan | `addToExistingLoan(id, 100)` | `status='open'`, `settledAt=null`, `amount=100` |
| T11 | `wifi_only`, device on cellular | `runFirebaseBackup()` | `NetworkPolicyError`; `lastBackupAt` unchanged |
| T12 | Upload throws | `runFirebaseBackup()` | `SyncError`; local data intact; `lastBackupAt` unchanged |
| T13 | Scope `income` | build payload | Contains only income transactions; no `loans` key |
| T14 | Payload with one invalid record | `importBackupFile(...)` | `ImportError('invalid_record')`; DB unchanged |
| T15 | Payload with existing ids, older `updatedAt` | `importBackupFile(..., 'merge')` | Existing newer records kept; `skipped` counted |
| T16 | `on_change`, 5 edits in 10 s | wait 30 s | Exactly **one** backup runs |
| T17 | Edit fails validation mid-way | `updateTransaction` | DB unchanged (atomic) |
| T18 | Net Balance 20,000 | `createLoan({direction:'lent', amount:5000})` | Net Balance 15,000; Paona 5,000 |
| T19 | Lent loan balance 5,000 | `recordLoanRepayment(id, 2000)` | Net Balance +2,000; Paona 3,000 |
| T20 | `createLoan({direction:'borrowed', amount:3000})` | then `recordLoanRepayment(id, 1000)` | Net Balance +3,000 then −1,000; Dena 2,000 |
| T21 | Lent loan of 5,000 exists | `deleteLoan(id)` | Net Balance +5,000 (reversed); Paona 0 |
| T22 | Loan with a `repayment` entry | `settleLoan(id)` | Remaining balance moves cash as a repayment; `status='settled'` |
| T23 | Loan activity only (no income/expense) | `getDashboardSummary` | `monthIncome`/`monthExpense` unchanged by loans |
| T24 | Existing category `Food` | `createTransaction({categoryOrSource:'  food '})` | Stored as `Food` (no duplicate category) |

## 6. Requirement Traceability
| Requirement | Contracts |
| :--- | :--- |
| FR-01 | `createTransaction`, `getCategorySuggestions` |
| FR-02 | `updateTransaction`, `getTransaction` |
| FR-03 | `deleteTransaction` |
| FR-04 | `listTransactions`, `filterTransactions` |
| FR-05 | `findLoanCandidates`, `createLoan` |
| FR-06 | `addToExistingLoan` |
| FR-07 | `recordLoanRepayment`, `settleLoan`, `deleteLoanEntry`, `deleteLoan` |
| FR-08 | `getDashboardSummary` |
| FR-09 | `updateBackupSettings`, `runFirebaseBackup`, `restoreFromFirebase` |
| FR-10 | `exportBackupFile`, `previewImport`, `importBackupFile` |
| FR-11 | All local contracts (no network dependency) |
