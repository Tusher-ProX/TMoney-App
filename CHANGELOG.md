# Changelog

All notable documentation baseline changes are recorded here.

## [1.1.0] — 2026-12-30
### Added
- Android in-app updater (TM-UPD-001 to TM-UPD-006): update check, optional and mandatory updates, verified download and installation.
- Release assets `.apk.sha256` and `tmoney-update.json`.

## [1.0.0] — 2026-11-27
### Approved product baseline
- Split the product into Feature 1 Money Received Tracking and Feature 2 Cash Flow & Expense Management.
- Defined Feature 1 Total Received as an independent sum that never affects Feature 2 Net Balance.
- Defined Feature 2 Add Money, Expense, Lent/Borrowed loans and repayments as the only inputs to Net Balance.
- Added Daily Expense Planning & Analysis with Morning, Afternoon and Night estimate slots.
- Defined daily estimate total as the sum of set slots; same-day updates upsert the existing `(localDate,timeSlot)` row; prior-day estimates are read-only.
- Added actual expense slot assignment, estimate comparison, no-estimate state, day-over-day trend and selected-range average.
- Added reusable dropdown defaults, custom options, normalization and archive behavior.
- Defined independent Feature 1 and Feature 2 backup/restore scopes plus All; daily planning is included in Feature 2.
- Added feature isolation, data integrity, import atomicity and acceptance test requirements.
- Updated all six technical/product documents and README to version 1.0.

### Notes
- This is a documentation/product baseline release. It does not claim that the application implementation or acceptance tests have already been completed.
- Any change to approved behavior must update requirements, schema, contracts, tests and changelog together.

## Android App Release
- Initial Android APK release.
- Release version: 1.0.0
- Package: com.tmoney.app
- Signed release build published through GitHub Actions.
