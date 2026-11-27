# TM-DOC-002: Tmoney App — System & UI Architecture

## Document Metadata
| Attribute | Value |
|---|---|
| Project | Tmoney App |
| Doc ID | TM-DOC-002 |
| Version | 1.0 |
| Status | Approved for v1.0 implementation |
| Last Updated | 2026-11-27 |
| Depends On | TM-DOC-001 |

---

## 1. Architectural Overview
Tmoney is a local-first React Native application. SQLite is the source of truth. Firebase is an optional snapshot backup destination and is not a live synchronization engine.

The product has two isolated feature domains:
- **Feature 1 — Money Received:** received-source records and Total Received only.
- **Feature 2 — Cash Flow:** Add Money, expenses, loans, Net Balance, and Daily Expense Planning & Analysis.

Feature 1 data must never be read by the Feature 2 balance engine. Feature 2 daily estimates are planning data, not cash movements.

```text
Presentation (React Native)
  Home | Money Received | Cash Flow | Loans | Daily Plan | Backup
                         |
Application / Domain
  ReceivedMoneyService   CashFlowService   LoanService
  DailyEstimateService   DropdownOptionService   BalanceEngine
                         |
Persistence (SQLite)
  received_money_records | cash_transactions | loans | loan_entries
  daily_estimates | dropdown_options | backup_settings | migrations
                         |
Backup / Export
  Feature 1 snapshot | Feature 2 snapshot | All-features snapshot
  Firebase Storage + JSON import/export
```

## 2. Design Principles
1. Local-first: SQLite is authoritative; cloud backup is optional.
2. Strict domain separation: Feature 1 Total Received and Feature 2 Net Balance are different calculations.
3. Derived totals: totals are calculated from records, not manually maintained.
4. Atomic mutation: each logical write is one SQLite transaction.
5. Integer money: use integer minor units for calculations.
6. Same-day estimate lock: prior-day estimates are read-only; `(date, slot)` is unique.
7. Dropdown flexibility: suggestions and custom options share a normalized option service; historical labels remain stable.
8. Fail safe: network failures do not affect local records.

## 3. Layers and Responsibilities
| Layer | Responsibility | Must not |
|---|---|---|
| Presentation | Screens, forms, dropdowns, lists, navigation, formatting | Contain SQL or authoritative calculations |
| Application/Domain | Validation, services, balance/summary/estimate calculations, import orchestration | Depend on UI components |
| Persistence | SQLite repositories, migrations, constraints, atomic transactions | Know screen details |
| Backup | Feature-scope payloads, Firebase, JSON import/export, network policy | Bypass validation or partially apply imports |

## 4. Proposed Project Structure
```text
src/
  app/ navigation/
  screens/
    home/ moneyReceived/ cashFlow/ loans/ dailyPlan/ backup/
  components/              # AmountInput, SearchableDropdown, ConfirmDialog, etc.
  domain/
    types.ts errors.ts money.ts date.ts
    receivedMoney/ cashFlow/ loans/ dailyPlan/ dropdownOptions/
    balance.ts validation/ filters/
  services/
    receivedMoneyService.ts cashFlowService.ts loanService.ts
    dailyEstimateService.ts dropdownOptionService.ts dashboardService.ts backupService.ts
  data/
    db.ts migrations/ repositories/
  sync/ policyEngine.ts firebaseBackup.ts network.ts
  store/                    # UI state and cached query results only
  utils/                    # clock, id, logger
__tests__/
```

## 5. Navigation and Screens
Recommended bottom navigation:
- **Home:** Total Received card (Feature 1), Net Balance/Paona/Dena cards (Feature 2), daily spending status, recent activity clearly separated by feature.
- **Money Received:** add/edit/delete received entries, source dropdown, Total Received, filters.
- **Cash Flow:** Add Money and Expense entries, category/type dropdowns, Feature 2 transaction history.
- **Loans:** Lent/Borrowed, open/settled, detail, add more, repayment, settle.
- **Daily Plan:** Morning/Afternoon/Night estimates, same-day update, actual expense comparison, daily trend and average.
- **Backup:** Feature 1, Feature 2, or All; sync/network preferences; restore/export/import status.

### 5.1 Home separation rule
Total Received must be visually labelled as Feature 1 and must not be added to or described as part of Net Balance. Net Balance, Paona and Dena must be labelled Feature 2. Dashboard widgets must not combine the two totals into one “total money” figure.

