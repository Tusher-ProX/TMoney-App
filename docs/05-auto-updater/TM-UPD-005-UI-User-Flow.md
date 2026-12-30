# TM-UPD-005 — UI & User Flow Specification

| Field | Value |
|---|---|
| Document ID | TM-UPD-005 |
| Project | TMoney |
| Version | 1.0.0 |
| Status | Approved |
| Related documents | TM-UPD-001 through TM-UPD-004, TM-UPD-006 |

## 1. Purpose
Define the UI, navigation, dialogs, download experience, and user flows for the Android In-App Updater.

## 2. UX principles
Use simple language, clear update information, explicit confirmation, visible progress, safe error recovery, and existing TMoney design components. Do not redesign unrelated screens.

## 3. Settings navigation
Add an App Update section under Settings with:
- Current version.
- Update status.
- Check for Updates action.
- Mobile-data download preference.
- Last successful check time, when available.

Confirm exact placement during repository audit and follow existing navigation conventions.

## 4. Manual update check
The user can check at any time. Show a loading state, retrieve and validate official release metadata, then show the appropriate result.

| Result | UI |
|---|---|
| No update | Latest-version confirmation |
| Optional update | Update dialog |
| Mandatory update | Mandatory update screen |
| No network/API failure | Clear retryable error |
| Invalid metadata | Verification error |

## 5. Optional update dialog
Display current version, new version, release notes, APK size, and Optional status.

Actions:
- **Update Now:** proceed to download confirmation.
- **Later:** dismiss and record postponement.

If postponed, remind after three days. Avoid repeated interruption in the same session.

## 6. Mandatory update
Mandatory updates are only for critical security fixes or critical application defects. Display the reason and required version. Restrict normal financial-screen access while the validated mandatory policy is active.

Do not delete data, reset state, uninstall the app, or block Android system dialogs/settings. API failure must not erase a previously validated mandatory requirement. Without a known mandatory update, API failure must not block normal usage.

## 7. Download confirmation
Before download, display new version, APK size, current network type, and whether policy permits the download.

Wi-Fi: show size/network and ask confirmation.

Mobile data with persistent preference OFF: explain that mobile downloads are disabled and offer:
- **Allow Once**
- **Enable Mobile Data in Settings**
- **Cancel**

Allow Once applies only to the current download. It does not change the persistent preference.

Mobile data with persistent preference ON: show size/network and ask confirmation.

## 8. Mobile-data preference
Provide a persistent setting labelled **Allow APK downloads using Mobile Data**. Default is OFF. OFF blocks mobile downloads except a one-time override. ON permits mobile downloads after the normal confirmation. Never enable automatically.

## 9. One-time override
Authorization applies to the current download only and expires on completion, failure, cancellation, or process termination. It must not persist across restart or apply to future downloads. Re-evaluate policy if the network changes.

## 10. Download progress
Show downloaded amount, total size, percentage, progress indicator, network type, and Cancel action.

On cancellation, stop safely, delete incomplete temporary files, clear one-time authorization, and do not install. Resume only if the selected implementation demonstrably supports it; otherwise restart safely.

## 11. Verification
Show states such as “Checking downloaded file”, “Verifying APK integrity”, and “Validating application package”. Do not expose Install until all verification passes. On failure, reject and delete the APK, show a safe error, and allow retry.

## 12. Installation
After verification, show “APK verified successfully. Ready to install.” with Install Now and Cancel.

Check install permission, guide to Android settings if needed, recheck after return, and launch Android Package Installer with a secure content URI. Android handles final confirmation.

If cancelled, preserve the existing app and data. After app resumes, verify the installed version before reporting success.

## 13. Error messages
| Scenario | Suggested message |
|---|---|
| No internet | No internet connection. Please try again later. |
| GitHub unavailable | Update service is temporarily unavailable. |
| Invalid metadata | Update information could not be verified. |
| Download failed | Download failed. Please try again. |
| Network changed | Network changed. Download paused for your safety. |
| Checksum mismatch | Downloaded file failed integrity verification. |
| Invalid APK | This update package is not valid. |
| Permission unavailable | Please allow TMoney to install updates in Android settings. |
| Installation cancelled | Installation was cancelled. Your existing data is safe. |
| Version not confirmed | The new version could not be verified after installation. |

Never expose secrets, internal paths, or sensitive implementation details.

## 14. Automatic check UX
Trigger on foreground at most once per 24 hours. Do not block the home screen. Show a dialog only for a validated update. Manual check remains available. Failed requests must not update successful-check time.

## 15. UI state mapping
| State | UI |
|---|---|
| `idle` | Normal Settings |
| `checking` | Checking indicator |
| `updateAvailable` | Update dialog |
| `awaitingConfirmation` | Download confirmation |
| `downloading` | Download progress |
| `paused` | Paused state |
| `verifying` | Verification progress |
| `verified` | Ready to install |
| `installing` | Android installer flow |
| `completed` | Success |
| `failed` | Error and retry |
| `cancelled` | Cancelled state |

UI must reflect the domain state machine and must not create conflicting independent states.

## 16. Accessibility
Use readable text, accessible progress descriptions, clear labels, non-color-only status, safe back navigation, and protection against repeated taps.

## 17. UI acceptance criteria
- App Update section available in Settings.
- Correct installed version shown.
- Manual check available anytime.
- Optional update has Update Now/Later.
- Three-day reminder works.
- Mandatory update restricts normal financial screens.
- API failure does not block normal usage without known mandatory update.
- APK size and network shown before download.
- Mobile-data preference defaults OFF.
- One-time override is current-download-only.
- Progress, cancellation, verification, and errors work.
- Installer requires Android confirmation.
- Success is verified after app resume.
- Existing UI design conventions are followed.

## 18. Implementation constraints
Reuse existing UI components. Do not redesign unrelated screens, change financial logic, persist one-time authorization, download before confirmation, or install before verification.

## 19. Final status
**Approved — v1.0.0.**
