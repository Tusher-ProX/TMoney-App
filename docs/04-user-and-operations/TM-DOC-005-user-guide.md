# TM-DOC-005: Tmoney App — User Guide

## Document Metadata
| Attribute | Value |
| :--- | :--- |
| **Project** | Tmoney App |
| **Doc ID** | TM-DOC-005 |
| **Doc Title** | User Guide |
| **Version** | 0.1 |
| **Status** | Draft — pending owner review for v1.0 |
| **Last Updated** | 2026-11-27 |
| **Depends On** | TM-DOC-001, TM-DOC-004 |

---

## 1. Getting Started
- Tmoney works **offline**. You do not need an account to record income, expenses, and loans.
- Sign in (Google) only if you want **cloud backup / restore**.
- Bottom tabs: **Home · Daily · Income · Loans · Backup**.

## 2. Adding Income or Expense
1. Open **Daily** (or **Income**) and tap **Add**.
2. Choose **Income** or **Expense**.
3. Enter the **amount** (more than 0, up to 2 decimals) and **category/source**. Pick a suggestion or type your own — categories you used before appear in the suggestions.
4. Optionally add **who** (counterparty), **reason**, and **note**.
5. Date & time are filled automatically. Tap them to change — you can pick a **past date** to record something you forgot.
6. Tap **Save**. Your balance updates immediately.

## 3. Understanding the Home Dashboard
| Item | Meaning |
| :--- | :--- |
| **Net Balance** | Your cash in hand = income − expenses, adjusted for loans (money you lend reduces it; money you borrow increases it). Can be negative. |
| **Paona** | Money you have **lent** and not yet received back. |
| **Dena** | Money you have **borrowed** and not yet paid back. |
| **This month** | Income and expense totals for the current calendar month. |
| **Recent** | Your latest 10 entries. Tap **See More** for the full history. |

> Loans **do** change Net Balance: lending ৳5,000 lowers it by ৳5,000, and when the person pays back it goes up again. Monthly income/expense totals show only your income and expense entries, not loans.

## 4. Editing or Deleting Old Entries
1. Open **Home** (tap **See More** for full history), **Daily**, or **Income**.
2. Filter or scroll to the entry you want to fix — even if many newer entries were added afterward.
3. Open the entry and select **Edit**. Update the details or date/time, then **Save**. Your balance and summaries update automatically.
4. To remove an entry, open it and tap **Delete**, then confirm. This cannot be undone (unless you restore a backup).

## 5. Filtering by Date, Category, or Amount
1. Open the **filter panel** on your transaction list.
2. Choose a **date range**, **entry type/category**, or **amount** — for example, exactly `10000`, a **minimum**, a **maximum**, or a **range**.
3. You can also type a word to search names, reasons, and notes.
4. Tap **Apply** to view only matching entries. Tap **Clear** to see everything again.

> Tip: use **either** an exact amount **or** min/max — not both together.

## 6. Managing Loans
### 6.1 Unique IDs
- Each loan entry has a **Unique ID**.
- If two different people have the same name, they are stored as separate records with separate IDs. Add a **label** (e.g., phone number or "college friend") to tell them apart.

### 6.2 Create a Loan
1. Go to **Loans** → **Add Loan**.
2. Choose **Lent** (you gave money) or **Borrowed** (you took money).
3. Enter name, amount, optional label/note, and date.
4. If someone with the same name already has an open loan, the app asks: **Add to existing** or **Create separate person**. Pick carefully — the app never merges people on its own.

### 6.3 Add More to an Existing Loan
Open that person's loan (check the name, label, and ID) and tap **Add More (+)**. The new amount is added to the same loan and recorded in its history.

### 6.4 Repayments and Settling
- Tap **Record Repayment** to reduce the balance. You cannot repay more than the balance.
- When the balance reaches 0, the loan is marked **Settled**. Use **Settle** to close the remaining balance in one step — it counts as the full remaining amount being paid/received, so Net Balance changes accordingly.
- Deleting a loan (or one of its entries) also reverses its effect on Net Balance.
- If you add more money to a settled loan, it becomes **Open** again.

## 7. Backing Up & Exporting/Importing Data
### 7.1 Cloud backup (Firebase)
1. Go to the **Backup** tab and sign in.
2. Choose what to back up: **All Data**, **Income**, **Expense**, or **Loans**.
3. Choose how and when to sync:
   - **Mode:** `Manual`, `On Change`, or `Daily`.
   - **Network:** `Wi-Fi Only` or `Any Internet`.
4. Tap **Back Up to Firebase** for secure cloud backup.

What the modes mean:
| Mode | When it backs up |
| :--- | :--- |
| **Manual** | Only when you tap the button. |
| **On Change** | About 30 seconds after you change data (rapid edits are combined). |
| **Daily** | At most once a day, when you open the app (and in the background when the phone allows). |

### 7.2 Restore
Backup tab → **Restore** → choose the scope → choose **Merge** (keep newer records, add missing ones — recommended) or **Replace** (replace that scope's data with the backup).

### 7.3 Export / Import (JSON file)
- **Export:** choose scope → **Export** → save or share the `.json` file.
- **Import:** **Import** → pick a file → review the preview → choose **Merge** or **Replace**. If the file has any invalid record, **nothing** is imported.

## 8. FAQ & Troubleshooting
| Problem | What to do |
| :--- | :--- |
| "Connect to Wi-Fi" message when backing up | Your setting is *Wi-Fi Only*. Connect to Wi-Fi or change to *Any Internet*. |
| Backup says failed | Check internet and sign-in, then **Retry**. Your local data is safe. |
| Balance looks wrong | Check entries with a future or very old date; filter by month to verify. |
| Two people with the same name are mixed up | They are separate records — use the label to distinguish; open by ID/details before adding money. |
| Moved to a new phone | Sign in → **Restore** from Firebase, or **Import** your JSON file. |
| Import rejected | The file is not a valid Tmoney export or was edited incorrectly. Use a file exported from Tmoney. |
