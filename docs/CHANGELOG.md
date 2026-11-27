# Changelog

All notable changes to the Tmoney documentation and app are recorded here.
Format: [Keep a Changelog](https://keepachangelog.com/) · Docs versions follow `MAJOR.MINOR`; app releases follow SemVer.

## [Docs 0.1] — 2026-11-27 — Draft (pending review for 1.0)

### Added
- TM-DOC-001: requirement IDs (FR-01…FR-11, NFR-01…NFR-09), goals, assumptions, glossary, open decisions (OD-01…OD-10), v1.0 readiness gate.
- TM-DOC-002: design principles, project structure, screen/tab specs, key flows, sync policy engine, error handling, security, performance and testing strategy.
- TM-DOC-003: full entity types (`LoanAdjustment`, `BackupPayload`, `FilterCriteria`, `DashboardSummary`), validation rules, money handling, balance formulas with worked example, SQLite DDL + indexes, Firebase Storage layout and security rules, import rules.
- TM-DOC-004: complete service contracts with signatures, error classes, `restoreFromFirebase`, loan repayment/settle/delete contracts, trigger rules, acceptance cases T1–T17, traceability table.
- TM-DOC-005: full user guide (dashboard, loans, backup/restore, FAQ).
- TM-DOC-006: complete runbook (setup, Firebase, testing, branching, phases, release checklist, troubleshooting) — the previous file was truncated after `npm install`.
- `CHANGELOG.md` (referenced by README but previously missing).

### Changed
- Loan `amount` is now `>= 0` (supports settled loans); added `createdAt` to `Loan`.
- Transaction/Loan amounts are processed in integer minor units to avoid floating-point errors.
- README: documentation index now a table, review checklist added.

### Fixed
- TM-DOC-003 was cut off inside the `BackupSettings` code block; `Balance Rules` promised in the title are now defined.

### Notes
- All defaults marked "proposed" are subject to owner review (see TM-DOC-001 §10).
