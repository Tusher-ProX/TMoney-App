# TM-DOC-001: Tmoney App — Project Foundation

## Document Metadata
| Attribute | Value |
|---|---|
| Project | Tmoney App |
| Doc ID | TM-DOC-001 |
| Version | 1.0 |
| Status | Approved for v1.0 implementation |
| Last Updated | 2026-11-27 |
| Platform | Android first; iOS is post-v1.0 |
| Related Docs | TM-DOC-002 through TM-DOC-006 |

> This is the approved v1.0 product baseline. Implementation must follow these requirements and the linked technical contracts. A behavior change requires a documented decision and a versioned change.

---

## 1. Project Overview
Tmoney is an offline-first personal money tracking app. It has two deliberately separate main features:

1. **Feature 1 — Money Received Tracking:** records where money was received from and shows the total amount received. It does not calculate or change Net Balance.
2. **Feature 2 — Cash Flow & Expense Management:** records money added to available cash, expenses, loans given/received, and repayments. Net Balance is calculated only from Feature 2 records.

Feature 2 contains the **Daily Expense Planning & Analysis** sub-feature, including editable daily/time-slot estimates, actual expense comparison, and spending trends. Firebase is optional cloud backup; core app use is local and offline.

## 2. Goals and Non-Goals
### 2.1 Goals
- Record a normal money entry quickly and reliably.
- Keep Feature 1's received-money total independent from Feature 2's cash balance.
- Calculate Feature 2 Net Balance accurately from cash movements and loan entries.
- Help users plan daily spending and understand whether spending is increasing or decreasing.
- Prevent duplicate daily estimate records when an estimate is updated.
- Allow independent Feature 1 and Feature 2 backup/restore, plus an all-features option.
- Support reusable dropdown options and custom values.
- Preserve local data if cloud backup fails.

### 2.2 Non-Goals (v1.0)
- Multi-user accounts/shared ledgers, multi-currency conversion, bank/SMS import, receipt scanning, recurring transactions, investment tracking, budgets beyond daily estimates, real-time multi-device synchronization, and automatic financial advice.
- PIN/biometric app lock (post-v1.0).
- Separate Morning/Afternoon/Night spending transactions or time-based alarms; the three slots are estimate/comparison buckets, while expenses remain individual entries.

## 3. Target User and Platform
One individual user per app installation. Android is the first supported platform. The app remains usable without signing in; Google Sign-In is required only for Firebase cloud backup/restore.

## 4. Functional Requirements
| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Feature 1: record a received-money entry with source, positive amount, date/time, and optional note. | Must |
| FR-02 | Feature 1: show Total Received as the sum of Feature 1 records only. Never include it in Net Balance. | Must |
| FR-03 | Feature 1: edit/delete an existing received-money entry; deletion requires confirmation; total recalculates. | Must |
| FR-04 | Feature 2: record Add Money and Expense cash movements; each movement has unique ID, amount, category/type, date/time, and optional details. | Must |
| FR-05 | Feature 2: create Lent/Borrowed loans with unique IDs; same-named people remain separate unless the user explicitly selects a loan ID. | Must |
| FR-06 | Add more money to a selected loan by ID and preserve entry history. | Must |
| FR-07 | Record loan repayments; prevent repayment above outstanding balance; mark fully repaid loans Settled. | Must |
| FR-08 | Calculate Feature 2 Net Balance, Paona, Dena, monthly cash additions/expenses, and recent Feature 2 activity. Feature 1 data is excluded. | Must |
| FR-09 | Daily planning: allow estimates for Morning, Afternoon, and Night; calculate Daily Estimate as the sum of the three slots. A slot estimate can be changed only on its own local calendar day. | Must |
| FR-10 | Daily planning: one estimate record per date and slot; updating it must update the existing record, never create a duplicate. | Must |
| FR-11 | Record actual expenses independently from estimates, assign each expense to a time slot, and compare actual versus estimate by slot and day. | Must |
| FR-12 | Show whether daily spending is under, on, or over estimate; compare actual daily spending with previous days and show trend/average. | Must |
| FR-13 | Provide dropdowns for suitable fields (sources, cash categories/types, expense categories, time slots); allow custom options and search where useful. | Must |
| FR-14 | Backup/restore Feature 1 and Feature 2 independently, or both together. Daily planning data belongs to Feature 2 backup. | Must |
| FR-15 | JSON export/import by the same feature scopes, with validation, preview, merge/replace, safety snapshot, and atomic import. | Must |
| FR-16 | Offline-first: all local features work without internet; only cloud backup/restore needs connectivity. | Must |
| FR-17 | Filter and search historical records by date, type/category/source, amount, and text. | Must |

