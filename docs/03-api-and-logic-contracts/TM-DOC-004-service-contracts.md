# TM-DOC-004: Tmoney App — Service & Logic Contracts

## Document Metadata
| Attribute | Value |
|---|---|
| Project | Tmoney App |
| Doc ID | TM-DOC-004 |
| Version | 1.0 |
| Status | Approved for v1.0 implementation |
| Last Updated | 2026-11-27 |
| Depends On | TM-DOC-001, TM-DOC-002, TM-DOC-003 |

---

## 0. General Conventions and Errors
- Services are asynchronous and return domain objects from TM-DOC-003.
- Every mutation uses one SQLite transaction; on error, nothing is committed.
- Inject `clock`, `idGenerator`, and local-date provider for deterministic tests.
- Validate before DB writes. Money values are passed as integer minor units internally.
- A successful local mutation must not fail merely because an optional cloud backup fails; backup status is handled separately.

```ts
class TmoneyError extends Error { code: string }
class ValidationError extends TmoneyError { fields: Record<string,string> }
class NotFoundError extends TmoneyError { entity: string; id: string }
class EstimateLockedError extends TmoneyError {}
class DuplicateEstimateConflict extends TmoneyError {}
class AuthRequiredError extends TmoneyError {}
class NetworkPolicyError extends TmoneyError {}
class SyncError extends TmoneyError {}
class ImportError extends TmoneyError { reason: 'invalid_json'|'unsupported_schema'|'invalid_record'|'too_large' }
```

## 1. Feature 1 — Money Received Service (FR-01–FR-03)
### `createReceivedMoneyRecord(input)`
```ts
createReceivedMoneyRecord(input: {
  sourceLabel: string; sourceOptionId?: string; amountMinor: number;
  note?: string; occurredAt?: string;
}): Promise<MoneyReceivedRecord>
```
Validates source and positive amount, creates unique ID/timestamps, persists in `received_money_records`, returns record. Does not call BalanceEngine and does not create Feature 2 data.

### `updateReceivedMoneyRecord(id, updates)` / `deleteReceivedMoneyRecord(id)`
Update permitted fields only; ID and createdAt are immutable. Delete requires UI confirmation. Total Received is recalculated from Feature 1 records only. Missing ID raises `NotFoundError`.

### `getTotalReceived()` / `listReceivedRecords(criteria?, page?)`
Returns sum of all Feature 1 amounts and paginated records. It must not query Feature 2 tables.

## 2. Feature 2 — Cash Flow Service (FR-04, FR-08)
### `createCashTransaction(input)`
```ts
createCashTransaction(input: {
  type: 'add_money'|'expense'; amountMinor: number; categoryLabel: string;
  categoryOptionId?: string; timeSlot?: 'morning'|'afternoon'|'night';
  counterparty?: string; reason?: string; note?: string; occurredAt?: string;
}): Promise<CashTransaction>
```
- `add_money`: positive amount; timeSlot must be absent; increases Net Balance.
- `expense`: positive amount; valid timeSlot required; decreases Net Balance and contributes to Daily Actual Expense.
- Persist once, then refresh Feature 2 totals and daily comparison.
- No automatic copy/link to Feature 1. UI should explain the separation if user is recording a similar receipt in both features.

### `updateCashTransaction(id, updates)` / `deleteCashTransaction(id)`
Update by ID, validate resulting record, preserve ID/createdAt. Delete requires confirmation. Net Balance and daily summaries recalculate from source records.

### `getCashFlowSummary()`
Returns Feature 2 Net Balance, Paona, Dena, current-month Add Money/Expense totals and recent Feature 2 records. Must never query Feature 1 received records.

## 3. Loan Service (FR-05–FR-07)
### `findLoanCandidates(personName, direction)`
Returns candidate open loans for UI suggestion only. It never merges records.

### `createLoan(input)` / `addToExistingLoan(id, amountMinor, note?, occurredAt?)`
Create a new loan with one initial entry, or append an add entry to the explicitly selected loan ID. Same names do not identify the same loan.

### `recordLoanRepayment(id, amountMinor, note?, occurredAt?)`
Append repayment; reject non-positive or greater-than-outstanding amount. When balance becomes zero mark Settled.

### `settleLoan(id)`
Append repayment for full remaining balance. Idempotent if already settled.

### `updateLoan(id, updates)` / `deleteLoanEntry(loanId, entryId)` / `deleteLoan(id)`
Update descriptive fields only. Delete entry/loan with confirmation and recompute loan and Net Balance. Initial entry cannot be deleted alone; delete the whole loan instead. Reject any change that would make outstanding balance negative.

## 4. Daily Expense Planning Service (FR-09–FR-12)
### `getDailyEstimate(localDate)`
Returns optional estimates for Morning, Afternoon, Night, derived daily estimate total, actual expenses per slot, daily actual total, status and day-over-day trend.

### `upsertDailyEstimate(input)`
```ts
upsertDailyEstimate(input: {
  localDate: string; timeSlot: 'morning'|'afternoon'|'night';
  estimatedAmountMinor: number;
}): Promise<DailyEstimate>
```
Contract:
1. `localDate` must equal current device local date; otherwise throw `EstimateLockedError`.
2. Amount must be >= 0 and within maximum.
3. Upsert using unique `(localDate,timeSlot)`; if a row exists, update its amount and `updatedAt`; never insert a second row for the same key.
4. Keep original `id` and `createdAt` on update.
5. Estimate mutation does not change Net Balance.
6. Estimate is not a cash transaction and must not be included in expense sums.

