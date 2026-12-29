export const STATUS_LABEL = {
  no_estimate: 'No estimate',
  under: 'Under estimate',
  on: 'On estimate',
  over: 'Over estimate',
} as const;
export const SLOT_LABEL = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  night: 'Night',
} as const;
export const SLOT_OPTIONS = (['morning', 'afternoon', 'night'] as const).map(
  value => ({ value, label: SLOT_LABEL[value] }),
);
