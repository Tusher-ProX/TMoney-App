# TM-DOC-002: Tmoney App — System & UI Architecture

## Document Metadata
| Attribute | Value |
| :--- | :--- |
| **Project** | Tmoney App |
| **Doc ID** | TM-DOC-002 |
| **Doc Title** | System & UI Architecture |
| **Version** | 0.1 |
| **Status** | Draft — pending owner review for v1.0 |
| **Last Updated** | 2026-11-27 |
| **Depends On** | TM-DOC-001 |

---

## 1. Architectural Overview
Tmoney is a **local-first** client with an optional cloud backup, built with **React Native (TypeScript)** and **Firebase**.

```text
+-------------------------------------------------------------------+
|                        Presentation Layer (UI)                    |
|     Bottom Tabs: Home | Daily | Income | Loans | Backup           |
|     Features: Quick Entry | Edit/Delete | Filter | See More       |
+-------------------------------------------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                   Application & Domain Layer                      |
|   Validation | Filter Engine | Loan ID Matcher | Balance Engine   |
|   (pure TypeScript functions + service facades)                   |
+-------------------------------------------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                Persistence, Sync & Backup Layer                   |
|   Local Store <---> Sync & Backup Policy Engine <---> Firebase    |
|      (Scope: Income/Expense/Loans/All | Mode | Wi-Fi/Any Net)     |
|                  JSON File Export / Import                        |
+-------------------------------------------------------------------+
```

## 2. Design Principles
1. **Local-first:** the local database is the single source of truth. Firebase holds *backup snapshots* only.
2. **Pure domain logic:** balance, filter, validation, and loan-matching are pure functions (no I/O) → easy to unit test.
3. **Derived, not stored, totals:** Net Balance, Paona, Dena, and monthly totals are always computed from records, so edits/deletes can never leave stale totals.
4. **Unidirectional data flow:** UI → service → repository → DB; UI re-renders from store selectors.
5. **Injectable dependencies:** clock, ID generator, network checker, and Firebase client are injected (testability).
6. **Fail safe:** a cloud/network failure never blocks or corrupts local data.

## 3. Layers & Responsibilities
| Layer | Responsibility | Must NOT |
| :--- | :--- | :--- |
| **Presentation** | Screens, forms, lists, navigation, formatting for display | Contain business rules or SQL |
| **Application/Domain** | Validation, filtering, loan matching, balance computation, service orchestration | Call React Native UI APIs |
| **Persistence** | Repositories (SQLite), migrations, transactions | Know about screens |
| **Sync & Backup** | Policy engine (scope/mode/network), Firebase upload/download, JSON import/export | Mutate domain data without validation |

## 4. Proposed Project Structure
```text
src/
  app/                  # App entry, providers, navigation container
  navigation/           # Tab + stack navigators, route types
  screens/
    home/  daily/  income/  loans/  backup/
  components/           # Reusable UI (AmountInput, TransactionRow, FilterSheet, ...)
  domain/
    types.ts            # Entities & enums (TM-DOC-003)
    errors.ts           # Error classes (TM-DOC-004)
    money.ts            # minor-unit helpers
    validation/         # transaction.ts, loan.ts, backup.ts
    balance.ts          # Balance Engine
    filter.ts           # Filter Engine
    loanMatcher.ts      # Loan ID Matcher
  services/
    transactionService.ts  loanService.ts  dashboardService.ts
    backupService.ts       settingsService.ts
  data/
    db.ts  migrations/  repositories/ (transactionRepo, loanRepo, settingsRepo)
  sync/
    policyEngine.ts  firebaseBackup.ts  scheduler.ts  network.ts
  store/                # State store + selectors
  utils/                # id.ts, clock.ts, date.ts, logger.ts
__tests__/              # Mirrors src/ ; unit + integration tests
```

## 5. Navigation & Screens
Bottom tabs: **Home | Daily | Income | Loans | Backup**

| Tab | Purpose | Key elements |
| :--- | :--- | :--- |
| **Home** | Dashboard | Net Balance, Paona, Dena, this-month income/expense, last 10 transactions, **See More** → full history (paginated, filterable) |
| **Daily** | Day-by-day view | Date selector (default today), all transactions of the day, day totals, **Quick Entry** (income/expense) |
| **Income** | Income-focused view | Income list (type pre-filtered), income totals, add income |
| **Loans** | Loan management | Segmented *Lent / Borrowed*, open/settled toggle, loan cards (name, label, balance), add loan, loan detail (entries, **Add More (+)**, repay, settle) |
| **Backup** | Backup & data tools | Scope, sync mode, network policy, **Back Up to Firebase**, **Restore**, last backup time/status, **Export**, **Import** |

Shared UI: **Entry form** (create/edit), **Filter sheet**, **Confirm-delete dialog**, **Toast/snackbar** for results and errors.

## 6. Key Flows

