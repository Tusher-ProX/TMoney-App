import { DailyTimeSlot, TIME_SLOTS } from './types';

export type SpendStatus = 'no_estimate' | 'under' | 'on' | 'over';

export interface Comparison {
  estimatedMinor: number | null;
  actualMinor: number;
  varianceMinor: number | null;
  status: SpendStatus;
}

export function compare(
  estimatedMinor: number | null,
  actualMinor: number,
): Comparison {
  if (estimatedMinor === null) {
    return {
      estimatedMinor,
      actualMinor,
      varianceMinor: null,
      status: 'no_estimate',
    };
  }
  const varianceMinor = actualMinor - estimatedMinor;
  const status =
    varianceMinor < 0 ? 'under' : varianceMinor === 0 ? 'on' : 'over';
  return { estimatedMinor, actualMinor, varianceMinor, status };
}

/** Sum of the slots that are set; null when no slot is set. */
export function dailyEstimateTotal(
  slots: Partial<Record<DailyTimeSlot, number>>,
): number | null {
  const set = TIME_SLOTS.map(s => slots[s]).filter(
    (v): v is number => v !== undefined,
  );
  return set.length ? set.reduce((a, b) => a + b, 0) : null;
}

export type TrendDirection = 'up' | 'down' | 'same';
export function trend(today: number, previous: number) {
  const direction: TrendDirection =
    today > previous ? 'up' : today < previous ? 'down' : 'same';
  return { direction, differenceMinor: Math.abs(today - previous) };
}
