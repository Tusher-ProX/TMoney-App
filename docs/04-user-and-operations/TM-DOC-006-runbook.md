# TM-DOC-006: Tmoney App — Development & Operations Runbook

## Document Metadata
| Attribute | Value |
|---|---|
| Project | Tmoney App |
| Doc ID | TM-DOC-006 |
| Version | 1.0 |
| Status | Approved for v1.0 implementation |
| Last Updated | 2026-11-27 |
| Depends On | TM-DOC-001 through TM-DOC-004 |

> Commands assume React Native CLI (bare). Pin exact package versions and commit the lockfile during Phase 0.

## 1. Prerequisites
| Tool | Version / Notes |
|---|---|
| Node.js | Current LTS; pin via `.nvmrc` or equivalent |
| Package manager | npm initially; commit lockfile |
| JDK | 17 for Android builds |
| Android Studio + SDK | Stable release; emulator or USB-debugging device |
| Firebase CLI | For Storage rules and Emulator Suite |
| Xcode/CocoaPods | Only when iOS work begins post-v1.0 |

## 2. Local Setup
```bash
git clone <repo-url> tmoney
cd tmoney
npm install
npm start
npm run android
```
Firebase config is optional for local/offline development. Do not commit Firebase config files, signing keys or secrets.

Proposed scripts: `start`, `android`, `test`, `test:watch`, `typecheck`, `lint`, `format`, `check` (`lint` + `typecheck` + `test`).

## 3. Firebase Setup and Secrets
1. Create separate development and production Firebase projects.
2. Register the Android package and configure Google Sign-In.
3. Enable Cloud Storage.
4. Deploy reviewed rules matching TM-DOC-003 §8 and validate with Firebase Emulator.
5. Keep `google-services.json`, keystores, passwords and environment secrets out of Git. Commit only `.env.example` with variable names and safe placeholders.
6. Test owner-only access, invalid scopes, invalid content types and oversized files.

## 4. Testing Requirements
Run before merge:
```bash
npm run test
npm run typecheck
npm run lint
```
Required automated coverage:
- TM-DOC-004 acceptance tests T1–T28.
- Feature 1 Total Received isolation from Feature 2 Net Balance.
- Feature 2 cash movement and loan balance calculations.
- Daily estimate unique `(localDate,timeSlot)` constraint and same-day-only update.
- Morning/Afternoon/Night sum, per-slot/day comparison, no-estimate state, day-over-day trend.
- Dropdown normalization, custom option reuse and archive behavior.
- Feature 1/Feature 2/All backup payload scope and restore isolation.
- Atomic rollback for invalid import and failed writes.
- Performance profile with 10,000 records on a documented mid-range Android device.

Use a fixed clock and test time zone for date-boundary tests. Include tests at 23:59 and 00:00 local time, time-zone change, and device-clock change warning. Test the limitations of offline clock trust; do not claim tamper-proof enforcement.

## 5. Database and Migration Safety
- Every schema change gets a new forward-only migration.
- Never edit an applied migration.
- Test fresh install and upgrade from the previous schema version.
- Verify constraints: unique IDs, unique `(local_date,time_slot)`, valid enums, positive transaction amounts, non-negative estimates, and loan foreign keys.
- Before destructive testing on a real device, export a JSON backup.
- Never run destructive test scripts against production data.

## 6. Branching and Code Review
- `main`: releasable; `develop`: integration; `feature/<id>-<name>` and `fix/<id>-<name>` for work.
- Conventional commits: `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`; reference FR IDs where useful.
- Every pull request must pass `npm run check`, include tests and update docs/changelog when behavior changes.
- Do not merge code that changes the approved Feature 1/Feature 2 separation without a documented product decision.

## 7. Suggested Implementation Phases
| Phase | Deliverable | Requirement coverage |
|---|---|---|
| 0 | React Native CLI project, CI, SQLite, migrations, core types | NFR-03, NFR-08 |
| 1 | Money utilities, validation, dropdown option repository/service | FR-13, NFR-04 |
| 2 | Feature 1 received-money service, screen, Total Received | FR-01–03 |
| 3 | Feature 2 Add Money/Expense service and Net Balance | FR-04, FR-08 |
| 4 | Loan service and loan UI | FR-05–07 |
| 5 | Daily estimates, slot assignment, comparison and trends | FR-09–12 |
| 6 | Filters, dashboard and performance work | FR-08, FR-17, NFR-01–02 |
| 7 | JSON export/import and feature-scoped backup/restore | FR-14–16 |
| 8 | Firebase auth, security rules, backup modes/network policy | FR-14–16 |
| 9 | Regression, hardening and Android release | All Must requirements |

## 8. Definition of Done
- Behavior matches TM-DOC-001 and contracts in TM-DOC-004.
- Tests cover success, validation failure, not-found, boundary and rollback cases.
- No money amounts, names, notes, tokens or backup payloads in logs.
- DB changes use migrations.
- Feature 1 cannot influence Feature 2 Net Balance.
- Estimate updates preserve row ID and cannot create duplicate `(date,slot)` records.
- Feature-wise restore leaves the other feature unchanged.
- Docs and changelog are updated with implementation changes.

## 9. Android Release Checklist
1. `npm run check` passes on `main`.
2. Verify package version/build number and update `CHANGELOG.md`.
3. Build signed release with protected keystore.
4. Regression tests on a real Android device:
   - [ ] Feature 1 create/edit/delete and Total Received calculation.
   - [ ] Feature 1 changes never alter Net Balance.
   - [ ] Feature 2 Add Money/Expense and Net Balance calculation.
   - [ ] Lent/Borrowed/add/repayment/settle and same-name loan isolation.
   - [ ] Daily estimates for three slots; daily total equals sum of set slots.
   - [ ] Same-day estimate update changes same row; no duplicate.
   - [ ] Previous-day estimate is read-only after local midnight.
   - [ ] Actual expense comparison, no-estimate state and daily trend.
   - [ ] Dropdown default/custom/search/archive behavior.
   - [ ] Feature 1 backup/restore does not affect Feature 2.
   - [ ] Feature 2 backup/restore does not affect Feature 1 and includes estimates.
   - [ ] All backup/restore includes both features.
   - [ ] Invalid import rolls back completely; Replace safety snapshot works.
   - [ ] Airplane mode: all local features remain usable.
   - [ ] Firebase Storage rules pass Emulator tests.
5. Verify production Firebase project and rules, then tag release.

## 10. Operations and Troubleshooting
- Monitor Firebase Storage usage and authentication errors; configure budget alerts.
- Optional crash reporting must scrub financial and personal data.
- If Firebase upload fails, local records remain authoritative; retry later.
- If migration fails, preserve DB and diagnostic logs; do not delete user data automatically.
- If an estimate duplicate is observed, stop release and inspect unique constraint/upsert path.
- If Feature 1 data affects Net Balance or a scoped restore modifies the other feature, treat as release-blocking data-integrity defects.
- If secrets leak, revoke/rotate them and issue a patched release.

## 11. Known v1.0 Limitations
- Daily estimate day-lock uses device local clock; offline tamper-proof time is not guaranteed.
- Firebase backup stores the latest snapshot per scope; versioned cloud history is post-v1.0.
- Background daily backup is best effort; foreground check provides eventual execution.
- Estimate edit history is not retained; only current amount and created/updated timestamps are stored.
- No real-time multi-device synchronization or conflict-free merge.
