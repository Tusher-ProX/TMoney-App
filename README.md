# Tmoney App

Tmoney is an offline-first personal money tracking app built with React Native (TypeScript) and SQLite, with optional Firebase snapshot backup.

**Documentation baseline: v1.0 — Approved for implementation.** See `CHANGELOG.md` for the baseline changes.

## Two Separate Features
- **Feature 1 — Money Received Tracking:** records source, amount and date; displays Total Received. It never changes Net Balance.
- **Feature 2 — Cash Flow & Expense Management:** Add Money, expenses, loans and repayments. Net Balance is calculated only from this feature.
- **Daily Expense Planning & Analysis (Feature 2 sub-feature):** Morning/Afternoon/Night estimates, same-day updates without duplicates, actual expense comparison, and spending trends.

Dropdowns are provided for reusable source/category/time-slot selections, with custom options where applicable.

## Documentation Index
| Doc | Path | Purpose |
|---|---|---|
| TM-DOC-001 | `docs/01-project-foundation/TM-DOC-001-project-foundation.md` | Approved scope, requirements and business rules |
| TM-DOC-002 | `docs/02-architecture-and-design/TM-DOC-002-system-architecture.md` | Architecture, screens, layers and flows |
| TM-DOC-003 | `docs/02-architecture-and-design/TM-DOC-003-data-schema.md` | Types, validation, calculations, SQLite and backup schema |
| TM-DOC-004 | `docs/03-api-and-logic-contracts/TM-DOC-004-service-contracts.md` | Service contracts, acceptance tests and traceability |
| TM-DOC-005 | `docs/04-user-and-operations/TM-DOC-005-user-guide.md` | User workflows and feature rules |
| TM-DOC-006 | `docs/04-user-and-operations/TM-DOC-006-runbook.md` | Development, testing, release and known limitations |
| — | `CHANGELOG.md` | Version history |

**Suggested reading order:** 001 → 003 → 004 → 002 → 006 → 005.

## Approved Technical Baseline
- React Native CLI (bare), TypeScript strict mode.
- SQLite local-first storage.
- Firebase Auth (Google Sign-In) and Cloud Storage for optional backup.
- BDT only; amounts stored in integer paisa.
- Android first; iOS after v1.0.
- Backup scopes: `feature1`, `feature2`, `all`.

## Start Implementation
Begin with TM-DOC-006 Phase 0. Pin package versions, establish migrations and CI, then implement the domain types and services in the documented order. Do not treat the documentation approval as evidence that code/tests have already been implemented; the acceptance tests are implementation requirements.
