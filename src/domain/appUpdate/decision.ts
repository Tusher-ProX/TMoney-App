import { UpdateError } from './errors';
import { UpdateInfo } from './release';
import { compareVersions } from './version';

export const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const REMIND_AFTER_MS = 3 * CHECK_INTERVAL_MS;

export type Decision = 'none' | 'optional' | 'mandatory';

export function decide(
  installed: { version: string; versionCode: number },
  latest: UpdateInfo,
): Decision {
  const order = compareVersions(installed.version, latest.version);
  if (order === 0) {
    return 'none';
  }
  if (order > 0) {
    throw new UpdateError(
      'INVALID_METADATA',
      'release is older than the installed app',
    );
  }
  if (latest.versionCode <= installed.versionCode) {
    throw new UpdateError('INVALID_METADATA', 'versionCode did not increase');
  }
  return compareVersions(installed.version, latest.minimumSupportedVersion) < 0
    ? 'mandatory'
    : 'optional';
}

/** A clock moved backwards counts as due, so checks never stop forever. */
const elapsed = (since: number | null, now: number, interval: number) =>
  since === null || now < since || now - since >= interval;

export const autoCheckDue = (lastSuccess: number | null, now: number) =>
  elapsed(lastSuccess, now, CHECK_INTERVAL_MS);

export function shouldPrompt(
  version: string,
  postponed: { version: string; at: number } | null,
  now: number,
): boolean {
  return (
    !postponed ||
    postponed.version !== version ||
    elapsed(postponed.at, now, REMIND_AFTER_MS)
  );
}
