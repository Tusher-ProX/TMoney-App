export type DailyTimeSlot = 'morning' | 'afternoon' | 'night';
export const TIME_SLOTS: DailyTimeSlot[] = ['morning', 'afternoon', 'night'];
export type CashTransactionType = 'add_money' | 'expense';
export type LoanDirection = 'lent' | 'borrowed';
export type LoanStatus = 'open' | 'settled';
export type LoanEntryType = 'initial' | 'add' | 'repayment';
export type DropdownOptionGroup =
  | 'received_source'
  | 'cash_category'
  | 'expense_category';
export type BackupScope = 'feature1' | 'feature2' | 'all';
export type ImportMode = 'merge' | 'replace';

export interface MoneyReceivedRecord {
  id: string;
  sourceOptionId?: string;
  sourceLabel: string;
  amountMinor: number;
  note?: string;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface CashTransaction {
  id: string;
  type: CashTransactionType;
  amountMinor: number;
  categoryOptionId?: string;
  categoryLabel: string;
  timeSlot?: DailyTimeSlot;
  counterparty?: string;
  reason?: string;
  note?: string;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoanEntry {
  id: string;
  loanId: string;
  type: LoanEntryType;
  amountMinor: number;
  note?: string;
  occurredAt: string;
  createdAt: string;
}

export interface Loan {
  id: string;
  direction: LoanDirection;
  personName: string;
  personLabel?: string;
  amountMinor: number;
  note?: string;
  occurredAt: string;
  createdAt: string;
  updatedAt: string;
  status: LoanStatus;
  settledAt?: string | null;
}

export interface DailyEstimate {
  id: string;
  localDate: string;
  timeSlot: DailyTimeSlot;
  estimatedAmountMinor: number;
  createdAt: string;
  updatedAt: string;
}

export interface DropdownOption {
  id: string;
  group: DropdownOptionGroup;
  label: string;
  normalizedLabel: string;
  isDefault: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummary {
  totalReceivedMinor: number;
  netBalanceMinor: number;
  paonaMinor: number;
  denaMinor: number;
  monthAddMoneyMinor: number;
  monthExpenseMinor: number;
  recentReceived: MoneyReceivedRecord[];
  recentCashTransactions: CashTransaction[];
}

export interface BackupData {
  receivedRecords?: MoneyReceivedRecord[];
  cashTransactions?: CashTransaction[];
  loans?: Loan[];
  loanEntries?: LoanEntry[];
  dailyEstimates?: DailyEstimate[];
  dropdownOptions?: DropdownOption[];
}

export interface BackupPayload {
  schemaVersion: 1;
  appVersion: string;
  exportedAt: string;
  scope: BackupScope;
  data: BackupData;
}

export interface FilterCriteria {
  /** Inclusive local dates, YYYY-MM-DD */
  fromDate?: string;
  toDate?: string;
  /** Source or category label */
  label?: string;
  type?: CashTransactionType;
  minAmountMinor?: number;
  maxAmountMinor?: number;
  text?: string;
}

export interface Page {
  limit: number;
  offset: number;
}
