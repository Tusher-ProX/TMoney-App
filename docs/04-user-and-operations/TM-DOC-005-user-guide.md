# TM-DOC-005: Tmoney App — User Guide

## Document Metadata
| Attribute | Value |
|---|---|
| Project | Tmoney App |
| Doc ID | TM-DOC-005 |
| Version | 1.0 |
| Status | Approved for v1.0 implementation |
| Last Updated | 2026-11-27 |

---

## 1. Getting Started
Tmoney works offline. Sign in with Google only when using Firebase backup/restore. The app has two separate money features; their totals must not be confused.

## 2. Feature 1 — Money Received Tracking
1. Open **Money Received** and tap **Add**.
2. Choose a source from the dropdown (e.g., Salary, Business, Gift) or add a custom source.
3. Enter amount and date/time; note is optional.
4. Save. The **Total Received** card shows the sum of Feature 1 entries.
5. Edit or delete an old entry when needed; deletion asks for confirmation.

**Important:** Feature 1 only answers “Where did I receive money from, and how much in total?” It does not include expenses or loans and does not change Feature 2 Net Balance.

## 3. Feature 2 — Cash Flow & Expense Management
### 3.1 Add Money
Open **Cash Flow** → **Add** → choose **Add Money**, enter amount/category/date and save. This increases Net Balance.

### 3.2 Expense
Choose **Expense**, select an expense category, enter amount and date/time, and select Morning/Afternoon/Night. This decreases Net Balance and is included in Daily Actual Expense.

### 3.3 Feature separation example
If you record Salary ৳10,000 in Feature 1, Total Received increases by ৳10,000 but Net Balance does not change. If you also want to add ৳10,000 to your cash ledger, you must separately record Add Money in Feature 2. The app does not copy one record into the other automatically. Avoid entering the same event twice in Feature 2.

## 4. Understanding Feature 2 Dashboard
| Item | Meaning |
|---|---|
| Net Balance | Add Money − Expenses, adjusted by loan cash movements |
| Paona | Outstanding money lent to others |
| Dena | Outstanding money borrowed from others |
| Monthly Add Money | Feature 2 Add Money records in current local month |
| Monthly Expense | Feature 2 Expense records in current local month |
| Total Received | Separate Feature 1 sum; never added to Net Balance |

## 5. Daily Expense Planning & Analysis
1. Open **Daily Plan**.
2. Set an estimate for Morning, Afternoon and/or Night.
3. If you change your mind later on the same day, edit the same slot. The app updates the existing estimate; it does not create a duplicate.
4. Set estimates to zero if you intentionally want a zero limit for a slot. An unset slot is shown as “No estimate”.
5. Record actual expenses in Feature 2 and assign a time slot.
6. Review each slot and the whole-day comparison.

Status meanings:
- **Under Estimate:** actual expense is less than estimate.
- **On Estimate:** actual equals estimate.
- **Over Estimate:** actual is greater than estimate.
- **No Estimate:** no estimate was set, so no comparison is claimed.

Daily Estimate = sum of the estimates set for Morning + Afternoon + Night. It is a plan, not money; changing it never changes Net Balance. The app also shows day-over-day actual spending direction and average over the selected range.

**Lock rule:** estimates can be created/updated only on their own current local calendar day. At local midnight, yesterday's estimate becomes read-only. Historical actual expense records can still be corrected under normal edit rules. The rule uses the device clock; changing device time may affect local-day interpretation, and the app warns when it detects a material clock/time-zone change.

## 6. Dropdowns and Custom Options
- Use dropdowns for source, cash/expense category, and time slot.
- Search the dropdown when many options exist.
- Choose **Add custom** to create a reusable option.
- Existing option labels used by old records are preserved. Archiving an option hides it from new-entry suggestions but does not rewrite history.
- Notes and reasons remain free-text fields.

## 7. Loans
- Choose Lent (you gave money) or Borrowed (you received a loan).
- Each loan has a unique ID. Same-name people are not automatically merged.
- Add More must target the exact selected loan.
- Record repayments; repayment above outstanding balance is rejected.
- Balance zero marks the loan Settled. Settle records the remaining amount as fully repaid.
- Deleting a loan or entry reverses its cash effect; read the confirmation carefully.

## 8. Backup, Restore and JSON
### 8.1 Backup scopes
- **Feature 1:** received-money records and source options only.
- **Feature 2:** Add Money, expenses, loans/entries, daily estimates and related options.
- **All:** both features.

Feature-wise restore is isolated: restoring Feature 1 does not change Feature 2; restoring Feature 2 does not change Feature 1.

### 8.2 Backup modes
| Mode | Behavior |
|---|---|
| Manual | Runs when you tap Back Up |
| On Change | Debounced backup about 30 seconds after an in-scope change |
| Daily | Foreground check when last successful backup is at least 24 hours old; background is best effort |

Network policy is Wi-Fi Only or Any Internet. Cloud backup requires sign-in. Failed backup does not affect local records.

### 8.3 Restore and import
Choose scope, preview the data, then choose Merge (default) or Replace. Replace affects only the selected scope and creates a safety snapshot first. If any record is invalid, the whole import is rejected. Repeated restore/merge must not duplicate records or daily estimate slots.

JSON export works offline. Store exported files somewhere safe.

## 9. Troubleshooting
| Problem | Action |
|---|---|
| Total Received changed but Net Balance did not | Expected: Feature 1 is independent |
| Net Balance did not change after recording money received | Record Add Money separately in Feature 2 only if that is intended |
| Yesterday's estimate cannot be edited | Expected: same-day-only estimate rule |
| Estimate appears twice | Report as a defect; unique `(date,slot)` constraint should prevent it |
| No comparison shown | That date/slot may have no estimate |
| Backup requires sign-in | Google Sign-In is required for cloud backup/restore |
| Feature restore changed the other feature | Critical defect; feature-scope isolation must be enforced |
