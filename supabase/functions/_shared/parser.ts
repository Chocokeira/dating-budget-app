// Membaca pesan teks sederhana tanpa AI. Kalau ragu, serahkan ke AI atau tanyakan.
import { parseAmount } from './money.ts';

export type Draft = { name: string; amount: number; category: string; type: 'personal' | 'dating'; spentAt?: string };
export type Parsed =
  | { kind: 'expense'; draft: Draft }
  | { kind: 'need_amount'; draft: Omit<Draft, 'amount'> }
  | { kind: 'unsure' };

export const CATEGORY_LABEL: Record<string, string> = {
  food_beverage: 'Makanan & Minuman', transportation: 'Transportasi', shopping: 'Belanja',
  entertainment: 'Hiburan', dating: 'Dating', others: 'Lainnya',
};

const KEYWORDS: [string, RegExp][] = [
  ['transportation', /^(bensin|parkir|tol|ojek|gojek|grab|taksi|angkot|bus|kereta|tiket (kereta|pesawat|bus))$/],
  ['food_beverage', /^(makan|minum|sarapan|kopi|jajan|bakso|mie|nasi|ayam|dinner|lunch|dessert|boba|es)$/],
  ['entertainment', /^(nonton|bioskop|film|game|karaoke|konser)$/],
  ['shopping', /^(belanja|beli|baju|sepatu|skincare)$/],
];

export function categoryFor(text: string): string {
  const words = text.toLowerCase().split(/\s+/);
  return KEYWORDS.find(([, re]) => words.some((w) => re.test(w)))?.[0] ?? 'others';
}

// Kata yang menandakan kalimat bukan catatan sederhana.
const COMPLEX = /\b(berapa|sisa|saldo|jangan|bukan|batal|hapus|nggak|gak|tidak|utang|bayarin|patungan|kemarin|lusa|tanggal|lalu|dari)\b|\?/;

export function parseExpenseText(input: string): Parsed {
  const text = input.trim().toLowerCase().replace(/(\d)\s+(k|rb|ribu|jt|juta)\b/g, '$1$2').replace(/\brp\.?\s+(\d)/g, 'rp$1');
  if (!text || COMPLEX.test(text)) return { kind: 'unsure' };
  const dating = /\b(dating|kencan|pacar)\b/.test(text);
  const words = text.replace(/[,!]+(\s|$)/g, ' ').split(/\s+/).filter((w) => !/^(pengeluaran|catat|catet|tolong|dong|ya|buat|untuk|dating)$/.test(w));
  const numbers = words.filter((w) => /\d/.test(w));
  if (numbers.length > 1 || words.length > 6) return { kind: 'unsure' };
  const name = words.filter((w) => !/\d/.test(w)).join(' ');
  if (!name) return { kind: 'unsure' };
  const base = { name, category: categoryFor(name), type: dating ? 'dating' as const : 'personal' as const };
  if (!numbers.length) return categoryFor(name) === 'others' ? { kind: 'unsure' } : { kind: 'need_amount', draft: base };
  const amount = parseAmount(numbers[0]);
  // "bensin 50" bisa berarti 50 atau 50.000: tanyakan, jangan menebak.
  if (amount === null || amount < 500) return { kind: 'need_amount', draft: base };
  return { kind: 'expense', draft: { ...base, amount } };
}
