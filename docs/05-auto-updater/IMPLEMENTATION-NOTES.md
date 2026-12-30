# Auto updater — audit and implementation notes (v1.1.0)

## Phase 0 audit
- React Native 0.86.3, new architecture; package `com.tmoney.app`; minSdk 24, targetSdk 36.
- No Settings screen or navigation library existed: Settings opens from the Home header.
- Published v1.0.0: versionCode 1, signed with the production key, APK only (no manifest or checksum).
- Release workflow used `GITHUB_RUN_NUMBER` as versionCode. Kept; do not rename or recreate `release.yml`.
- Asset downloads redirect from github.com to release-assets.githubusercontent.com.

## Where the code is
- Rules: `src/domain/appUpdate/`
- Orchestration: `src/services/appUpdate/`
- Preferences (own file, not the financial database): `src/data/repositories/updatePreferenceRepository.ts`
- UI: `src/screens/appUpdate/`, `src/store/appUpdateStore.ts`
- Android: `android/app/src/main/java/com/tmoney/app/updater/`
- Release: `.github/workflows/release.yml`, `scripts/release-assets.js`, `update-release.json`

## Differences from the specifications
- The proposed services are combined in `UpdateCoordinator`; the native adapters in one Kotlin module.
- ETag caching is not implemented (optional in TM-UPD-003).
- Downloads are never resumed; they restart. A download is lost if Android closes the app.
- On the mandatory screen, mobile data is enabled by a button, because Settings is not reachable there.
- If Android cannot read the archive's signer, the system installer is the only signing check on the phone.

## Not verified yet
- No native, UI component or end-to-end tests. TM-UPD-006 §7 (physical devices) must be run by hand.
