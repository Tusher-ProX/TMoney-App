/** Strict validation of a backup file. One bad record rejects the whole file (TM-DOC-003 §9). */
import { normalizeLabel } from '../domain/dropdown';
import { ImportError, ValidationError } from '../domain/errors';
import {
  BackupData,
  BackupPayload,
  BackupScope,
  TIME_SLOTS,
} from '../domain/types';
import { Validator } from '../domain/validation';

export const MAX_IMPORT_CHARS = 20 * 1024 * 1024;

export const SCOPE_KEYS: Record<BackupScope, (keyof BackupData)[]> = {
  feature1: ['receivedRecords', 'dropdownOptions'],
  feature2: [
    'cashTransactions',
    'loans',
    'loanEntries',
    'dailyEstimates',
    'dropdownOptions',
  ],
  all: [
    'receivedRecords',
    'cashTransactions',
    'loans',
    'loanEntries',
    'dailyEstimates',
    'dropdownOptions',
  ],
};

type Raw = Record<string, any>;

const text = (v: Validator, r: Raw, key: string, max: number) =>
  v.required(key, r[key], max, key);
const opt = (v: Validator, r: Raw, key: string, max: number) =>
  v.optional(key, r[key] ?? undefined, max, key);
const time = (v: Validator, r: Raw, key: string) => v.timestamp(key, r[key]);
const id = (v: Validator, value: unknown, key = 'id') => {
  if (typeof value !== 'string' || !value.trim() || value.length > 100) {
    v.fail(key, `Missing or invalid ${key}.`);
  }
  return value as string;
};

const CHECKS: Record<keyof BackupData, (r: Raw, v: Validator) => Raw> = {
  receivedRecords: (r, v) => {
    v.amount('amountMinor', r.amountMinor);
    return {
      id: id(v, r.id),
      sourceOptionId: opt(v, r, 'sourceOptionId', 100),
      sourceLabel: text(v, r, 'sourceLabel', 50),
      amountMinor: r.amountMinor,
      note: opt(v, r, 'note', 500),
      occurredAt: time(v, r, 'occurredAt'),
      createdAt: time(v, r, 'createdAt'),
      updatedAt: time(v, r, 'updatedAt'),
    };
  },
  cashTransactions: (r, v) => {
    v.amount('amountMinor', r.amountMinor);
    const type = v.oneOf('type', r.type, ['add_money', 'expense'] as const);
    const timeSlot = r.timeSlot ?? undefined;
    if (
      type === 'expense'
        ? !TIME_SLOTS.includes(timeSlot)
        : timeSlot !== undefined
    ) {
      v.fail('timeSlot', 'Invalid time slot.');
    }
    return {
      id: id(v, r.id),
      type,
      amountMinor: r.amountMinor,
      categoryOptionId: opt(v, r, 'categoryOptionId', 100),
      categoryLabel: text(v, r, 'categoryLabel', 50),
      timeSlot,
      counterparty: opt(v, r, 'counterparty', 100),
      reason: opt(v, r, 'reason', 200),
      note: opt(v, r, 'note', 500),
      occurredAt: time(v, r, 'occurredAt'),
      createdAt: time(v, r, 'createdAt'),
      updatedAt: time(v, r, 'updatedAt'),
    };
  },
  loans: (r, v) => ({
    id: id(v, r.id),
    direction: v.oneOf('direction', r.direction, ['lent', 'borrowed'] as const),
    personName: text(v, r, 'personName', 100),
    personLabel: opt(v, r, 'personLabel', 100),
    note: opt(v, r, 'note', 500),
    occurredAt: time(v, r, 'occurredAt'),
    createdAt: time(v, r, 'createdAt'),
    updatedAt: time(v, r, 'updatedAt'),
    status: v.oneOf('status', r.status, ['open', 'settled'] as const),
    settledAt: r.settledAt ? time(v, r, 'settledAt') : null,
    amountMinor: 0, // never trusted; recomputed from entries
  }),
  loanEntries: (r, v) => {
    v.amount('amountMinor', r.amountMinor);
    return {
      id: id(v, r.id),
      loanId: id(v, r.loanId, 'loanId'),
      type: v.oneOf('type', r.type, ['initial', 'add', 'repayment'] as const),
      amountMinor: r.amountMinor,
      note: opt(v, r, 'note', 500),
      occurredAt: time(v, r, 'occurredAt'),
      createdAt: time(v, r, 'createdAt'),
    };
  },
  dailyEstimates: (r, v) => {
    v.amount('estimatedAmountMinor', r.estimatedAmountMinor, true);
    if (
      typeof r.localDate !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(r.localDate)
    ) {
      v.fail('localDate', 'Invalid localDate.');
    }
    return {
      id: id(v, r.id),
      localDate: r.localDate,
      timeSlot: v.oneOf('timeSlot', r.timeSlot, TIME_SLOTS),
      estimatedAmountMinor: r.estimatedAmountMinor,
      createdAt: time(v, r, 'createdAt'),
      updatedAt: time(v, r, 'updatedAt'),
    };
  },
  dropdownOptions: (r, v) => {
    const label = text(v, r, 'label', 50);
    if (typeof r.isDefault !== 'boolean' || typeof r.isArchived !== 'boolean') {
      v.fail('isArchived', 'Invalid option flags.');
    }
    return {
      id: id(v, r.id),
      group: v.oneOf('group', r.group, [
        'received_source',
        'cash_category',
        'expense_category',
      ] as const),
      label,
      normalizedLabel: normalizeLabel(label),
      isDefault: r.isDefault,
      isArchived: r.isArchived,
      createdAt: time(v, r, 'createdAt'),
      updatedAt: time(v, r, 'updatedAt'),
    };
  },
};

