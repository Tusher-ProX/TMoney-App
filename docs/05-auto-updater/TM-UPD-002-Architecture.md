# TM-UPD-002 — Auto Updater System Architecture

| Field | Value |
|---|---|
| Document ID | TM-UPD-002 |
| Project | TMoney |
| Version | 1.0.0 |
| Status | Approved |
| Related documents | TM-UPD-001, TM-UPD-003 through TM-UPD-006 |

## 1. Purpose
Define the logical architecture and responsibilities of the TMoney Android In-App Updater. This is an additive feature; it must not trigger wholesale restructuring of the existing application.

## 2. Architectural principles
- Separate presentation, application orchestration, domain decisions, and infrastructure.
- Keep domain logic independent of React Native UI and native Android APIs.
- Hide platform-specific functionality behind adapters.
- Treat GitHub responses and downloaded content as untrusted input.
- Keep updater functionality isolated from financial repositories and SQLite data.
- Use explicit states, typed results, and controlled cancellation.
- Reuse established project conventions after repository audit.

## 3. Logical layers

### 3.1 Presentation
Responsibilities:
- Settings update section.
- Update availability dialog.
- Mandatory update screen.
- Download confirmation and progress.
- Verification and installation guidance.
- Error and retry states.

Presentation must render application state and dispatch user intents. It must not implement checksum, release validation, or network policy rules.

### 3.2 Application
Responsibilities:
- Coordinate update checks and download/install workflows.
- Enforce operation exclusivity.
- Manage lifecycle and cancellation.
- Coordinate release validation, network policy, preferences, download, verification, and installation.

### 3.3 Domain
Responsibilities:
- Semantic version comparison.
- Release and manifest validation rules.
- Optional/mandatory update decision.
- Network policy decisions.
- Updater state definitions and valid transitions.
- Domain error/result types.

Pure domain logic must not depend on React Native, HTTP clients, filesystem APIs, or Android classes.

### 3.4 Infrastructure
Responsibilities:
- GitHub API communication.
- Persistent preference storage.
- Network monitoring.
- APK download and temporary file management.
- SHA-256 calculation.
- APK metadata inspection.
- Android package installer integration.

## 4. Proposed modules

| Module | Responsibility |
|---|---|
| `UpdateCoordinator` | Orchestrates the complete update lifecycle |
| `UpdateCheckService` | Performs update checks and applies check policy |
| `UpdateDownloadService` | Coordinates download, progress, cancellation, and cleanup |
| `UpdateInstallationService` | Coordinates verified APK installation and post-install verification |
| `UpdatePreferenceService` | Reads/writes updater preferences |
| `GitHubReleaseClient` | Retrieves release metadata and assets |
| `ReleaseValidator` | Validates release and manifest consistency |
| `VersionComparator` | Compares semantic versions |
| `NetworkPolicyEngine` | Decides whether current network permits download |
| `SHA256Verifier` | Calculates and compares APK checksums |
| `APKDownloadAdapter` | Platform download implementation |
| `AndroidInstallerAdapter` | Secure Android installer integration |
| `AndroidNetworkMonitor` | Reports network changes |

## 5. Proposed project locations
These are proposed logical locations, not instructions to duplicate existing modules. Phase 0 must inspect the repository and confirm exact paths before implementation.

- `src/domain/appUpdate/`
- `src/screens/appUpdate/`
- `src/services/appUpdate/`
- `src/data/repositories/updatePreferenceRepository.ts`
- `src/store/appUpdateStore.ts`
- Android native Kotlin module under the verified `com/tmoney/app/` package.
- Tests in the repository's established test locations, for example `__tests__/appUpdate/`.

Do not put production test files under `src` if the current project convention keeps tests separately.

## 6. State machine
Supported states:

`idle`, `checking`, `updateAvailable`, `awaitingConfirmation`, `downloading`, `paused`, `verifying`, `verified`, `installing`, `completed`, `failed`, `cancelled`.

Only valid transitions may be accepted. In particular, installation is allowed only after successful verification. Invalid transitions must return a controlled error and must not start side effects.

## 7. Preferences
Persist:
- Mobile-data download permission (default `false`).
- Last successful update-check timestamp.
- Last optional-update reminder timestamp.

Do not persist one-time mobile-data authorization. It is scoped to the current download and expires on completion, failure, cancellation, or process termination.

## 8. Download and installation architecture
- Download to app-private storage.
- Use a native implementation only after validating Android SDK compatibility, lifecycle behavior, progress, cancellation, storage, and actual resume support.
- Do not assume resume is supported.
- Calculate SHA-256 using a memory-efficient streaming approach.
- Use a narrowly scoped FileProvider/content URI for installer handoff.
- Android Package Manager remains responsible for final installation and signing compatibility checks.
- Verify installed version after app resume.

## 9. Release client and caching
- Use the official GitHub latest-release API specified in TM-UPD-003.
- Validate all external data.
- ETag/HTTP 304 may be used only with a correctly associated, previously validated cache.
- Revalidate cached metadata before decisions.
- If no valid cache exists, retry without a conditional request.
- Failed requests must not update the successful check timestamp.

## 10. Security boundaries
The updater must not:
- Access financial repositories or transaction records.
- Modify financial SQLite data.
- Store release signing credentials.
- Trust release notes as executable content.
- Launch an installer before verification.
- Bypass Android installation confirmation.

See TM-UPD-004 for the complete security baseline.

## 11. Dependency direction
Presentation → Application → Domain.
Infrastructure implements interfaces/ports required by Application and Domain; domain must not import infrastructure.

Avoid circular dependencies. Keep native bridge interfaces narrow and typed.

## 12. Testing
Test pure domain logic independently; test services with controlled dependencies; test native Android adapters on supported Android environments; and validate full flows on physical devices. See TM-UPD-006.

## 13. Implementation constraints
- Confirm actual Android package path before adding Kotlin code.
- Confirm FileProvider configuration before changing manifest/resources.
- Avoid unnecessary dependency additions.
- Avoid broad refactoring.
- Preserve the existing application ID and signing identity.
- Do not change financial business logic.

## 14. Final status
**Approved — v1.0.0.** This architecture is the implementation baseline for the TMoney In-App Updater.
