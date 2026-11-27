# TM-DOC-006: Tmoney App — Development & Operations Runbook

## Document Metadata
| Attribute | Value |
| :--- | :--- |
| **Project** | Tmoney App |
| **Doc ID** | TM-DOC-006 |
| **Doc Title** | Development & Operations Runbook |
| **Version** | 0.1 |
| **Status** | Draft — pending owner review for v1.0 |
| **Last Updated** | 2026-11-27 |
| **Depends On** | TM-DOC-001, TM-DOC-002 |

> **Note:** Commands below assume the **React Native CLI (bare)** workflow (OD-06). Exact script names and versions are finalized at project initialization (Phase 0) and this document is then updated.

---

## 1. Prerequisites
| Tool | Version (to pin at init) | Notes |
| :--- | :--- | :--- |
| Node.js | Current LTS | Use `nvm`/`fnm`; commit `.nvmrc` |
| npm | Bundled with Node | Commit `package-lock.json` |
| JDK | 17 | Android builds |
| Android Studio + SDK | Latest stable | Emulator or real device with USB debugging |
| Watchman | Optional (macOS/Linux) | Faster Metro |
| Xcode + CocoaPods | Only when iOS starts (OD-07) | macOS only |
| Firebase CLI | Latest | `npm i -g firebase-tools` — rules/emulator |

## 2. Local Setup & Run
1. Clone and install dependencies:
   ```bash
   git clone <repo-url> tmoney && cd tmoney
   npm install
   ```
2. Add Firebase config (see §3). Without it the app still runs, but cloud backup is disabled.
3. Start Metro:
   ```bash
   npm start
   ```
4. Run on Android (emulator or device):
   ```bash
   npm run android
   ```
5. Run on iOS (later, macOS only):
   ```bash
   cd ios && pod install && cd ..
   npm run ios
   ```

### 2.1 Proposed `package.json` scripts
| Script | Purpose |
| :--- | :--- |
| `start` | Metro bundler |
| `android` / `ios` | Build & run on device/emulator |
| `test` | Jest (all tests) |
| `test:watch` | Jest watch mode |
| `lint` | ESLint |
| `typecheck` | `tsc --noEmit` |
| `format` | Prettier |
| `check` | `lint` + `typecheck` + `test` (run before every push) |

## 3. Firebase Setup
1. Create a Firebase project (e.g., `tmoney-dev`; later a separate `tmoney-prod`).
2. Add an **Android app** (package name fixed at init, e.g., `com.tmoney.app`). Download `google-services.json` → `android/app/`.
3. Enable **Authentication → Google** provider. Add your debug/release **SHA-1/SHA-256** fingerprints in project settings.
4. Enable **Cloud Storage**; deploy rules from TM-DOC-003 §9 (`storage.rules`):
   ```bash
   firebase login
   firebase deploy --only storage
   ```
5. **Never commit** `google-services.json`, `GoogleService-Info.plist`, keystores, or `.env` files. They are in `.gitignore`; share them privately.
6. Use the **Firebase Emulator Suite** (Auth + Storage) for backup tests where possible.

## 4. Configuration & Secrets
| Item | Location | Committed? |
| :--- | :--- | :--- |
| `google-services.json` | `android/app/` | **No** |
| `GoogleService-Info.plist` | `ios/` | **No** |
| Release keystore + passwords | Outside repo / CI secrets | **No** |
| `.env.example` (variable names only) | repo root | Yes |

## 5. Testing
```bash
npm run test          # unit + integration
npm run typecheck
npm run lint
```
- Run the acceptance cases **T1–T17** (TM-DOC-004 §5) as automated tests.
- Test balance/filter logic against a **seed dataset** of 10,000 transactions to verify NFR-01/02.
- Validate Storage rules with the Emulator before each rules change.