### `getDailySpendingAnalysis(localDate)`
For each slot and whole day, return estimated amount (or null if unset), actual expense amount, variance (`actual - estimate`) and status: `no_estimate`, `under`, `on`, `over`. Return daily actual versus previous day and selected-range average. Do not label missing estimate as under budget.

### `getDailyTrend(startDate, endDate)`
Return one daily actual total per local date, including zero-expense days for a continuous chart, plus optional estimate total. Document selected date range in UI. Trend direction compares actual daily expense to previous calendar day.

## 5. Dropdown Option Service (FR-13)
### `listDropdownOptions(group, includeArchived?)`
Return defaults and custom options for `received_source`, `cash_category`, or `expense_category`; hide archived by default; sort common/recent options first.

### `createDropdownOption(group, label)`
Trim/collapse spaces; normalize case-insensitively. If a matching label already exists, return it instead of inserting duplicate. Otherwise create custom option.

### `archiveDropdownOption(id)`
Hide option from new-entry suggestions. Do not hard-delete option labels referenced by historical records. Fixed loan direction/time-slot enums are not user-managed options.

## 6. Backup, Restore and Import (FR-14–FR-16)
### `runFirebaseBackup(scope)`
```ts
runFirebaseBackup(scope: 'feature1'|'feature2'|'all'): Promise<{scope:string; uploadedAt:string; counts:Record<string,number> }>
```
Require Google-authenticated user; enforce configured network policy; build only selected scope; upload to `users/{uid}/backups/{scope}.json`; update last-success timestamp only after upload success. Feature 2 payload includes daily estimates. One backup at a time; queue/coalesce triggers.

### `restoreFromFirebase(scope, mode='merge')`
Download selected scope and pass through the exact same validation/preview/import pipeline as JSON import. Feature restore must not alter the other feature's tables.

### `exportBackupFile(scope)` / `previewImport(fileContent)` / `importBackupFile(fileContent, mode='merge')`
- Export works offline and uses versioned `BackupPayload`.
- Preview reports counts for each included entity and add/update/replace counts.
- Validate entire payload and all references before writing.
- `merge` is default; match stable IDs. Daily estimates additionally match `(localDate,timeSlot)` and update existing row.
- `replace` affects only selected feature scope after creating safety snapshot.
- One DB transaction; any error rolls back all changes.
- Recompute loan balances and derived summaries after import.

### Automatic trigger rules
- `manual`: no automatic trigger.
- `on_change`: debounce 30 seconds after an in-scope successful change. If offline/signed out/network-blocked, mark pending and retry when app foreground/connectivity returns.
- `daily`: foreground check when last successful backup is >=24 hours old; background attempt is best effort.
- A Feature 1 change triggers only Feature 1 or All backup according to configured policy; a Feature 2 change triggers Feature 2 or All. Never include out-of-scope data.

## 7. Acceptance Tests (Minimum v1.0)
| ID | Scenario | Expected result |
|---|---|---|
| T1 | Create Feature 1 received record | Total Received increases; Net Balance unchanged |
| T2 | Add/edit/delete Feature 1 record | Only Feature 1 total changes |
| T3 | Create Feature 2 Add Money | Net Balance increases |
| T4 | Create Feature 2 Expense with slot | Net Balance decreases; slot actual increases |
| T5 | Create expense without slot | ValidationError; no write |
| T6 | Create lent/borrowed loan | Net Balance and Paona/Dena follow direction rules |
| T7 | Two loans have same name | Add-to-existing changes only explicitly selected ID |
| T8 | Repayment exceeds balance | ValidationError; no write |
| T9 | Loan reaches zero | Loan marked Settled |
| T10 | Set estimate for today's Morning | One `(date,morning)` row exists |
| T11 | Update today's Morning estimate repeatedly | Same row ID; no duplicate row |
| T12 | Update yesterday's estimate | EstimateLockedError; DB unchanged |
| T13 | Set Morning 100, Afternoon 200, Night 50 | Daily estimate total is 350 |
| T14 | Estimate changed from 100 to 200 | Net Balance unchanged |
| T15 | Actual 150 vs estimate 100 | Status `over`, variance 50 |
| T16 | No estimate for a slot | Status `no_estimate`, not `under` |
| T17 | Add custom dropdown option twice with case variation | One normalized option only |
| T18 | Archive used dropdown option | Historical record label remains visible |
| T19 | Feature 1 backup/restore | Feature 2 data unchanged |
| T20 | Feature 2 backup/restore | Feature 1 data unchanged; estimates restored |
| T21 | All backup | Both features and daily planning included |
| T22 | Import has one invalid record | Entire import rejected; no partial writes |
| T23 | Merge same estimate key | Existing row updated, no duplicate |
| T24 | Replace Feature 2 | Feature 1 records remain untouched |
| T25 | Wi-Fi-only backup on cellular | NetworkPolicyError; local data unchanged |
| T26 | Firebase upload failure | Local data and last-success timestamp unchanged |
| T27 | 5 in-scope changes during debounce window | One backup run after debounce |
| T28 | 10,000 record filter benchmark | Meets documented performance target on test device |

## 8. Requirement Traceability
| Requirement | Contract / Tests |
|---|---|
| FR-01–03 | ReceivedMoneyService / T1–T2 |
| FR-04 | CashFlowService / T3–T5 |
| FR-05–07 | LoanService / T6–T9 |
| FR-08 | `getCashFlowSummary` / T3–T9 |
| FR-09–12 | DailyExpensePlanningService / T10–T16 |
| FR-13 | DropdownOptionService / T17–T18 |
| FR-14–16 | Backup/import services / T19–T27 |
| FR-17 | List/filter contracts and filter tests |
| NFR-01–02 | Performance benchmark / T28 |
| NFR-03–07 | Atomicity, integer money, constraints and backup tests |