## 6. Key Flows
### 6.1 Record money received (Feature 1)
1. User selects/adds a source from dropdown and enters amount/date.
2. `createReceivedMoneyRecord` validates and writes to `received_money_records`.
3. Total Received is recalculated from Feature 1 records only.
4. BalanceEngine is not invoked and Net Balance does not change.

### 6.2 Add money or expense (Feature 2)
1. User selects cash movement type/category and enters amount/date/time.
2. Expense requires a time slot (suggested from local time; user can change it).
3. CashFlowService validates and writes one record atomically.
4. Net Balance and daily actual expense summaries are recalculated.

### 6.3 Loan event
Loan create/add/repayment writes a `loan_entry`; balance and Net Balance are derived from loan entries. Do not create a second cash transaction for the same loan event.

### 6.4 Daily estimate create/update
1. Determine device-local `localDate` and selected `timeSlot`.
2. If the date is not today, reject create/update and show read-only state.
3. Upsert by unique `(localDate, timeSlot)`; existing row is updated, not duplicated.
4. Daily estimate is the sum of the three optional slot estimates.
5. Compare actual expenses assigned to each slot and for the whole day.

### 6.5 Backup
User chooses Feature 1, Feature 2, or All. Build a validated snapshot for only that scope. Restore uses preview, validation, safety snapshot and one atomic database transaction. Feature 1 restore cannot change Feature 2 tables and vice versa.

## 7. State Management
A lightweight state library (Zustand is the proposed choice) may hold screen state and cached query results. SQLite remains authoritative. Cache invalidates/refreshes after successful mutations. Paginate lists (default 20 rows). Never store a second authoritative copy of balances or estimates in the UI store.

## 8. Backup and Network Policy
Modes:
- `manual`: only on user request.
- `on_change`: debounce 30 seconds after an in-scope successful mutation.
- `daily`: foreground check if last successful backup is older than 24 hours; background attempt is best effort only.

Network:
- `wifi_only`: Wi-Fi/Ethernet only.
- `any_network`: any connected network.

Scopes: `feature1`, `feature2`, `all`. Feature 2 scope includes cash transactions, loans/loan entries, daily estimates, and option data required to render their selected labels. Feature 1 scope includes received-money records and their source option labels. `all` includes both. A feature restore must leave the other feature untouched.

Only one upload/restore runs at a time. Coalesce repeated backup triggers. Backup failure leaves local data unchanged and exposes pending/failed status with retry.

## 9. Error Handling
| Error | UX |
|---|---|
| ValidationError | Inline field message; do not save |
| NotFoundError | Explain record missing and refresh list |
| EstimateLockedError | “Previous-day estimates cannot be edited.” |
| DuplicateEstimateConflict | Resolve by updating the existing `(date, slot)` row; never silently insert another |
| NetworkPolicyError | Explain required network |
| AuthRequiredError | Sign-in prompt for cloud action only |
| SyncError | Failure status + Retry; local data remains safe |
| ImportError | Explain reason; no partial import |

## 10. Security and Privacy
- Firebase Storage path is user-scoped: `users/{uid}/backups/{scope}.json`.
- Security Rules must enforce owner-only access, allowed scope names, content type and size limit.
- Local DB stays in app-private storage.
- Do not log money amounts, names, notes, or backup contents.
- Firebase configuration/secrets are not committed to source control.
- App lock is post-v1.0.

## 11. Performance
- Index transaction timestamps, types, categories, loan status/direction, estimate date/slot and dropdown option lookup fields.
- Use SQL aggregates for totals and paginated queries for lists.
- Use virtualized lists and stable IDs.
- Filter/search should be measured against 10,000-record test data.

## 12. Testing Strategy
- Unit: money conversion, Feature 1 sum isolation, Feature 2 balance, loan balance, daily estimate sum/status/trend, date lock, dropdown normalization.
- Integration: repositories, unique constraints, migrations, feature-scoped restore, atomic import.
- Component: forms, dropdown search/custom option, estimate slot editor, confirmation dialogs.
- E2E/manual: offline use, same-day estimate update, midnight lock, feature-wise backup/restore.

## 13. Proposed Dependencies
React Native CLI, TypeScript, React Navigation, SQLite library, Firebase App/Auth/Storage, Google Sign-In, NetInfo, UUID, document picker/filesystem, optional background-task library, Zustand, Jest, React Native Testing Library, ESLint and Prettier. Pin exact versions at project initialization and commit lockfile.
