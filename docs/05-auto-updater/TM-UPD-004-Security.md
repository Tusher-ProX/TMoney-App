# TM-UPD-004 — Security & APK Integrity Specification

| Field | Value |
|---|---|
| Document ID | TM-UPD-004 |
| Project | TMoney |
| Version | 1.0.0 |
| Status | Approved |
| Related documents | TM-UPD-001 through TM-UPD-003, TM-UPD-005, TM-UPD-006 |

## 1. Purpose and security principles
Protect users from corrupted, tampered, or incompatible APKs while preserving the existing TMoney installation and financial data.

Principles: trusted source, HTTPS, strict validation, SHA-256 integrity verification, Android signing identity, least privilege, private storage, explicit user consent, fail-secure behavior, and no financial-data access.

## 2. Assets and threats
Assets include APK files, release metadata, checksums, signing identity, financial database, updater preferences, installation flow, and temporary files.

Threats include network interception, malicious redirects, corrupted downloads, altered metadata, fake releases, downgrade attempts, incompatible APK signing, temporary file exposure, malicious release notes, unauthorized mobile-data downloads, and accidental data loss.

Mitigations are defined in the following sections.

## 3. Trust boundaries
Treat GitHub API responses, release metadata, release notes, URLs, redirects, HTTP headers, APK bytes, and network information as untrusted external input. Validate before use.

Trusted anchors include the installed TMoney app, its established signing identity, configured repository identity, and Android Package Manager.

## 4. Approved source
Only `Tusher-ProX/TMoney-App` and its official latest-release API are accepted. Reject arbitrary repositories, user-supplied URLs, drafts, prereleases, malformed releases, and inconsistent assets.

## 5. HTTPS and redirect validation
- Require HTTPS and normal platform TLS certificate validation.
- Reject HTTP and invalid TLS certificates.
- Never disable certificate validation.
- Validate every redirect against an explicit allowlist of exact approved GitHub release delivery hosts.
- Do not use broad substring or suffix matching.
- Reject unexpected hosts and redirect loops.
- Do not forward sensitive credentials to unapproved hosts.
- Confirm the allowlist against actual GitHub delivery behavior before implementation.

## 6. Metadata validation
Apply all TM-UPD-003 schema and consistency checks. Reject unsupported schema, wrong application ID, invalid semantic version, invalid versionCode, invalid channel, invalid minimum version, malformed checksum, missing assets, and mismatched tag/manifest/APK metadata.

Never silently fall back to an older release when the latest stable release is invalid.

## 7. SHA-256 integrity
Verify that manifest checksum, sidecar checksum, and locally calculated APK checksum all match. Verify final file size against GitHub asset metadata.

On failure: reject installation, delete invalid temporary APK, record a safe technical error, and allow retry.

**Limitation:** SHA-256 is an integrity check, not independent publisher authentication. Since the APK, manifest, and sidecar share the same release source, an attacker controlling that source could replace all of them. Android signing identity remains the primary authenticity trust anchor.

## 8. APK identity and signing
- APK application ID must equal `com.tmoney.app`.
- APK version name and versionCode must match validated manifest metadata.
- versionCode must be greater than the installed production versionCode.
- Reject downgrade attempts and unreadable package metadata.
- Production APK must use the established compatible signing identity.
- Android Package Manager must enforce signing compatibility during installation.
- Never instruct users to uninstall the existing app to bypass a signing mismatch.

Application-level certificate pinning is not mandatory for v1.0.0. If introduced later, it requires a documented key-rotation and recovery strategy.

## 9. Storage and FileProvider
- Store downloaded APKs in app-private storage.
- Keep incomplete files temporary.
- Use a narrowly scoped FileProvider/content URI.
- Grant temporary read access only to the installer flow.
- Do not expose the entire app data directory.
- Do not use insecure `file://` URIs.
- Clean up invalid, incomplete, cancelled, and obsolete temporary files.
- Never delete the installed app or its financial database.

## 10. Permissions and installation
Request only required permissions. Where Android requires the “install unknown apps” capability, explain and guide the user to system settings, then recheck permission.

Installation must use Android's system package installer and require user confirmation. No silent install, root requirement, or security bypass is permitted.

Do not claim success when the installer is merely launched. Verify the installed package version after the app resumes.

## 11. Signing key custody
The production keystore and credentials must remain outside source control and must never be included in the APK, manifest, or logs.

Existing GitHub Actions secret names:
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

Restrict access to authorized release workflows and maintainers. Treat loss or compromise as a critical incident. Any key rotation requires a tested Android-compatible migration and recovery strategy.

## 12. Release pipeline security
The release workflow must validate tag/version/application ID, build a signed APK, extract actual package metadata and versionCode, calculate checksum, generate sidecar and manifest, validate all assets, publish them, and verify publication.

Fail the workflow if signing, metadata, checksum, or required assets are invalid or missing.

## 13. Release notes
Treat release notes as untrusted text. Render as plain text or sanitized Markdown. Never execute embedded HTML, JavaScript, or commands, and do not load arbitrary remote content in a privileged WebView.

## 14. Network policy
Enforce TM-UPD-001: Wi-Fi allowed by default after confirmation; mobile data disabled by default; persistent preference and one-time override remain separate. Re-evaluate policy during download and pause/stop if network changes to unauthorized mobile data.

## 15. State and failure safety
Only verified APKs may enter `installing`. Reject invalid transitions such as installing before verification or marking completion before post-install version verification.

Failures must not corrupt the existing app or trigger uninstall/data reset.

## 16. Financial data protection
Updater must not read or modify transactions, money received, cash flow, expenses, loans, repayments, financial SQLite data, or financial repositories. Mandatory update enforcement may restrict financial-screen access but must not delete or make data unrecoverable.

Any future database migration follows the separate app migration strategy and must be tested independently.

## 17. Logging and privacy
Logs may contain safe technical events and error categories. Never log keystore passwords, tokens, authorization headers, financial records, private file contents, or unnecessary personal information.

## 18. Security tests
Test invalid metadata, wrong repository, draft/prerelease, HTTP, invalid TLS, malicious redirect, redirect loop, network interruption, mobile-data policy changes, checksum mismatch, sidecar mismatch, file-size mismatch, invalid APK, wrong package ID/version/versionCode, downgrade, signing mismatch, FileProvider scope, permission handling, installer cancellation, post-install verification, and data preservation.

## 19. Acceptance criteria
- Only approved official release source accepted.
- HTTPS/TLS and redirect validation enforced.
- Metadata strictly validated.
- SHA-256 and file-size checks pass.
- APK identity and version metadata match.
- Android signing compatibility enforced.
- Private storage and restricted FileProvider used.
- Installation requires Android confirmation.
- Signing credentials never exposed.
- Mobile-data policy cannot be bypassed.
- Financial data remains untouched.
- Failed update does not require uninstall.
- Installation success verified after resume.

## 20. Final status
**Approved — v1.0.0.** Android signing identity and platform package verification remain essential; checksum verification alone is not publisher authentication.
