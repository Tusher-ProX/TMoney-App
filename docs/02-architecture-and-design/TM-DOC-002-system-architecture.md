# TM-DOC-002: Tmoney App — System & UI Architecture

## Document Metadata
| Attribute | Value |
| :--- | :--- |
| **Project** | Tmoney App |
| **Doc ID** | TM-DOC-002 |
| **Doc Title** | System & UI Architecture |
| **Version** | 0.1 |
| **Status** | Draft |

---

## 1. Architectural Overview
Tmoney uses a modular client-cloud architecture built with **React Native (TypeScript)** and **Firebase**:

```text
+-------------------------------------------------------------------+
|                        Presentation Layer (UI)                    |
|     Bottom Tabs: Home | Daily | Income | Loans | Backup           |
|     Features: Quick Entry | Edit/Delete | Filter | See More       |
+-------------------------------------------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                   Application & Domain Layer                      |
|   Validation | Filter Engine | Loan ID Matcher | Balance Engine   |
+-------------------------------------------------------------------+
                                  |
                                  v
+-------------------------------------------------------------------+
|                Persistence, Sync & Backup Layer                   |
|   Local Store <---> Sync & Backup Policy Engine <---> Firebase    |
|      (Scope: Income/Expense/Loans/All | Mode | Wi-Fi/Any Net)     |
|                  JSON File Export / Import                        |
+-------------------------------------------------------------------+