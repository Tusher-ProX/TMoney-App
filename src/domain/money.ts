/** All money is integer paisa. Never use floating point for arithmetic. */
export const MAX_AMOUNT_MINOR = 99_999_999_999; // BDT 999,999,999.99

/** Parses user text into paisa without floating point. Returns null if invalid. */
export function parseAmountToMinor(input: string): number | null {
  const text = input
    .trim()
    .replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/,/g, '');
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(text);
  if (!match) {
    return null;
  }
  const minor =
    Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0') || '0');
  return Number.isSafeInteger(minor) && minor <= MAX_AMOUNT_MINOR
    ? minor
    : null;
}

export function formatMoney(minor: number): string {
  const abs = Math.abs(minor);
  const taka = String(Math.floor(abs / 100)).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ',',
  );
  const paisa = String(abs % 100).padStart(2, '0');
  return `${minor < 0 ? '-' : ''}৳ ${taka}.${paisa}`;
}

export function minorToInput(minor: number): string {
  const paisa = minor % 100;
  return paisa === 0
    ? String(minor / 100)
    : `${Math.floor(minor / 100)}.${String(paisa).padStart(2, '0')}`;
}
