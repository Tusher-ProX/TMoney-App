# TM-UPD-006 — Testing Strategy & Implementation Plan

| Field | Value |
|---|---|
| Document ID | TM-UPD-006 |
| Project | TMoney |
| Version | 1.0.0 |
| Status | Approved |
| Related documents | TM-UPD-001 through TM-UPD-005 |

## 1. Purpose
Define implementation sequence, testing strategy, quality requirements, and production-readiness criteria for the TMoney In-App Updater.

## 2. Principles
Documentation-first, incremental implementation, separation of concerns, testable domain logic, native functionality behind adapters, strict external-data validation, no unnecessary refactoring, no duplicate operations, and no updater access to financial data.

## 3. Scope
Included: GitHub release checking, metadata validation, version decisions, automatic/manual checks, preferences, network policy, one-time override, APK download/progress/cancel, supported resume, checksum and APK metadata verification, secure installer integration, post-install verification, and layered tests.

Excluded: Play Store distribution, silent/root installation, automatic rollback, third-party APK hosting, financial logic changes, unrelated UI redesign, and unrelated database changes.

## 4. Phase 0 — Repository audit and technical validation
Inspect:
- React Native and Android configuration.
- AndroidManifest and SDK settings.
- Kotlin package structure and native-module conventions.
- FileProvider and permissions.
- Settings/navigation and state management.
- Preference/storage repositories.
- Test configuration.
- GitHub Actions release workflow and signing setup.
- Current release asset naming.

Deliver: audit report, confirmed paths, dependency decision, technical risks.

Exit: existing architecture understood; native requirements and workflow changes confirmed. Proposed paths in TM-UPD-002 must be reconciled with actual repository structure before coding.

## 5. Implementation phases

### Phase 1 — Domain layer
Implement VersionComparator, ReleaseValidator, UpdateDecisionEngine, NetworkPolicyEngine, updater states, and valid transitions.

Tests: semantic versions, optional/mandatory decisions, downgrade rejection, invalid metadata, network policy, invalid transitions.

Exit: domain tests pass; no UI, network, or filesystem dependency in pure domain logic.

### Phase 2 — Release API and metadata
Implement GitHubReleaseClient, release retrieval/filtering, manifest parsing, asset checks, consistency validation, and safe ETag support.

Tests: valid/invalid JSON, missing assets, draft/prerelease, HTTP failures, timeout, 304/cache association.

Exit: only validated stable releases enter decision logic; failed requests do not update successful-check time.

### Phase 3 — Preferences and network policy
Implement persistent mobile-data preference (default false), last successful check, optional reminder timestamp, network monitor, and ephemeral one-time authorization.

Tests: persistence, expiry, restart behavior, Wi-Fi, mobile data, network changes.

Exit: persistent and one-time permissions remain separate; unauthorized mobile download cannot start.

### Phase 4 — Download infrastructure
Implement download service/adapter, progress, cancellation, private temporary storage, and cleanup. Select DownloadManager or another native implementation only after validating SDK compatibility, pause/resume, lifecycle, storage, and progress behavior.

Tests: success, interruption, cancellation, low storage, network changes, HTTP failure, file-size mismatch, partial cleanup, duplicate prevention.

Exit: incomplete files cannot be treated as valid; resume is claimed only if verified.

### Phase 5 — APK verification
Implement streaming SHA-256, APK metadata inspection, package ID/version/versionCode checks, and manifest/sidecar comparisons.

Tests: correct and incorrect checksums, corrupted APK, metadata mismatch, wrong package/version, downgrade.

Exit: only fully verified APKs can enter installation.

### Phase 6 — Android installation
Implement installer adapter, restricted FileProvider URI, temporary read grant, permission handling, installer launch, and post-install version verification.

Tests: permission present/absent, return from settings, installer cancellation, signing mismatch, install failure/success, unexpected installed version.

Exit: verified APK only; Android confirmation required; success checked after resume.

### Phase 7 — UI integration
Implement Settings section, manual/automatic check, optional/mandatory UI, download confirmation, mobile-data override, progress, verification, installation guidance, and errors.

Tests: all UI states, postponement, reminder, mandatory restriction, check interval, repeated taps, lifecycle, back navigation, accessibility.

Exit: UI reflects domain state and prevents duplicate operations.

### Phase 8 — End-to-end validation and release preparation
Run automated tests, TypeScript, lint, Android builds, release workflow validation, upgrade from an older production version, data preservation, and physical-device tests.

Exit: all required criteria pass; no unresolved critical/high-severity defect; release assets and signing validated.

## 6. Testing layers

