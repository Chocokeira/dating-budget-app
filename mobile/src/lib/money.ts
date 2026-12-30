export function formatRupiah(n: number): string {
  const digits = Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${n < 0 ? '-' : ''}Rp${digits}`;
}

const MULTIPLIER: Record<string, number> = { k: 1e3, rb: 1e3, ribu: 1e3, jt: 1e6, juta: 1e6 };

/** Mengubah "50k", "50 ribu", "1,5jt", "Rp50.000" menjadi angka. Jika ragu, null (tidak menebak). */
export function parseAmount(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/^rp\.?\s*/, '');
  if (/^(\d{1,3}(\.\d{3})+|\d+)$/.test(s)) return positive(Number(s.replace(/\./g, '')));
  const m = /^(\d+(?:[.,]\d{1,2})?)\s*(k|rb|ribu|jt|juta)$/.exec(s);
  if (!m) return null;
  return positive(Math.round(Number(m[1].replace(',', '.')) * MULTIPLIER[m[2]]));
}

function positive(n: number): number | null {
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Ringkas untuk kotak kalender: 500, 50k, 1.2M. */
export function compactAmount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 999500) return `${Math.round(n / 1000)}k`;
  return `${Math.round(n / 100000) / 10}M`;
}
