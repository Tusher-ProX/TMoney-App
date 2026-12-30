export type UpdateState =
  | 'idle'
  | 'checking'
  | 'updateAvailable'
  | 'awaitingConfirmation'
  | 'downloading'
  | 'paused'
  | 'verifying'
  | 'verified'
  | 'installing'
  | 'completed'
  | 'failed'
  | 'cancelled';

const TRANSITIONS: Record<UpdateState, UpdateState[]> = {
  idle: ['checking', 'completed'],
  checking: ['idle', 'updateAvailable', 'failed'],
  updateAvailable: ['idle', 'checking', 'awaitingConfirmation'],
  awaitingConfirmation: ['idle', 'updateAvailable', 'downloading'],
  downloading: ['verifying', 'paused', 'cancelled', 'failed'],
  paused: ['idle', 'checking', 'awaitingConfirmation'],
  verifying: ['verified', 'failed'],
  verified: ['idle', 'installing', 'failed'],
  installing: ['verified', 'completed', 'failed'],
  completed: ['idle', 'checking'],
  failed: ['idle', 'checking', 'awaitingConfirmation'],
  cancelled: ['idle', 'checking', 'awaitingConfirmation'],
};

export const canTransition = (from: UpdateState, to: UpdateState) =>
  TRANSITIONS[from].includes(to);

/** States where a new check must not interrupt the user's update. */
export const BUSY_STATES: UpdateState[] = [
  'checking',
  'awaitingConfirmation',
  'downloading',
  'verifying',
  'verified',
  'installing',
];
