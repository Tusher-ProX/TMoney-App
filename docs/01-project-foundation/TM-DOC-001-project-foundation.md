# TM-DOC-001: Tmoney App — Project Foundation

## Document Metadata
| Attribute | Value |
| :--- | :--- |
| **Project** | Tmoney App |
| **Doc ID** | TM-DOC-001 |
| **Doc Title** | Project Foundation |
| **Version** | 0.1 |
| **Prepared For** | Tmoney |
| **Status** | Draft — pending owner review for v1.0 |
| **Initial Market** | Personal |
| **Last Updated** | 2026-11-27 |
| **Related Docs** | TM-DOC-002, TM-DOC-003, TM-DOC-004, TM-DOC-005, TM-DOC-006 |

> **Documentation Status:** v0.1 is a complete *draft* set. It is intended to be reviewed, corrected, and promoted to **v1.0** before development starts. Items that need an owner decision are listed in **Section 10 (Open Decisions)**.

---

## 1. Project Overview
Tmoney is a daily personal finance, expense, and loan-tracking mobile application. It helps a user record, edit, filter, back up, and monitor everyday income, expenses, personal loans, and cash balance reliably — even without internet.

## 2. Goals & Non-Goals

### 2.1 Goals
- G1: Make recording a transaction take **under 10 seconds**.
- G2: Never lose data: every confirmed save is durable on the device; cloud backup is an additional safety net.
- G3: Allow **any** historical entry to be corrected and have all totals recalculate correctly.
- G4: Keep people with the same name distinct in loans, using unique IDs.
- G5: Give the user full control over *what*, *when*, and *over which network* data is backed up.

### 2.2 Non-Goals (v1.0)
See Section 8 (Out of Scope).

## 3. Target Audience
Individual users who want a dependable, flexible tool to track daily cash flow, expenses, loans, and backups for personal financial management. Single user per installation.

## 4. Functional Requirements
Each requirement has an ID. Later documents and tests must reference these IDs.

| ID | Requirement | Priority |
| :--- | :--- | :--- |
| **FR-01** | **Add income/expense** with amount, category/source, counterparty (optional), reason (optional), note (optional), and date-time (auto-filled, editable, backdating allowed). | Must |
| **FR-02** | **Edit any transaction** regardless of age; balances and summaries recalculate automatically. | Must |
| **FR-03** | **Delete any transaction** (with confirmation); balances and summaries recalculate automatically. | Must |
| **FR-04** | **Filter transactions** by date range, type, category/source, amount (exact, min, max, or range), and text. | Must |
| **FR-05** | **Create loans** (lent / borrowed) with a unique ID per record; same-named people stay distinct. | Must |
| **FR-06** | **Add more money to an existing loan** via its unique ID; amounts accumulate and history is kept. | Must |
| **FR-07** | **Record loan repayments** and **settle** loans. *(Confirmed in review — OD-08.)* | Must |
| **FR-08** | **Dashboard:** Net Balance, Paona (lent), Dena (borrowed), monthly income/expense, recent transactions with **See More**. | Must |
| **FR-09** | **Firebase backup & restore** with scope (All / Income / Expense / Loans), sync mode (Manual / On Change / Daily), and network policy (Wi-Fi Only / Any Internet). | Must |
| **FR-10** | **JSON Export / Import** of scoped data, with validation and merge/replace modes. | Must |
| **FR-11** | **Offline-first:** every feature except cloud backup/restore works with no internet. | Must |

## 5. Non-Functional Requirements

| ID | Category | Requirement |
| :--- | :--- | :--- |
| **NFR-01** | Performance | App cold start to interactive Home: ≤ 2 s on a mid-range Android device with 10,000 transactions. |
| **NFR-02** | Performance | Filtering/searching 10,000 transactions: ≤ 300 ms. List scrolling stays smooth (virtualized lists). |
| **NFR-03** | Durability | A save is reported successful only **after** it is committed to local storage (atomic DB transaction). |
| **NFR-04** | Accuracy | No floating-point money errors. Amounts are handled as integer minor units internally (see TM-DOC-003 §4). |
| **NFR-05** | Security | Cloud data is stored per authenticated user; access is enforced by Firebase Security Rules; no secrets committed to git. |
| **NFR-06** | Reliability | Backup failures never corrupt or block local data; failures are surfaced to the user with a retry action. |
| **NFR-07** | Traceability | Every transaction, loan, and loan entry has a unique ID; created/updated timestamps are always maintained. |
| **NFR-08** | Maintainability | Strict TypeScript, domain logic as pure functions with unit tests, structured version control (see TM-DOC-006). |
| **NFR-09** | Compatibility | Android first (minimum API level to be fixed at project init); iOS later (see OD-07). |