## 5. Core Business Rules and Limitations
### 5.1 Strict separation of the two features
- Feature 1 stores `MoneyReceivedRecord` records and displays `Total Received = sum(all Feature 1 received amounts)`.
- Feature 1 never creates a Feature 2 cash movement and never changes Feature 2 Net Balance.
- Feature 2 `Add Money` is a separate explicit cash movement that increases Net Balance.
- The app must not automatically copy or link a Feature 1 record to Feature 2. If the user intentionally records the same real-world receipt in both features, the UI should explain that the two entries serve different purposes and that only the Feature 2 entry affects Net Balance.
- Unique IDs prevent the same database row from being duplicated; they cannot infer that two manually entered records represent the same real-world event.

### 5.2 Feature 2 Net Balance
`Net Balance = Add Money − Expenses − Lent initial/add + Lent repayments + Borrowed initial/add − Borrowed repayments`.
Feature 1 Money Received records and all estimates are excluded.

### 5.3 Daily estimates
- v1.0 uses three slots: `morning`, `afternoon`, `night`.
- Each slot is optional. The daily estimate is the sum of the slots that have an estimate; an unset slot is not silently treated as a user-entered zero.
- Unique key: `(localDate, timeSlot)`. Updating an existing slot estimate performs an update/upsert against that key; it does not insert another active record.
- Estimate amount must be zero or greater, with at most two decimal places. Negative estimates are invalid.
- Estimates can be created or edited only while the device's current local date equals the estimate's `localDate`. At local midnight the previous day's estimates become read-only.
- Actual expenses remain separate records and can be edited/deleted under the normal transaction rules, including historical corrections.
- Each expense has one time slot for comparison. The slot is selected from a dropdown; the UI may suggest a slot from local time, but the user can choose another.
- Slot comparison: actual expenses assigned to that slot versus that slot's estimate. Daily comparison: sum of actual expenses versus sum of set slot estimates.
- If no estimate exists for a slot/day, show “No estimate” rather than claiming under/over budget.
- A device clock/time-zone change can affect local-day interpretation. The app must warn when a material clock/time-zone change is detected; it must not silently unlock a prior day estimate. Strong tamper-proof time enforcement is out of scope for an offline personal app.
- v1.0 does not keep a full history of every estimate edit; it keeps the latest active estimate and `createdAt`/`updatedAt`.

### 5.4 Dropdowns and custom options
- Dropdowns are used where values come from a controlled/reusable set: received-money source, Feature 2 cash movement type, expense category, loan direction, and daily time slot.
- A dropdown may support search and an “Other / Add custom” path. Free-text fields such as note/reason remain text inputs.
- Default options are suggestions, not a restriction. Users can add custom options.
- Options used by historical records must not be hard-deleted; they may be archived/hidden from new-entry suggestions. Existing records retain their saved label.
- Matching is case-insensitive after trimming/collapsing spaces to avoid near-duplicate labels.

### 5.5 Data integrity
- All record IDs are immutable UUID v4 values.
- Amounts are positive for cash movements and loan entries; estimate amounts may be zero. All money is stored in integer minor units (paisa).
- Saves and imports are atomic. A failed operation writes nothing.
- Deletes require confirmation. Deleting a loan or loan entry reverses the corresponding cash effect and must explain this before confirmation.
- Derived totals are never manually edited or stored as authoritative values.

