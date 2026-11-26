# TM-DOC-001: Tmoney App — Project Foundation

## Document Metadata
| Attribute | Value |
| :--- | :--- |
| **Project** | Tmoney App |
| **Doc ID** | TM-DOC-001 |
| **Doc Title** | Project Foundation |
| **Version** | 0.1 |
| **Prepared For** | Tmoney |
| **Status** | Draft - Review and Ready for Architecture & Implementation |
| **Initial Market** | Personal |

> **Documentation Status:** This is a foundation document and not a complete technical specification.

---

## 1. Project Overview
Tmoney is a daily personal finance, expense, and loan-tracking mobile application designed to help users record, edit, filter, back up, and monitor their everyday income, expenses, personal loans, and cash balance reliably.

## 2. Target Audience
Individual users who want a dependable, flexible tool to track daily cash flow, expenses, loans, and backups for personal financial management.

## 3. Core Features
- **Income & Expense Tracking:** Record money in/out with amount, category/source, counterparty, reason, optional note, and automatic/editable date and time (including backdated entries).
- **Historical Record Editing & Deletion:** Locate any entry—even after many subsequent records—and edit or delete it with automatic recalculation of balances and summaries.
- **Advanced Filtering:** Filter records by date range, entry type/category, and amount criteria (such as exact amount, minimum/maximum threshold, or range, e.g., `10000`).
- **Unique-ID Loan Management:** Assign a unique ID to every loan record/person so same-named individuals remain distinct, while adding more money to an existing person's loan updates/accumulates cleanly under their unique ID.
- **Dashboard Summary:** View cash in hand (`Net Balance`), loans lent (`Paona`), loans borrowed (`Dena`), monthly income/expense totals, and recent transactions with a **See More** option.
- **Selective Backup, Sync Controls & Export/Import:** Back up and restore data securely via **Firebase** (with selective categories: Income, Expense, Loans, or All; sync modes: Manual, On Change, or Daily; and network preference: Wi-Fi Only or Any Internet), alongside file Export and Import.

## 4. Tech Stack & Quality Goals
- **Mobile Frontend:** React Native (TypeScript)
- **Backend & Cloud Services:** Firebase
- **Engineering & Quality Standards:** High performance, reliability, durability, data security, clear traceability via unique IDs, and structured version control.

## 5. Out of Scope (For Initial Release)
- Multi-user shared workspaces or role-based team accounts.
- Complex multi-currency exchange engines or heavy third-party accounting reports.
- Low-level schema and service signatures (defined in `TM-DOC-002` through `TM-DOC-004`).