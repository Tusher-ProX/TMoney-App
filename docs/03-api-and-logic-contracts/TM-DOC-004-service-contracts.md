# TM-DOC-004: Tmoney App — Service & Logic Contracts

## Document Metadata
| Attribute | Value |
| :--- | :--- |
| **Project** | Tmoney App |
| **Doc ID** | TM-DOC-004 |
| **Doc Title** | Service & Logic Contracts |
| **Version** | 0.1 |
| **Status** | Draft |

---

## 1. Transaction & Filter Service Contract

### `createTransaction(input)`
- **Input:** `{ type, amount, categoryOrSource, counterparty?, reason?, note?, timestamp? }`
- **Behavior:** Validates fields, creates record with unique `id`, persists locally, evaluates `on_change` backup rule, and returns created `Transaction`.
- **Errors:** Throws `ValidationError` on invalid amount or missing required fields.

### `updateTransaction(id, updates)`
- **Input:** `id: string`, editable fields (`type`, `amount`, `categoryOrSource`, `counterparty`, `reason`, `note`, `timestamp`).
- **Behavior:** Finds record by `id` (regardless of age/position in history), updates values and `updatedAt`, persists, and triggers `on_change` sync if configured.
- **Errors:** Throws `NotFoundError` if `id` is not found; throws `ValidationError` if invalid.

### `deleteTransaction(id)`
- **Input:** `id: string`
- **Behavior:** Deletes transaction by `id` and persists update.
- **Errors:** Throws `NotFoundError` if `id` is not found.

### `filterTransactions(transactions, criteria)`
- **Input:** `transactions: Transaction[]`, `criteria: FilterCriteria`
- **Behavior:** Applies date range (`startDate`..`endDate`), type, category/source, amount (`minAmount`, `maxAmount`, `exactAmount`), and text search filters; returns matching records sorted newest-first.

---

## 2. Loan Service Contract (Unique ID & Accumulation)

### `createLoan(input)`
- **Input:** `{ direction, personName, personLabel?, amount, note?, timestamp? }`
- **Behavior:** Generates a unique `id`, initializes `entries` with the initial amount entry, sets `status: 'open'`, and saves.

### `addToExistingLoan(id, additionalAmount, note?, timestamp?)`
- **Input:** `id: string`, `additionalAmount: number` (`> 0`), optional `note`, optional `timestamp`.
- **Behavior:** Targets the exact loan by unique `id` (avoiding confusion between two people with the same name), adds `additionalAmount` to `amount`, appends an entry to `entries`, updates `updatedAt`, and persists.
- **Errors:** Throws `NotFoundError` if `id` does not exist; throws `ValidationError` if `additionalAmount <= 0`.

### `updateLoan(id, updates)` / `settleLoan(id)`
- **Behavior:** Allows editing loan details or marking a loan `'settled'` with `settledAt` timestamp.

---

## 3. Backup, Sync & Export/Import Service Contract

### `updateBackupSettings(settings)`
- **Input:** Partial `BackupSettings` (`scope`, `syncMode`, `networkPolicy`).
- **Behavior:** Persists backup preferences locally and updates scheduling/sync behavior.

### `runFirebaseBackup(overrideScope?)`
- **Input:** Optional `BackupScope` (`'all' | 'income' | 'expense' | 'loans'`).
- **Behavior:** Checks network connectivity against `networkPolicy` (`wifi_only` vs. `any_network`), filters records by selected scope, uploads securely to user-scoped Firebase storage, and records `lastBackupAt`.
- **Errors:** Throws `NetworkPolicyError` if Wi-Fi is required but unavailable, or `SyncError` on Firebase failure.

### `exportBackupFile(scope?)` / `importBackupFile(fileContent, mode?)`
- **Behavior:** Exports scoped data to JSON format, or validates and imports JSON data into the app's local/cloud store.