## 6. Non-Functional Requirements
| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Performance | Home screen interactive within 2 seconds on a defined mid-range Android test device with 10,000 Feature 2 records. |
| NFR-02 | Performance | Common filters/search over 10,000 records complete within 300 ms under the defined test profile. |
| NFR-03 | Durability | Report save success only after an atomic local SQLite commit. |
| NFR-04 | Accuracy | Use integer minor units for all money arithmetic; reject more than two decimal places. |
| NFR-05 | Security | Firebase data is scoped to authenticated UID; secrets are not committed to source control. |
| NFR-06 | Reliability | Backup/restore failures never corrupt local data; show actionable failure and retry status. |
| NFR-07 | Integrity | Enforce unique IDs and `(localDate,timeSlot)` estimate uniqueness in application and database. |
| NFR-08 | Maintainability | Strict TypeScript, pure domain functions, migrations, tests, version control. |
| NFR-09 | Compatibility | Android first; iOS after v1.0. |

## 7. Approved Technology Decisions
- React Native CLI (bare) + TypeScript strict mode.
- SQLite local database behind repository interfaces.
- Firebase Authentication (Google Sign-In) and Cloud Storage for optional backups.
- Single currency BDT (৳), two decimal places.
- Android first; iOS post-v1.0.
- Device local date defines daily estimate day boundaries; timestamps are stored as UTC ISO-8601.
- Cloud backup is a snapshot, not real-time multi-device synchronization.

## 8. Out of Scope
Multi-user collaboration, multi-currency conversion, real-time multi-device sync, bank/SMS auto-import, receipt OCR, recurring entries, full budget planner, automatic bank reconciliation, PIN/biometric lock, and estimate edit audit history.

## 9. Glossary
| Term | Meaning |
|---|---|
| Total Received | Sum of Feature 1 Money Received records only. |
| Net Balance | Feature 2 cash position calculated from Add Money, expenses and loan cash movements only. |
| Paona | Outstanding amount lent to others. |
| Dena | Outstanding amount borrowed from others. |
| Estimate | Planned spending amount; not a cash movement. |
| Actual Expense | Real expense entry; reduces Net Balance. |
| Time Slot | Morning, Afternoon, or Night bucket for daily estimate/comparison. |
| Feature Scope | `feature1`, `feature2`, or `all` backup/export scope. |
| Minor unit | 1 BDT = 100 paisa. |

## 10. Decision Register
All v1.0 decisions are resolved:
- DR-01: Feature 1 is a standalone received-money ledger; Total Received only; no Net Balance impact.
- DR-02: Feature 2 is the only source for Net Balance; Add Money is distinct from Feature 1 records.
- DR-03: Loans affect Feature 2 Net Balance using loan entries; no duplicate cash transaction is created for a loan event.
- DR-04: Daily estimates have Morning/Afternoon/Night slots; Daily Estimate is their sum.
- DR-05: One estimate per local date and slot; same-day update only; previous dates are read-only.
- DR-06: Actual expenses are separate from estimates and assigned to a time slot.
- DR-07: Feature 1 and Feature 2 backups/restores are independent; all-features backup is also supported; daily planning belongs to Feature 2.
- DR-08: Dropdowns support defaults plus custom options; historical option labels are preserved.
- DR-09: Google Sign-In is needed only for cloud backup/restore.
- DR-10: SQLite, BDT, React Native CLI, Android-first, JSON merge default, atomic imports, and loan repayment behavior are approved as specified in the technical docs.

## 11. Documentation Map
| Doc | Purpose |
|---|---|
| TM-DOC-001 | Product scope and requirements |
| TM-DOC-002 | System/UI architecture |
| TM-DOC-003 | Data schema, SQL, calculations and backup format |
| TM-DOC-004 | Service contracts and acceptance tests |
| TM-DOC-005 | User guide |
| TM-DOC-006 | Development, testing and release runbook |

## 12. Implementation Gate
The product scope and v1.0 decisions are approved. Implementation may begin against this baseline. Each requirement must be covered by the contracts and acceptance tests in TM-DOC-004. Any discovered contradiction must be fixed in documentation before code is merged; do not silently reinterpret product rules.
