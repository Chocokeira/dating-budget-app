export type Key = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '000' | 'back';

/** Nominal setelah satu tombol ditekan. Angka di atas batas aman ditolak. */
export function pressKey(value: number, key: Key): number {
  if (key === 'back') return Math.floor(value / 10);
  const next = Number(`${value || ''}${key}`);
  return Number.isSafeInteger(next) ? next : value;
}
