import { DropdownOptionGroup } from './types';

export const cleanLabel = (label: string) => label.trim().replace(/\s+/g, ' ');
export const normalizeLabel = (label: string) =>
  cleanLabel(label).toLowerCase();

export const DEFAULT_OPTIONS: Record<DropdownOptionGroup, string[]> = {
  received_source: ['Salary', 'Business', 'Gift', 'Other'],
  expense_category: [
    'Food',
    'Transport',
    'Bills',
    'Shopping',
    'Health',
    'Education',
    'Rent',
    'Other',
  ],
  cash_category: ['Cash', 'Bank/ATM', 'Transfer', 'Other'],
};
