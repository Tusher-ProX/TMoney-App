import { DailyTimeSlot } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD in the device's local time zone. */
export function toLocalDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}`;
}

export function toLocalTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Parses local "YYYY-MM-DD" + "HH:mm". Returns null for impossible values. */
export function parseLocalDateTime(day: string, time = '00:00'): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day.trim());
  const t = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!d || !t) {
    return null;
  }
  const [y, m, dd, h, mi] = [d[1], d[2], d[3], t[1], t[2]].map(Number);
  const date = new Date(y, m - 1, dd, h, mi, 0, 0);
  const ok =
    date.getFullYear() === y &&
    date.getMonth() === m - 1 &&
    date.getDate() === dd &&
    h < 24 &&
    mi < 60;
  return ok ? date : null;
}

export function addDays(localDate: string, days: number): string {
  const [y, m, d] = localDate.split('-').map(Number);
  return toLocalDate(new Date(y, m - 1, d + days));
}

/** UTC ISO bounds [start, end) covering the local days from..to inclusive. */
export function localRange(fromDate: string, toDate: string): [string, string] {
  const [y1, m1, d1] = fromDate.split('-').map(Number);
  const [y2, m2, d2] = toDate.split('-').map(Number);
  return [
    new Date(y1, m1 - 1, d1).toISOString(),
    new Date(y2, m2 - 1, d2 + 1).toISOString(),
  ];
}

export function monthRange(now: Date): [string, string] {
  return [
    new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
    new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString(),
  ];
}

export function suggestSlot(date: Date): DailyTimeSlot {
  const hour = date.getHours();
  if (hour >= 4 && hour < 12) {
    return 'morning';
  }
  return hour >= 12 && hour < 18 ? 'afternoon' : 'night';
}
