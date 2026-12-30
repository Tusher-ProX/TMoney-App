/** Strict X.Y.Z versions. */
const PATTERN = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;

export const isVersion = (value: unknown): value is string =>
  typeof value === 'string' && PATTERN.test(value);

export function compareVersions(a: string, b: string): -1 | 0 | 1 {
  if (!isVersion(a) || !isVersion(b)) {
    throw new Error('Invalid version');
  }
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (left[i] !== right[i]) {
      return left[i] > right[i] ? 1 : -1;
    }
  }
  return 0;
}