### Unit
Test pure domain logic: version comparison, release validation, update decisions, network policy, checksum logic, state transitions, and preference rules.

### Service
Test UpdateCoordinator, UpdateCheckService, UpdateDownloadService, and UpdatePreferenceService with controlled dependencies and success/failure cases.

### Native Android
Test network monitoring, downloads, storage, FileProvider, installer, permissions, package metadata, and installed-version verification.

### Integration
Test interactions between domain/services, release client/validator, downloader/verifier, verifier/installer, preferences/network policy, and native/UI bridge.

### End-to-end
Cover no update, optional, mandatory, Wi-Fi, mobile-data blocked, one-time override, persistent permission, cancellation, retry, checksum failure, missing permission, installer cancellation, success, API failure, and network transition.

## 7. Physical-device matrix
Test on supported Android API levels and record actual devices/API versions during implementation.

| Scenario | Expected result |
|---|---|
| Wi-Fi | Download allowed after confirmation |
| Mobile data, preference OFF | Blocked unless Allow Once |
| Mobile data, preference ON | Allowed after confirmation |
| Wi-Fi changes to mobile | Policy re-evaluated |
| Internet disconnects | Safe pause/failure |
| Low storage | Clear failure, no corrupt install |
| Install permission disabled | Guided to settings |
| Installer cancelled | Existing app remains intact |
| Wrong signing identity | Update rejected by Android |
| Successful update | New version verified after resume |
| Mandatory update | Normal financial screens restricted |
| API failure | Existing app usable unless known mandatory policy active |

## 8. Version and release tests
Verify Git tag, package.json version, manifest version, APK filename, application ID, actual APK versionCode, production signing identity, checksum, sidecar, and required assets.

Actual versionCode must be extracted from the final APK. Existing `GITHUB_RUN_NUMBER` strategy must be retained or migrated without collisions/regressions.

## 9. Lifecycle and duplicate-operation safety
Allow only one active check, download, and installer launch at a time. Repeated taps must not duplicate operations. Backgrounding/process recreation must not corrupt state or restore expired one-time authorization. Incomplete files must never become verified.

## 10. Performance and reliability
Do not block the React Native UI thread. Do not load the entire APK into memory. Use streaming checksum calculation, release resources, clean failed downloads, handle lifecycle interruption, and avoid unnecessary requests.

## 11. Data preservation
Verify existing money received, cash flow, expenses, loans, repayments, and preferences remain available after update. Updater must not directly modify financial database data. Test any future migration separately using the established migration strategy.

## 12. Code quality
Require TypeScript checks, lint, existing conventions, explicit error handling, typed interfaces, no unnecessary `any`, unused dependencies, duplicated logic, hardcoded secrets, or sensitive logging.

Tests must follow the repository's established test locations and must not be unnecessarily placed under production `src`.

## 13. Git workflow
Recommended milestones:

| Milestone | Scope |
|---|---|
| UPD-M0 | Repository audit |
| UPD-M1 | Domain logic |
| UPD-M2 | GitHub API and metadata |
| UPD-M3 | Preferences and network policy |
| UPD-M4 | Download infrastructure |
| UPD-M5 | APK integrity verification |
| UPD-M6 | Android installer |
| UPD-M7 | UI integration |
| UPD-M8 | End-to-end and release readiness |

For each milestone: review scope, implement only that scope, run relevant tests/typecheck/lint, inspect Git diff, run `git diff --check`, confirm no unrelated changes, commit with a meaningful message, and push. Do not proceed with unresolved critical failures.

## 14. Production acceptance checklist
- [ ] TM-UPD-001 requirements implemented.
- [ ] TM-UPD-002 architecture followed.
- [ ] TM-UPD-003 metadata contract implemented.
- [ ] TM-UPD-004 security requirements satisfied.
- [ ] TM-UPD-005 user flows implemented.
- [ ] Unit, service, native, integration, and end-to-end tests pass.
- [ ] Physical-device validation completed.
- [ ] APK signing and integrity verified.
- [ ] Existing financial data preserved.
- [ ] Release workflow publishes all required assets.
- [ ] Update from an older production version verified.
- [ ] No critical/high-severity updater defect remains.

## 15. Definition of Done
The updater is complete only when all six specifications are implemented, required acceptance criteria pass, automated and physical-device tests pass, signing and release metadata are verified, financial data is preserved, release workflow is validated, documentation reflects implementation, and production release is approved.

A successful build alone does not mean production readiness.

## 16. Final status
**Approved — v1.0.0.** Implement incrementally through the approved milestones without compromising existing TMoney financial functionality.
