// Membaca pesan sederhana tanpa AI (Indonesia atau Inggris). Kalau ragu, serahkan ke AI.
import { parseAmount } from '../money.ts';

export type Draft = {
  name: string; amount: number; category: string; type: 'personal' | 'dating'; daysAgo?: number; date?: string;
  method?: string; paidBy?: 'me' | 'partner';
};
export type Parsed =
  | { kind: 'expense'; draft: Draft }
  | { kind: 'need_amount'; draft: Omit<Draft, 'amount'> }
  | { kind: 'query'; range: 'today' | 'month' }
  | { kind: 'unsure' };

const KEYWORDS: [string, RegExp][] = [
  // food_beverage diperiksa lebih dulu agar "grab food" tidak masuk transportasi.
  ['food_beverage', /^(gofood|grabfood|shopeefood|makan|minum|sarapan|kopi|jajan|bakso|mie|nasi|ayam|boba|es|dinner|lunch|breakfast|dessert|coffee|food|snack|drink)$/],
  ['transportation', /^(bensin|parkir|tol|ojek|gojek|grab|taksi|angkot|bus|kereta|gas|fuel|parking|taxi|train|ride)$/],
  ['entertainment', /^(nonton|bioskop|film|game|karaoke|konser|movie|cinema|concert)$/],
  ['shopping', /^(belanja|beli|baju|sepatu|skincare|shopping|clothes|shoes)$/],
];

export function categoryFor(text: string): string {
  const words = text.toLowerCase().replace(/\b(go|grab|shopee)[\s-]*food\b/g, '$1food').split(/\s+/);
  return KEYWORDS.find(([, re]) => words.some((w) => re.test(w)))?.[0] ?? 'others';
}

const QUESTION = /^(berapa (pengeluaran|total)|total|pengeluaran|how much)\b.*?(hari ini|today|bulan ini|this month)\??$|^(hari ini|today|bulan ini|this month)\??$/;
// Kata yang menandakan kalimat bukan catatan sederhana.
const COMPLEX = /\b(berapa|sisa|saldo|jangan|bukan|batal|hapus|nggak|gak|tidak|utang|patungan|lusa|tanggal|lalu|dari|how|much|not|don't|delete|cancel|owe|last)\b|\?/;
const FILLER = /^(pengeluaran|catat|catet|tolong|dong|ya|buat|untuk|dating|hari|ini|today|kemarin|yesterday|spent|paid|add|for|on)$/;

export function parseExpenseText(input: string): Parsed {
  const text = input.trim().toLowerCase().replace(/(\d)\s+(k|rb|ribu|jt|juta)\b/g, '$1$2').replace(/\brp\.?\s+(\d)/g, 'rp$1');
  if (QUESTION.test(text)) return { kind: 'query', range: /bulan|month/.test(text) ? 'month' : 'today' };
  if (!text || COMPLEX.test(text)) return { kind: 'unsure' };
  const dating = /\b(dating|kencan|pacar|date|partner)\b/.test(text);
  const daysAgo = /\b(kemarin|yesterday)\b/.test(text) ? 1 : 0;
  const words = text.replace(/[,!.]+(\s|$)/g, ' ').trim().split(/\s+/).filter((w) => !FILLER.test(w));
  const numbers = words.filter((w) => /\d/.test(w));
  if (numbers.length > 1 || words.length > 6) return { kind: 'unsure' };
  const name = words.filter((w) => !/\d/.test(w)).join(' ');
  if (!name) return { kind: 'unsure' };
  const base = { name, category: categoryFor(name), type: dating ? 'dating' as const : 'personal' as const, ...(daysAgo ? { daysAgo } : {}) };
  if (!numbers.length) return categoryFor(name) === 'others' ? { kind: 'unsure' } : { kind: 'need_amount', draft: base };
  const amount = parseAmount(numbers[0]);
  // "bensin 50" bisa berarti 50 atau 50.000: tanyakan, jangan menebak.
  if (amount === null || amount < 500) return { kind: 'need_amount', draft: base };
  return { kind: 'expense', draft: { ...base, amount } };
}
