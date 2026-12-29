import { MAX_AMOUNT_MINOR } from './money';
import { cleanLabel } from './dropdown';
import { ValidationError } from './errors';

/** Collects every field error and throws them together. */
export class Validator {
  private fields: Record<string, string> = {};

  fail(field: string, message: string) {
    this.fields[field] ??= message;
  }

  amount(field: string, value: unknown, allowZero = false) {
    const min = allowZero ? 0 : 1;
    if (
      typeof value !== 'number' ||
      !Number.isInteger(value) ||
      value < min ||
      value > MAX_AMOUNT_MINOR
    ) {
      this.fail(
        field,
        allowZero
          ? 'Enter an amount of 0 or more.'
          : 'Enter an amount greater than 0.',
      );
    }
  }

  required(field: string, value: unknown, max: number, label: string): string {
    const text = typeof value === 'string' ? cleanLabel(value) : '';
    if (!text || text.length > max) {
      this.fail(field, `${label} must be 1–${max} characters.`);
    }
    return text;
  }

  optional(
    field: string,
    value: unknown,
    max: number,
    label: string,
  ): string | undefined {
    if (value === undefined || value === null) {
      return undefined;
    }
    if (typeof value !== 'string' || value.trim().length > max) {
      this.fail(field, `${label} can be at most ${max} characters.`);
      return undefined;
    }
    return value.trim() || undefined;
  }

  timestamp(field: string, value: unknown): string {
    const ok =
      typeof value === 'string' &&
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value) &&
      !Number.isNaN(Date.parse(value));
    if (!ok) {
      this.fail(field, 'Invalid date or time.');
      return '';
    }
    return new Date(value as string).toISOString();
  }

  oneOf<T extends string>(
    field: string,
    value: unknown,
    allowed: readonly T[],
  ): T {
    if (!allowed.includes(value as T)) {
      this.fail(field, `Invalid ${field}.`);
    }
    return value as T;
  }

  check() {
    if (Object.keys(this.fields).length) {
      throw new ValidationError(this.fields);
    }
  }
}
