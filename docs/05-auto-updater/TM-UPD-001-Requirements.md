# TM-UPD-001 — Auto Updater Requirements Specification

| Field | Value |
|---|---|
| Document ID | TM-UPD-001 |
| Project | TMoney |
| Version | 1.0.0 |
| Status | Approved |
| Scope | Android In-App Updater |
| Related documents | TM-UPD-002 through TM-UPD-006 |

## 1. Purpose
Define the functional, operational, and security requirements for distributing TMoney Android updates through the official GitHub Releases repository.

## 2. Goals
- Allow users to discover and install official TMoney updates from inside the app.
- Support optional and mandatory updates.
- Protect downloaded APK integrity and preserve the installed app's data.
- Keep users informed and in control of download and installation.
- Avoid changes to existing financial calculations and transaction workflows.

## 3. Distribution and compatibility
- The sole release source is `Tusher-ProX/TMoney-App`.
- The latest stable release is retrieved from `https://api.github.com/repos/Tusher-ProX/TMoney-App/releases/latest`.
- The Android application ID must remain `com.tmoney.app`.
- Production updates must use the established compatible signing identity.
- Updates must be installed over the existing app; uninstalling the existing app is not an acceptable update path.
- Play Store distribution and silent installation are out of scope.

## 4. Update discovery
- Check for updates automatically when the app enters the foreground, at most once per 24 hours.
- Provide a manual Check for Updates action in Settings, available at any time.
- Use the last successful check timestamp for the automatic-check interval.
- A failed request must not update the successful-check timestamp.
- Network/API failure must not block normal use unless a mandatory update has already been successfully identified and its enforcement is active.

## 5. Update classification
- No update: installed version equals the latest stable version.
- Optional update: installed version is older than the latest version but meets `minimumSupportedVersion`.
- Mandatory update: installed version is below `minimumSupportedVersion`.
- Downgrade: reject a release that is older than the installed version.
- Mandatory updates are reserved for critical security fixes or critical application defects.
- Product owner approval is required before raising `minimumSupportedVersion`.

## 6. Optional update behavior
- Show the available version, release notes, APK size, and update action.
- The user may postpone the update.
- Remind the user again after three days if the optional update remains available.
- Do not repeatedly interrupt the user within the same session.

## 7. Mandatory update behavior
- Restrict access to normal financial features while a validated mandatory update is in force.
- Clearly explain the reason and required version.
- Provide a path to download and install the update.
- Do not delete data, uninstall the current app, or bypass Android system installation confirmation.
- A temporary API failure must not erase a previously validated mandatory-update decision.

## 8. Download and network policy
- Wi-Fi downloads are allowed by default, after the user confirms the download.
- Mobile-data downloads are disabled by default.
- Settings must provide a persistent preference to allow mobile-data downloads.
- When persistent mobile-data permission is disabled, offer a one-time Allow Once override.
- One-time authorization applies only to the current download and expires when it finishes, fails, or is cancelled.
- Show APK size and current network type before download confirmation.
- Re-evaluate policy when the network changes during a download.
- If Wi-Fi changes to unauthorized mobile data, pause or stop safely.
- Resume downloads only where the selected implementation demonstrably supports safe resume; otherwise restart safely.

## 9. Download and verification
- Download the APK from a validated release asset URL.
- Store the APK in app-private storage.
- Display download progress and allow cancellation.
- Verify final file size against release asset metadata.
- Verify SHA-256 against both the manifest and checksum sidecar.
- Validate APK package ID, version name, and versionCode against release metadata.
- Reject incomplete, corrupted, inconsistent, or invalid APKs.
- Never launch the installer before all required verification succeeds.

## 10. Installation
- Use Android's system package installer through a secure content URI/FileProvider integration.
- Check and guide the user through the Android “install unknown apps” permission where required.
- The user must confirm installation in Android's system UI.
- Silent installation, root access, or security bypasses are prohibited.
- Verify the installed version after the app resumes; do not report success merely because the installer was launched.

## 11. Data preservation and scope boundaries
- The updater must not read or modify financial records.
- It must not change financial calculations, transaction logic, loan logic, or unrelated database behavior.
- It must not clear application data or require uninstalling the existing app.
- Any future database migration must use the existing migration strategy and be tested independently.

## 12. Failure behavior
- API failure: keep the existing app usable unless a previously validated mandatory update is active.
- Invalid metadata or release: reject the release.
- Download failure: clean up incomplete data and allow retry.
- Checksum or APK validation failure: delete/reject the file and do not install.
- Installation cancellation/failure: preserve the existing app and its data.
- Never silently fall back to an older stable release when the latest stable release is invalid.

## 13. Acceptance criteria
- Automatic checks run no more than once per 24 hours.
- Manual checks are always available.
- Optional and mandatory policies are distinguished correctly.
- Three-day optional reminder works.
- Wi-Fi/mobile-data policy and one-time override work as specified.
- APK size and network type are shown before download.
- Download cancellation and safe failure cleanup work.
- SHA-256, file size, APK identity, and version metadata are validated.
- Android installer confirmation is required.
- Existing app data is preserved.
- Existing financial functionality remains unchanged.

## 14. Final status
**Approved — v1.0.0.** This is the functional requirements baseline for the TMoney Android In-App Updater.
