# TMoney Auto Updater Documentation

**Documentation baseline:** v1.0.0
**Status:** Approved
**Scope:** Android In-App Updater for `com.tmoney.app`

## Documents

1. `TM-UPD-001-Requirements.md` — Functional requirements and update policies.
2. `TM-UPD-002-Architecture.md` — Logical architecture and module responsibilities.
3. `TM-UPD-003-Release-Metadata-Contract.md` — GitHub API, release assets, and manifest contract.
4. `TM-UPD-004-Security.md` — APK integrity, signing, storage, and security requirements.
5. `TM-UPD-005-UI-User-Flow.md` — Settings, dialogs, download, and installation UX.
6. `TM-UPD-006-Testing-Implementation-Plan.md` — Implementation phases, test strategy, and release acceptance.

## Implementation rule

Do not begin implementation until the repository audit in TM-UPD-006 Phase 0 is complete. Confirm proposed paths against the actual repository. Implement one milestone at a time and preserve the existing application ID, production signing identity, and financial data.

## Important

These documents define the approved v1.0.0 baseline. If an implementation detail conflicts with the existing repository or current Android platform behavior, stop and document the discrepancy before changing the approved baseline.