### 6.1 Create Transaction
1. User fills Quick Entry → UI validates inline.
2. `createTransaction` validates → generates `id` → writes to DB (atomic) → returns record.
3. Store refreshes → Dashboard/lists update → `on_change` rule evaluated (§8).

### 6.2 Edit an Old Entry
1. User opens **See More**/**Daily**/**Income** → filters/scrolls to entry.
2. `updateTransaction(id, updates)` finds by `id` (age irrelevant), validates, updates `updatedAt`, commits.
3. Derived totals recompute from DB; entry re-sorts if `timestamp` changed.

### 6.3 Add Money to Existing Loan
1. Loans tab → open loan detail → **Add More (+)**.
2. `addToExistingLoan(id, amount)` appends an entry and recomputes `amount` in **one DB transaction**.
3. If the loan was `settled`, it is re-opened.

### 6.4 Create Loan for a Name That Already Exists
1. User enters a name → `findLoanCandidates(name, direction)` returns open loans with a similar name.
2. UI asks: **Add to existing** (pick one) or **Create separate person** (user may add a `personLabel`).
3. The app **never merges automatically**.

### 6.5 Firebase Backup
1. Trigger: manual tap, `on_change` rule, or `daily` rule.
2. Policy engine checks: signed in? network satisfies policy?
3. Build `BackupPayload` for the chosen scope → upload to user-scoped Cloud Storage → set `lastBackupAt`.
4. On failure: keep local data untouched; set `pending`/`failed` status and show retry.

## 7. State Management
- A lightweight store (e.g., Zustand — proposed) holds UI state and cached query results.
- DB is the truth; the store is a cache refreshed after each mutation.
- Lists use **paginated queries** (page size 20) against SQLite, not in-memory full scans.

## 8. Sync & Backup Policy Engine

| Mode | Trigger | Behavior |
| :--- | :--- | :--- |
| `manual` | User taps **Back Up** | Runs immediately if network policy allows. |
| `on_change` | After any mutation within the configured scope | **Debounced (30 s)** to batch rapid edits; if blocked by policy/offline, marked `pending` and retried when connectivity changes or app returns to foreground. |
| `daily` | App foreground when `lastBackupAt` > 24 h, plus best-effort background task | Background execution is **not guaranteed** (OS limits); foreground check guarantees eventual backup. |

**Network policy:** `wifi_only` allows Wi-Fi/Ethernet only; `any_network` allows any connected network. Cellular + `wifi_only` ⇒ `NetworkPolicyError` (user-visible, not a crash).

**Concurrency rule:** only one backup runs at a time; additional triggers coalesce into one follow-up run.

## 9. Error Handling & UX
| Error | Where handled | User sees |
| :--- | :--- | :--- |
| `ValidationError` | Forms | Inline field messages |
| `NotFoundError` | Edit/delete flows | "This record no longer exists" + list refresh |
| `NetworkPolicyError` | Backup | "Connect to Wi-Fi or change network setting" |
| `AuthRequiredError` | Backup/restore | Sign-in prompt |
| `SyncError` | Backup/restore | "Backup failed" + Retry |
| `ImportError` | Import | Reason + nothing imported |
| Unknown | Global handler | Generic message; details to logger |

## 10. Security
- Firebase Auth identifies the user; Storage path is `users/{uid}/...`; **Security Rules** allow access only to the owner (rules in TM-DOC-003 §9).
- No API secrets in the repo; Firebase config files are git-ignored (TM-DOC-006).
- Transport is TLS (Firebase default). Local DB lives in app-private storage.
- Logs must not contain amounts, names, or notes.
- App lock (PIN/biometric) is deferred (OD-09).

## 11. Performance Strategy
- Indexes on `timestamp`, `(type, timestamp)`, `amount_minor` (TM-DOC-003 §8).
- `FlatList` virtualization, stable `keyExtractor` (= `id`), memoized rows.
- Dashboard totals via SQL aggregates (`SUM … GROUP BY`) rather than loading all rows.
- Filtering executed in SQL where possible; text search uses `LIKE` on a small column set.

## 12. Testing Strategy
| Level | Scope | Tooling (proposed) |
| :--- | :--- | :--- |
| Unit | money, validation, balance, filter, loanMatcher | Jest |
| Integration | services + in-memory/real SQLite, migrations | Jest |
| Component | forms, lists, filter sheet | React Native Testing Library |
| Manual/E2E | Release checklist (TM-DOC-006 §9) | Device testing |

## 13. Proposed Dependencies (pin exact versions at project init)
`react-native`, `typescript`, `@react-navigation/*`, SQLite library (e.g., `react-native-quick-sqlite` or `op-sqlite`), `@react-native-firebase/app|auth|storage`, `@react-native-google-signin/google-signin`, `@react-native-community/netinfo`, `react-native-get-random-values` + `uuid`, `react-native-document-picker` / `react-native-fs` (import/export), a background-task library (e.g., `react-native-background-fetch`), `zustand`, `jest`, `@testing-library/react-native`, `eslint`, `prettier`.
