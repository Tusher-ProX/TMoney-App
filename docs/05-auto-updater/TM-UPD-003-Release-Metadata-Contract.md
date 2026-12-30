# TM-UPD-003 — GitHub Release API & Metadata Contract

| Field | Value |
|---|---|
| Document ID | TM-UPD-003 |
| Project | TMoney |
| Version | 1.0.0 |
| Status | Approved |
| Related documents | TM-UPD-001, TM-UPD-002, TM-UPD-004 through TM-UPD-006 |

## 1. Purpose
Define the official GitHub release API, required assets, manifest schema, validation rules, version policy, and release workflow contract consumed by the TMoney updater.

## 2. Official source
Repository: `Tusher-ProX/TMoney-App`

Latest release endpoint:

`https://api.github.com/repos/Tusher-ProX/TMoney-App/releases/latest`

Required request headers:
- `Accept: application/vnd.github+json`
- `X-GitHub-Api-Version: 2022-11-28`

Only stable releases are accepted: `draft` must be false and `prerelease` must be false.

## 3. Required release assets
Every updater-compatible stable release must contain:
1. `Tmoney-vX.Y.Z.apk`
2. `Tmoney-vX.Y.Z.apk.sha256`
3. `tmoney-update.json`

The APK asset size must be read from GitHub's asset metadata. The download URL must be taken from the validated asset response; do not construct it from a guessed URL.

## 4. Manifest schema v1
Example:

```json
{
  "schemaVersion": 1,
  "applicationId": "com.tmoney.app",
  "version": "1.1.0",
  "versionCode": 125,
  "releaseChannel": "stable",
  "minimumSupportedVersion": "1.0.0",
  "apkAssetName": "Tmoney-v1.1.0.apk",
  "sha256": "REPLACE_WITH_64_CHARACTER_SHA256",
  "releaseNotes": "Bug fixes and improvements."
}
```

The example versionCode is illustrative only. The actual value must be extracted from the built APK and must match the manifest.

## 5. Validation rules
Validate:
- Supported `schemaVersion`.
- Exact `applicationId` of `com.tmoney.app`.
- Valid semantic `version`.
- Positive integer `versionCode`.
- `releaseChannel` equals `stable`.
- Valid `minimumSupportedVersion`.
- `minimumSupportedVersion` must not exceed `version`.
- `apkAssetName` matches the release version.
- `sha256` is exactly 64 hexadecimal characters.
- Required assets exist and have expected names.
- Git tag, manifest version, APK filename, and package metadata are consistent.

If the latest stable release is invalid, reject it and report the error. Do not silently fall back to an older release.

## 6. Update decision
- Installed version below `minimumSupportedVersion`: mandatory update.
- Installed version below latest version but at or above minimum: optional update.
- Installed version equal to latest: no update.
- Installed version greater than latest: reject downgrade.

The product owner must approve any change to `minimumSupportedVersion`.

## 7. Checksum sidecar
Expected format:

`<64-character-sha256>  Tmoney-v1.1.0.apk`

Three values must match:
1. Manifest SHA-256.
2. Sidecar SHA-256.
3. Locally calculated SHA-256 of the downloaded APK.

SHA-256 verifies file integrity, not independent publisher authenticity. Android signing identity remains essential; see TM-UPD-004.

## 8. Download URL and redirects
- Require HTTPS.
- Validate the initial URL and every redirect.
- Use an explicit allowlist of exact approved GitHub release delivery hosts, confirmed against actual GitHub behavior.
- Do not use broad substring/suffix matching.
- Reject arbitrary external hosts.
- Do not forward sensitive headers to unapproved hosts.
- Never accept a user-supplied arbitrary APK URL.

## 9. File size and release notes
- Display APK size from `assets[].size` before download.
- Verify final downloaded size against that value.
- Prefer GitHub release `body` for release notes; use manifest `releaseNotes` as fallback.
- Treat all release notes as untrusted text; render as plain text or sanitized Markdown.
- Never execute HTML, JavaScript, or commands from release notes.

## 10. ETag and cache behavior
- ETag caching may be used for the official repository endpoint.
- A 304 response may reuse only a previously validated cache associated with the correct repository and ETag.
- Revalidate cached metadata before making update decisions.
- If no valid cache exists, retry without conditional headers.
- A failed request must not update the successful check timestamp.

## 11. Release workflow requirements
The GitHub Actions release workflow must:
1. Validate tag and version consistency.
2. Build the signed APK.
3. Verify application ID and package metadata.
4. Extract actual versionCode from the built APK.
5. Calculate SHA-256 from the final APK.
6. Generate the checksum sidecar.
7. Generate `tmoney-update.json`.
8. Validate consistency across all assets.
9. Publish all three required assets.
10. Verify that all required assets are present after publishing.

The existing `GITHUB_RUN_NUMBER` versionCode strategy must be retained or migrated carefully. It must not cause collisions or regressions. Never guess versionCode.

## 12. Existing v1.0.0 compatibility
If the existing v1.0.0 release does not contain the required manifest and checksum assets, the updater must treat it as unsupported metadata and must not guess missing values. A future updater-compatible release must publish the complete asset set.

## 13. Acceptance criteria
- Only official stable releases are accepted.
- Required assets are present.
- Manifest schema and fields are validated.
- Version and package identity are consistent.
- APK size is checked.
- All three SHA-256 values match.
- URLs and redirects are validated.
- ETag cache behavior is safe.
- Release workflow fails when required assets are missing or inconsistent.

## 14. Final status
**Approved — v1.0.0.** This contract is the source of truth for release metadata consumed by the updater.
