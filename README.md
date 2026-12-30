# TMoney App

TMoney is an offline-first personal money tracking application built with React Native (TypeScript) and SQLite, with optional Firebase-based cloud snapshot backup.

**Current Android Release: v1.0.0**

**Documentation Baseline: v1.0 — Approved for implementation.**

The documentation baseline defines the approved product scope and technical requirements. The Android v1.0.0 release contains the initial implementation of these features, with some known gaps documented below.

## Features

### Feature 1 — Money Received Tracking
- Records money received from different sources.
- Stores amount and date.
- Displays Total Received independently.
- Total Received never changes Feature 2 Net Balance.

### Feature 2 — Cash Flow & Expense Management
- Add Money and expense tracking.
- Lent/Borrowed loans and repayments.
- Net Balance is calculated only from Feature 2 transactions.
- Local SQLite storage supports offline operation.

### Daily Expense Planning & Analysis

Daily Expense Planning is a sub-feature of Feature 2.

- Morning, Afternoon and Night expense estimates.
- Same-day estimate updates without duplicate records.
- Actual expense comparison against estimates.
- Spending trends and selected-range averages.

### Reusable Selection Controls
- Supports reusable defaults and custom options where applicable.
- Cash type, loan direction and time-slot selection currently use side-by-side buttons rather than dropdowns.

## Data Storage & Backup

- SQLite is the primary local data store.
- The app supports offline operation without Firebase configuration.
- JSON export/import is available for data backup and restoration.
- Optional Firebase cloud snapshot backup requires Firebase configuration, Google Sign-In and Cloud Storage.
- Firebase Cloud Storage requires the Firebase Blaze plan.
- Daily backup checks currently run while the app is open; background scheduled backup is not implemented.

Backup scopes:
- `feature1`
- `feature2`
- `all`

## Technical Stack

- React Native CLI (bare workflow).
- TypeScript with strict mode.
- SQLite local-first storage.
- Android application package: `com.tmoney.app`.
- Node.js 22 and JDK 17 development environment.
- Firebase Authentication (Google Sign-In) and Cloud Storage for optional cloud backup.
- BDT only; money amounts are stored in integer paisa.
- Android is the current supported platform; iOS is planned for a future release.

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

## Development & Build

See `TM-DOC-006` for the complete development, environment setup, testing and release procedures.

Basic setup:

```bash
npm ci
npm run check
```

The Android release workflow is automated through GitHub Actions.

## Download

The current Android release is available from GitHub Releases:

[Download TMoney v1.0.0](https://github.com/Tusher-ProX/TMoney-App/releases/tag/v1.0.0)

## Known Limitations

The following limitations are known in the v1.0.0 implementation:

- Some selection controls use buttons instead of the dropdown UI described in the approved baseline.
- Daily backup checks run only while the app is open; background scheduling is not implemented.
- Component-level tests and Firebase Storage Rules emulator tests are not available yet.
- Performance with 10,000 records has been measured on a computer but not yet validated on a physical Android device.
- Future-dated device clock settings can prevent daily estimates from becoming editable until the actual date catches up.
- Full device-level validation of Google Sign-In, file-picker behavior and related backup workflows remains outstanding.

These limitations should be considered when evaluating the current release.

## Release & Versioning

The project uses version tags for Android releases.

Examples:
- `v1.0.0` — Initial Android release.
- `v1.0.1` — Patch and bug-fix release.
- `v1.1.0` — Minor feature release.
- `v2.0.0` — Major release.

Release APKs are built and published through GitHub Actions using the project's protected Android release signing key.

## Future Development

Future development may include:

- In-app APK update functionality.
- Improved backup scheduling.
- Additional automated and device-level tests.
- UI refinements and remaining documentation-baseline improvements.
- iOS support.

New features and behavioral changes must follow the approved documentation, update relevant requirements and contracts, include appropriate tests, and be recorded in `CHANGELOG.md`.