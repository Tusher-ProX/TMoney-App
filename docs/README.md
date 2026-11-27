# Tmoney App

Tmoney is a personal finance, daily expense, and loan-tracking mobile application built with **React Native (TypeScript)** and **Firebase**. It is **local-first**: everything works offline; Firebase provides optional cloud backup and restore.

> **Docs status:** v0.1 **Draft** — under owner review. Target: promote to **v1.0**, then start development.

## Key Capabilities
- **Income, Expense & Historical Edits:** Record entries with automatic or editable timestamps and edit/delete older records anytime.
- **Smart Filtering:** Filter by date, type/category, and amount (such as `10000`).
- **Unique-ID Loans:** Separate same-named people safely, accumulate additional amounts on existing loans, record repayments and settle.
- **Dashboard:** Net Balance, Paona (lent), Dena (borrowed), monthly totals, recent transactions with **See More**.
- **Flexible Backup & Export/Import:** Secure Firebase backup/restore with scope (`Income`, `Expense`, `Loans`, `All`), sync mode (`Manual`, `On Change`, `Daily`), and network (`Wi-Fi Only` / `Any Internet`) controls, plus JSON export/import.

## Documentation Index
| Doc | Path | Purpose |
| :--- | :--- | :--- |
| TM-DOC-001 | `docs/01-project-foundation/TM-DOC-001-project-foundation.md` | Requirements (FR/NFR), scope, open decisions |
| TM-DOC-002 | `docs/02-architecture-and-design/TM-DOC-002-system-architecture.md` | Layers, structure, screens, flows, sync engine |
| TM-DOC-003 | `docs/02-architecture-and-design/TM-DOC-003-data-schema.md` | Types, validation, balance rules, SQL, backup format, Firebase rules |
| TM-DOC-004 | `docs/03-api-and-logic-contracts/TM-DOC-004-service-contracts.md` | Service contracts, errors, acceptance cases |
| TM-DOC-005 | `docs/04-user-and-operations/TM-DOC-005-user-guide.md` | End-user guide |
| TM-DOC-006 | `docs/04-user-and-operations/TM-DOC-006-runbook.md` | Setup, Firebase, testing, branching, release |
| — | `CHANGELOG.md` | Change history |

**Suggested reading order:** 001 → 003 → 004 → 002 → 006 → 005.

## Before v1.0 (Review Checklist)
- [x] Decide all **Open Decisions OD-01 … OD-11** in TM-DOC-001 §10 *(done 2026-11-27)*.
- [ ] Confirm the remaining additions made in this draft: `restoreFromFirebase`, `deleteLoan`/`deleteLoanEntry`, minor-unit money handling. *(Loan repayments and SQLite already confirmed.)*
- [ ] Check that every FR/NFR maps to contracts (TM-DOC-004 §6) and tests (§5).
- [ ] Update version/status headers to **1.0 / Approved** and record it in `CHANGELOG.md`.

## Planned Repository Layout
```text
docs/                 # this documentation set
src/                  # app source (see TM-DOC-002 §4)
__tests__/            # unit & integration tests
android/  ios/        # native projects
CHANGELOG.md
README.md
```
