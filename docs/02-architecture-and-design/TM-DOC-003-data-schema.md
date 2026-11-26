# TM-DOC-003: Tmoney App — Data Schema & Balance Rules

## Document Metadata
| Attribute | Value |
| :--- | :--- |
| **Project** | Tmoney App |
| **Doc ID** | TM-DOC-003 |
| **Doc Title** | Data Schema & Balance Rules |
| **Version** | 0.1 |
| **Status** | Draft |

---

## 1. Core Entities

### 1.1 Transaction (`Income` & `Expense`)
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Yes | Unique transaction identifier |
| `type` | `'income' \| 'expense'` | Yes | Entry type |
| `amount` | `number` | Yes | Positive number (`> 0`) |
| `categoryOrSource` | `string` | Yes | Expense category or income source |
| `counterparty` | `string` | Optional | Who gave money or received expense |
| `reason` | `string` | Optional | Purpose/reason |
| `note` | `string` | Optional | Additional note |
| `timestamp` | `string` | Yes | ISO-8601 date-time (auto-filled, editable including past dates) |
| `createdAt` | `string` | Yes | Creation timestamp (ISO-8601) |
| `updatedAt` | `string` | Yes | Last edit timestamp (ISO-8601) |

### 1.2 Loan (`Lent` & `Borrowed`)
| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Yes | Unique loan identifier (prevents collision for same names) |
| `direction` | `'lent' \| 'borrowed'` | Yes | `'lent'` (receivable) or `'borrowed'` (payable) |
| `personName` | `string` | Yes | Display name of the person |
| `personLabel` | `string` | Optional | Optional disambiguator (e.g., phone/relation/note) when multiple people share a name |
| `amount` | `number` | Yes | Current active loan balance (`> 0`) |
| `entries` | `LoanAdjustment[]` | Yes | Chronological history of initial amount and subsequent `+` additions/adjustments |
| `note` | `string` | Optional | General note |
| `timestamp` | `string` | Yes | ISO-8601 date-time (auto-filled, editable) |
| `updatedAt` | `string` | Yes | Last update timestamp (ISO-8601) |
| `status` | `'open' \| 'settled'` | Yes | Loan status |
| `settledAt` | `string \| null` | Optional | Settlement timestamp (ISO-8601) |

### 1.3 Backup Settings & Backup Payload
```ts
export type BackupScope = 'all' | 'income' | 'expense' | 'loans';
export type SyncMode = 'manual' | 'on_change' | 'daily';
export type NetworkPolicy = 'wifi_only' | 'any_network';

export interface BackupSettings {
  scope: BackupScope;
  syncMode: SyncMode;
  networkPolicy: NetworkPolicy;
  lastBackupAt: string | null;
}