## 6. Tech Stack
- **Mobile Frontend:** React Native (TypeScript, `strict` mode)
- **Local Storage:** SQLite (proposed — see OD-03)
- **Backend & Cloud Services:** Firebase (Authentication + Cloud Storage for backup files + Security Rules)
- **Engineering & Quality Standards:** High performance, reliability, durability, data security, clear traceability via unique IDs, and structured version control.

## 7. Assumptions & Constraints
- A1: One user, one device is the primary case. Restoring onto a new device is done via Firebase restore or JSON import.
- A2: Single currency per installation. Default display currency: BDT (৳). No conversion (see OD-04).
- A3: The device clock/time zone is the source of "now" and of day/month boundaries.
- A4: Cloud backup is a **snapshot** mechanism, not a real-time multi-device sync engine.
- A5: The app must remain fully usable if the user never signs in.

## 8. Out of Scope (For Initial Release)
- Multi-user shared workspaces or role-based team accounts.
- Complex multi-currency exchange engines or heavy third-party accounting reports.
- Real-time multi-device conflict-free sync.
- Bank/SMS auto-import, receipt scanning, recurring/scheduled transactions, budgets.
- Low-level schema and service signatures (defined in `TM-DOC-003` and `TM-DOC-004`).

## 9. Glossary
| Term | Meaning |
| :--- | :--- |
| **Net Balance** | Cash in hand = income − expense **± loan cash movements** (lending reduces it, borrowing increases it; see TM-DOC-003 §5). |
| **Paona** (পাওনা) | Total outstanding money **lent** to others (receivable). |
| **Dena** (দেনা) | Total outstanding money **borrowed** from others (payable). |
| **Scope** | Which data a backup/export covers: `all`, `income`, `expense`, `loans`. |
| **Sync mode** | When backup runs: `manual`, `on_change`, `daily`. |
| **Minor unit** | Smallest currency unit (poisha); 1 ৳ = 100 minor units. |

## 10. Open Decisions (Resolve During Review → v1.0)
Each item has a **proposed default** used throughout this draft. Change the default here and the related docs will follow.

| ID | Question | Proposed default in v0.1 | Affects |
| :--- | :--- | :--- | :--- |
| **OD-01** | Do loans change Net Balance (e.g., lending ৳500 reduces cash)? | ✅ **Decided (2026-11-27): Yes — linked.** Lending/repaying-out reduces cash; borrowing/repayment-received increases cash. Derived from loan entries (no extra records). | 003 §5, 004, 005 |
| **OD-02** | Firebase sign-in method? | ✅ **Decided (2026-11-27):** Google Sign-In (recoverable across devices). Required only for cloud backup/restore. | 002, 004, 006 |
| **OD-03** | Local database? | ✅ **Decided (2026-11-27): SQLite** via a repository interface (swappable). | 002, 003 |
| **OD-04** | Currency handling? | ✅ **Decided (2026-11-27):** Single currency, BDT (৳) symbol, 2 decimal places. | 003 |
| **OD-05** | Categories: fixed or user-defined? | ✅ **Decided (2026-11-27):** Default suggestion list + user may type a custom value. | 003, 005 |
| **OD-06** | RN CLI or Expo? | ✅ **Decided (2026-11-27): React Native CLI (bare)** — simplest for native Firebase/background tasks. | 006 |
| **OD-07** | Platforms for v1.0? | ✅ **Decided (2026-11-27):** Android first; iOS after v1.0. | 006 |
| **OD-08** | Include loan repayments in v1.0? | ✅ **Decided (2026-11-27): Yes** (FR-07). | 003, 004, 005 |
| **OD-09** | App lock (PIN/biometric)? | ✅ **Decided (2026-11-27):** Deferred (post-v1.0). | 002 |
| **OD-10** | Default import mode? | ✅ **Decided (2026-11-27):** `merge` (newer `updatedAt` wins). | 003, 004 |
| **OD-11** | What if a lender forgives (writes off) the remaining loan balance? | ✅ **Decided (2026-11-27):** **Settle = fully repaid** (cash moves). A separate "write-off" (no cash movement) is deferred post-v1.0. | 003, 004, 005 |

## 11. Document Map
| Doc | Purpose |
| :--- | :--- |
| TM-DOC-001 | What & why (this document) |
| TM-DOC-002 | System & UI architecture |
| TM-DOC-003 | Data schema & balance rules |
| TM-DOC-004 | Service & logic contracts |
| TM-DOC-005 | User guide |
| TM-DOC-006 | Development & operations runbook |

## 12. Definition of "Ready for Development" (v1.0 Gate)
- [x] All Open Decisions (OD-01…OD-11) are resolved and reflected in docs. *(All decided 2026-11-27.)*
- [ ] Every FR/NFR is traceable to at least one contract in TM-DOC-004 and one test case.
- [ ] All six docs and README/CHANGELOG are at v1.0 with status "Approved".