const bad = (message: string) => new ImportError('invalid_record', message);

function unique(values: string[], what: string) {
  if (new Set(values).size !== values.length) {
    throw bad(`The file contains duplicate ${what}.`);
  }
}

export function parseBackup(content: string): BackupPayload {
  if (content.length > MAX_IMPORT_CHARS) {
    throw new ImportError('too_large', 'The file is larger than 20 MB.');
  }
  let json: Raw;
  try {
    json = JSON.parse(content.replace(/^\uFEFF/, ''));
  } catch {
    throw new ImportError('invalid_json', 'This file is not valid JSON.');
  }
  const scope = json?.scope as BackupScope;
  if (
    json?.schemaVersion !== 1 ||
    !(
      typeof scope === 'string' &&
      Object.prototype.hasOwnProperty.call(SCOPE_KEYS, scope)
    )
  ) {
    throw new ImportError(
      'unsupported_schema',
      'This file is not a supported Tmoney backup.',
    );
  }
  if (typeof json.data !== 'object' || json.data === null) {
    throw new ImportError(
      'unsupported_schema',
      'The backup has no data section.',
    );
  }
  const keys = SCOPE_KEYS[scope];
  const extra = Object.keys(json.data).filter(
    k => !keys.includes(k as keyof BackupData),
  );
  if (extra.length) {
    throw bad(`Data outside the ${scope} scope: ${extra.join(', ')}.`);
  }

  const data: Raw = {};
  for (const key of keys) {
    const list = json.data[key];
    // A missing list must not silently erase data during "replace".
    if (!Array.isArray(list)) {
      throw bad(`Missing list "${key}".`);
    }
    data[key] = list.map((raw: unknown, index: number) => {
      if (typeof raw !== 'object' || raw === null) {
        throw bad(`${key} #${index + 1} is not a record.`);
      }
      const v = new Validator();
      const clean = CHECKS[key](raw as Raw, v);
      try {
        v.check();
      } catch (error) {
        throw bad(
          `${key} #${index + 1}: ${(error as ValidationError).message}`,
        );
      }
      return clean;
    });
    unique(
      data[key].map((x: Raw) => x.id),
      `IDs in ${key}`,
    );
  }

  const d = data as BackupData;
  const groups =
    scope === 'feature1'
      ? ['received_source']
      : scope === 'feature2'
      ? ['cash_category', 'expense_category']
      : null;
  if (groups && d.dropdownOptions!.some(o => !groups.includes(o.group))) {
    throw bad(`Dropdown options outside the ${scope} scope.`);
  }
  unique(
    d.dropdownOptions!.map(o => `${o.group}|${o.normalizedLabel}`),
    'dropdown labels',
  );
  if (d.dailyEstimates) {
    unique(
      d.dailyEstimates.map(e => `${e.localDate}|${e.timeSlot}`),
      'estimates for one date and slot',
    );
  }
  if (d.loans && d.loanEntries) {
    const loanIds = new Set(d.loans.map(l => l.id));
    if (d.loanEntries.some(e => !loanIds.has(e.loanId))) {
      throw bad('A loan entry refers to a loan that is not in the file.');
    }
    for (const loan of d.loans) {
      const entries = d.loanEntries.filter(e => e.loanId === loan.id);
      const balance = entries.reduce(
        (a, e) => a + (e.type === 'repayment' ? -e.amountMinor : e.amountMinor),
        0,
      );
      if (
        entries.filter(e => e.type === 'initial').length !== 1 ||
        balance < 0
      ) {
        throw bad(`Loan "${loan.personName}" has inconsistent entries.`);
      }
    }
  }

  return {
    schemaVersion: 1,
    appVersion: String(json.appVersion ?? ''),
    exportedAt: String(json.exportedAt ?? ''),
    scope,
    data: d,
  };
}