## 6. Version Control & Branching
- **Branches:** `main` (always releasable) ← `develop` (integration) ← `feature/<id>-<short-name>`, `fix/<id>-<short-name>`.
- **Commits:** Conventional Commits — `feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`; reference requirement IDs where useful (`feat(FR-06): add to existing loan`).
- **Pull requests:** must pass `npm run check`; at least one self-review checklist pass (§8).
- **Tags:** `vMAJOR.MINOR.PATCH` for app releases. **Docs versions** (v0.1 → v1.0) are tracked in `CHANGELOG.md`.

## 7. Suggested Development Phases (after v1.0 docs approval)
| Phase | Deliverable | Requirements |
| :--- | :--- | :--- |
| **0** | Project init, tooling, CI (`check`), folder structure, DB + migrations | NFR-08 |
| **1** | Domain layer: money, validation, balance, filter (pure + tests) | NFR-04, FR-04 |
| **2** | Repositories + transaction services + Daily/Income screens | FR-01–03 |
| **3** | Dashboard + Home + See More + filter UI | FR-04, FR-08 |
| **4** | Loans: create, match, add (+), repay, settle | FR-05–07 |
| **5** | Export/Import | FR-10 |
| **6** | Firebase auth + backup/restore + sync modes/network policy | FR-09 |
| **7** | Performance pass, hardening, release checklist | NFR-01–03, 06 |

## 8. Definition of Done (per feature)
- [ ] Behavior matches the contract in TM-DOC-004 (including error cases).
- [ ] Unit/integration tests added and passing; `npm run check` clean.
- [ ] No amount/name/note data in logs.
- [ ] DB changes shipped with a **migration** (never edit old migrations).
- [ ] Docs/CHANGELOG updated if behavior or contracts changed.

## 9. Release Checklist (Android)
1. `npm run check` is green on `main`.
2. Bump `versionName`/`versionCode`; update `CHANGELOG.md`.
3. Build the signed release (AAB/APK) with the release keystore:
   ```bash
   cd android && ./gradlew bundleRelease
   ```
4. Manual regression on a real device:
   - [ ] Add income/expense; edit an **old** entry; delete one; totals correct.
   - [ ] Filter by date, type, and exact amount `10000`.
   - [ ] Two same-named loans stay separate; Add More (+) hits the right one.
   - [ ] Repay and settle; re-open by adding.
   - [ ] Backup: Wi-Fi-only blocks on cellular; any-network works; failure leaves local data intact.
   - [ ] Export → wipe app data → Import restores everything; Firebase restore works on a second device.
   - [ ] Airplane mode: all non-cloud features work.
5. Verify production Firebase rules are deployed; tag the release.

## 9.1 Data Safety During Development
- Before testing destructive flows (replace import, migrations) on a real device, **export a JSON backup first**.
- Never point the dev app at the production Firebase project.

## 10. Operations & Monitoring
- **Firebase Console:** monitor Storage usage and Auth sign-ins; set a **budget alert**. Each user stores ≤ 4 small JSON files, so costs are expected to be minimal.
- **Crash reporting** (e.g., Firebase Crashlytics — optional): enable with PII scrubbing; do not log financial data.
- **Rotating keys:** if a keystore or config file leaks, revoke/replace it, regenerate Firebase config, and publish a patched build.

## 11. Troubleshooting (Developer)
| Symptom | Likely cause / fix |
| :--- | :--- |
| Metro shows stale code | `npm start -- --reset-cache` |
| Android build fails after dependency change | `cd android && ./gradlew clean`; re-run `npm run android` |
| Google Sign-In error `DEVELOPER_ERROR` | SHA-1/SHA-256 not added in Firebase, or wrong package name |
| Storage permission denied | Not signed in, wrong `uid` path, or rules not deployed |
| `getRandomValues` / `uuid` crash | Import `react-native-get-random-values` **first** in app entry |
| Amounts off by 0.01 | Floating-point math used somewhere — use `money.ts` minor-unit helpers |
| Migration error on launch | DB version newer than app, or failed migration — restore from export; never edit applied migrations |
